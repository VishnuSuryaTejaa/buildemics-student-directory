import "server-only";

import { google } from "@ai-sdk/google";
import { wrapLanguageModel, type LanguageModel, type LanguageModelMiddleware } from "ai";

/**
 * Model choice lives in one place. Defaults use Google Gemini's free tier
 * (reads PDFs and images natively), picked with `npm run eval`: on 3 Dec 2026
 * gemini-3.5-flash-lite passed every check with a 2.6 s median, while the larger
 * free-tier Flash models were overloaded (503s or no output for 45 s).
 * Override with env vars to swap models without code changes.
 */
export const EXTRACTION_MODEL_ID = process.env.AI_EXTRACTION_MODEL ?? "gemini-3.5-flash-lite";
export const FALLBACK_MODEL_IDS = (process.env.AI_FALLBACK_MODELS ?? "gemini-3.1-flash-lite,gemini-flash-lite-latest")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);
export const EMBEDDING_MODEL_ID = process.env.AI_EMBEDDING_MODEL ?? "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 768;

/** How long a model may take to start answering before the next model is tried. */
const FIRST_OUTPUT_TIMEOUT_MS = Number(process.env.AI_FIRST_OUTPUT_TIMEOUT_MS ?? 15_000);

export const aiConfigured = () => Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);

type WrapStream = NonNullable<LanguageModelMiddleware["wrapStream"]>;
type StreamArgs = Parameters<WrapStream>[0];
type StreamResult = Awaited<ReturnType<WrapStream>>;
type StreamPart = StreamResult["stream"] extends ReadableStream<infer P> ? P : never;
type StreamingModel = { modelId: string; doStream: (params: StreamArgs["params"]) => PromiseLike<StreamResult> };

class NoOutputError extends Error {}

/**
 * Starts a streamed call and waits for the model's first real output. Free-tier
 * models sometimes accept a request and then stall for minutes without an error,
 * so a stall counts as a failure and the caller can move on to another model.
 * Parts already read are replayed, so the caller sees the complete stream.
 */
async function startWithDeadline(model: StreamingModel, params: StreamArgs["params"], ms: number): Promise<StreamResult> {
  const attempt = new AbortController();
  const abortSignal = params.abortSignal ? AbortSignal.any([params.abortSignal, attempt.signal]) : attempt.signal;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      attempt.abort();
      reject(new NoOutputError(`${model.modelId} sent nothing for ${Math.round(ms / 1000)} s`));
    }, ms);
  });

  try {
    const result = await Promise.race([model.doStream({ ...params, abortSignal }), deadline]);
    const reader = result.stream.getReader();
    // Stamp the serving model on the response metadata, so callers can record which model answered.
    const tag = (part: StreamPart): StreamPart =>
      part.type === "response-metadata" && !part.modelId ? { ...part, modelId: model.modelId } : part;
    const seen: StreamPart[] = [];
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), deadline]);
      if (done) break;
      if (value.type === "error") throw value.error;
      seen.push(tag(value));
      if (value.type !== "stream-start" && value.type !== "raw") break;
    }
    clearTimeout(timer);
    const stream = new ReadableStream<StreamPart>({
      start(controller) {
        for (const part of seen) controller.enqueue(part);
      },
      async pull(controller) {
        const { done, value } = await reader.read();
        if (done) controller.close();
        else controller.enqueue(tag(value));
      },
      cancel(reason) {
        return reader.cancel(reason);
      },
    });
    return { ...result, stream };
  } catch (error) {
    clearTimeout(timer);
    attempt.abort();
    throw error;
  }
}

/**
 * Primary model with automatic fallbacks: if a model errors (rate limit,
 * overload, outage) or stalls before it starts answering, the same request goes
 * to the next model in the chain. Keeps the demo working on a free tier.
 */
export function extractionModel(): LanguageModel {
  const primary = google(EXTRACTION_MODEL_ID);
  const chain = [primary, ...FALLBACK_MODEL_IDS.map((id) => google(id))] as unknown as StreamingModel[];
  return wrapLanguageModel({
    model: primary,
    middleware: {
      specificationVersion: "v4",
      wrapStream: async ({ params }) => {
        let lastError: unknown;
        for (const [index, model] of chain.entries()) {
          if (params.abortSignal?.aborted) break;
          try {
            return await startWithDeadline(model, params, FIRST_OUTPUT_TIMEOUT_MS);
          } catch (error) {
            lastError = error;
            if (params.abortSignal?.aborted) break;
            const next = chain[index + 1];
            if (next) console.warn(`[ai] ${model.modelId} failed (${(error as Error)?.message}); trying ${next.modelId}`);
          }
        }
        throw lastError ?? new Error("Request cancelled");
      },
    },
  });
}

export function embeddingModel() {
  return google.embedding(EMBEDDING_MODEL_ID);
}

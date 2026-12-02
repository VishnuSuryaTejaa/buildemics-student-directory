import "server-only";

import { google } from "@ai-sdk/google";
import { wrapLanguageModel, type LanguageModel } from "ai";

/**
 * Model choice lives in one place. Defaults use Google Gemini's free tier
 * (reads PDFs and images natively). Override with env vars, e.g.
 * AI_EXTRACTION_MODEL=gemini-3.8-flash, to swap models without code changes.
 */
export const EXTRACTION_MODEL_ID = process.env.AI_EXTRACTION_MODEL ?? "gemini-flash-latest";
export const FALLBACK_MODEL_IDS = (process.env.AI_FALLBACK_MODELS ?? "gemini-flash-lite-latest,gemini-2.5-flash")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);
export const EMBEDDING_MODEL_ID = process.env.AI_EMBEDDING_MODEL ?? "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 768;

export const aiConfigured = () => Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY);

type StreamingModel = {
  doStream: (options: unknown) => PromiseLike<unknown>;
};

/**
 * Primary model with automatic fallbacks: if a model refuses the request
 * before streaming starts (rate limit, overload, outage), the same request is
 * sent to the next model in the chain. Keeps the demo working on a free tier.
 */
export function extractionModel(): LanguageModel {
  const primary = google(EXTRACTION_MODEL_ID);
  const fallbacks = FALLBACK_MODEL_IDS.map((id) => ({ id, model: google(id) as unknown as StreamingModel }));
  return wrapLanguageModel({
    model: primary,
    middleware: {
      specificationVersion: "v4",
      wrapStream: async ({ doStream, params }) => {
        try {
          return await doStream();
        } catch (error) {
          let lastError = error;
          for (const fallback of fallbacks) {
            console.warn(`[ai] model failed, trying ${fallback.id}:`, (lastError as Error)?.message);
            try {
              return (await fallback.model.doStream(params)) as Awaited<ReturnType<typeof doStream>>;
            } catch (next) {
              lastError = next;
            }
          }
          throw lastError;
        }
      },
    },
  });
}

export function embeddingModel() {
  return google.embedding(EMBEDDING_MODEL_ID);
}

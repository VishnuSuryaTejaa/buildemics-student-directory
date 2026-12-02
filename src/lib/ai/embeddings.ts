import "server-only";

import { embed } from "ai";
import { aiConfigured, EMBEDDING_DIMENSIONS, embeddingModel } from "./models";

type TaskType = "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY";

async function embedText(value: string, taskType: TaskType): Promise<number[] | null> {
  if (!aiConfigured() || !value.trim()) return null;
  try {
    const { embedding } = await embed({
      model: embeddingModel(),
      value: value.slice(0, 8000),
      maxRetries: 1,
      providerOptions: { google: { outputDimensionality: EMBEDDING_DIMENSIONS, taskType } },
    });
    return normalize(embedding);
  } catch (error) {
    console.warn("[embeddings] failed, search falls back to keywords:", (error as Error).message);
    return null;
  }
}

/** Truncated Gemini embeddings must be re-normalised before cosine comparisons. */
function normalize(vector: number[]) {
  const norm = Math.sqrt(vector.reduce((sum, x) => sum + x * x, 0)) || 1;
  return vector.map((x) => x / norm);
}

export const embedDocument = (text: string) => embedText(text, "RETRIEVAL_DOCUMENT");

// Small in-memory cache: repeated searches ("climate", "python") skip the API call.
const queryCache = new Map<string, number[]>();

export async function embedQuery(query: string) {
  const key = query.trim().toLowerCase();
  const cached = queryCache.get(key);
  if (cached) return cached;
  const vector = await embedText(key, "RETRIEVAL_QUERY");
  if (vector) {
    if (queryCache.size > 500) queryCache.delete(queryCache.keys().next().value as string);
    queryCache.set(key, vector);
  }
  return vector;
}

export function toPgVector(vector: number[]) {
  return `[${vector.map((x) => x.toFixed(6)).join(",")}]`;
}

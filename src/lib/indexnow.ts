import "server-only";

import { siteUrl } from "@/lib/site";

/**
 * IndexNow tells Bing (which feeds ChatGPT search and Copilot), Yandex, Naver
 * and Seznam that a URL changed, so new or withdrawn profiles are re-crawled in
 * minutes instead of weeks. The key is public by design and served at /{key}.txt.
 */
export const INDEXNOW_KEY = "b7e4c1a9f2d84e6c9a3b5d7f1e2c4a6b";

export async function pingIndexNow(urls: string[]) {
  if (!urls.length || process.env.VERCEL_ENV !== "production") return;
  try {
    const host = new URL(siteUrl).host;
    await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${siteUrl}/${INDEXNOW_KEY}.txt`, urlList: urls }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (error) {
    console.warn("[indexnow] ping failed:", (error as Error).message);
  }
}

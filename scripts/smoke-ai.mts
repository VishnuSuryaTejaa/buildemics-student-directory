// Smoke test: verifies the configured AI provider works end to end (text extraction + embeddings).
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
if (!key) throw new Error("GOOGLE_GENERATIVE_AI_API_KEY missing");
const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": key } });
const { models } = (await res.json()) as { models: { name: string; supportedGenerationMethods: string[] }[] };
console.log("flash models:", models.map((m) => m.name.replace("models/", "")).filter((n) => /flash|embedding/.test(n)).join(", "));

const { streamProfileExtraction } = await import("../src/lib/ai/extract.ts");
const { normalizeExtraction } = await import("../src/lib/ai/normalize.ts");
const { prepareNote } = await import("../src/lib/ai/sources.ts");
const note = prepareNote(`Riya Menon, Class XI (Science), Delhi Public School, Bengaluru South. Ph: +91 98450 12345. riya.m@example.com
Research: With a PhD mentor from a Melbourne university I studied whether low-cost PM2.5 sensors agree with government monitors in Bengaluru (Jun-Aug 2026). Built a calibration model in Python (pandas, scikit-learn), presented a poster at the Buildemics showcase.
Projects: AQI Buddy - an Arduino air quality display for my school corridor. github.com/riyam/aqi-buddy
Skills: python, ML, arduino, data viz, public speaking. Won 2nd place at the CBSE regional science exhibition 2025.`)!;
const t0 = Date.now();
const result = streamProfileExtraction([note]);
let chars = 0, first = 0;
for await (const part of result.stream) { if (part.type === "text-delta") { chars += (part as any).text?.length ?? (part as any).textDelta?.length ?? 0; if (!first) first = Date.now() - t0; } }
const out = await result.output;
const n = normalizeExtraction(out);
console.log(`first token ${first}ms, total ${Date.now() - t0}ms, ${chars} chars`);
console.log(JSON.stringify(n, null, 1).slice(0, 2500));

const { embed } = await import("ai");
const { embeddingModel } = await import("../src/lib/ai/models.ts");
const e = await embed({ model: embeddingModel(), value: "students who did climate research", providerOptions: { google: { outputDimensionality: 768, taskType: "RETRIEVAL_QUERY" } } });
console.log("embedding dims:", e.embedding.length);

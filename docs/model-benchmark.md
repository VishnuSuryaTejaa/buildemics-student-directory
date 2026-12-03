# Choosing the extraction model

The extractor has to run on Google Gemini's free tier (no card, no subscription), so the model was picked by running
the [extraction eval](eval-results.md) against each candidate on its own, with no fallbacks:

```bash
AI_EXTRACTION_MODEL=<model> AI_FALLBACK_MODELS= AI_FIRST_OUTPUT_TIMEOUT_MS=45000 npm run eval
```

Results on 3 December 2026 (6 cases, 41 checks each):

| Model | Checks passed | Privacy leaks | Median time | What happened |
| --- | --- | --- | --- | --- |
| **gemini-3.5-flash-lite** | **41/41** | **0** | **2.6 s** | Fast and accurate on every input, including the phone photo |
| gemini-flash-lite-latest | 41/41 | 0 | 2.4 s | Same quality |
| gemini-3.1-flash-lite | 41/41 | 0 | 6.1 s | Same quality, slower |
| gemini-3.8-flash | 0/41 | – | – | Overloaded: 503 errors, or accepted the request and sent nothing for 45 s |
| gemini-3.5-flash | 0/41 | – | – | Overloaded, as above |
| gemini-flash-latest | 0/41 | – | – | Overloaded, as above |

## What this changed

- **Default chain:** `gemini-3.5-flash-lite → gemini-3.1-flash-lite → gemini-flash-lite-latest`
  ([`src/lib/ai/models.ts`](../src/lib/ai/models.ts)). Each model can be swapped with an env var.
- **Stalls count as failures.** The overloaded models often accepted the request and then sent nothing for minutes,
  which an error-only fallback never notices. Every model now has 15 seconds to start answering before the same request
  goes to the next model, and parts already received are replayed, so the student sees one uninterrupted stream.
- **The browser never waits forever:** it shows a "the free tier is busy" note after 15 s, has a Cancel button, and gives
  up after 100 s with a clear message. The profile editor always works by hand.

With a paid tier the larger Flash models would be worth re-testing for richer bios; the eval makes that a one-line
comparison.

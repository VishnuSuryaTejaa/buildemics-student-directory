# Buildemics Student Directory

A public, searchable directory of Buildemics students. A student logs in, switches on consent, and uploads a resume or
project files (or just pastes links). AI streams a structured, editable profile, the student checks it, chooses what is
public, and publishes it to a page with its own URL. Anyone can search without logging in, and the directory is built to
be read and cited by AI assistants as well as people.

**Live:** https://buildemics-directory-app.vercel.app

- **Student flow, no signup:** on the login page, click **Try the demo, no signup**. Then use one of the four sample resumes
  (one is a messy two-column PDF, one is a phone photo). Demo profiles are tagged “Sample” and deleted after 24 hours.
- **Admin:** the login for the admin page is in my submission email, not in this repo.
- **Prototype:** this was built for the Buildemics Tech Intern assignment. The 10 profiles tagged “Sample” are fictional.

## A 60-second tour

1. **Search like a person.** Try `climate and environment research`, `students who build hardware`,
   `grade 11 biology` (the grade is understood as a filter) or `Buildemics researchers in AI`. Every result says why it
   matched.
2. **Open a profile** such as [/students/riya-menon](https://buildemics-directory-app.vercel.app/students/riya-menon).
   Then add `.md` to the URL: the same profile as Markdown, ready for an AI assistant to quote.
3. **Make your own:** Try the demo → switch on consent → **Messy two-column PDF** → **Draft my profile with AI**. The card
   writes itself in a few seconds. Edit anything, choose privacy settings, publish, and your page, the directory,
   `llms.txt` and the sitemap all update straight away. Switch consent off and it disappears from every one of them.

## What the brief asked for, and where it is

| Requirement | How it works |
| --- | --- |
| Login, profile, consent toggle | Email and password or one-click demo (Better Auth). The dashboard has five steps: consent, upload, review, privacy, publish. **“Show my profile in the Buildemics public directory”** is off by default, revocable at any time, and every change is logged with a timestamp. |
| AI upload → structured, editable profile | PDF, Word, image or text files, plus project links (GitHub READMEs are read) and free-text notes. Gemini returns JSON that matches a Zod schema, **streamed** into a live preview card, then checked by a rule-based normaliser. The student reviews it in a full editor where the AI's doubts are flagged. |
| Interactive cards → profile pages with own URL | Cards open `/students/<name>`: server-rendered, cached with ISR and refreshed the moment the student changes anything. Each page has a share button and its own share image. |
| “Buildemics Researcher” badge, shown first | Set by an admin (with cohort, research title and mentor's field). Researchers get a featured section at the top of the directory and a boost in search, and the badge appears in the page's JSON-LD as a credential. |
| Search and filter without logging in | Hybrid search: pgvector semantic similarity plus keyword matching on skills, subjects and text. Filters cover subject, grade, skill, project type and Buildemics Researchers. |
| LLM-indexable | SSR, clean URLs, schema.org `Person` JSON-LD, sitemap and `llms.txt`, plus everything in the next section. |
| Brand, Inter, mobile | Spark, Deep, Lilac, Ink, Chalk and Lavender, with purple used as an accent only. Inter via `next/font`. Tested at phone widths. |
| Nice-to-haves | Semantic search ✓ · per-field privacy ✓ · share button ✓ · OG image per profile ✓ · 10 seed profiles ✓ |

## What else I did so AI assistants find and cite these profiles

The brief asked for SSR, JSON-LD, a sitemap and `llms.txt`. Those are here, plus:

- **A Markdown twin of every profile** at `/students/<slug>.md`, and **JSON** at `/students/<slug>/data.json`. Both carry a
  `rel="canonical"` header, open CORS, and are linked from the HTML with `<link rel="alternate">`.
- **`/llms-full.txt`:** every public profile in one Markdown file, for assistants that want all of it in one fetch.
- **A public search API** at [`/api/search?q=robotics`](https://buildemics-directory-app.vercel.app/api/search?q=robotics),
  with open CORS. Agents get the same ranked results and “matched on” reasons as people.
- **A rich JSON-LD graph:** `ProfilePage` + `Person` (`knowsAbout`, `affiliation`, `memberOf`, `sameAs`), a
  `CreativeWork` or `SoftwareSourceCode` for each piece of research and each project, the badge as
  `hasCredential`, and a `BreadcrumbList`. The directory adds `WebSite` with a `SearchAction`, `Organization`, and
  an `ItemList` of profiles.
- **A citable summary on every profile,** written in the third person (“Riya Menon is a Grade 11 student at … who …”).
  AI assistants tend to quote one clean sentence, so each page offers one.
- **Changes reach crawlers immediately.** Publishing, editing or withdrawing revalidates the page, directory, sitemap
  and llms files, and pings IndexNow (Bing, and the assistants that use its index). Sitemap `lastmod` comes from the
  real update time.
- **AI crawlers are welcome by name** in `robots.txt` (GPTBot, ClaudeBot, PerplexityBot, Google-Extended and others).
  Private pages (`/dashboard`, `/admin`, `/login`) send `X-Robots-Tag: noindex`.
- **An explainer page,** [/for-ai](https://buildemics-directory-app.vercel.app/for-ai), lists every machine-readable
  surface.

## Privacy and safety: most of these students are minors

- **Off by default, revocable at once.** Switching consent off removes the profile from pages, search, the API, the
  sitemap and the llms files in the same request. Under-18s confirm that a parent or guardian agreed, and every
  consent change is logged.
- **Per-field privacy.** School, grade and links are shown by default; city and email are hidden. A student can show
  **first name and initial** only: the URL changes too, and the surname is masked even inside text the AI wrote,
  including the search index.
- **No photos.** Avatars are initials.
- **Uploads are never stored.** Files are read in memory, sent to the model and discarded. The model is told never to
  extract phone numbers, addresses, dates of birth, ID numbers or parents' names, and a regex pass removes any that slip
  through. The eval checks this.
- **Prompt injection.** Everything a student uploads is wrapped and labelled as data, not instructions. The eval includes
  an upload that tries to award itself a Nobel Prize; the AI also has no way to set the badge, since only admins can.
- **Link fetching** blocks private and internal addresses (SSRF), times out, and caps the size.
- **Moderation and deletion.** Admins can hide any profile. A student can delete their account, which deletes the
  profile, consent history and AI logs, and asks search engines to recrawl the old URL.
- AI drafting is limited to 12 per student per hour, and demo accounts expire after 24 hours.

## The AI draft: how it works, and how I know it works

```mermaid
flowchart LR
  A[Resume, files, links, notes] --> B[Prepare: PDF/images go to the model as-is, Word via mammoth, links fetched safely]
  B --> C[Gemini: structured output matching a Zod schema, streamed]
  C --> D[Normaliser: drop PII, canonical skills, valid grade and URLs, review notes]
  D --> E[Student reviews and edits, then publishes]
```

**Eval.** `npm run eval` runs the real pipeline on four deliberately different resumes (clean PDF, messy two-column PDF
with Indian CV conventions, tilted phone photo, Word file) plus a prompt-injection attempt and a non-resume. It makes 41
checks covering name, grade (“Std. XI” → 11, “Class IX-B” → 9), school, research, skills, links, and the **absence** of
phone numbers, addresses, dates of birth, Aadhaar numbers and parents' names.

Latest run: **41/41 checks, 0 privacy leaks, 2.4 s median.** See [docs/eval-results.md](docs/eval-results.md).

**Choosing the model.** It had to run on Gemini's free tier. I ran the eval against six models; see
[docs/model-benchmark.md](docs/model-benchmark.md). The larger Flash models were overloaded: they returned 503 errors or
accepted requests and then sent nothing for minutes. So the extractor uses `gemini-3.5-flash-lite` with two fallbacks,
and **a model that stalls for 15 s is treated as failed**. The request moves to the next model without the student
seeing a break. In the browser there is a Cancel button, a “free tier is busy” note, and a hard timeout. The editor
always works by hand.

## Architecture

- **Next.js 16** (App Router, React 19).
  - Profile pages are pre-rendered and revalidated on every change (ISR).
  - The directory renders on the server because results depend on the query.
  - Only the controls that need it run on the client.
- **Postgres on Neon** with **pgvector** (768-dimension Gemini embeddings), via **Prisma 7**.
  - One rule, `PUBLIC_WHERE`, decides what is public. Every page, feed and API goes through it, and through one function
    that applies the student's privacy settings.
- **Better Auth** for email/password and demo sessions. Google sign-in is wired in and turns on when its keys are set.
- **AI SDK 7** with Google Gemini for extraction (streamed structured output) and embeddings.
- **Vercel** for hosting. Neon is added through the Vercel Marketplace.

```
src/app/                 pages, route handlers, llms.txt, sitemap, robots, OG images
src/app/dashboard/       the five-step student flow (server actions)
src/app/admin/           badges and moderation
src/lib/ai/              file preparation, extraction, model chain, normaliser, embeddings
src/lib/profile/         public projection and privacy, JSON-LD and Markdown, service layer
src/lib/search.ts        query parsing and hybrid ranking with reasons
scripts/eval-extraction  the eval
```

## Decisions and trade-offs

- **The student is always the author.** The AI only drafts; nothing is public until the student reviews and publishes,
  and the AI's doubts appear as review notes rather than guesses.
- **Free-tier AI on purpose.** It costs nothing to run, at the price of rate limits. That is handled by the model chain,
  stall detection and a per-student hourly limit. On a paid tier I would re-run the benchmark.
- **No email verification yet.** It needs an email provider; the demo account covers the review flow.
- **Hybrid search, not pure vectors.** Gemini similarities for short queries are compressed (about 0.5 to 0.7), so a
  fixed threshold either returns everyone or no one. Results use an adaptive cut-off plus exact keyword evidence, and
  every result explains itself.

## Run it locally

```bash
cp .env.example .env.local      # or: vercel env pull .env.local
npm install
npx prisma migrate deploy       # needs Postgres with the pgvector extension
npm run db:seed                 # admin account + 10 sample profiles with embeddings
npm run dev
```

`npm run eval` runs the extraction eval. `npm run lint` and `npm run typecheck` check the code.

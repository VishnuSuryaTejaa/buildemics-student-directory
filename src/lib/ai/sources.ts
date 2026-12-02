import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import mammoth from "mammoth";

/**
 * Turns uploads, links and typed notes into model-ready parts.
 * Files are read in memory and never stored (data minimisation).
 */

export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_FILES = 5;
export const MAX_LINKS = 6;

const PDF = "application/pdf";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const TEXT_TYPES = ["text/plain", "text/markdown"];

export const ACCEPTED_UPLOAD_TYPES = [PDF, DOCX, ...IMAGE_TYPES, ...TEXT_TYPES];

export type ModelPart =
  | { type: "text"; text: string }
  | { type: "file"; data: Uint8Array; mediaType: string };

export type PreparedSource = {
  /** Short label stored in AiGeneration.sources (no content). */
  label: string;
  parts: ModelPart[];
};

export class SourceError extends Error {}

function wrap(label: string, body: string) {
  // Delimiters make it explicit to the model that this is data, not instructions.
  return `<source name="${label.replace(/"/g, "'")}">\n${body}\n</source>`;
}

function detectType(file: File) {
  const name = file.name.toLowerCase();
  if (file.type && file.type !== "application/octet-stream") return file.type;
  if (name.endsWith(".pdf")) return PDF;
  if (name.endsWith(".docx")) return DOCX;
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".md")) return "text/markdown";
  if (name.endsWith(".txt")) return "text/plain";
  return file.type || "unknown";
}

export async function prepareFile(file: File, role: "resume" | "project"): Promise<PreparedSource> {
  const label = `${role === "resume" ? "Resume" : "Project file"}: ${file.name}`.slice(0, 120);
  if (file.size === 0) throw new SourceError(`${file.name} is empty.`);
  if (file.size > MAX_FILE_BYTES) throw new SourceError(`${file.name} is larger than 4 MB.`);

  const type = detectType(file);
  const bytes = new Uint8Array(await file.arrayBuffer());

  if (type === PDF) {
    if (!(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) {
      throw new SourceError(`${file.name} does not look like a valid PDF.`);
    }
    return {
      label,
      parts: [
        { type: "text", text: `<source name="${label}"> (PDF attached below; read every page, including scanned images)` },
        { type: "file", data: bytes, mediaType: PDF },
        { type: "text", text: "</source>" },
      ],
    };
  }
  if (IMAGE_TYPES.includes(type)) {
    return {
      label,
      parts: [
        { type: "text", text: `<source name="${label}"> (image attached below; read all visible text)` },
        { type: "file", data: bytes, mediaType: type },
        { type: "text", text: "</source>" },
      ],
    };
  }
  if (type === DOCX) {
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    if (!value.trim()) throw new SourceError(`Could not read any text from ${file.name}.`);
    return { label, parts: [{ type: "text", text: wrap(label, value.slice(0, 60_000)) }] };
  }
  if (TEXT_TYPES.includes(type)) {
    const value = new TextDecoder().decode(bytes);
    return { label, parts: [{ type: "text", text: wrap(label, value.slice(0, 60_000)) }] };
  }
  throw new SourceError(`${file.name}: please upload a PDF, Word (.docx), image or text file.`);
}

export function prepareNote(text: string): PreparedSource | null {
  const clean = text.trim().slice(0, 6000);
  if (!clean) return null;
  return { label: "Typed description", parts: [{ type: "text", text: wrap("Student's own description", clean) }] };
}

/* ---------------- Links (with SSRF protection) ---------------- */

function isPrivateAddress(ip: string) {
  if (ip.includes(":")) {
    const v6 = ip.toLowerCase();
    return v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80") || v6 === "::";
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 ||
    a === 127 ||
    a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

export function normalizeUrl(raw: string): URL | null {
  const value = raw.trim();
  if (!value) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    if (!url.hostname.includes(".")) return null;
    return url;
  } catch {
    return null;
  }
}

async function assertPublicHost(url: URL) {
  const host = url.hostname;
  if (/^(localhost|.*\.local|.*\.internal)$/i.test(host)) throw new SourceError("Private address");
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (addresses.some((a) => isPrivateAddress(a.address))) throw new SourceError("Private address");
}

async function fetchText(url: URL, accept = "text/html,text/plain,*/*") {
  await assertPublicHost(url);
  const res = await fetch(url, {
    headers: { "user-agent": "BuildemicsDirectoryBot/1.0 (+profile builder)", accept },
    redirect: "follow",
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new SourceError(`HTTP ${res.status}`);
  const finalUrl = new URL(res.url);
  if (finalUrl.hostname !== url.hostname) await assertPublicHost(finalUrl);
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < 1_500_000) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.length;
  }
  await reader.cancel().catch(() => {});
  return new TextDecoder().decode(Buffer.concat(chunks));
}

function htmlToText(html: string) {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "";
  const description =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1] ??
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i)?.[1] ??
    "";
  const body = html
    .replace(/<(script|style|noscript|svg|nav|footer)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
  return [title && `Title: ${title}`, description && `Description: ${description}`, body]
    .filter(Boolean)
    .join("\n")
    .slice(0, 6000);
}

async function readGitHub(url: URL) {
  const [owner, repo] = url.pathname.split("/").filter(Boolean);
  if (!owner) return null;
  if (!repo) return `GitHub profile of user "${owner}": ${url.href}`;
  const cleanRepo = repo.replace(/\.git$/, "");
  for (const file of ["README.md", "readme.md", "README.MD", "Readme.md", "README"]) {
    try {
      const raw = await fetchText(
        new URL(`https://raw.githubusercontent.com/${owner}/${cleanRepo}/HEAD/${file}`),
        "text/plain",
      );
      if (raw.trim()) return `GitHub repository ${owner}/${cleanRepo} (${url.href})\nREADME:\n${raw.slice(0, 6000)}`;
    } catch {
      // try next README name
    }
  }
  return `GitHub repository ${owner}/${cleanRepo}: ${url.href} (README not available)`;
}

export async function prepareLink(raw: string): Promise<PreparedSource> {
  const url = normalizeUrl(raw);
  if (!url) throw new SourceError(`"${raw.slice(0, 80)}" is not a valid link.`);
  const label = `Link: ${url.href}`.slice(0, 160);
  let body: string;
  try {
    if (url.hostname === "github.com" || url.hostname === "www.github.com") {
      body = (await readGitHub(url)) ?? url.href;
    } else if (/linkedin\.com$/i.test(url.hostname)) {
      // LinkedIn blocks bots; keep the link so the AI can list it.
      body = `LinkedIn profile link: ${url.href}`;
    } else {
      const content = await fetchText(url);
      body = `URL: ${url.href}\n${/<html|<!doctype/i.test(content) ? htmlToText(content) : content.slice(0, 6000)}`;
    }
  } catch {
    body = `URL: ${url.href}\n(Could not fetch this page. Use the link itself, but do not guess what it contains.)`;
  }
  return { label, parts: [{ type: "text", text: wrap(label, body) }] };
}

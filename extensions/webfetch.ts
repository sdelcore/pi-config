// Adapted from OpenCode packages/core/src/tool/plugin/webfetch.ts and html-markdown.ts.
// Copyright (c) 2025 opencode. Licensed under the MIT License.
// https://github.com/anomalyco/opencode/blob/dev/LICENSE

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { convertHTMLToMarkdown } from "./webfetch-markdown.ts";


const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const DEFAULT_TIMEOUT_SECONDS = 30;
const MAX_TIMEOUT_SECONDS = 120;
const MAX_REDIRECTS = 10;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

type Format = "text" | "markdown" | "html";

const TEXTUAL_APPLICATION_MIMES = new Set(["application/json", "application/xml", "application/xhtml+xml", "application/javascript", "application/x-javascript", "application/ld+json", "application/manifest+json", "application/rss+xml", "application/atom+xml", "application/rtf", "application/x-sh", "application/sql", "application/graphql"]);

export function assertFetchUrl(url: URL): void {
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("URL must use http:// or https://");
  if (url.username || url.password) throw new Error("URL must not include credentials");
}

function acceptHeader(format: Format): string {
  if (format === "markdown") return "text/markdown;q=1.0, text/x-markdown;q=0.9, text/plain;q=0.8, text/html;q=0.7, */*;q=0.1";
  if (format === "text") return "text/plain;q=1.0, text/markdown;q=0.9, text/html;q=0.8, */*;q=0.1";
  return "text/html;q=1.0, application/xhtml+xml;q=0.9, text/plain;q=0.8, text/markdown;q=0.7, */*;q=0.1";
}

async function fetchFollowingRedirects(url: string, format: Format, signal: AbortSignal): Promise<Response> {
  let target = url;
  for (let redirects = 0; ; redirects++) {
    const response = await fetch(target, { signal, redirect: "manual", headers: { "User-Agent": "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OpenCode-User/1.0; +https://opencode.ai", Accept: acceptHeader(format), "Accept-Language": "en-US,en;q=0.9" } });
    const location = response.headers.get("location");
    if (!REDIRECT_STATUSES.has(response.status) || !location) {
      if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);
      return response;
    }
    if (redirects >= MAX_REDIRECTS) throw new Error(`Too many redirects (more than ${MAX_REDIRECTS})`);
    const next = new URL(location, target);
    assertFetchUrl(next);
    next.hash = "";
    target = next.href;
  }
}

async function collectBoundedBody(response: Response): Promise<Uint8Array> {
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_RESPONSE_BYTES) {
          await reader.cancel();
          throw new Error(`Response too large (exceeds ${MAX_RESPONSE_BYTES} byte limit)`);
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  return body;
}

export async function fetchWebContent(params: { url: string; format?: Format; timeout?: number }, signal?: AbortSignal) {
  const url = new URL(params.url.split("#", 1)[0]);
  assertFetchUrl(url);
  const format = params.format ?? "markdown";
  const timeout = params.timeout ?? DEFAULT_TIMEOUT_SECONDS;
  if (!Number.isFinite(timeout) || timeout <= 0 || timeout > MAX_TIMEOUT_SECONDS) throw new Error(`Timeout must be greater than 0 and at most ${MAX_TIMEOUT_SECONDS} seconds`);
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(() => controller.abort(new Error("Request timed out")), timeout * 1000);
  try {
    const response = await fetchFollowingRedirects(url.href, format, controller.signal);
    const contentType = response.headers.get("content-type") ?? "";
    const mime = contentType.split(";", 1)[0].trim().toLowerCase();
    if (mime.startsWith("image/") && mime !== "image/svg+xml" && mime !== "image/vnd.fastbidsheet") throw new Error(`Unsupported fetched image content type: ${mime}`);
    if (!mime.startsWith("text/") && !TEXTUAL_APPLICATION_MIMES.has(mime) && mime !== "image/svg+xml") throw new Error(`Unsupported fetched file content type: ${mime}`);
    return { contentType, output: convert(new TextDecoder().decode(await collectBoundedBody(response)), contentType, format) };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

export function extractTextFromHTML(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/\s+/g, " ").trim();
}

export function convert(content: string, contentType: string, format: Format): string {
  if (!contentType.toLowerCase().includes("text/html")) return content;
  if (format === "markdown") return convertHTMLToMarkdown(content);
  if (format === "text") return extractTextFromHTML(content);
  return content;
}

export default function (pi: ExtensionAPI): void {
  pi.registerTool({
    name: "webfetch",
    label: "Web Fetch",
    description: "Fetch content from an HTTP or HTTPS URL and return it as text, markdown, or HTML. Markdown is the default. This tool is read-only.",
    parameters: {
      type: "object",
      properties: {
        url: { type: "string", description: "The HTTP or HTTPS URL to fetch content from" },
        format: { type: "string", enum: ["text", "markdown", "html"], description: "Output format; defaults to markdown" },
        timeout: { type: "number", description: "Timeout in seconds (greater than 0, maximum 120)" },
      },
      required: ["url"],
      additionalProperties: false,
    },
    async execute(_toolCallId, params, signal) {
      try {
        const result = await fetchWebContent(params, signal);
        return { content: [{ type: "text", text: result.output }], details: result };
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        return { content: [{ type: "text", text: `Unable to fetch ${params.url}: ${reason}` }], isError: true };
      }
    },
  });
}

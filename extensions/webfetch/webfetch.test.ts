// Adapted to Pi's tool contract; run with node --experimental-strip-types --test extensions/webfetch/webfetch.test.ts.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import webfetch, { fetchWebContent } from "./index.ts";

let executeTool: ((...args: [string, { url: string; format?: "text" | "markdown" | "html"; timeout?: number }, AbortSignal | undefined]) => Promise<unknown>) | undefined;
webfetch({ registerTool(tool) { executeTool = tool.execute as typeof executeTool; } } as never);
const execute = (params: { url: string; format?: "text" | "markdown" | "html"; timeout?: number }) => executeTool!("test", params, undefined);
const originalFetch = globalThis.fetch;
function mockFetch(handler: (url: string, init?: RequestInit) => Promise<Response> | Response): void {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => handler(String(input), init)) as typeof fetch;
}
function response(body: string, type = "text/html; charset=utf-8", init?: ResponseInit): Response {
  return new Response(body, { headers: { "content-type": type, ...init?.headers }, ...init });
}
afterEach(() => { globalThis.fetch = originalFetch; });

test("converts HTML to markdown by default and returns its content type", async () => {
  mockFetch(() => response("<h1>Hello</h1><p>World</p>"));
  const result = await fetchWebContent({ url: "https://example.test/page" });
  assert.equal(result.contentType, "text/html; charset=utf-8");
  assert.match(result.output, /# Hello/);
  assert.match(result.output, /World/);
});

test("returns text and raw HTML formats", async () => {
  const html = "<p>Hello &amp; <strong>world</strong></p><script>secret</script>";
  mockFetch(() => response(html));
  assert.equal((await fetchWebContent({ url: "https://example.test", format: "text" })).output, "Hello & world");
  assert.equal((await fetchWebContent({ url: "https://example.test", format: "html" })).output, html);
});

test("reports invalid URLs, HTTP failures, and binary response types as tool errors", async () => {
  mockFetch(() => response("oops", "text/plain", { status: 500, statusText: "Server Error" }));
  for (const url of ["file:///etc/passwd", "https://user:secret@example.test"]) {
    const result = await execute({ url });
    assert.equal(result && typeof result === "object" && "isError" in result && result.isError, true);
  }
  assert.match(String((await execute({ url: "https://example.test" }) as { content: { text: string }[] }).content[0].text), /HTTP 500/);
  mockFetch(() => response("binary", "application/pdf"));
  assert.match(String((await execute({ url: "https://example.test" }) as { content: { text: string }[] }).content[0].text), /Unsupported fetched file/);
});

test("times out stalled requests and validates timeout bounds", async () => {
  mockFetch((_url, init) => new Promise((_resolve, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true })));
  await assert.rejects(fetchWebContent({ url: "https://example.test", timeout: 0.01 }), /aborted/);
  await assert.rejects(fetchWebContent({ url: "https://example.test", timeout: 121 }), /Timeout must/);
});

test("enforces the response size limit", async () => {
  mockFetch(() => new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(5 * 1024 * 1024));
      controller.enqueue(new Uint8Array(1));
      controller.close();
    },
  }), { headers: { "content-type": "text/plain" } }));
  await assert.rejects(fetchWebContent({ url: "https://example.test" }), /Response too large/);
});

test("follows bounded redirects, strips fragments, and rejects non-HTTP redirect targets", async () => {
  const seen: string[] = [];
  mockFetch((url, init) => {
    seen.push(url);
    assert.equal(init?.redirect, "manual");
    return seen.length === 1 ? new Response(null, { status: 302, headers: { location: "/next#fragment" } }) : response("ok", "text/plain");
  });
  assert.equal((await fetchWebContent({ url: "https://example.test/start#ignored", format: "text" })).output, "ok");
  assert.deepEqual(seen, ["https://example.test/start", "https://example.test/next"]);
  mockFetch(() => new Response(null, { status: 302, headers: { location: "file:///etc/passwd" } }));
  await assert.rejects(fetchWebContent({ url: "https://example.test" }), /http:\/\/ or https:\/\//);
  mockFetch(() => new Response(null, { status: 302, headers: { location: "/again" } }));
  await assert.rejects(fetchWebContent({ url: "https://example.test" }), /Too many redirects/);
});

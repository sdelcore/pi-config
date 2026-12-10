import assert from "node:assert/strict";
import { test } from "node:test";
import register, { searchWeb } from "./index.ts";

const instance = "https://search.example.com/instance/";

test("posts directly to SearXNG and limits context", async () => {
  const request: typeof fetch = async (url, init) => {
    assert.equal(String(url), "https://search.example.com/instance/search");
    assert.equal(init?.method, "POST");
    assert.equal(init?.redirect, "error");
    assert.equal(new Headers(init?.headers).get("authorization"), null);
    assert.deepEqual(Object.fromEntries(new URLSearchParams(String(init?.body))), { q: "Pi docs", format: "json" });
    return Response.json({ results: [
      { title: "Unsafe", url: "javascript:alert(1)" },
      { title: "Duplicate", url: "https://example.com/0" },
      ...Array.from({ length: 8 }, (_, i) => ({ title: "Result " + i, url: "https://example.com/" + i, content: "x".repeat(400) })),
    ] });
  };
  const result = await searchWeb(" Pi docs ", undefined, request, instance);
  assert.equal(result.split("\n\n").length, 5);
  assert.ok(result.includes("x".repeat(350)));
  assert.ok(!result.includes("x".repeat(351)));
  assert.ok(!result.includes("javascript:"));
  assert.ok(!result.includes("Result 5"));
});

test("validates before requesting and requires a configured endpoint", async () => {
  const noRequest = async () => { assert.fail("unexpected network request"); };
  await assert.rejects(searchWeb(" ", undefined, noRequest, instance), /single-line/);
  await assert.rejects(searchWeb("test", undefined, noRequest, ""), /PI_SEARXNG_URL/);
  await assert.rejects(searchWeb("test", undefined, noRequest, "http://search.example.com"), /must use HTTPS/);
  await assert.rejects(searchWeb("test", undefined, noRequest, "https://name:pass@search.example.com"), /without credentials/);
});

test("does not expose provider error bodies and handles malformed responses", async () => {
  await assert.rejects(searchWeb("test", undefined, async () => new Response("secret fixture", { status: 403 }), instance), { message: "SearXNG forbids this request. Check that JSON output is enabled and this runner can access the instance." });
  await assert.rejects(searchWeb("test", undefined, async () => Response.json({ junk: true }), instance), /unexpected response/);
  assert.equal(await searchWeb("test", undefined, async () => Response.json({ results: [] }), instance), "No web results found.");
});

test("honors cancellation and registers the Pi tool", async () => {
  const ctrl = new AbortController();
  const p = searchWeb("test", ctrl.signal, async (_url, init) => {
    const signal = init!.signal!;
    return new Promise<Response>((_resolve, reject) => {
      if (signal.aborted) reject(signal.reason);
      else signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
  }, instance);
  ctrl.abort();
  await assert.rejects(p, { name: "AbortError" });
  let name;
  register({ registerTool: (spec: { name: string }) => { name = spec.name; } } as Parameters<typeof register>[0]);
  assert.equal(name, "websearch");
});

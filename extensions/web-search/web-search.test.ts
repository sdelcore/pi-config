import assert from "node:assert/strict";
import { test } from "node:test";
import register, { searchWeb } from "./index.ts";

const key = async () => "fixture-key";

test("posts directly to the managed Exa route and limits context", async () => {
  const request: typeof fetch = async (url, init) => {
    assert.equal(url, "https://llm.sdelcore.com/v1/search/exa-search");
    assert.equal(init?.method, "POST");
    assert.equal(init?.redirect, "error");
    assert.equal(new Headers(init?.headers).get("authorization"), "Bearer fixture-key");
    assert.deepEqual(JSON.parse(String(init?.body)), { query: "Pi docs", max_results: 5 });
    return Response.json({ results: [
      { title: "Unsafe", url: "javascript:alert(1)" },
      { title: "Duplicate", url: "https://example.com/0" },
      ...Array.from({ length: 8 }, (_, i) => ({ title: "Result " + i, url: "https://example.com/" + i, snippet: "x".repeat(400) })),
    ] });
  };
  const result = await searchWeb(" Pi docs ", undefined, request, key);
  assert.equal(result.split("\n\n").length, 5);
  assert.ok(result.includes("x".repeat(350)));
  assert.ok(!result.includes("x".repeat(351)));
  assert.ok(!result.includes("javascript:"));
  assert.ok(!result.includes("Result 5"));
});

test("validates before requesting and requires a key", async () => {
  const noRequest = async () => { assert.fail("unexpected network request"); };
  await assert.rejects(searchWeb(" ", undefined, noRequest, key), /single-line/);
  await assert.rejects(searchWeb("test", undefined, noRequest, async () => ""), /needs the managed/);
});

test("does not expose provider error bodies and handles malformed responses", async () => {
  await assert.rejects(searchWeb("test", undefined, async () => new Response("secret fixture", { status: 403 }), key), { message: "LiteLLM rejected search. Check the key and its access to exa-search." });
  await assert.rejects(searchWeb("test", undefined, async () => Response.json({ junk: true }), key), /unexpected response/);
  assert.equal(await searchWeb("test", undefined, async () => Response.json({ results: [] }), key), "No web results found.");
});

test("honors cancellation and registers the Pi tool", async () => {
  const ctrl = new AbortController();
  const p = searchWeb("test", ctrl.signal, async (_url, init) => {
    const signal = init!.signal!;
    return new Promise<Response>((_resolve, reject) => {
      if (signal.aborted) reject(signal.reason);
      else signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    });
  }, key);
  ctrl.abort();
  await assert.rejects(p, { name: "AbortError" });
  let name;
  register({ registerTool: (spec: { name: string }) => { name = spec.name; } } as Parameters<typeof register>[0]);
  assert.equal(name, "web_search");
});

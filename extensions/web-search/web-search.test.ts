import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import webSearch, { searchWithOmp } from "./index.ts";

let dir: string;
const originalEnv = { ...process.env };
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "pi-omp-test-"));
  process.env.PATH = dir;
  delete process.env.PI_WEB_SEARCH_MODEL;
});
afterEach(async () => {
  process.env.PATH = originalEnv.PATH;
  if (originalEnv.PI_WEB_SEARCH_MODEL === undefined) delete process.env.PI_WEB_SEARCH_MODEL;
  else process.env.PI_WEB_SEARCH_MODEL = originalEnv.PI_WEB_SEARCH_MODEL;
  await rm(dir, { recursive: true, force: true });
});

async function fakeOmp(body: string): Promise<void> {
  await writeFile(join(dir, "omp"), "#!/bin/sh\n" + body, { mode: 0o700 });
}

test("registers web_search and sends the query as one literal argument", async () => {
  await fakeOmp("printf '\\033[32m%s\\033[0m\\n' \"$@\"\n");
  let registered: { name: string; execute: (...args: unknown[]) => Promise<unknown> } | undefined;
  webSearch({ registerTool(tool) { registered = tool; } } as never);
  assert.equal(registered?.name, "web_search");
  assert.deepEqual(await registered?.execute("test", { query: " Pi docs; echo not-a-command " }), {
    content: [{ type: "text", text: "q\n--limit\n5\nPi docs; echo not-a-command" }],
  });
});

test("uses a host-configured OMP search model without letting the query set flags", async () => {
  await fakeOmp("printf '%s\\n' \"$@\"\n");
  process.env.PI_WEB_SEARCH_MODEL = "web/duckduckgo";
  assert.equal(await searchWithOmp("Pi site:github.com"), "q\n--limit\n5\n--model\nweb/duckduckgo\nPi site:github.com");
  await assert.rejects(searchWithOmp("--help"), /Start with a search term/);
  await assert.rejects(searchWithOmp("   "), /single-line search query/);
});

test("reports missing OMP and hides child diagnostics", async () => {
  await assert.rejects(searchWithOmp("Pi"), /not available on PATH/);
  await fakeOmp("printf 'private diagnostic\\n' >&2; exit 1\n");
  await assert.rejects(searchWithOmp("Pi"), { message: "OMP search failed. Run omp q in your terminal to check your search provider and credentials." });
});

test("handles cancellation and rejects empty and oversized responses", async () => {
  const controller = new AbortController();
  controller.abort(new Error("search cancelled"));
  await assert.rejects(searchWithOmp("Pi", controller.signal), /search cancelled/);
  await fakeOmp("exit 0\n");
  await assert.rejects(searchWithOmp("Pi"), /no search output/);
  await fakeOmp("i=0; while [ \"$i\" -lt 1500 ]; do printf '%080d' 0; i=$((i+1)); done\n");
  await assert.rejects(searchWithOmp("Pi"), /output was too large/);
});

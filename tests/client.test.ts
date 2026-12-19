import test from "node:test";
import assert from "node:assert/strict";
import { Deploypia, createClient, DeploypiaApiError, uploadWithToken, url } from "../src/index.js";

const ID = "11111111-2222-3333-4444-555555555555";
const row = { id: ID, folder: "blog", key: "k", name: "a.png", content_type: "image/png", size: 3, width: 1, height: 1, created_at: "2026-12-19T00:00:00Z" };

type Call = { url: string; init: RequestInit };
function mock(status: number, body: unknown) {
  const calls: Call[] = [];
  const fetchFn = (async (u: string, init: RequestInit) => {
    calls.push({ url: u, init });
    return new Response(body === null ? null : JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

test("url builds transform links without a request", () => {
  assert.equal(url(ID), `https://www.deploypia.com/api/v1/storage/d/${ID}`);
  assert.equal(url(ID, { w: 400 }), `https://www.deploypia.com/api/v1/storage/d/${ID}?w=400`);
  assert.equal(url(ID, { w: 400, h: 300, fit: "cover", format: "webp" }, "https://x.test/api/v1/"), `https://x.test/api/v1/storage/d/${ID}?w=400&h=300&fit=cover&format=webp`);
});

test("errors carry the status and message", async () => {
  const m = mock(402, { error: "Save a card to start using Storage" });
  const d = new Deploypia({ apiKey: "k", fetch: m.fetchFn });
  await assert.rejects(d.storage.upload(new Uint8Array([1])), (e: unknown) => e instanceof DeploypiaApiError && e.status === 402 && /card/.test(e.message) && (e.body as { error: string }).error === e.message);
});

test("createClient is the same as new Deploypia", async () => {
  const m = mock(200, { items: [], total: 0, limit: 50, offset: 0 });
  const c = createClient({ apiKey: "k", baseUrl: "https://x.test/api/v1", fetch: m.fetchFn });
  await c.storage.list();
  assert.equal(m.calls[0].url, "https://x.test/api/v1/storage/files");
});

test("live smoke test", { skip: !process.env.DEPLOYPIA_TEST_KEY }, async () => {
  const d = new Deploypia({ apiKey: process.env.DEPLOYPIA_TEST_KEY! });
  const r = await d.storage.list({ limit: 1 });
  assert.ok(Array.isArray(r.items));
});

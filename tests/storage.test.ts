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

test("upload sends the key, folder and name and returns id, url, size, type", async () => {
  const { calls, fetchFn } = mock(201, row);
  const d = new Deploypia({ apiKey: "spt_key", fetch: fetchFn });
  const f = await d.storage.upload(new Uint8Array([1, 2, 3]), { folder: "blog", name: "a.png" });
  assert.equal(f.id, ID);
  assert.equal(f.size, 3);
  assert.equal(f.type, "image/png");
  assert.ok(f.url.endsWith(`/storage/d/${ID}`));
  assert.equal(calls[0].url, "https://www.deploypia.com/api/v1/storage/files");
  assert.equal((calls[0].init.headers as Record<string, string>).Authorization, "Bearer spt_key");
  const body = calls[0].init.body as FormData;
  assert.equal(body.get("folder"), "blog");
  assert.equal(body.get("name"), "a.png");
  assert.ok(body.get("file") instanceof Blob);
});

test("list, move and delete use the right routes", async () => {
  let m = mock(200, { items: [row], total: 1, limit: 50, offset: 0 });
  let d = new Deploypia({ apiKey: "k", fetch: m.fetchFn });
  const r = await d.storage.list({ folder: "blog" });
  assert.equal(r.items[0].id, ID);
  assert.equal(m.calls[0].url, "https://www.deploypia.com/api/v1/storage/files?folder=blog");
  m = mock(200, { ...row, folder: "news" });
  d = new Deploypia({ apiKey: "k", fetch: m.fetchFn });
  assert.equal((await d.storage.move(ID, "news")).folder, "news");
  assert.equal(m.calls[0].init.method, "PATCH");
  assert.equal(m.calls[0].init.body, JSON.stringify({ folder: "news" }));
  m = mock(204, null);
  d = new Deploypia({ apiKey: "k", fetch: m.fetchFn });
  await d.storage.delete(ID);
  assert.equal(m.calls[0].init.method, "DELETE");
});

test("signed upload: the server makes a token, the browser uploads with it and no key", async () => {
  const server = mock(201, { token: "spu_abc", folder: "avatars", max_bytes: 1000, uses: 1, expires_at: "2026-12-19T00:10:00Z" });
  const d = new Deploypia({ apiKey: "spt_testkey", fetch: server.fetchFn });
  const t = await d.storage.createUploadToken({ folder: "avatars", maxBytes: 1000, ttlSeconds: 300 });
  assert.equal(t.token, "spu_abc");
  assert.equal(server.calls[0].url, "https://www.deploypia.com/api/v1/storage/upload-tokens");
  assert.deepEqual(JSON.parse(server.calls[0].init.body as string), { folder: "avatars", max_bytes: 1000, ttl_seconds: 300 });

  const browser = mock(201, row);
  const f = await uploadWithToken(t.token, new Blob([new Uint8Array([1, 2, 3])]), { name: "a.png", fetch: browser.fetchFn });
  assert.equal(f.id, ID);
  assert.equal(browser.calls[0].url, "https://www.deploypia.com/api/v1/storage/signed-upload");
  const auth = (browser.calls[0].init.headers as Record<string, string>).Authorization;
  assert.equal(auth, "Bearer spu_abc");
  assert.ok(!JSON.stringify(browser.calls[0]).includes("spt_testkey"));
});

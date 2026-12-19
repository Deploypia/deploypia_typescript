import { describe, form, parse, toFile, trimBase, DEFAULT_BASE_URL, type FetchLike, type FileLike, type ListResult, type StoredFile, type TokenOptions, type UploadOptions, type UploadToken } from "./shared.js";

export class Storage {
  constructor(private readonly c: { key: string; base: string; fetch: FetchLike }) {}

  private call(path: string, init: RequestInit = {}): Promise<Response> {
    const headers = { ...(init.headers as Record<string, string>), Authorization: `Bearer ${this.c.key}` };
    return this.c.fetch(`${this.c.base}${path}`, { ...init, headers });
  }

  async upload(data: FileLike, options: UploadOptions = {}): Promise<StoredFile> {
    const { blob, name } = toFile(data, options.name);
    const raw = await parse(await this.call("/storage/files", { method: "POST", body: form(blob, name, options, true) }));
    return describe(raw, this.c.base);
  }

  async list(options: { folder?: string; q?: string; kind?: "image" | "video" | "raw"; sort?: "newest" | "oldest" | "name" | "size"; limit?: number; offset?: number } = {}): Promise<ListResult> {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(options)) if (v !== undefined && v !== "") q.set(k, String(v));
    const raw = await parse(await this.call(`/storage/files${q.toString() ? `?${q}` : ""}`));
    return { items: raw.items.map((r: any) => describe(r, this.c.base)), total: raw.total, limit: raw.limit, offset: raw.offset };
  }

  async get(id: string): Promise<StoredFile> {
    return describe(await parse(await this.call(`/storage/files/${encodeURIComponent(id)}`)), this.c.base);
  }

  async delete(id: string): Promise<void> {
    await parse(await this.call(`/storage/files/${encodeURIComponent(id)}`, { method: "DELETE" }));
  }

  /** Moves a file to another folder; its link does not change. */
  async move(id: string, folder: string): Promise<StoredFile> {
    const raw = await parse(
      await this.call(`/storage/files/${encodeURIComponent(id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ folder }) }),
    );
    return describe(raw, this.c.base);
  }

  /**
   * Makes a short-lived token for one browser upload. Call it on your server and hand only the token to the
   * browser, so the API key never leaves the server.
   */
  async createUploadToken(options: TokenOptions = {}): Promise<UploadToken> {
    const raw = await parse(
      await this.call("/storage/upload-tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folder: options.folder, max_bytes: options.maxBytes, ttl_seconds: options.ttlSeconds, uses: options.uses }),
      }),
    );
    return { token: raw.token, folder: raw.folder, maxBytes: raw.max_bytes, uses: raw.uses, expiresAt: raw.expires_at };
  }
}

/** For the browser: uploads one file with a token a server made, so no API key is needed here. */
export async function uploadWithToken(
  token: string,
  data: FileLike,
  options: UploadOptions & { baseUrl?: string; fetch?: FetchLike } = {},
): Promise<StoredFile> {
  const base = trimBase(options.baseUrl ?? DEFAULT_BASE_URL);
  const { blob, name } = toFile(data, options.name);
  const doFetch = options.fetch ?? ((...a: Parameters<FetchLike>) => fetch(...a));
  const res = await doFetch(`${base}/storage/signed-upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form(blob, name, options, true),
  });
  return describe(await parse(res), base);
}

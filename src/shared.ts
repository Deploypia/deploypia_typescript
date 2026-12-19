/** Types, the error and the helpers every part shares. */

export const DEFAULT_BASE_URL = "https://www.deploypia.com/api/v1";

export type Fit = "contain" | "scale-down" | "cover" | "fill";
export type ImageFormat = "jpeg" | "png" | "webp";

export interface UrlOptions {
  w?: number;
  h?: number;
  fit?: Fit;
  format?: ImageFormat;
}

export interface StoredFile {
  id: string;
  url: string;
  size: number;
  type: string;
  name: string;
  folder: string;
  width: number | null;
  height: number | null;
  createdAt: string;
}

export interface ListResult {
  items: StoredFile[];
  total: number;
  limit: number;
  offset: number;
}

export interface UploadOptions {
  folder?: string;
  name?: string;
  /** Confirms the Storage content rules; the first upload of an account needs it. */
  acceptRules?: boolean;
}

export interface UploadToken {
  token: string;
  folder: string;
  maxBytes: number | null;
  uses: number;
  expiresAt: string;
}

export interface TokenOptions {
  folder?: string;
  maxBytes?: number;
  ttlSeconds?: number;
  uses?: number;
}

/** Every non-success answer throws this, with the HTTP status and the raw response body. */
export class DeploypiaApiError extends Error {
  constructor(message: string, readonly status: number, readonly body: unknown = null) {
    super(message);
    this.name = "DeploypiaApiError";
  }
  /** The server's `detail` field, when it sent one. */
  get detail(): unknown {
    return this.body && typeof this.body === "object" ? (this.body as { detail?: unknown }).detail : undefined;
  }
}

export type FileLike = Blob | ArrayBuffer | Uint8Array;
export type FetchLike = typeof fetch;

export function trimBase(base: string): string {
  return base.replace(/\/+$/, "");
}

/** Builds a picture link. No network call: the server resizes when the link is opened. */
export function url(id: string, options: UrlOptions = {}, baseUrl: string = DEFAULT_BASE_URL): string {
  const q = new URLSearchParams();
  if (options.w) q.set("w", String(Math.round(options.w)));
  if (options.h) q.set("h", String(Math.round(options.h)));
  if (options.fit) q.set("fit", options.fit);
  if (options.format) q.set("format", options.format);
  const qs = q.toString();
  return `${trimBase(baseUrl)}/storage/d/${encodeURIComponent(id)}${qs ? `?${qs}` : ""}`;
}

export function toFile(data: FileLike, name: string | undefined): { blob: Blob; name: string } {
  const blob = data instanceof Blob ? data : new Blob([data as BlobPart]);
  const fromFile = typeof File !== "undefined" && data instanceof File ? data.name : undefined;
  return { blob, name: name ?? fromFile ?? "file" };
}

export function describe(raw: any, baseUrl: string): StoredFile {
  return {
    id: raw.id,
    url: url(raw.id, {}, baseUrl),
    size: raw.size,
    type: raw.content_type,
    name: raw.name,
    folder: raw.folder,
    width: raw.width ?? null,
    height: raw.height ?? null,
    createdAt: raw.created_at,
  };
}

export async function parse(res: Response): Promise<any> {
  const text = await res.text();
  let body: any = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!res.ok) {
    throw new DeploypiaApiError((body && body.error) || `Request failed with ${res.status}`, res.status, body);
  }
  return body;
}

export function form(blob: Blob, name: string, options: UploadOptions, folderAllowed: boolean): FormData {
  const f = new FormData();
  if (folderAllowed && options.folder) f.append("folder", options.folder);
  if (options.acceptRules) f.append("accept_rules", "1");
  f.append("name", name);
  f.append("file", blob, name);
  return f;
}


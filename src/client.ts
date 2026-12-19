import { DEFAULT_BASE_URL, trimBase, url, type FetchLike, type UrlOptions } from "./shared.js";
import { Storage } from "./storage.js";

export interface DeploypiaConfig {
  apiKey: string;
  baseUrl?: string;
  fetch?: FetchLike;
}

/** For the server side. Keep the key in an environment variable, never in browser code. */
export class Deploypia {
  readonly storage: Storage;
  private readonly base: string;

  constructor(config: DeploypiaConfig) {
    if (!config || !config.apiKey) throw new Error("Deploypia needs an apiKey");
    this.base = trimBase(config.baseUrl ?? DEFAULT_BASE_URL);
    this.storage = new Storage({ key: config.apiKey, base: this.base, fetch: config.fetch ?? ((...a) => fetch(...a)) });
  }

  url(id: string, options: UrlOptions = {}): string {
    return url(id, options, this.base);
  }
}

/** Creates a client in the same style as the other SDKs. Use it on a server; the key stays there. */
export function createClient(config: DeploypiaConfig): Deploypia {
  return new Deploypia(config);
}

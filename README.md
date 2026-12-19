# Deploypia TypeScript SDK

A TypeScript client for Deploypia Storage, with React parts. It works in Node 18 or later and in browsers, with no dependencies.

## API Documentation

For the underlying REST API, endpoints and authentication, see the official documentation:

- Examples: https://docs.deploypia.com/storage/api-examples/
- Storage API: https://docs.deploypia.com/storage/overview/

## Features

- File Management: Upload, list, read, move and delete files in folders.
- Picture Links: Build resized links with width, height, fit and format, with no network call.
- Signed Browser Uploads: The server makes a short-lived upload token, so the API key never reaches a browser.
- React Parts: `DeploypiaImage` and `UploadButton`, unstyled and open to `className`.
- Typed Client API: Typed request and response contracts.
- Error Handling: Non-success responses throw `DeploypiaApiError` with the HTTP status and the raw response body.

## API Key

Make an API key in the Deploypia dashboard under Settings, Account keys. It needs developer mode, which asks for a saved card.

## Installation

```bash
npm install deploypia
```

## Quick Start

### Initialize the Client

```ts
import { createClient } from "deploypia";

const client = createClient({
	apiKey: process.env.DEPLOYPIA_KEY!,
	baseUrl: "https://www.deploypia.com/api/v1",
});
```

`baseUrl` is optional and defaults to the address above.

### Upload a File

```ts
import { readFile } from "node:fs/promises";

const file = await client.storage.upload(await readFile("./cover.png"), { folder: "blog", name: "cover.png" });

console.log(file.id, file.url, file.size, file.type);
```

### List, Move and Delete

```ts
const { items, total } = await client.storage.list({ folder: "blog", limit: 20 });
await client.storage.move(items[0].id, "archive");
await client.storage.delete(items[0].id);
```

### Build a Picture Link

```ts
import { url } from "deploypia";

url(file.id, { w: 400, h: 300, fit: "cover", format: "webp" });
```

The link is built locally. The server resizes the picture when the link is opened.

### Upload From the Browser

On your server, make a short-lived token. In the browser, upload with it.

```ts
// server
const { token } = await client.storage.createUploadToken({ folder: "avatars", maxBytes: 5_000_000, ttlSeconds: 300 });

// browser
import { uploadWithToken } from "deploypia";
const uploaded = await uploadWithToken(token, input.files[0]);
```

### Show an Image in React

```tsx
import { DeploypiaImage, UploadButton } from "deploypia/react";

<DeploypiaImage id={file.id} w={400} h={300} alt="Cover" className="cover" />

<UploadButton
	folder="avatars"
	getToken={async () => (await (await fetch("/api/upload-token", { method: "POST" })).json()).token}
	onUploaded={(f) => console.log(f.id)}
/>
```

## Error Handling

```ts
import { DeploypiaApiError } from "deploypia";

try {
	await client.storage.upload(bytes);
} catch (error) {
	if (error instanceof DeploypiaApiError) {
		console.error(error.status, error.message, error.body);
	}
}
```

`402` means no saved card, `428` means the Storage rules are not confirmed, and `413` means the file or the account is over its limit.

## Tests

```bash
npm install
npm test
```

Set `DEPLOYPIA_TEST_KEY` to also run one live smoke test.

## License

MIT

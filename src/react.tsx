import { useRef, useState, type ChangeEvent, type DragEvent, type ImgHTMLAttributes, type ReactNode } from "react";
import { DEFAULT_BASE_URL, uploadWithToken, url, type Fit, type StoredFile } from "./index.js";

export interface DeploypiaImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "width" | "height" | "alt"> {
  id: string;
  /** Display width in CSS pixels. */
  w: number;
  /** Display height in CSS pixels. */
  h?: number;
  alt: string;
  fit?: Fit;
  format?: "jpeg" | "png" | "webp";
  baseUrl?: string;
}

/** A picture at the size shown, with 1x and 2x sources and fixed width and height so the page does not jump. */
export function DeploypiaImage({ id, w, h, alt, fit, format, baseUrl = DEFAULT_BASE_URL, loading = "lazy", ...rest }: DeploypiaImageProps) {
  const at = (scale: number) => url(id, { w: w * scale, h: h ? h * scale : undefined, fit: fit ?? (h ? "cover" : undefined), format }, baseUrl);
  return <img {...rest} src={at(1)} srcSet={`${at(1)} 1x, ${at(2)} 2x`} width={w} height={h} alt={alt} loading={loading} decoding="async" />;
}

export interface UploadButtonProps {
  /** Asks your server for a fresh upload token; the API key stays there. */
  getToken: () => Promise<string>;
  onUploaded: (file: StoredFile) => void;
  onError?: (error: Error) => void;
  folder?: string;
  accept?: string;
  /** Checked in the browser before anything is sent. Default 10 MB. */
  maxBytes?: number;
  baseUrl?: string;
  className?: string;
  children?: ReactNode;
}

/** A button and drop zone in one. Unstyled: pass className. */
export function UploadButton({ getToken, onUploaded, onError, folder, accept = "image/*", maxBytes = 10 * 1024 * 1024, baseUrl, className, children }: UploadButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function send(files: FileList | File[]) {
    for (const file of Array.from(files)) {
      try {
        if (file.size > maxBytes) throw new Error(`${file.name} is larger than ${Math.round(maxBytes / 1024 / 1024)} MB`);
        setBusy(true);
        const token = await getToken();
        onUploaded(await uploadWithToken(token, file, { folder, baseUrl }));
      } catch (e) {
        onError?.(e instanceof Error ? e : new Error(String(e)));
      } finally {
        setBusy(false);
      }
    }
  }

  return (
    <div
      className={className}
      onDragOver={(e: DragEvent) => e.preventDefault()}
      onDrop={(e: DragEvent) => {
        e.preventDefault();
        void send(e.dataTransfer.files);
      }}
    >
      <input
        ref={input}
        type="file"
        accept={accept}
        multiple
        hidden
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          if (e.target.files) void send(e.target.files);
          e.target.value = "";
        }}
      />
      <button type="button" disabled={busy} onClick={() => input.current?.click()}>
        {children ?? (busy ? "Uploading" : "Upload a file")}
      </button>
    </div>
  );
}

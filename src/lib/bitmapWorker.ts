/// <reference lib="webworker" />

/**
 * Off-main-thread image pipeline: download -> JPEG decode -> exact-size resample.
 * The main thread only ever receives finished bitmaps, so it never blocks on a decode.
 */
export interface BitmapWorkerRequest {
  id: number;
  url: string;
  /** Keep the compressed bytes in memory so later decodes need no network or disk */
  retain: boolean;
  /** Omit to only warm the bytes */
  decode?: {
    /** Target device pixels (cover fit). 0 = natural size */
    width: number;
    height: number;
  };
}

export interface BitmapWorkerResponse {
  id: number;
  bitmap?: ImageBitmap;
  error?: string;
}

const scope = self as unknown as DedicatedWorkerGlobalScope;
const retained = new Map<string, Promise<Blob>>();

async function download(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  const blob = await response.blob();
  // Dev servers answer missing files with index.html and a 200
  if (blob.type && !blob.type.startsWith('image/')) throw new Error(`not an image: ${url}`);
  return blob;
}

function getBlob(url: string, retain: boolean): Promise<Blob> {
  const existing = retained.get(url);
  if (existing) return existing;
  const pending = download(url);
  if (retain) {
    retained.set(url, pending);
    pending.catch(() => retained.delete(url));
  }
  return pending;
}

async function decode(blob: Blob, width: number, height: number): Promise<ImageBitmap> {
  const full = await createImageBitmap(blob);
  if (!width || !height) return full;

  // Centered cover crop, matching CSS object-fit: cover
  const scale = Math.max(width / full.width, height / full.height);
  if (scale >= 1) return full;
  const sw = Math.min(full.width, width / scale);
  const sh = Math.min(full.height, height / scale);
  const resized = await createImageBitmap(
    full,
    Math.round((full.width - sw) / 2),
    Math.round((full.height - sh) / 2),
    Math.round(sw),
    Math.round(sh),
    { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' }
  );
  full.close();
  return resized;
}

scope.onmessage = async (event: MessageEvent<BitmapWorkerRequest>) => {
  const { id, url, retain, decode: target } = event.data;
  try {
    const blob = await getBlob(url, retain);
    if (!target) {
      scope.postMessage({ id } satisfies BitmapWorkerResponse);
      return;
    }
    const bitmap = await decode(blob, target.width, target.height);
    scope.postMessage({ id, bitmap } satisfies BitmapWorkerResponse, [bitmap]);
  } catch (error) {
    scope.postMessage({ id, error: String(error) } satisfies BitmapWorkerResponse);
  }
};

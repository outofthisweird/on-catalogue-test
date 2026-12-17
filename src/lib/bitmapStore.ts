import type { BitmapWorkerRequest, BitmapWorkerResponse } from './bitmapWorker';

/**
 * Cache of ready-to-show photos, shared by every view (folder deck, presentation, pinch-zoom, lightbox).
 *
 * Photos are decoded in a worker, ahead of time, and painted once onto a canvas of the exact device-pixel
 * size a view needs. Showing a photo then only moves that finished canvas into place: no decode,
 * no resample and no texture upload happens while something is animating.
 */
export interface BitmapSpec {
  src: string;
  /** Target device pixels (cover fit). 0 x 0 = natural size of the master image */
  width: number;
  height: number;
}

export type Drawable = ImageBitmap | HTMLImageElement | HTMLCanvasElement;

interface Entry {
  spec: BitmapSpec;
  drawable: Drawable;
  bytes: number;
  /** Element currently showing this canvas; entries in use are never evicted */
  host: HTMLElement | null;
}

/** Part of an image, as fractions 0..1 */
export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Width of the files produced by scripts/build-display-images.mjs */
const DISPLAY_TIER_WIDTH = 2880;
// iOS Safari caps the total canvas memory of a page at 384MB
const MEMORY_BUDGET_BYTES = 288 * 1024 * 1024;

// Map iteration order doubles as LRU order (oldest first)
const entries = new Map<string, Entry>();
const inFlight = new Map<string, Promise<Drawable>>();
let usedBytes = 0;

const keyOf = (spec: BitmapSpec) => `${spec.src}@${spec.width}x${spec.height}`;

export const drawableWidth = (d: Drawable) => ('naturalWidth' in d ? d.naturalWidth : d.width);
export const drawableHeight = (d: Drawable) => ('naturalHeight' in d ? d.naturalHeight : d.height);

export const devicePixels = (cssPx: number) =>
  Math.max(1, Math.round(cssPx * Math.min(window.devicePixelRatio || 1, 3)));

/** Spread masters have a lighter display-size sibling; cutouts and QR codes are used as they are */
function displayTierUrl(src: string): string | null {
  const match = /^(.*\/assets\/)([^/]+\/[^/]+\.jpe?g)$/i.exec(src);
  if (!match || /^(cutouts|qr|folders|display)\//.test(match[2])) return null;
  return `${match[1]}display/${match[2]}`;
}

// ---------------------------------------------------------------------------
// Worker bridge
// ---------------------------------------------------------------------------

let worker: Worker | null = null;
let nextRequestId = 1;
const pendingReplies = new Map<
  number,
  { resolve: (bitmap: ImageBitmap | undefined) => void; reject: (error: Error) => void }
>();

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./bitmapWorker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (event: MessageEvent<BitmapWorkerResponse>) => {
    const { id, bitmap, error } = event.data;
    const reply = pendingReplies.get(id);
    pendingReplies.delete(id);
    if (error) reply?.reject(new Error(error));
    else reply?.resolve(bitmap);
  };
  worker.onerror = () => {
    pendingReplies.forEach((reply) => reply.reject(new Error('bitmap worker failed')));
    pendingReplies.clear();
  };
  return worker;
}

function askWorker(request: Omit<BitmapWorkerRequest, 'id'>): Promise<ImageBitmap | undefined> {
  return new Promise((resolve, reject) => {
    const id = nextRequestId++;
    pendingReplies.set(id, { resolve, reject });
    try {
      getWorker().postMessage({
        ...request,
        id,
        url: new URL(request.url, window.location.href).href,
      } satisfies BitmapWorkerRequest);
    } catch (error) {
      pendingReplies.delete(id);
      reject(error as Error);
    }
  });
}

/** Path for SVG sheets and browsers without worker-side createImageBitmap */
async function loadWithImageElement(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  await img.decode();
  return img;
}

async function decodeSpec({ src, width, height }: BitmapSpec): Promise<Drawable> {
  if (/\.svg$/i.test(src)) return loadWithImageElement(src);

  const isNatural = !width || !height;
  const light = !isNatural && width <= DISPLAY_TIER_WIDTH ? displayTierUrl(src) : null;
  if (light) {
    try {
      const bitmap = await askWorker({ url: light, retain: true, decode: { width, height } });
      if (bitmap) return bitmap;
    } catch {
      // Display image missing: fall through to the master
    }
  }
  try {
    const bitmap = await askWorker({ url: src, retain: false, decode: { width, height } });
    if (bitmap) return bitmap;
  } catch {
    // Fall through to the main-thread loader
  }
  return loadWithImageElement(src);
}

// ---------------------------------------------------------------------------
// Painting
// ---------------------------------------------------------------------------

/** PNG/WebP sources may carry transparency (the crate's soft-edged blur copies); JPEGs never do */
export const isTransparentSrc = (src: string) => /\.(png|webp)$/i.test(src);

export function createCanvas(width: number, height: number, transparent = false): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  if (transparent) canvas.dataset.alpha = '1';
  canvas.width = width;
  canvas.height = height;
  canvas.className = 'absolute inset-0 w-full h-full block pointer-events-none select-none';
  return canvas;
}

/** Draws `source` (or a region of it) over the whole canvas, like object-fit: cover */
export function paintCover(
  canvas: HTMLCanvasElement,
  source: Drawable | null,
  region: Region = { x: 0, y: 0, width: 1, height: 1 }
) {
  const transparent = canvas.dataset.alpha === '1';
  const ctx = canvas.getContext('2d', { alpha: transparent });
  if (!ctx) return;
  if (transparent) ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!source) {
    if (transparent) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return;
  }
  const regionW = drawableWidth(source) * region.width;
  const regionH = drawableHeight(source) * region.height;
  const scale = Math.max(canvas.width / regionW, canvas.height / regionH);
  const sw = canvas.width / scale;
  const sh = canvas.height / scale;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    source,
    drawableWidth(source) * region.x + (regionW - sw) / 2,
    drawableHeight(source) * region.y + (regionH - sh) / 2,
    sw,
    sh,
    0,
    0,
    canvas.width,
    canvas.height
  );
}

function release(drawable: Drawable) {
  if ('close' in drawable) drawable.close();
  else if (drawable instanceof HTMLCanvasElement) drawable.width = drawable.height = 0;
}

async function prepare(spec: BitmapSpec): Promise<Drawable> {
  const decoded = await decodeSpec(spec);
  if (!spec.width || !spec.height) return decoded;
  const canvas = createCanvas(spec.width, spec.height, isTransparentSrc(spec.src));
  paintCover(canvas, decoded);
  release(decoded);
  return canvas;
}

// ---------------------------------------------------------------------------
// Cache
// ---------------------------------------------------------------------------

function remember(key: string, spec: BitmapSpec, drawable: Drawable) {
  const bytes = drawableWidth(drawable) * drawableHeight(drawable) * 4;
  entries.set(key, { spec, drawable, bytes, host: null });
  usedBytes += bytes;

  for (const [oldKey, old] of entries) {
    if (usedBytes <= MEMORY_BUDGET_BYTES) break;
    if (oldKey === key || old.host) continue;
    forget(oldKey, old);
  }
}

function forget(key: string, entry: Entry) {
  entries.delete(key);
  usedBytes -= entry.bytes;
  release(entry.drawable);
}

/** Exact-size bitmap if it is already decoded */
export function peekBitmap(spec: BitmapSpec): Drawable | null {
  const key = keyOf(spec);
  const entry = entries.get(key);
  if (!entry) return null;
  entries.delete(key);
  entries.set(key, entry);
  return entry.drawable;
}

/** Largest decoded bitmap of this image at any size, for an instant first frame */
export function peekAnySize(src: string): Drawable | null {
  let best: Drawable | null = null;
  for (const entry of entries.values()) {
    if (entry.spec.src !== src) continue;
    if (!best || drawableWidth(entry.drawable) > drawableWidth(best)) best = entry.drawable;
  }
  return best;
}

/** Decode now, ahead of any queued prefetch */
export function loadBitmap(spec: BitmapSpec): Promise<Drawable> {
  const ready = peekBitmap(spec);
  if (ready) return Promise.resolve(ready);

  const key = keyOf(spec);
  const running = inFlight.get(key);
  if (running) return running;

  const promise = prepare(spec)
    .then((drawable) => {
      remember(key, spec, drawable);
      return drawable;
    })
    .finally(() => {
      inFlight.delete(key);
      pumpPrefetch();
    });
  inFlight.set(key, promise);
  return promise;
}

/** Move the finished canvas into `host`. Returns false if it is not ready yet */
export function showIn(host: HTMLElement, spec: BitmapSpec): boolean {
  const ready = peekBitmap(spec);
  const entry = entries.get(keyOf(spec));
  if (!ready || !entry) return false;
  if (ready instanceof HTMLCanvasElement && !entry.host) {
    entry.host = host;
    host.replaceChildren(ready);
  } else {
    // Same photo is already on screen somewhere else (e.g. still flying to the back of the deck)
    const copy = createCanvas(spec.width, spec.height, isTransparentSrc(spec.src));
    paintCover(copy, ready);
    host.replaceChildren(copy);
  }
  return true;
}

/** Give canvases shown in `host` back to the cache */
export function clearHost(host: HTMLElement) {
  for (const entry of entries.values()) {
    if (entry.host === host) entry.host = null;
  }
  host.replaceChildren();
}

// iOS may drop canvas contents while the app is in the background: repaint what is visible in place
// and rebuild the rest
const STALE_AFTER_HIDDEN_MS = 5000;
let hiddenSince = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') {
    hiddenSince = performance.now();
    return;
  }
  if (performance.now() - hiddenSince < STALE_AFTER_HIDDEN_MS) return;
  for (const [key, entry] of [...entries]) {
    const { drawable, host, spec } = entry;
    if (!(drawable instanceof HTMLCanvasElement)) continue;
    if (!host) {
      forget(key, entry);
      continue;
    }
    decodeSpec(spec).then(
      (decoded) => {
        if (entries.get(key) === entry) paintCover(drawable, decoded);
        release(decoded);
      },
      () => {}
    );
  }
  setPrefetchWindow(prefetchWindow);
});

// ---------------------------------------------------------------------------
// Prefetch
// ---------------------------------------------------------------------------

let prefetchWindow: BitmapSpec[] = [];
let prefetchQueue: BitmapSpec[] = [];
let quietUntil = 0;
let quietTimer = 0;

function pumpPrefetch() {
  if (inFlight.size > 0) return;
  const wait = quietUntil - performance.now();
  if (wait > 0) {
    window.clearTimeout(quietTimer);
    quietTimer = window.setTimeout(pumpPrefetch, wait);
    return;
  }
  while (prefetchQueue.length > 0) {
    const spec = prefetchQueue.shift()!;
    if (entries.has(keyOf(spec))) continue;
    loadBitmap(spec).catch(() => {});
    return;
  }
}

/**
 * Pause prefetching while something is moving. WebKit composites and decodes in the same GPU process,
 * so even worker-side decodes make animations stutter if they overlap.
 */
export function holdPrefetch(ms: number) {
  quietUntil = Math.max(quietUntil, performance.now() + ms);
}

/** Replace the set of bitmaps worth having ready, most important first */
export function setPrefetchWindow(specs: BitmapSpec[]) {
  prefetchWindow = specs;
  // Never prefetch more than fits comfortably, otherwise late items would evict important ones
  let bytes = 0;
  const affordable = specs.filter((spec) => {
    bytes += spec.width * spec.height * 4;
    return bytes <= MEMORY_BUDGET_BYTES * 0.9;
  });
  // Touch what is already decoded (least important first) so eviction hits images outside the window
  [...affordable].reverse().forEach(peekBitmap);
  prefetchQueue = affordable;
  pumpPrefetch();
}

/** Download display-size bytes one by one so every later page decodes from memory */
export async function warmDisplayBytes(srcs: string[]): Promise<void> {
  for (const src of srcs) {
    const url = displayTierUrl(src);
    if (url) await askWorker({ url, retain: true }).catch(() => {});
  }
}

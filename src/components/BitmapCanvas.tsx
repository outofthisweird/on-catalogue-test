import React, { useLayoutEffect, useRef } from 'react';
import {
  clearHost,
  createCanvas,
  devicePixels,
  isTransparentSrc,
  loadBitmap,
  paintCover,
  peekAnySize,
  showIn,
  type Region,
} from '../lib/bitmapStore';

interface BitmapCanvasProps {
  src: string;
  /** CSS size of the box */
  width: number;
  height: number;
  /** Region of another, already visible image to show until `src` is decoded */
  placeholder?: Region & { src: string };
}

/** Let resizes and page transitions finish before sharpening an already visible photo */
const UPGRADE_DELAY_MS = 320;

/**
 * <img> replacement that shows a finished canvas before the first frame,
 * so mounting a photo never waits for (or janks on) an image decode.
 */
export const BitmapCanvas: React.FC<BitmapCanvasProps> = React.memo(
  ({ src, width, height, placeholder }) => {
    const hostRef = useRef<HTMLDivElement>(null);
    const placeholderRef = useRef(placeholder);
    placeholderRef.current = placeholder;

    useLayoutEffect(() => {
      const host = hostRef.current;
      if (!host) return;
      const spec = { src, width: devicePixels(width), height: devicePixels(height) };
      let cancelled = false;
      let timer = 0;

      if (!showIn(host, spec)) {
        const standIn = createCanvas(spec.width, spec.height, isTransparentSrc(src));
        const region = placeholderRef.current;
        const anySize = peekAnySize(src);
        if (anySize) paintCover(standIn, anySize);
        else if (region) paintCover(standIn, peekAnySize(region.src), region);
        else paintCover(standIn, null);
        host.replaceChildren(standIn);

        timer = window.setTimeout(
          () => {
            loadBitmap(spec).then(
              () => {
                if (!cancelled) showIn(host, spec);
              },
              () => {}
            );
          },
          anySize ? UPGRADE_DELAY_MS : 0
        );
      }

      return () => {
        cancelled = true;
        window.clearTimeout(timer);
        clearHost(host);
      };
    }, [src, width, height]);

    return <div ref={hostRef} className="absolute inset-0 pointer-events-none select-none" />;
  }
);
BitmapCanvas.displayName = 'BitmapCanvas';

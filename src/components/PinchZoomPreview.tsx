import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

export interface PreviewSession {
  photoId: string;
  src: string;
  homeRect: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
}

interface PinchZoomPreviewProps {
  /** Whether the folder is currently open and ready to initiate pinch-zoom */
  enabled: boolean;
  /** Returns the active front photo and its live DOMRect inside the folder */
  getActiveTarget: () => PreviewSession | null;
  /** Current lifted preview session (null when photo rests inside the folder) */
  session: PreviewSession | null;
  /** Called to lift the photo to the top layer or dock it back into the folder */
  onSessionChange: (next: PreviewSession | null) => void;
}

interface SafariGestureEvent extends UIEvent {
  scale: number;
  clientX: number;
  clientY: number;
}

interface SheetDrawRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const MIN_LIVE_SCALE = 0.92;
const MAX_SCALE = 5;
const ENTER_THRESHOLD = 1.015;
const DOCK_THRESHOLD = 1.03;
const DOCK_DURATION_MS = 220;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

// Module-level decoded image cache so repeated pinches render synchronously on frame 0
const imageCache = new Map<string, HTMLImageElement>();

function getCachedImage(src: string, onLoad?: () => void): HTMLImageElement {
  let img = imageCache.get(src);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.src = src;
    imageCache.set(src, img);
  }
  if (onLoad && !(img.complete && img.naturalWidth > 0)) {
    img.addEventListener('load', onLoad, { once: true });
  }
  return img;
}

function computeDrawRect(
  homeRect: PreviewSession['homeRect'],
  scale: number,
  tx: number,
  ty: number
): SheetDrawRect {
  const width = homeRect.width * scale;
  const height = homeRect.height * scale;
  const left = homeRect.left + homeRect.width / 2 + tx - width / 2;
  const top = homeRect.top + homeRect.height / 2 + ty - height / 2;
  return { left, top, width, height };
}

export const PinchZoomPreview: React.FC<PinchZoomPreviewProps> = ({
  enabled,
  getActiveTarget,
  session,
  onSessionChange,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Live transform state mutated synchronously at 60/120fps without React re-renders
  const transformRef = useRef({ scale: 1, tx: 0, ty: 0 });
  const sessionRef = useRef<PreviewSession | null>(session);
  sessionRef.current = session;

  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const getActiveTargetRef = useRef(getActiveTarget);
  getActiveTargetRef.current = getActiveTarget;

  const onSessionChangeRef = useRef(onSessionChange);
  onSessionChangeRef.current = onSessionChange;

  const isDockingRef = useRef(false);
  const dockRafRef = useRef<number | null>(null);
  const renderRafRef = useRef<number | null>(null);
  const wheelSettleTimerRef = useRef<number | null>(null);
  const suppressPinchUntilRef = useRef<number>(0);

  // Cached canvas backing dimensions to avoid redundant reallocation
  const canvasSizeRef = useRef({ vw: 0, vh: 0, dpr: 1 });

  // Touch tracking
  const activeTouchCountRef = useRef(0);
  const pinchTouchRef = useRef<{
    prevDist: number;
    prevMidX: number;
    prevMidY: number;
    pendingScale: number;
    armed: boolean;
  } | null>(null);
  const singleTouchPanRef = useRef<{
    lastX: number;
    lastY: number;
  } | null>(null);

  // Trackpad wheel pending scale accumulation before lifting into preview
  const pendingWheelScaleRef = useRef(1);
  const pendingWheelResetTimerRef = useRef<number | null>(null);

  // Pointer (mouse) drag pan & outside-click docking while zoomed
  const mousePanRef = useRef<{
    pointerId: number;
    lastX: number;
    lastY: number;
    moved: boolean;
    startedOnSheet: boolean;
  } | null>(null);

  // Safari trackpad gesture tracking
  const safariGestureRef = useRef<{
    baseScale: number;
    prevScale: number;
    armed: boolean;
  } | null>(null);

  const clearTimers = useCallback(() => {
    if (dockRafRef.current !== null) {
      window.cancelAnimationFrame(dockRafRef.current);
      dockRafRef.current = null;
    }
    if (renderRafRef.current !== null) {
      window.cancelAnimationFrame(renderRafRef.current);
      renderRafRef.current = null;
    }
    if (wheelSettleTimerRef.current !== null) {
      window.clearTimeout(wheelSettleTimerRef.current);
      wheelSettleTimerRef.current = null;
    }
    if (pendingWheelResetTimerRef.current !== null) {
      window.clearTimeout(pendingWheelResetTimerRef.current);
      pendingWheelResetTimerRef.current = null;
    }
  }, []);

  /**
   * Renders the active spread directly onto a viewport-sized HiDPI <canvas>
   * from the full-resolution decoded source image (4320x3072) with zero CSS scale() upscaling.
   */
  const renderFrameNow = useCallback(() => {
    const current = sessionRef.current;
    const canvas = canvasRef.current;
    if (!current || !canvas) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);

    const prevSize = canvasSizeRef.current;
    if (prevSize.vw !== vw || prevSize.vh !== vh || prevSize.dpr !== dpr) {
      canvas.width = Math.max(1, Math.round(vw * dpr));
      canvas.height = Math.max(1, Math.round(vh * dpr));
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
      canvasSizeRef.current = { vw, vh, dpr };
    }

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const { scale, tx, ty } = transformRef.current;
    const drawRect = computeDrawRect(current.homeRect, scale, tx, ty);
    const progress = clamp((scale - 1) / 0.35, 0, 1);

    // Update subtle backdrop blur & veil
    const backdropEl = backdropRef.current;
    if (backdropEl) {
      const blurPx = (progress * 4).toFixed(2);
      const veilAlpha = (progress * 0.14).toFixed(3);
      backdropEl.style.backdropFilter = `blur(${blurPx}px)`;
      backdropEl.style.setProperty('-webkit-backdrop-filter', `blur(${blurPx}px)`);
      backdropEl.style.backgroundColor = `rgba(255, 255, 255, ${veilAlpha})`;
    }

    // Update lightweight shadow box behind canvas (hidden automatically if zoomed beyond viewport)
    const shadowEl = shadowRef.current;
    if (shadowEl) {
      const coversViewport =
        drawRect.left < -80 &&
        drawRect.top < -80 &&
        drawRect.left + drawRect.width > vw + 80 &&
        drawRect.top + drawRect.height > vh + 80;

      if (coversViewport) {
        shadowEl.style.opacity = '0';
      } else {
        shadowEl.style.opacity = '1';
        shadowEl.style.left = `${drawRect.left}px`;
        shadowEl.style.top = `${drawRect.top}px`;
        shadowEl.style.width = `${drawRect.width}px`;
        shadowEl.style.height = `${drawRect.height}px`;
        const blurY = 8 + progress * 22;
        const spread = 20 + progress * 34;
        const alpha = 0.1 + progress * 0.14;
        shadowEl.style.boxShadow = `0 ${blurY.toFixed(1)}px ${spread.toFixed(1)}px rgba(0, 0, 0, ${alpha.toFixed(3)})`;
      }
    }

    // Clear and set native Retina pixel coordinate space
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);

    // Clip visible sheet box to viewport
    const sheetVisLeft = Math.max(0, drawRect.left);
    const sheetVisTop = Math.max(0, drawRect.top);
    const sheetVisRight = Math.min(vw, drawRect.left + drawRect.width);
    const sheetVisBottom = Math.min(vh, drawRect.top + drawRect.height);

    if (sheetVisRight <= sheetVisLeft || sheetVisBottom <= sheetVisTop) return;

    // White sheet paper background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(
      sheetVisLeft,
      sheetVisTop,
      sheetVisRight - sheetVisLeft,
      sheetVisBottom - sheetVisTop
    );

    const img = getCachedImage(current.src, () => {
      if (sessionRef.current?.src === current.src) {
        renderFrameNow();
      }
    });

    if (!(img.complete && img.naturalWidth > 0 && img.naturalHeight > 0)) {
      return;
    }

    // Exact object-contain placement inside drawRect
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const boxAspect = drawRect.width / Math.max(drawRect.height, 1);
    let imgW = drawRect.width;
    let imgH = drawRect.height;
    if (imgAspect > boxAspect) {
      imgH = drawRect.width / imgAspect;
    } else {
      imgW = drawRect.height * imgAspect;
    }
    const imgX = drawRect.left + (drawRect.width - imgW) / 2;
    const imgY = drawRect.top + (drawRect.height - imgH) / 2;

    // Crop strictly to the viewport-visible sub-rectangle for crisp 1:1 native sampling & 120fps
    const visLeft = Math.max(0, imgX);
    const visTop = Math.max(0, imgY);
    const visRight = Math.min(vw, imgX + imgW);
    const visBottom = Math.min(vh, imgY + imgH);

    if (visRight <= visLeft || visBottom <= visTop) return;

    const sx = ((visLeft - imgX) / imgW) * img.naturalWidth;
    const sy = ((visTop - imgY) / imgH) * img.naturalHeight;
    const sw = ((visRight - visLeft) / imgW) * img.naturalWidth;
    const sh = ((visBottom - visTop) / imgH) * img.naturalHeight;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      img,
      sx,
      sy,
      sw,
      sh,
      visLeft,
      visTop,
      visRight - visLeft,
      visBottom - visTop
    );
  }, []);

  const scheduleRender = useCallback(() => {
    if (renderRafRef.current !== null) return;
    renderRafRef.current = window.requestAnimationFrame(() => {
      renderRafRef.current = null;
      renderFrameNow();
    });
  }, [renderFrameNow]);

  const clampPanForScale = useCallback(
    (tx: number, ty: number, scale: number, homeRect: PreviewSession['homeRect']) => {
      if (scale <= 1) return { tx: 0, ty: 0 };
      const excess = scale - 1;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scaledW = homeRect.width * scale;
      const scaledH = homeRect.height * scale;

      const overflowX = Math.max(0, (scaledW - vw) / 2);
      const overflowY = Math.max(0, (scaledH - vh) / 2);

      // Continuous pan envelope: shrinks smoothly to (0, 0) as scale approaches 1.0
      const maxTx = overflowX + Math.min(excess * homeRect.width * 0.38, vw * 0.35);
      const maxTy = overflowY + Math.min(excess * homeRect.height * 0.38, vh * 0.35);

      return {
        tx: clamp(tx, -maxTx, maxTx),
        ty: clamp(ty, -maxTy, maxTy),
      };
    },
    []
  );

  const cancelDocking = useCallback(() => {
    if (dockRafRef.current !== null) {
      window.cancelAnimationFrame(dockRafRef.current);
      dockRafRef.current = null;
    }
    isDockingRef.current = false;
  }, []);

  const dockBackToFolder = useCallback(() => {
    if (!sessionRef.current || isDockingRef.current) return;
    clearTimers();
    isDockingRef.current = true;

    const startScale = transformRef.current.scale;
    const startTx = transformRef.current.tx;
    const startTy = transformRef.current.ty;
    const startTime = performance.now();

    const step = (now: number) => {
      if (!isDockingRef.current || !sessionRef.current) {
        dockRafRef.current = null;
        return;
      }

      const elapsed = now - startTime;
      const rawT = clamp(elapsed / DOCK_DURATION_MS, 0, 1);
      const eased = easeOutCubic(rawT);

      transformRef.current = {
        scale: startScale + (1 - startScale) * eased,
        tx: startTx * (1 - eased),
        ty: startTy * (1 - eased),
      };
      renderFrameNow();

      if (rawT < 1) {
        dockRafRef.current = window.requestAnimationFrame(step);
      } else {
        dockRafRef.current = null;
        isDockingRef.current = false;
        suppressPinchUntilRef.current = Date.now() + 180;
        onSessionChangeRef.current(null);
      }
    };

    dockRafRef.current = window.requestAnimationFrame(step);
  }, [clearTimers, renderFrameNow]);

  const enterPreview = useCallback((): PreviewSession | null => {
    if (sessionRef.current) {
      cancelDocking();
      return sessionRef.current;
    }
    if (!enabledRef.current) return null;
    const target = getActiveTargetRef.current();
    if (!target) return null;

    // Warm cache immediately before React mounts canvas
    getCachedImage(target.src);

    transformRef.current = { scale: 1, tx: 0, ty: 0 };
    sessionRef.current = target;
    onSessionChangeRef.current(target);
    return target;
  }, [cancelDocking]);

  const applyZoomStep = useCallback(
    (
      nextScaleRaw: number,
      focalClientX: number,
      focalClientY: number,
      deltaMidX = 0,
      deltaMidY = 0
    ) => {
      const current = sessionRef.current;
      if (!current) return;

      cancelDocking();
      const prev = transformRef.current;
      const nextScale = clamp(nextScaleRaw, MIN_LIVE_SCALE, MAX_SCALE);

      const homeCx = current.homeRect.left + current.homeRect.width / 2;
      const homeCy = current.homeRect.top + current.homeRect.height / 2;
      const fx = focalClientX - homeCx;
      const fy = focalClientY - homeCy;

      const ratio = nextScale / prev.scale;
      let nextTx = fx - (fx - prev.tx) * ratio + deltaMidX;
      let nextTy = fy - (fy - prev.ty) * ratio + deltaMidY;

      // Guide photo cleanly back toward its folder slot as it zooms down toward original size
      if (nextScale < prev.scale && nextScale < 1.35) {
        const pull = clamp((nextScale - 1) / Math.max(0.001, prev.scale - 1), 0, 1);
        nextTx *= 0.35 + 0.65 * pull;
        nextTy *= 0.35 + 0.65 * pull;
      }

      const clamped = clampPanForScale(nextTx, nextTy, nextScale, current.homeRect);
      transformRef.current = {
        scale: nextScale,
        tx: clamped.tx,
        ty: clamped.ty,
      };
      scheduleRender();
    },
    [cancelDocking, clampPanForScale, scheduleRender]
  );

  // Pre-warm decoded image cache for the currently visible sheet so frame 0 draws synchronously
  useEffect(() => {
    if (!enabled) return;
    const target = getActiveTarget();
    if (target?.src) {
      getCachedImage(target.src);
    }
  }, [enabled, getActiveTarget]);

  // Sync canvas before paint on mount of a newly lifted session (zero 1-frame flash)
  useLayoutEffect(() => {
    if (session) {
      canvasSizeRef.current = { vw: 0, vh: 0, dpr: 1 };
      renderFrameNow();
    } else {
      transformRef.current = { scale: 1, tx: 0, ty: 0 };
      pendingWheelScaleRef.current = 1;
      isDockingRef.current = false;
    }
  }, [session, renderFrameNow]);

  // Redraw crisp canvas on viewport resize / orientation change while zoomed
  useEffect(() => {
    if (!session) return;
    const onResize = () => {
      canvasSizeRef.current = { vw: 0, vh: 0, dpr: 1 };
      renderFrameNow();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [session, renderFrameNow]);

  // If folder closes while preview is open, reset cleanly
  useEffect(() => {
    if (!enabled && sessionRef.current) {
      clearTimers();
      isDockingRef.current = false;
      transformRef.current = { scale: 1, tx: 0, ty: 0 };
      onSessionChangeRef.current(null);
    }
  }, [enabled, clearTimers]);

  // Global pinch / pan / wheel / gesture listeners (keeps gesture uninterrupted across layer handoff)
  useEffect(() => {
    const isPointInsideRect = (x: number, y: number, r: PreviewSession['homeRect']) =>
      x >= r.left - 24 && x <= r.left + r.width + 24 && y >= r.top - 24 && y <= r.top + r.height + 24;

    // 1) Multi-touch pinch & 1-finger pan (iPad / touchscreen)
    const onTouchStart = (e: TouchEvent) => {
      activeTouchCountRef.current = e.touches.length;

      if (e.touches.length === 2) {
        if (!enabledRef.current && !sessionRef.current) return;
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const midX = (t0.clientX + t1.clientX) / 2;
        const midY = (t0.clientY + t1.clientY) / 2;
        const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);

        let armed = Boolean(sessionRef.current);
        if (!armed) {
          const target = getActiveTargetRef.current();
          if (target && isPointInsideRect(midX, midY, target.homeRect)) {
            getCachedImage(target.src);
            armed = true;
          }
        }

        if (armed) {
          e.preventDefault();
          singleTouchPanRef.current = null;
          pinchTouchRef.current = {
            prevDist: Math.max(dist, 1),
            prevMidX: midX,
            prevMidY: midY,
            pendingScale: 1,
            armed: true,
          };
        }
      } else if (e.touches.length === 1 && sessionRef.current && !isDockingRef.current) {
        const t = e.touches[0];
        singleTouchPanRef.current = { lastX: t.clientX, lastY: t.clientY };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      activeTouchCountRef.current = e.touches.length;

      if (e.touches.length === 2 && pinchTouchRef.current?.armed) {
        e.preventDefault();
        if (Date.now() < suppressPinchUntilRef.current) return;

        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const midX = (t0.clientX + t1.clientX) / 2;
        const midY = (t0.clientY + t1.clientY) / 2;
        const dist = Math.max(Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY), 1);

        const state = pinchTouchRef.current;
        const factor = dist / state.prevDist;
        const dMidX = midX - state.prevMidX;
        const dMidY = midY - state.prevMidY;

        state.prevDist = dist;
        state.prevMidX = midX;
        state.prevMidY = midY;

        if (!sessionRef.current) {
          state.pendingScale = Math.max(0.8, state.pendingScale * factor);
          if (state.pendingScale >= ENTER_THRESHOLD) {
            const lifted = enterPreview();
            if (lifted) {
              applyZoomStep(state.pendingScale, midX, midY, dMidX, dMidY);
            }
          }
          return;
        }

        const candidateScale = transformRef.current.scale * factor;
        applyZoomStep(candidateScale, midX, midY, dMidX, dMidY);
      } else if (
        e.touches.length === 1 &&
        sessionRef.current &&
        !isDockingRef.current &&
        singleTouchPanRef.current
      ) {
        e.preventDefault();
        const t = e.touches[0];
        const dx = t.clientX - singleTouchPanRef.current.lastX;
        const dy = t.clientY - singleTouchPanRef.current.lastY;
        singleTouchPanRef.current = { lastX: t.clientX, lastY: t.clientY };

        const cur = transformRef.current;
        const clamped = clampPanForScale(
          cur.tx + dx,
          cur.ty + dy,
          cur.scale,
          sessionRef.current.homeRect
        );
        transformRef.current = { ...cur, tx: clamped.tx, ty: clamped.ty };
        scheduleRender();
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      activeTouchCountRef.current = e.touches.length;

      if (e.touches.length < 2) {
        pinchTouchRef.current = null;
      }

      if (e.touches.length === 1 && sessionRef.current && !isDockingRef.current) {
        const t = e.touches[0];
        singleTouchPanRef.current = { lastX: t.clientX, lastY: t.clientY };
      } else if (e.touches.length === 0) {
        singleTouchPanRef.current = null;
        if (sessionRef.current && transformRef.current.scale <= DOCK_THRESHOLD) {
          dockBackToFolder();
        }
      }
    };

    // 2) Trackpad pinch (ctrl+wheel on Chrome/Edge/Firefox) & 2-finger pan while zoomed
    const onWheel = (e: WheelEvent) => {
      if (!enabledRef.current && !sessionRef.current) return;

      // Trackpad pinch gesture
      if (e.ctrlKey) {
        e.preventDefault();
        if (Date.now() < suppressPinchUntilRef.current) return;

        // Normalize deltaY across browsers (some report line mode)
        const normalizedDeltaY = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        const zoomFactor = Math.exp(-normalizedDeltaY * 0.0085);

        if (!sessionRef.current) {
          // Only lift when pinching OUT (zooming in) over the open folder photo
          const target = getActiveTargetRef.current();
          if (!target || !isPointInsideRect(e.clientX, e.clientY, target.homeRect)) {
            pendingWheelScaleRef.current = 1;
            return;
          }

          if (zoomFactor <= 1) {
            pendingWheelScaleRef.current = 1;
            return;
          }

          getCachedImage(target.src);
          pendingWheelScaleRef.current *= zoomFactor;
          if (pendingWheelResetTimerRef.current !== null) {
            window.clearTimeout(pendingWheelResetTimerRef.current);
          }
          pendingWheelResetTimerRef.current = window.setTimeout(() => {
            pendingWheelScaleRef.current = 1;
            pendingWheelResetTimerRef.current = null;
          }, 180);

          if (pendingWheelScaleRef.current >= ENTER_THRESHOLD) {
            const initialScale = pendingWheelScaleRef.current;
            pendingWheelScaleRef.current = 1;
            const lifted = enterPreview();
            if (lifted) {
              applyZoomStep(initialScale, e.clientX, e.clientY);
            }
          }
          return;
        }

        const nextScale = transformRef.current.scale * zoomFactor;
        applyZoomStep(Math.max(1, nextScale), e.clientX, e.clientY);

        if (wheelSettleTimerRef.current !== null) {
          window.clearTimeout(wheelSettleTimerRef.current);
        }

        // Dock smoothly as soon as zoomed back out to original size
        if (transformRef.current.scale <= 1.012 && normalizedDeltaY > 0) {
          dockBackToFolder();
          return;
        }

        wheelSettleTimerRef.current = window.setTimeout(() => {
          wheelSettleTimerRef.current = null;
          if (sessionRef.current && transformRef.current.scale <= DOCK_THRESHOLD) {
            dockBackToFolder();
          }
        }, 150);
        return;
      }

      // While zoomed in preview, regular 2-finger trackpad scroll pans the zoomed photo freely
      if (sessionRef.current && !isDockingRef.current) {
        e.preventDefault();
        const cur = transformRef.current;
        const clamped = clampPanForScale(
          cur.tx - e.deltaX,
          cur.ty - e.deltaY,
          cur.scale,
          sessionRef.current.homeRect
        );
        transformRef.current = { ...cur, tx: clamped.tx, ty: clamped.ty };
        scheduleRender();
      }
    };

    // 3) Safari macOS trackpad gesture* events (and preventing native iOS Safari page pinch)
    const onGestureStart = (rawEvent: Event) => {
      rawEvent.preventDefault();
      if (activeTouchCountRef.current > 0) return; // Handled by TouchEvent on iOS
      if (!enabledRef.current && !sessionRef.current) return;

      const e = rawEvent as SafariGestureEvent;
      let armed = Boolean(sessionRef.current);
      if (!armed) {
        const target = getActiveTargetRef.current();
        if (target && isPointInsideRect(e.clientX, e.clientY, target.homeRect)) {
          getCachedImage(target.src);
          armed = true;
        }
      }

      if (armed) {
        safariGestureRef.current = {
          baseScale: transformRef.current.scale,
          prevScale: 1,
          armed: true,
        };
      }
    };

    const onGestureChange = (rawEvent: Event) => {
      rawEvent.preventDefault();
      if (activeTouchCountRef.current > 0) return;
      if (!safariGestureRef.current?.armed) return;
      if (Date.now() < suppressPinchUntilRef.current) return;

      const e = rawEvent as SafariGestureEvent;
      const g = safariGestureRef.current;
      const candidateScale = g.baseScale * e.scale;
      g.prevScale = e.scale;

      if (!sessionRef.current) {
        if (candidateScale >= ENTER_THRESHOLD) {
          const lifted = enterPreview();
          if (lifted) {
            applyZoomStep(candidateScale, e.clientX, e.clientY);
          }
        }
        return;
      }

      applyZoomStep(candidateScale, e.clientX, e.clientY);
    };

    const onGestureEnd = (rawEvent: Event) => {
      rawEvent.preventDefault();
      if (activeTouchCountRef.current > 0) return;
      safariGestureRef.current = null;

      if (sessionRef.current && transformRef.current.scale <= DOCK_THRESHOLD) {
        dockBackToFolder();
      }
    };

    // Escape key gently docks preview back into folder (zero visible chrome)
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sessionRef.current) {
        e.stopImmediatePropagation();
        dockBackToFolder();
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: false });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: false });
    window.addEventListener('touchcancel', onTouchEnd, { passive: false });
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('gesturestart', onGestureStart, { passive: false });
    window.addEventListener('gesturechange', onGestureChange, { passive: false });
    window.addEventListener('gestureend', onGestureEnd, { passive: false });
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('gesturestart', onGestureStart);
      window.removeEventListener('gesturechange', onGestureChange);
      window.removeEventListener('gestureend', onGestureEnd);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [applyZoomStep, clampPanForScale, dockBackToFolder, enterPreview, scheduleRender]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  if (!session) return null;

  const isPointOnSheet = (clientX: number, clientY: number) => {
    const curSession = sessionRef.current;
    if (!curSession) return false;
    const { scale, tx, ty } = transformRef.current;
    const r = computeDrawRect(curSession.homeRect, scale, tx, ty);
    return (
      clientX >= r.left &&
      clientX <= r.left + r.width &&
      clientY >= r.top &&
      clientY <= r.top + r.height
    );
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={(e) => {
        if (e.pointerType === 'touch' || isDockingRef.current) return;
        e.stopPropagation();
        const startedOnSheet = isPointOnSheet(e.clientX, e.clientY);
        e.currentTarget.setPointerCapture(e.pointerId);
        mousePanRef.current = {
          pointerId: e.pointerId,
          lastX: e.clientX,
          lastY: e.clientY,
          moved: false,
          startedOnSheet,
        };
        if (startedOnSheet && containerRef.current) {
          containerRef.current.style.cursor = 'grabbing';
        }
      }}
      onPointerMove={(e) => {
        if (e.pointerType === 'touch') return;
        const pan = mousePanRef.current;

        if (!pan) {
          if (containerRef.current) {
            containerRef.current.style.cursor = isPointOnSheet(e.clientX, e.clientY)
              ? 'grab'
              : 'default';
          }
          return;
        }

        if (pan.pointerId !== e.pointerId || !sessionRef.current || isDockingRef.current) {
          return;
        }

        const dx = e.clientX - pan.lastX;
        const dy = e.clientY - pan.lastY;
        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
          pan.moved = true;
        }
        pan.lastX = e.clientX;
        pan.lastY = e.clientY;

        if (!pan.startedOnSheet) return;

        const cur = transformRef.current;
        const clamped = clampPanForScale(
          cur.tx + dx,
          cur.ty + dy,
          cur.scale,
          sessionRef.current.homeRect
        );
        transformRef.current = { ...cur, tx: clamped.tx, ty: clamped.ty };
        scheduleRender();
      }}
      onPointerUp={(e) => {
        const pan = mousePanRef.current;
        if (pan && pan.pointerId === e.pointerId) {
          mousePanRef.current = null;
          if (containerRef.current) {
            containerRef.current.style.cursor = isPointOnSheet(e.clientX, e.clientY)
              ? 'grab'
              : 'default';
          }
          if (!pan.startedOnSheet && !pan.moved) {
            dockBackToFolder();
          }
        }
      }}
      onPointerCancel={() => {
        mousePanRef.current = null;
        if (containerRef.current) {
          containerRef.current.style.cursor = 'default';
        }
      }}
      className="fixed inset-0 z-[100] touch-none select-none"
    >
      {/* Very subtle blurred backdrop behind the lifted photo */}
      <div
        ref={backdropRef}
        className="absolute inset-0 pointer-events-none"
        style={{
          backdropFilter: 'blur(0px)',
          WebkitBackdropFilter: 'blur(0px)',
          backgroundColor: 'rgba(255, 255, 255, 0)',
        }}
      />

      {/* Lightweight elevation shadow box behind canvas (contains zero raster content) */}
      <div
        ref={shadowRef}
        className="fixed pointer-events-none bg-transparent"
        style={{
          left: session.homeRect.left,
          top: session.homeRect.top,
          width: session.homeRect.width,
          height: session.homeRect.height,
        }}
      />

      {/* Viewport-sized HiDPI canvas rendering directly from the full 3x source image */}
      <canvas
        ref={canvasRef}
        className="fixed inset-0 block pointer-events-none select-none"
      />
    </div>
  );
};

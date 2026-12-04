import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { tactileAudio } from '../utils/tactileAudio';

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

const MIN_LIVE_SCALE = 0.92;
const MAX_SCALE = 5;
const ENTER_THRESHOLD = 1.015;
const DOCK_THRESHOLD = 1.03;
const DOCK_DURATION_MS = 220;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export const PinchZoomPreview: React.FC<PinchZoomPreviewProps> = ({
  enabled,
  getActiveTarget,
  session,
  onSessionChange,
}) => {
  const backdropRef = useRef<HTMLDivElement>(null);
  const photoRef = useRef<HTMLDivElement>(null);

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
  const dockTimerRef = useRef<number | null>(null);
  const wheelSettleTimerRef = useRef<number | null>(null);
  const suppressPinchUntilRef = useRef<number>(0);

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

  // Pointer (mouse) drag pan while zoomed
  const mousePanRef = useRef<{
    pointerId: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);

  // Safari trackpad gesture tracking
  const safariGestureRef = useRef<{
    baseScale: number;
    prevScale: number;
    armed: boolean;
  } | null>(null);

  const clearTimers = useCallback(() => {
    if (dockTimerRef.current !== null) {
      window.clearTimeout(dockTimerRef.current);
      dockTimerRef.current = null;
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

  const applyDOMTransform = useCallback((withTransition = false) => {
    const photoEl = photoRef.current;
    const backdropEl = backdropRef.current;
    const { scale, tx, ty } = transformRef.current;

    // Subtle blur progress: 0px at original size -> 4px very soft blur when zoomed
    const progress = clamp((scale - 1) / 0.35, 0, 1);

    if (photoEl) {
      photoEl.style.transition = withTransition
        ? `transform ${DOCK_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow ${DOCK_DURATION_MS}ms ease`
        : 'none';
      photoEl.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
      const blurY = 8 + progress * 22;
      const spread = 20 + progress * 34;
      const alpha = 0.1 + progress * 0.14;
      photoEl.style.boxShadow = `0 ${blurY.toFixed(1)}px ${spread.toFixed(1)}px rgba(0, 0, 0, ${alpha.toFixed(3)})`;
    }

    if (backdropEl) {
      backdropEl.style.transition = withTransition
        ? `backdrop-filter ${DOCK_DURATION_MS}ms ease, -webkit-backdrop-filter ${DOCK_DURATION_MS}ms ease, background-color ${DOCK_DURATION_MS}ms ease`
        : 'none';
      const blurPx = (progress * 4).toFixed(2);
      const veilAlpha = (progress * 0.14).toFixed(3);
      backdropEl.style.backdropFilter = `blur(${blurPx}px)`;
      backdropEl.style.setProperty('-webkit-backdrop-filter', `blur(${blurPx}px)`);
      backdropEl.style.backgroundColor = `rgba(255, 255, 255, ${veilAlpha})`;
    }
  }, []);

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
    if (dockTimerRef.current !== null) {
      window.clearTimeout(dockTimerRef.current);
      dockTimerRef.current = null;
    }
    isDockingRef.current = false;
  }, []);

  const dockBackToFolder = useCallback(() => {
    if (!sessionRef.current || isDockingRef.current) return;
    clearTimers();
    isDockingRef.current = true;
    transformRef.current = { scale: 1, tx: 0, ty: 0 };
    applyDOMTransform(true);
    tactileAudio.playPhotoInspect(false);

    dockTimerRef.current = window.setTimeout(() => {
      isDockingRef.current = false;
      dockTimerRef.current = null;
      suppressPinchUntilRef.current = Date.now() + 180;
      onSessionChangeRef.current(null);
    }, DOCK_DURATION_MS + 16);
  }, [applyDOMTransform, clearTimers]);

  const enterPreview = useCallback((): PreviewSession | null => {
    if (sessionRef.current) {
      cancelDocking();
      return sessionRef.current;
    }
    if (!enabledRef.current) return null;
    const target = getActiveTargetRef.current();
    if (!target) return null;

    transformRef.current = { scale: 1, tx: 0, ty: 0 };
    sessionRef.current = target;
    onSessionChangeRef.current(target);
    tactileAudio.playPhotoInspect(true);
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
      applyDOMTransform(false);
    },
    [applyDOMTransform, cancelDocking, clampPanForScale]
  );

  // Sync DOM before paint on mount of a newly lifted session (zero 1-frame flash)
  useLayoutEffect(() => {
    if (session) {
      applyDOMTransform(false);
    } else {
      transformRef.current = { scale: 1, tx: 0, ty: 0 };
      pendingWheelScaleRef.current = 1;
      isDockingRef.current = false;
    }
  }, [session, applyDOMTransform]);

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
        applyDOMTransform(false);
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
        applyDOMTransform(false);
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
  }, [applyDOMTransform, applyZoomStep, clampPanForScale, dockBackToFolder, enterPreview]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  if (!session) return null;

  const { homeRect, src } = session;

  return (
    <div className="fixed inset-0 z-[100] touch-none select-none">
      {/* Very subtle blurred backdrop behind the lifted photo */}
      <div
        ref={backdropRef}
        onClick={() => {
          if (!mousePanRef.current?.moved) {
            dockBackToFolder();
          }
        }}
        className="absolute inset-0"
        style={{
          backdropFilter: 'blur(0px)',
          WebkitBackdropFilter: 'blur(0px)',
          backgroundColor: 'rgba(255, 255, 255, 0)',
        }}
      />

      {/* Lifted active image only — starts at exact homeRect inside the folder */}
      <div
        ref={photoRef}
        onPointerDown={(e) => {
          if (e.pointerType === 'touch' || isDockingRef.current) return;
          e.stopPropagation();
          e.currentTarget.setPointerCapture(e.pointerId);
          mousePanRef.current = {
            pointerId: e.pointerId,
            lastX: e.clientX,
            lastY: e.clientY,
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          if (
            !mousePanRef.current ||
            mousePanRef.current.pointerId !== e.pointerId ||
            !sessionRef.current ||
            isDockingRef.current
          ) {
            return;
          }
          const dx = e.clientX - mousePanRef.current.lastX;
          const dy = e.clientY - mousePanRef.current.lastY;
          if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
            mousePanRef.current.moved = true;
          }
          mousePanRef.current.lastX = e.clientX;
          mousePanRef.current.lastY = e.clientY;

          const cur = transformRef.current;
          const clamped = clampPanForScale(
            cur.tx + dx,
            cur.ty + dy,
            cur.scale,
            sessionRef.current.homeRect
          );
          transformRef.current = { ...cur, tx: clamped.tx, ty: clamped.ty };
          applyDOMTransform(false);
        }}
        onPointerUp={(e) => {
          if (mousePanRef.current?.pointerId === e.pointerId) {
            mousePanRef.current = null;
          }
        }}
        onPointerCancel={() => {
          mousePanRef.current = null;
        }}
        style={{
          position: 'fixed',
          left: homeRect.left,
          top: homeRect.top,
          width: homeRect.width,
          height: homeRect.height,
          transformOrigin: 'center center',
          willChange: 'transform',
        }}
        className="bg-white overflow-hidden cursor-grab active:cursor-grabbing"
      >
        <img
          src={src}
          alt=""
          draggable={false}
          className="w-full h-full object-contain block pointer-events-none select-none"
        />
      </div>
    </div>
  );
};

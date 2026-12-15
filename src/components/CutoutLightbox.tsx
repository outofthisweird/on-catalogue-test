import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { CutoutPhoto } from '../data/testBuildFolders';
import { SHEET_DESIGN_H, SHEET_DESIGN_W } from '../lib/sheetLayout';
import { BitmapCanvas } from './BitmapCanvas';

export interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface CutoutLightboxSession {
  photoId: string;
  cutout: CutoutPhoto;
  originRect: RectBox;
}

interface CutoutLightboxProps {
  session: CutoutLightboxSession | null;
  /** Spread the cutouts belong to; its pixels stand in until the cutout itself is decoded */
  spreadSrc: string;
  /** All cutouts on the current spread (enables Left/Right keyboard stepping) */
  siblings: CutoutPhoto[];
  /** Look up the live DOMRect for a cutout id on the current spread (for accurate return animation) */
  getOriginRect: (cutoutId: string) => RectBox | null;
  /** Switch to another cutout on the same spread */
  onSelectCutout: (cutout: CutoutPhoto) => void;
  /** Close the lightbox */
  onClose: () => void;
}

const CLOSE_DURATION_MS = 270;

function computeTargetRect(cutout: CutoutPhoto, vw: number, vh: number): RectBox {
  // Generous outer margin so the folder & spread subtly peek out around all edges
  const marginX = Math.max(36, Math.round(vw * 0.068));
  const marginY = Math.max(36, Math.round(vh * 0.068));

  const maxW = Math.max(120, vw - marginX * 2);
  const maxH = Math.max(120, vh - marginY * 2);
  const aspect = cutout.width / Math.max(cutout.height, 1);

  let width = maxW;
  let height = width / aspect;
  if (height > maxH) {
    height = maxH;
    width = height * aspect;
  }

  return {
    left: (vw - width) / 2,
    top: (vh - height) / 2,
    width,
    height,
  };
}

function computeFlipDelta(origin: RectBox, target: RectBox) {
  const originCx = origin.left + origin.width / 2;
  const originCy = origin.top + origin.height / 2;
  const targetCx = target.left + target.width / 2;
  const targetCy = target.top + target.height / 2;

  return {
    x: originCx - targetCx,
    y: originCy - targetCy,
    scale: origin.width / Math.max(target.width, 1),
  };
}

export const CutoutLightbox: React.FC<CutoutLightboxProps> = ({
  session,
  spreadSrc,
  siblings,
  getOriginRect,
  onSelectCutout,
  onClose,
}) => {
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  // Track closing animation state so the photo glides smoothly back to its exact spread slot
  const [isClosing, setIsClosing] = useState(false);
  const [exitDelta, setExitDelta] = useState<{ x: number; y: number; scale: number } | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  // Track whether this mount came from clicking the spread vs stepping via arrow keys
  const prevCutoutIdRef = useRef<string | null>(null);
  const isSiblingSwitch =
    session !== null &&
    prevCutoutIdRef.current !== null &&
    prevCutoutIdRef.current !== session.cutout.id;

  useLayoutEffect(() => {
    if (!session) {
      prevCutoutIdRef.current = null;
      setIsClosing(false);
      setExitDelta(null);
      return;
    }
    prevCutoutIdRef.current = session.cutout.id;
  }, [session]);

  useEffect(() => {
    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const targetRect = useMemo(() => {
    if (!session) return null;
    return computeTargetRect(session.cutout, viewport.width, viewport.height);
  }, [session, viewport.width, viewport.height]);

  const enterDelta = useMemo(() => {
    if (!session || !targetRect) return { x: 0, y: 0, scale: 1 };
    return computeFlipDelta(session.originRect, targetRect);
  }, [session, targetRect]);

  const triggerClose = useCallback(() => {
    if (!session || !targetRect || isClosing) return;

    const liveOrigin = getOriginRect(session.cutout.id) ?? session.originRect;
    setExitDelta(computeFlipDelta(liveOrigin, targetRect));
    setIsClosing(true);

    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setIsClosing(false);
      setExitDelta(null);
      onClose();
    }, CLOSE_DURATION_MS);
  }, [getOriginRect, isClosing, onClose, session, targetRect]);

  // Keyboard shortcuts: Escape closes, Left/Right steps through cutouts on the spread
  useEffect(() => {
    if (!session) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        triggerClose();
        return;
      }

      if (siblings.length > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (isClosing) return;

        // Sort visually left-to-right (then top-to-bottom) for intuitive arrow stepping
        const sorted = [...siblings].sort((a, b) => a.x - b.x || a.y - b.y);
        const curIdx = sorted.findIndex((c) => c.id === session.cutout.id);
        if (curIdx === -1) return;
        const step = e.key === 'ArrowRight' ? 1 : -1;
        const nextCutout = sorted[(curIdx + step + sorted.length) % sorted.length];
        onSelectCutout(nextCutout);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isClosing, onSelectCutout, session, siblings, triggerClose]);

  if (!session || !targetRect) return null;

  const activeExit = exitDelta ?? enterDelta;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={session.cutout.label || 'Expanded lookbook photo'}
      onWheel={(e) => e.stopPropagation()}
      onClick={triggerClose}
      className="fixed inset-0 z-[110] touch-none select-none cursor-zoom-out"
    >
      {/* Translucent frosted backdrop — lets the folder & lookbook spread softly peek through outer margin */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: isClosing ? 0 : 1 }}
        transition={{
          duration: isClosing ? CLOSE_DURATION_MS / 1000 : 0.28,
          ease: [0.22, 1, 0.36, 1],
        }}
        className="absolute inset-0 bg-black/32 backdrop-blur-[7px]"
        style={{ WebkitBackdropFilter: 'blur(7px)' }}
      />

      {/* Centered high-res cutout image with GPU-accelerated FLIP origin-to-center motion */}
      <motion.div
        key={session.cutout.id}
        initial={
          isSiblingSwitch
            ? { x: 0, y: 0, scale: 0.96, opacity: 0 }
            : { x: enterDelta.x, y: enterDelta.y, scale: enterDelta.scale, opacity: 1 }
        }
        animate={
          isClosing
            ? { x: activeExit.x, y: activeExit.y, scale: activeExit.scale, opacity: 1 }
            : { x: 0, y: 0, scale: 1, opacity: 1 }
        }
        transition={
          isClosing
            ? { duration: CLOSE_DURATION_MS / 1000, ease: [0.22, 1, 0.36, 1] }
            : isSiblingSwitch
              ? { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
              : { type: 'spring', stiffness: 330, damping: 32, mass: 0.86 }
        }
        style={{
          position: 'fixed',
          left: targetRect.left,
          top: targetRect.top,
          width: targetRect.width,
          height: targetRect.height,
          transformOrigin: 'center center',
          willChange: 'transform',
          boxShadow: isClosing
            ? '0 4px 16px rgba(0, 0, 0, 0.12)'
            : '0 28px 76px rgba(0, 0, 0, 0.38), 0 6px 20px rgba(0, 0, 0, 0.16)',
        }}
        className="overflow-hidden bg-white"
      >
        <BitmapCanvas
          src={session.cutout.src}
          width={targetRect.width}
          height={targetRect.height}
          placeholder={{
            src: spreadSrc,
            x: session.cutout.x / SHEET_DESIGN_W,
            y: session.cutout.y / SHEET_DESIGN_H,
            width: session.cutout.width / SHEET_DESIGN_W,
            height: session.cutout.height / SHEET_DESIGN_H,
          }}
        />
      </motion.div>
    </div>
  );
};

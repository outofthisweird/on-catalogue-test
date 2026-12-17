import React, { useCallback, useEffect, useRef, useState } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { CRATE_ITEMS, formatPage } from './crateItems';

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface CrateViewerProps {
  index: number;
  /** Where the card sat in the stack: the open animation starts here. Closing flies back to the
   *  rect passed as AnimatePresence `custom`, since paging may have changed the card. */
  originRect: Rect;
  fullRect: Rect;
  u: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

const TAP_SLOP = 8;
const PAGE_SPRING = { type: 'spring' as const, stiffness: 320, damping: 36, mass: 0.9 };

/**
 * Full-screen spread. Swipe left/right (or arrow keys) to page through the crate; tap or swipe
 * up/down to go back to the stack.
 * Pages sit on one horizontal track at their absolute index, so changing page never needs the
 * track to be reset mid-animation.
 */
export const CrateViewer: React.FC<CrateViewerProps> = ({ index, originRect, fullRect, u, onIndexChange, onClose }) => {
  const last = CRATE_ITEMS.length - 1;
  const pitch = fullRect.width + 48 * u;
  const x = useMotionValue(-index * pitch);
  // Vertical pull-to-close: the spread follows the finger and shrinks a little
  const y = useMotionValue(0);
  const pullScale = useTransform(y, (v) => 1 - Math.min(1, Math.abs(v) / fullRect.height) * 0.18);
  // Neighbour pages only show while paging, so the open/close morph shows one card
  const [paging, setPaging] = useState(false);
  const indexRef = useRef(index);
  indexRef.current = index;
  const drag = useRef<{ id: number; x: number; y: number; t: number; horizontal: boolean | null; samples: { t: number; x: number }[] } | null>(null);

  const settleTo = useCallback(
    (target: number, velocity = 0) => {
      const clamped = Math.min(last, Math.max(0, target));
      if (clamped !== indexRef.current) onIndexChange(clamped);
      setPaging(true);
      animate(x, -clamped * pitch, { ...PAGE_SPRING, velocity }).then(() => {
        if (indexRef.current === clamped) setPaging(false);
      });
    },
    [last, onIndexChange, pitch, x]
  );

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') settleTo(indexRef.current + 1);
      else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') settleTo(indexRef.current - 1);
      else if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') onClose();
      else return;
      ev.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, settleTo]);

  const onPointerDown = (ev: React.PointerEvent<HTMLDivElement>) => {
    ev.stopPropagation();
    if (drag.current) return;
    ev.currentTarget.setPointerCapture(ev.pointerId);
    x.stop();
    drag.current = {
      id: ev.pointerId,
      x: ev.clientX,
      y: ev.clientY,
      t: performance.now(),
      horizontal: null,
      samples: [{ t: performance.now(), x: ev.clientX }],
    };
  };

  const onPointerMove = (ev: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== ev.pointerId) return;
    const dx = ev.clientX - d.x;
    const dy = ev.clientY - d.y;
    if (d.horizontal === null) {
      if (Math.hypot(dx, dy) < TAP_SLOP) return;
      d.horizontal = Math.abs(dx) >= Math.abs(dy);
      if (d.horizontal) setPaging(true);
    }
    if (!d.horizontal) {
      y.set(dy);
      return;
    }
    const now = performance.now();
    d.samples.push({ t: now, x: ev.clientX });
    while (d.samples.length > 2 && d.samples[0].t < now - 100) d.samples.shift();
    // Resist past the first and last spread
    const atEdge = (index === 0 && dx > 0) || (index === last && dx < 0);
    x.set(-index * pitch + (atEdge ? dx * 0.3 : dx));
  };

  const onPointerUp = (ev: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== ev.pointerId) return;
    drag.current = null;
    const dx = ev.clientX - d.x;
    const dy = ev.clientY - d.y;
    if (d.horizontal === null) {
      if (ev.type === 'pointerup' && Math.hypot(dx, dy) < TAP_SLOP) onClose();
      return;
    }
    if (!d.horizontal) {
      // Swipe up or down: back to browsing the stack
      const span = (performance.now() - d.t) / 1000;
      const flick = span > 0 && Math.abs(dy) > 40 * u && Math.abs(dy) / span > 600;
      if (Math.abs(dy) > fullRect.height * 0.12 || flick) {
        animate(y, 0, PAGE_SPRING);
        onClose();
      } else {
        animate(y, 0, PAGE_SPRING);
      }
      return;
    }
    const first = d.samples[0];
    const lastSample = d.samples[d.samples.length - 1];
    const span = (lastSample.t - first.t) / 1000;
    const velocity = span > 0 ? (lastSample.x - first.x) / span : 0;
    let target = index;
    if (dx < -fullRect.width * 0.18 || velocity < -450) target = index + 1;
    else if (dx > fullRect.width * 0.18 || velocity > 450) target = index - 1;
    settleTo(target, velocity);
  };

  const pages = [index - 1, index, index + 1].filter((i) => i >= 0 && i <= last);

  return (
    <motion.div
      className="absolute inset-0 overflow-hidden"
      style={{ zIndex: 5000, touchAction: 'none' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <motion.div
        className="absolute inset-0 bg-white"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
      />
      <motion.div
        className="absolute"
        custom={originRect}
        initial={{ ...originRect }}
        animate={{ ...fullRect }}
        variants={{ closed: (rect: Rect) => ({ ...rect }) }}
        exit="closed"
        transition={{ type: 'spring', stiffness: 260, damping: 30, mass: 0.9 }}
      >
        <motion.div className="absolute inset-0" style={{ y, scale: pullScale }}>
        <motion.div className="absolute inset-0" style={{ x }}>
          {pages.map((i) => (
            <div
              key={CRATE_ITEMS[i].photo.id}
              className="absolute top-0 flex h-full w-full items-center justify-center"
              style={{
                left: i * pitch,
                background: '#444',
                visibility: i === index || paging ? 'visible' : 'hidden',
              }}
            >
              <span style={{ color: '#fff', fontSize: 28 * u, letterSpacing: '0.04em', fontWeight: 500 }}>
                {CRATE_ITEMS[i].categoryName} · {formatPage(CRATE_ITEMS[i].page)}
              </span>
            </div>
          ))}
        </motion.div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
};

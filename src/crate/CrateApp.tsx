import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CRATE_CATEGORIES, CRATE_ITEMS, formatPage } from './crateItems';
import { CrateEngine } from './crateEngine';
import { DEFAULT_PARAMS, DESIGN_H, DESIGN_W, SPREAD_ASPECT, poseCard, type CrateParams } from './crateLayout';
import { TunePanel } from './TunePanel';

const TAP_SLOP = 8;
const TAP_MAX_MS = 350;

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const readUnit = () => Math.min(window.innerWidth / DESIGN_W, window.innerHeight / DESIGN_H);

/**
 * Step-1 prototype of the "record crate" lookbook: grey placeholder cards only, to tune how
 * flipping through the stack feels before real spreads go in.
 */
export const CrateApp: React.FC = () => {
  const showTune = new URLSearchParams(window.location.search).get('tune') === '1';
  const paramsRef = useRef<CrateParams>({ ...DEFAULT_PARAMS });
  const [params, setParams] = useState<CrateParams>(paramsRef.current);
  const [unit, setUnit] = useState(readUnit);
  const unitRef = useRef(unit);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const shadeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const engineRef = useRef<CrateEngine | null>(null);
  const [current, setCurrent] = useState(0);
  const currentRef = useRef(0);
  const [openRect, setOpenRect] = useState<Rect | null>(null);
  const openIndexRef = useRef<number | null>(null);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const pointerRef = useRef<{
    id: number;
    x: number;
    y: number;
    t: number;
    card: number | null;
    wasSettled: boolean;
    dragging: boolean;
  } | null>(null);

  const applyFrame = useCallback((pos: number, settle: number) => {
    const p = paramsRef.current;
    const u = unitRef.current;
    for (let i = 0; i < CRATE_ITEMS.length; i += 1) {
      const el = cardRefs.current[i];
      if (!el) continue;
      const pose = poseCard(i - pos, settle, p, u);
      if (!pose.visible || openIndexRef.current === i) {
        if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden';
        continue;
      }
      el.style.visibility = 'visible';
      el.style.transform = pose.transform;
      el.style.zIndex = String(pose.zIndex);
      el.style.opacity = String(pose.opacity);
      const shade = shadeRefs.current[i];
      if (shade) shade.style.opacity = String(pose.focus);
    }
    const nearest = Math.min(CRATE_ITEMS.length - 1, Math.max(0, Math.round(pos)));
    if (nearest !== currentRef.current) {
      currentRef.current = nearest;
      setCurrent(nearest);
    }
  }, []);

  useEffect(() => {
    const engine = new CrateEngine(
      CRATE_ITEMS.length,
      () => paramsRef.current,
      () => unitRef.current,
      ({ pos, settle }) => applyFrame(pos, settle)
    );
    engineRef.current = engine;
    engine.kick();
    return () => engine.destroy();
  }, [applyFrame]);

  useLayoutEffect(() => {
    const onResize = () => {
      const u = readUnit();
      unitRef.current = u;
      setUnit(u);
      const e = engineRef.current;
      if (e) applyFrame(e.pos, e.settle);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [applyFrame]);

  const updateParams = useCallback(
    (next: CrateParams) => {
      paramsRef.current = next;
      setParams(next);
      const e = engineRef.current;
      if (e) applyFrame(e.pos, e.settle);
    },
    [applyFrame]
  );

  const openCard = useCallback((index: number) => {
    const el = cardRefs.current[index];
    if (!el) return;
    const r = el.getBoundingClientRect();
    openIndexRef.current = index;
    setOpenIndex(index);
    setOpenRect({ left: r.left, top: r.top, width: r.width, height: r.height });
  }, []);

  const closeCard = useCallback(() => {
    setOpenIndex(null);
  }, []);

  // Once the close animation finishes, give the card back to the stack
  const onOverlayGone = useCallback(() => {
    openIndexRef.current = null;
    setOpenRect(null);
    const e = engineRef.current;
    if (e) applyFrame(e.pos, e.settle);
  }, [applyFrame]);

  const handleTap = useCallback(
    (card: number | null) => {
      const e = engineRef.current;
      if (!e || card === null) return;
      if (card === e.current && !e.isMoving && e.settle > 0.5) openCard(card);
      else e.goTo(card);
    },
    [openCard]
  );

  const onPointerDown = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (openIndex !== null || pointerRef.current) return;
    const e = engineRef.current;
    if (!e) return;
    const cardEl = (ev.target as HTMLElement).closest<HTMLElement>('[data-card]');
    const wasSettled = !e.isMoving && e.settle > 0.5;
    pointerRef.current = {
      id: ev.pointerId,
      x: ev.clientX,
      y: ev.clientY,
      t: performance.now(),
      card: cardEl ? Number(cardEl.dataset.card) : null,
      wasSettled,
      dragging: false,
    };
    ev.currentTarget.setPointerCapture(ev.pointerId);
    // A moving stack is caught by the finger at once; a resting one waits until the finger
    // actually travels, so a tap does not make the centre card sink and rise again
    if (e.isMoving) {
      pointerRef.current.dragging = true;
      e.dragStart(ev.clientY, performance.now());
    }
  };

  const onPointerMove = (ev: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerRef.current;
    const e = engineRef.current;
    if (!e || start?.id !== ev.pointerId) return;
    if (!start.dragging) {
      if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < TAP_SLOP) return;
      start.dragging = true;
      e.dragStart(start.y, start.t);
    }
    e.dragMove(ev.clientY, performance.now());
  };

  const onPointerUp = (ev: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerRef.current;
    if (start?.id !== ev.pointerId) return;
    pointerRef.current = null;
    const e = engineRef.current;
    if (!e) return;
    const moved = Math.hypot(ev.clientX - start.x, ev.clientY - start.y);
    const isTap = ev.type === 'pointerup' && moved < TAP_SLOP && performance.now() - start.t < TAP_MAX_MS;
    if (start.dragging) e.dragEnd(performance.now());
    if (!isTap || start.card === null) return;
    if (start.wasSettled && start.card === e.current) openCard(start.card);
    else e.goTo(start.card);
  };

  // Wheel / trackpad needs a non-passive listener to stop the page from scrolling
  const stageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      if (openIndexRef.current !== null) return;
      const lineScale = ev.deltaMode === 1 ? 40 : ev.deltaMode === 2 ? window.innerHeight : 1;
      engineRef.current?.wheel(ev.deltaY * lineScale, performance.now());
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, []);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const e = engineRef.current;
      if (!e) return;
      if (openIndexRef.current !== null) {
        if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') closeCard();
        return;
      }
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowRight' || ev.key === 'PageDown') e.step(1);
      else if (ev.key === 'ArrowUp' || ev.key === 'ArrowLeft' || ev.key === 'PageUp') e.step(-1);
      else if (ev.key === 'Home') e.goTo(0);
      else if (ev.key === 'End') e.goTo(CRATE_ITEMS.length - 1);
      else if (ev.key === 'Enter' || ev.key === ' ') handleTap(e.current);
      else return;
      ev.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeCard, handleTap]);

  const u = unit;
  const cardW = params.cardWidth * u;
  const cardH = cardW / SPREAD_ASPECT;
  const active = CRATE_ITEMS[current];

  // Full-screen target: the whole spread, fitted inside the viewport
  const fitW = Math.min(window.innerWidth, window.innerHeight * SPREAD_ASPECT);
  const fitH = fitW / SPREAD_ASPECT;
  const fullRect: Rect = {
    left: (window.innerWidth - fitW) / 2,
    top: (window.innerHeight - fitH) / 2,
    width: fitW,
    height: fitH,
  };

  return (
    <div
      ref={stageRef}
      className="fixed inset-0 overflow-hidden bg-white text-black"
      style={{ touchAction: 'none', ['--u' as string]: `${u}px` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {/* Stack: every card shares one layout box at the stack centre, so perspective() inside each
          card's own transform gives them all one vanishing point without a perspective parent */}
      <div
        className="absolute"
        style={{ left: '50%', top: `calc(50% + ${(params.centerY - DESIGN_H / 2) * u}px)`, width: 0, height: 0 }}
      >
        {CRATE_ITEMS.map((item, i) => (
          <div
            key={item.photo.id}
            data-card={i}
            ref={(el) => {
              cardRefs.current[i] = el;
            }}
            className="absolute"
            style={{
              left: -cardW / 2,
              top: -cardH / 2,
              width: cardW,
              height: cardH,
              visibility: 'hidden',
              transformOrigin: '50% 50%',
              backfaceVisibility: 'hidden',
              WebkitBackfaceVisibility: 'hidden',
            }}
          >
            <PlaceholderCard label={`${item.categoryName} · ${formatPage(item.page)}`} u={u} />
            <div
              ref={(el) => {
                shadeRefs.current[i] = el;
              }}
              className="absolute inset-0 flex items-center justify-center"
              style={{ background: '#444', opacity: 0, outline: '1px solid #222', outlineOffset: -1 }}
            >
              <span style={{ color: '#fff', fontSize: 22 * u, letterSpacing: '0.04em', fontWeight: 500 }}>
                {item.categoryName} · {formatPage(item.page)}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Header */}
      <div
        className="pointer-events-none absolute font-bold"
        style={{ left: 24 * u, top: 22 * u, fontSize: 40 * u, lineHeight: 1, letterSpacing: '-0.01em' }}
      >
        DREAM
      </div>
      <div
        className="pointer-events-none absolute font-bold"
        style={{ right: 38 * u, top: 22 * u, fontSize: 40 * u, lineHeight: 1, letterSpacing: '-0.01em' }}
      >
        ON
      </div>

      {/* Category index */}
      <nav className="absolute" style={{ left: 24 * u, top: 398 * u }}>
        {CRATE_CATEGORIES.map((cat) => {
          const isActive = cat.id === active.categoryId;
          return (
            <button
              key={cat.id}
              type="button"
              onPointerDown={(ev) => ev.stopPropagation()}
              onClick={() => engineRef.current?.goTo(cat.firstIndex)}
              className="block text-left outline-none"
              style={{
                padding: `${8 * u}px 0`,
                fontSize: (isActive ? 34 : 19) * u,
                fontWeight: isActive ? 700 : 400,
                lineHeight: 1.15,
                letterSpacing: isActive ? '-0.01em' : '0.01em',
                transition: 'font-size 220ms cubic-bezier(.2,.7,.2,1), font-weight 220ms',
              }}
            >
              {cat.name}
            </button>
          );
        })}
      </nav>

      {/* Page number */}
      <div
        className="pointer-events-none absolute tabular-nums"
        style={{ right: 38 * u, top: (params.centerY - 12) * u, fontSize: 19 * u, lineHeight: 1 }}
      >
        {formatPage(active.page)}
      </div>

      {/* Full screen (step 1: placeholder only; step 4 swaps in pinch-zoom, cutouts and QR) */}
      <AnimatePresence onExitComplete={onOverlayGone}>
        {openIndex !== null && openRect && (
          <motion.div
            key="overlay"
            className="absolute inset-0"
            style={{ zIndex: 5000 }}
            onPointerDown={(ev) => ev.stopPropagation()}
            onClick={closeCard}
          >
            <motion.div
              className="absolute inset-0 bg-white"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            />
            <motion.div
              className="absolute flex items-center justify-center"
              style={{ background: '#444' }}
              initial={{ ...openRect }}
              animate={{ ...fullRect }}
              exit={{ ...openRect }}
              transition={{ type: 'spring', stiffness: 260, damping: 30, mass: 0.9 }}
            >
              <span style={{ color: '#fff', fontSize: 28 * u, letterSpacing: '0.04em', fontWeight: 500 }}>
                {CRATE_ITEMS[openIndex].categoryName} · {formatPage(CRATE_ITEMS[openIndex].page)}
              </span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {showTune && <TunePanel params={params} onChange={updateParams} />}
    </div>
  );
};

const PlaceholderCard: React.FC<{ label: string; u: number }> = ({ label, u }) => (
  <div
    className="absolute inset-0 flex items-end"
    style={{ background: '#E4E4E4', outline: '1px solid #6E6E6E', outlineOffset: -1 }}
  >
    <span style={{ padding: 14 * u, fontSize: 15 * u, color: '#8A8A8A', letterSpacing: '0.04em' }}>{label}</span>
  </div>
);

export default CrateApp;

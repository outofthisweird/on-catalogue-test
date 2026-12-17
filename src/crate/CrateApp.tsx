import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { CRATE_CATEGORIES, SLOT_OF, STACK_ITEMS, formatPage } from './crateItems';

// The stack works in slots (STACK_ITEMS order: each category's cover in front of its pages);
// `current` and `openIndex` below are slots, while the full-screen viewer speaks CRATE_ITEMS indices.
const CRATE_ITEMS = STACK_ITEMS;
import { CrateEngine } from './crateEngine';
import { BLUR_EDGE, BLUR_LEVELS, BLUR_PADS, BLUR_WIDTH, blurSrc } from './crateItems';
import {
  CRATE_STYLES,
  DEFAULT_PARAMS,
  DESIGN_H,
  DESIGN_W,
  SPREAD_ASPECT,
  poseCard,
  type CrateParams,
  type CrateStyle,
} from './crateLayout';
import { TunePanel } from './TunePanel';
import { ProgressiveBlur } from './ProgressiveBlur';
import { CrateViewer, type Rect } from './CrateViewer';
import { BitmapCanvas } from '../components/BitmapCanvas';
import { PinchZoomPreview, type PreviewSession } from '../components/PinchZoomPreview';
import { CutoutLightbox, type CutoutLightboxSession } from '../components/CutoutLightbox';
import { QrLightbox } from '../components/QrLightbox';
import type { CutoutPhoto, QrCodeItem } from '../data/testBuildFolders';
import { holdPrefetch } from '../lib/bitmapStore';

/** Cards are rasterised a bit larger than their box: the centre card is lifted and zoomed in 3D */
const CARD_RASTER_BOOST = 1.2;
/** Blurred copies hold no fine detail, so they are drawn at half size and scaled up */
const BLUR_RASTER = 0.5;
/** Blur layers are only kept for cards this close to the aim (they are never visible further out) */
const BLUR_WINDOW = 8;
/** Text and controls sit above every card and effect (cards go up to 2000; full screen is 5000) */
const TEXT_Z = 4000;
/** Without a touch for this long, the stack starts showing itself */
const IDLE_MS = 60_000;
/** Time each spread rests at the front, risen, while the stack shows itself (s) */
const SHOWCASE_HOLD_S = 1.4;
/** Depth of the soft-focus bands at the top and bottom of the stack (design px) */
const STACK_BLUR_BAND = 220;
/** Blur radii of the bands, inner to outer (CSS px); lighter than full screen's, since cards blur too */
const STACK_BLUR_RADII = [1, 2, 3, 5, 8];

const TAP_SLOP = 8;
const TAP_MAX_MS = 350;

const readUnit = () => Math.min(window.innerWidth / DESIGN_W, window.innerHeight / DESIGN_H);

/**
 * Step-1 prototype of the "record crate" lookbook: grey placeholder cards only, to tune how
 * flipping through the stack feels before real spreads go in.
 */
export const CrateApp: React.FC = () => {
  const query = new URLSearchParams(window.location.search);
  // The tuning sliders are a development tool only; published builds never show them
  const showTune = import.meta.env.DEV && query.get('tune') === '1';
  // Stack style under comparison (B/C switch, bottom left); ?style=paper|front opens on one
  const [style, setStyle] = useState<CrateStyle>(() => {
    const fromUrl = query.get('style');
    return CRATE_STYLES.some((s) => s.id === fromUrl) ? (fromUrl as CrateStyle) : 'front';
  });
  const styleRef = useRef(style);
  styleRef.current = style;
  const veilRefs = useRef<(HTMLDivElement | null)[]>([]);
  const blurRefs = useRef<(HTMLDivElement | null)[][]>([]);
  const sharpRefs = useRef<(HTMLDivElement | null)[]>([]);
  const paramsRef = useRef<CrateParams>({ ...DEFAULT_PARAMS });
  const [params, setParams] = useState<CrateParams>(paramsRef.current);
  const [unit, setUnit] = useState(readUnit);
  const unitRef = useRef(unit);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pageRef = useRef<HTMLDivElement | null>(null);
  const [cutoutSession, setCutoutSession] = useState<CutoutLightboxSession | null>(null);
  const [qrSession, setQrSession] = useState<{ qr: QrCodeItem; siblings: QrCodeItem[] } | null>(null);
  const [previewSession, setPreviewSession] = useState<PreviewSession | null>(null);
  // Men/women grouping in full screen: a plain on/off that stays as set until switched again
  const [grouped, setGrouped] = useState(false);
  const engineRef = useRef<CrateEngine | null>(null);
  const [current, setCurrent] = useState(0);
  const currentRef = useRef(0);
  const [openRect, setOpenRect] = useState<Rect | null>(null);
  const [closeRect, setCloseRect] = useState<Rect | null>(null);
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

  const applyFrame = useCallback((pos: number, settle: number, tilt: number = settle) => {
    const p = paramsRef.current;
    const u = unitRef.current;
    for (let i = 0; i < CRATE_ITEMS.length; i += 1) {
      const el = cardRefs.current[i];
      if (!el) continue;
      const pose = poseCard(i - pos, settle, p, u, styleRef.current, tilt);
      if (!pose.visible) {
        if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden';
        continue;
      }
      // The card open in full screen keeps its pose (closing flies back to it) but stays hidden
      el.style.visibility = openIndexRef.current === i ? 'hidden' : 'visible';
      el.style.transform = pose.transform;
      el.style.zIndex = String(pose.zIndex);
      el.style.opacity = String(pose.opacity);
      // Depth of field from pre-blurred Gaussian copies whose edges (frame included) blur out too.
      // Every level lies over the sharp card and fades in over the one below it. The layer under
      // a fading one always stays fully on, so a card never turns see-through mid-move.
      const layers = blurRefs.current[i];
      const sharp = sharpRefs.current[i];
      const b = layers ? pose.blur : 0;
      const base = Math.floor(b);
      const frac = b - base;
      if (sharp) {
        // The card at the aim gets a slightly heavier frame than the rest
        const ow = pose.focus > 0.5 ? '1.5px' : '1px';
        if (sharp.style.outlineWidth !== ow) sharp.style.outlineWidth = ow;
        const v = base === 0 ? '1' : '0';
        if (sharp.style.opacity !== v) {
          sharp.style.opacity = v;
          // '' inherits: an explicit 'visible' would show this layer even inside a hidden card
          sharp.style.visibility = v === '0' ? 'hidden' : '';
        }
      }
      if (layers) {
        for (let l = 1; l <= layers.length; l += 1) {
          const layer = layers[l - 1];
          if (!layer) continue;
          const o = l === base ? 1 : l === base + 1 ? frac : 0;
          const v = o > 0.01 ? o.toFixed(2) : '0';
          if (layer.style.opacity !== v) {
            layer.style.opacity = v;
            layer.style.visibility = v === '0' ? 'hidden' : '';
          }
        }
      }
      // Back of the paper: the print shows through, mirrored and washed out
      const veil = veilRefs.current[i];
      if (veil) veil.style.opacity = pose.backside ? '1' : '0';
    }
    // Decoding while the stack moves makes WebKit stutter: keep background decodes for quiet moments
    if (engineRef.current?.isMoving) holdPrefetch(250);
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
      ({ pos, settle, tilt }) => applyFrame(pos, settle, tilt)
    );
    engineRef.current = engine;
    // Open on the first category's cover, which now stands at the front of its group
    engine.jumpTo(SLOT_OF[0]);
    // Dev-only handle for inspecting frozen poses from the console
    if (import.meta.env.DEV) Object.assign(window, { __crate: { engine, applyFrame, paramsRef } });
    return () => engine.destroy();
  }, [applyFrame]);

  useLayoutEffect(() => {
    const onResize = () => {
      const u = readUnit();
      unitRef.current = u;
      setUnit(u);
      const e = engineRef.current;
      if (e) applyFrame(e.pos, e.settle, e.tilt);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [applyFrame]);

  const updateParams = useCallback(
    (next: CrateParams) => {
      paramsRef.current = next;
      setParams(next);
      const e = engineRef.current;
      if (e) applyFrame(e.pos, e.settle, e.tilt);
    },
    [applyFrame]
  );

  const cardRect = (index: number): Rect | null => {
    const el = cardRefs.current[index];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  };

  // Switching style re-poses the stack where it stands; so does a new aim, whose nearby cards
  // have just mounted their blur layers and would otherwise stay sharp until the next move
  useLayoutEffect(() => {
    const e = engineRef.current;
    if (e) applyFrame(e.pos, e.settle, e.tilt);
  }, [style, current, applyFrame]);

  const openCard = useCallback((index: number) => {
    const rect = cardRect(index);
    if (!rect) return;
    openIndexRef.current = index;
    setOpenIndex(index);
    setOpenRect(rect);
    setCloseRect(rect);
  }, []);

  // Paging in full screen moves the stack underneath, so closing lands on the right card
  const onViewerIndexChange = useCallback((itemIndex: number) => {
    const slot = SLOT_OF[itemIndex];
    openIndexRef.current = slot;
    setOpenIndex(slot);
    engineRef.current?.jumpTo(slot);
  }, []);

  const closeCard = useCallback(() => {
    const index = openIndexRef.current;
    if (index === null) return;
    setCloseRect(cardRect(index));
    setOpenIndex(null);
    setCutoutSession(null);
    setQrSession(null);
    setPreviewSession(null);
  }, []);

  // Once the close animation finishes, give the card back to the stack
  const onOverlayGone = useCallback(() => {
    openIndexRef.current = null;
    setOpenRect(null);
    const e = engineRef.current;
    if (e) applyFrame(e.pos, e.settle, e.tilt);
  }, [applyFrame]);

  // Idle showcase: on start, and after a minute without a touch, the stack walks through every
  // spread on its own, one at a time, then rewinds to the first and goes round again. Any touch,
  // wheel or key hands control straight back; left open, full screen closes back to the stack.
  useEffect(() => {
    let lastInput = -Infinity; // start in showcase mode
    const onInput = () => {
      lastInput = performance.now();
    };
    const opts = { capture: true, passive: true } as const;
    window.addEventListener('pointerdown', onInput, opts);
    window.addEventListener('wheel', onInput, opts);
    window.addEventListener('keydown', onInput, opts);
    const timer = window.setInterval(() => {
      const e = engineRef.current;
      if (!e || performance.now() - lastInput < IDLE_MS) return;
      if (openIndexRef.current !== null) {
        closeCard();
        return;
      }
      // Next card once this one has risen and been shown for a moment; the slow spring and the
      // gentle sink make each move flow on from the last rather than pop
      if (e.isMoving || e.restedFor() < SHOWCASE_HOLD_S) return;
      const last = CRATE_ITEMS.length - 1;
      e.goTo(e.current >= last ? 0 : e.current + 1, true);
    }, 100);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pointerdown', onInput, opts);
      window.removeEventListener('wheel', onInput, opts);
      window.removeEventListener('keydown', onInput, opts);
    };
  }, [closeCard]);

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
      // The full-screen viewer handles its own keys
      if (openIndexRef.current !== null) return;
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
  }, [handleTap]);

  // Live rect of a cutout on the full-screen spread (cutout lightbox opens from / returns to it)
  const getCutoutRect = useCallback(
    (cutoutId: string): Rect | null => {
      const page = pageRef.current;
      const cutout = openIndex !== null ? CRATE_ITEMS[openIndex].photo.cutouts?.find((c) => c.id === cutoutId) : null;
      if (!page || !cutout) return null;
      const r = page.getBoundingClientRect();
      return {
        left: r.left + (cutout.x / DESIGN_W) * r.width,
        top: r.top + (cutout.y / DESIGN_H) * r.height,
        width: (cutout.width / DESIGN_W) * r.width,
        height: (cutout.height / DESIGN_H) * r.height,
      };
    },
    [openIndex]
  );

  const getPreviewTarget = useCallback((): PreviewSession | null => {
    const page = pageRef.current;
    if (openIndex === null || !page || cutoutSession || qrSession) return null;
    const r = page.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    const photo = CRATE_ITEMS[openIndex].photo;
    return { photoId: photo.id, src: photo.src, homeRect: { left: r.left, top: r.top, width: r.width, height: r.height } };
  }, [openIndex, cutoutSession, qrSession]);

  const u = unit;
  const cardW = params.cardWidth * u;
  const cardH = cardW / SPREAD_ASPECT;
  const active = CRATE_ITEMS[current];

  // Full-screen target: the whole spread, fitted inside the viewport
  // Full screen leaves a strip on each side where the neighbouring spreads peek in
  const peek = Math.min(72, Math.max(20, window.innerWidth * 0.06));
  const fitW = Math.min(window.innerWidth - peek * 2, window.innerHeight * SPREAD_ASPECT);
  const fitH = fitW / SPREAD_ASPECT;
  const fullRect: Rect = {
    left: (window.innerWidth - fitW) / 2,
    top: (window.innerHeight - fitH) / 2,
    width: fitW,
    height: fitH,
  };

  const openItem = openIndex !== null ? CRATE_ITEMS[openIndex] : null;

  return (
    <>
    <div
      ref={stageRef}
      className="fixed inset-0 overflow-clip bg-white text-black"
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
              backfaceVisibility: style === 'paper' ? 'visible' : 'hidden',
              WebkitBackfaceVisibility: style === 'paper' ? 'visible' : 'hidden',
            }}
          >
            {params.dofBlur > 0 &&
              Math.abs(i - current) <= BLUR_WINDOW &&
              Array.from({ length: BLUR_LEVELS }, (_, k) => {
                // The copy runs past the card by its outline and margin, scaled from BLUR_WIDTH px
                const off = ((BLUR_PADS[k] + BLUR_EDGE) / BLUR_WIDTH) * cardW;
                const w = cardW + off * 2;
                const h = cardH + off * 2;
                return (
                  <div
                    key={k}
                    ref={(el) => {
                      (blurRefs.current[i] ??= [])[k] = el;
                    }}
                    className="pointer-events-none absolute"
                    style={{
                      left: -off,
                      top: -off,
                      width: w * BLUR_RASTER,
                      height: h * BLUR_RASTER,
                      transform: `scale(${1 / BLUR_RASTER})`,
                      transformOrigin: '0 0',
                      opacity: 0,
                      visibility: 'hidden',
                      zIndex: 2 + k,
                    }}
                  >
                    <BitmapCanvas
                      src={blurSrc(item.photo.src, k + 1)}
                      width={w * BLUR_RASTER}
                      height={h * BLUR_RASTER}
                    />
                  </div>
                );
              })}
            <div
              ref={(el) => {
                sharpRefs.current[i] = el;
              }}
              className="absolute inset-0"
              style={{ zIndex: 1, background: '#fff', outline: '1px solid rgba(0,0,0,0.14)' }}
            >
              <BitmapCanvas
                src={item.photo.src}
                width={cardW * CARD_RASTER_BOOST}
                height={cardH * CARD_RASTER_BOOST}
              />
            </div>
            <div
              ref={(el) => {
                veilRefs.current[i] = el;
              }}
              className="pointer-events-none absolute inset-0"
              style={{ zIndex: 6, background: 'rgba(250,250,248,0.8)', opacity: 0 }}
            />
          </div>
        ))}
      </div>

      {/* Soft focus toward the top and bottom of the stack (under the text, over the cards) */}
      <ProgressiveBlur side="top" size={STACK_BLUR_BAND * u} radii={STACK_BLUR_RADII} zIndex={TEXT_Z - 1} />
      <ProgressiveBlur side="bottom" size={STACK_BLUR_BAND * u} radii={STACK_BLUR_RADII} zIndex={TEXT_Z - 1} />

      {/* Header */}
      <div
        className="pointer-events-none absolute font-bold"
        style={{ left: 24 * u, top: 22 * u, fontSize: 40 * u, lineHeight: 1, letterSpacing: '-0.01em', zIndex: TEXT_Z }}
      >
        DREAM
      </div>
      <div
        className="pointer-events-none absolute font-bold"
        style={{ right: 38 * u, top: 22 * u, fontSize: 40 * u, lineHeight: 1, letterSpacing: '-0.01em', zIndex: TEXT_Z }}
      >
        ON
      </div>

      {/* Category index */}
      <nav className="absolute" style={{ left: 24 * u, top: 398 * u, zIndex: TEXT_Z }}>
        {CRATE_CATEGORIES.map((cat) => {
          const isActive = cat.id === active.categoryId;
          return (
            <button
              key={cat.id}
              type="button"
              onPointerDown={(ev) => ev.stopPropagation()}
              onClick={() => engineRef.current?.goTo(SLOT_OF[cat.firstIndex])}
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
        style={{ right: 38 * u, top: (params.centerY - 12) * u, fontSize: 19 * u, lineHeight: 1, zIndex: TEXT_Z }}
      >
        {formatPage(active.page)}
      </div>

      {/* Full screen (placeholder for now; step 4 swaps in pinch-zoom, cutouts and QR) */}
      <AnimatePresence custom={closeRect ?? openRect} onExitComplete={onOverlayGone}>
        {openIndex !== null && openRect && (
          <CrateViewer
            key="viewer"
            index={CRATE_ITEMS[openIndex].index}
            originRect={openRect}
            fullRect={fullRect}
            u={u}
            blocked={!!(cutoutSession || qrSession || previewSession)}
            lifted={!!previewSession}
            pageRef={pageRef}
            grouped={grouped}
            onGroupedChange={setGrouped}
            onIndexChange={onViewerIndexChange}
            onCutoutTap={(cutout, originRect) =>
              setCutoutSession({ photoId: CRATE_ITEMS[openIndex].photo.id, cutout, originRect })
            }
            onOpenQr={(qr, siblings) => setQrSession({ qr, siblings })}
            onClose={closeCard}
          />
        )}
      </AnimatePresence>

      {/* Style comparison switch */}
      <div
        className="absolute flex gap-1 rounded-full border border-black/10 bg-white/90 p-1 text-[11px] font-medium"
        style={{ left: 18 * u, bottom: 18 * u, zIndex: TEXT_Z }}
        onPointerDown={(ev) => ev.stopPropagation()}
      >
        {CRATE_STYLES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStyle(s.id)}
            className={`rounded-full px-3 py-1.5 outline-none transition-colors ${
              style === s.id ? 'bg-black text-white' : 'text-black/60 active:bg-black/10'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {showTune && <TunePanel params={params} onChange={updateParams} />}
    </div>

    {/* Layers over full screen, shared with the folder view: pinch-zoom, cutout and QR */}
    <PinchZoomPreview
      enabled={openItem !== null && !cutoutSession && !qrSession}
      getActiveTarget={getPreviewTarget}
      session={previewSession}
      onSessionChange={setPreviewSession}
    />
    <CutoutLightbox
      session={cutoutSession}
      spreadSrc={openItem?.photo.src ?? ''}
      siblings={openItem?.photo.cutouts ?? []}
      getOriginRect={getCutoutRect}
      onSelectCutout={(cutout: CutoutPhoto) =>
        setCutoutSession((prev) =>
          prev ? { ...prev, cutout, originRect: getCutoutRect(cutout.id) ?? prev.originRect } : prev
        )
      }
      onClose={() => setCutoutSession(null)}
    />
    <QrLightbox
      session={qrSession && openItem ? { photoId: openItem.photo.id, qr: qrSession.qr } : null}
      siblings={qrSession?.siblings ?? []}
      onSelectQr={(qr) => setQrSession((prev) => (prev ? { ...prev, qr } : prev))}
      onClose={() => setQrSession(null)}
    />
    </>
  );
};

export default CrateApp;

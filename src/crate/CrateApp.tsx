import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { CRATE_CATEGORIES, SLOT_OF, STACK_ITEMS, formatPage } from './crateItems';

// The stack works in slots (STACK_ITEMS order: each category's cover in front of its pages);
// `current` and `openIndex` below are slots, while the full-screen viewer speaks CRATE_ITEMS indices.
const CRATE_ITEMS = STACK_ITEMS;
import { CrateEngine } from './crateEngine';
import { BLUR_EDGE, BLUR_LEVELS, BLUR_PADS, BLUR_WIDTH, blurSrc } from './crateItems';
import {
  DEFAULT_PARAMS,
  DESIGN_H,
  DESIGN_W,
  SPREAD_ASPECT,
  poseCard,
  stackHalfWidth,
  type CrateParams,
} from './crateLayout';
import { TunePanel } from './TunePanel';
import { ProgressiveBlur } from './ProgressiveBlur';
import { CrateViewer, type Rect } from './CrateViewer';
import { BitmapCanvas } from '../components/BitmapCanvas';
import { PinchZoomPreview, type PreviewSession } from '../components/PinchZoomPreview';
import { CutoutLightbox, type CutoutLightboxSession } from '../components/CutoutLightbox';
import { QrLightbox } from '../components/QrLightbox';
import type { CutoutPhoto, QrCodeItem } from '../data/testBuildFolders';
import { holdPrefetch, warmDisplayBytes } from '../lib/bitmapStore';
import { registerServiceWorker } from '../lib/registerServiceWorker';
import { playPop, playTick, unlockTick } from './tickSound';
import { SOCK_TAB_ICON_SRC } from '../socks/sockCatalog';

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

/** Category dial: rows shown above and below the centred collection (2 + centre + 2 = 5) */
const DIAL_REACH = 2;
/** Category dial: distance between rows, and the extra room around the large centre row (design px) */
const DIAL_ROW = 46;
const DIAL_CENTRE_GAP = 12;
/** Category dial: font size of the outer rows and of the centred row (design px) */
const DIAL_FONT = 19;
const DIAL_FONT_ACTIVE = 34;
/** Labels are typeset at the large size and only ever scaled down, so they stay crisp on the GPU */
const DIAL_SMALL = DIAL_FONT / DIAL_FONT_ACTIVE;
/** Label slots kept in the DOM: the visible reach on both sides plus one entering at each edge */
const DIAL_POOL = DIAL_REACH * 2 + 3;
/** Half the height of the dial's touch area around the centre row (design px) */
const DIAL_HIT = 150;
/** How quickly the dial catches up with the stack (time constant, s) */
const DIAL_EASE_S = 0.07;
/** Seconds of flick velocity carried into the dial's landing notch */
const DIAL_FLICK = 0.12;
/** Most notches a flick may add beyond where the finger let go */
const DIAL_MAX_SPIN = 2;
/** Wheel / trackpad travel that turns the dial one notch (design px) */
const DIAL_WHEEL_PER_ROW = 90;
/** Rise of the front card (0–1) at which its pop sound plays: the very start of the lift */
const POP_AT = 0.04;

const SLOT_COUNT = CRATE_ITEMS.length;
const CATEGORY_COUNT = CRATE_CATEGORIES.length;
/** First stack slot of each category's group, plus the slot count as a closing bound */
const GROUP_START: number[] = [
  ...CRATE_CATEGORIES.map((_, k) => CRATE_ITEMS.findIndex((item) => item.categoryIndex === k)),
  SLOT_COUNT,
];
/** Stack slot of each category's cover (the card a dial label jumps to) */
const COVER_SLOT: number[] = CRATE_CATEGORIES.map((cat) => SLOT_OF[cat.firstIndex]);

const wrap = (i: number, n: number) => ((i % n) + n) % n;
/** Signed distance from the scroll position to a card, the short way round the loop */
const loopDistance = (i: number, pos: number) => {
  const d = i - pos;
  return d - SLOT_COUNT * Math.round(d / SLOT_COUNT);
};

/**
 * Where the category dial points for a scroll position, unwrapped across laps. It holds still on a
 * collection while any of its cards is in front and turns one notch only during the single step
 * from a group's last card to the next group's first, following the finger through that step.
 */
function dialValue(pos: number) {
  const lap = Math.floor(pos / SLOT_COUNT);
  const p = pos - lap * SLOT_COUNT;
  let k = 0;
  while (k < CATEGORY_COUNT - 1 && p >= GROUP_START[k + 1]) k += 1;
  const last = GROUP_START[k + 1] - 1;
  return lap * CATEGORY_COUNT + k + Math.max(0, p - last);
}

/**
 * Inverse of the dial for its own gestures: a dial reading (unwrapped) to a stack position, moving
 * evenly from one collection's cover to the next. This is the gearing between dial and stack: one
 * notch of the dial runs through a whole collection of cards.
 */
function dialToPos(c: number) {
  const lap = Math.floor(c / CATEGORY_COUNT);
  const k = Math.floor(c - lap * CATEGORY_COUNT);
  const t = c - lap * CATEGORY_COUNT - k;
  const from = lap * SLOT_COUNT + COVER_SLOT[k];
  const to = k + 1 < CATEGORY_COUNT ? lap * SLOT_COUNT + COVER_SLOT[k + 1] : (lap + 1) * SLOT_COUNT + COVER_SLOT[0];
  return from + (to - from) * t;
}

/** Click sounds compared side by side with ?ab=1 on the dev server */

const TAP_SLOP = 8;
const TAP_MAX_MS = 350;

const readUnit = () => Math.min(window.innerWidth / DESIGN_W, window.innerHeight / DESIGN_H);

interface CrateAppProps {
  onOpenSocks?: () => void;
}

/**
 * Step-1 prototype of the "record crate" lookbook: grey placeholder cards only, to tune how
 * flipping through the stack feels before real spreads go in.
 */
export const CrateApp: React.FC<CrateAppProps> = ({ onOpenSocks }) => {
  const query = new URLSearchParams(window.location.search);
  // The tuning sliders are a development tool only; published builds never show them
  const showTune = import.meta.env.DEV && query.get('tune') === '1';
  // Side-by-side sound trial: a switch on the stack for flipping between two clicks while scrolling
  const veilRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dialRefs = useRef<(HTMLButtonElement | null)[]>([]);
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
  const handSpunRef = useRef(false);
  const lastSettleRef = useRef(1);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  // Category dial state. `shown` is what is drawn, easing toward `target`; `lock` holds the dial on
  // a reading of its own while a dial gesture (or the landing after one) drives the stack.
  const dialRef = useRef({
    shown: 0,
    target: 0,
    lock: null as number | null,
    gesture: false,
    wheelC: null as number | null,
    wheelTimer: 0,
    notch: 0,
    raf: 0,
    last: 0,
  });
  const dialPointerRef = useRef<{
    id: number;
    y: number;
    startC: number;
    c: number;
    dragging: boolean;
    samples: { t: number; c: number }[];
  } | null>(null);
  const pointerRef = useRef<{
    id: number;
    x: number;
    y: number;
    t: number;
    card: number | null;
    wasSettled: boolean;
    dragging: boolean;
  } | null>(null);

  // Draw the dial at a reading: each label is its own GPU layer, so turning only moves layers and
  // never repaints text; styles are written only when they change
  const renderDial = useCallback((c: number) => {
    const u = unitRef.current;
    const base = Math.floor(c) - DIAL_REACH - 1;
    for (let n = 0; n < DIAL_POOL; n += 1) {
      const el = dialRefs.current[n];
      if (!el) continue;
      const j = base + n;
      const off = j - c;
      const ao = Math.abs(off);
      const name = CRATE_CATEGORIES[wrap(j, CATEGORY_COUNT)].name;
      if (el.textContent !== name) el.textContent = name;
      const key = String(j);
      if (el.dataset.dial !== key) el.dataset.dial = key;
      const near = Math.max(0, 1 - ao);
      const y = Math.sign(off) * (DIAL_ROW * ao + DIAL_CENTRE_GAP * Math.min(1, ao));
      const scale = DIAL_SMALL + (1 - DIAL_SMALL) * near * near * (3 - 2 * near);
      const transform = `translate3d(0, ${(y * u).toFixed(1)}px, 0) translateY(-50%) scale(${scale.toFixed(3)})`;
      if (el.style.transform !== transform) el.style.transform = transform;
      const opacity =
        ao <= DIAL_REACH ? 1 - 0.55 * (ao / DIAL_REACH) ** 1.5 : Math.max(0, DIAL_REACH + 1 - ao) * 0.45;
      const o = opacity.toFixed(2);
      if (el.style.opacity !== o) el.style.opacity = o;
      const pe = opacity > 0.2 ? '' : 'none';
      if (el.style.pointerEvents !== pe) el.style.pointerEvents = pe;
      const weight = ao < 0.5 ? '700' : '400';
      if (el.style.fontWeight !== weight) el.style.fontWeight = weight;
    }
  }, []);

  // The dial's own little loop: eases the drawn reading toward the stack (or toward the dial's own
  // gesture) and clicks a notch as each collection passes the centre during a dial gesture
  const dialTick = useCallback(
    (now: number) => {
      const d = dialRef.current;
      d.raf = 0;
      const dt = Math.min(0.05, Math.max(0, (now - d.last) / 1000));
      d.last = now;
      const e = engineRef.current;
      // A dial landing ends once the stack has come to rest under it
      if (d.lock !== null && !d.gesture && d.wheelC === null && e && !e.isMoving) d.lock = null;
      d.target = d.lock ?? (e ? dialValue(e.pos) : 0);
      // The stack folds back into its first lap when it lands: follow without a visible jump
      d.shown += CATEGORY_COUNT * Math.round((d.target - d.shown) / CATEGORY_COUNT);
      if (d.gesture) d.shown = d.target;
      else d.shown += (d.target - d.shown) * (1 - Math.exp(-dt / DIAL_EASE_S));
      if (Math.abs(d.target - d.shown) < 0.0005) d.shown = d.target;
      const notch = Math.round(d.shown);
      if (wrap(notch, CATEGORY_COUNT) !== wrap(d.notch, CATEGORY_COUNT) && d.lock !== null) playTick(true);
      d.notch = notch;
      renderDial(d.shown);
      if (d.shown !== d.target || d.lock !== null) d.raf = requestAnimationFrame(dialTick);
    },
    [renderDial]
  );

  const kickDial = useCallback(() => {
    const d = dialRef.current;
    if (d.raf) return;
    d.last = performance.now();
    d.raf = requestAnimationFrame(dialTick);
  }, [dialTick]);

  /** Hand the dial back to the stack (any touch, wheel or key on the stack itself) */
  const releaseDial = useCallback(() => {
    const d = dialRef.current;
    window.clearTimeout(d.wheelTimer);
    d.wheelC = null;
    d.gesture = false;
    d.lock = null;
  }, []);

  /** The dial's reading right now, in the same lap as the stack */
  const dialStart = () => {
    const d = dialRef.current;
    const e = engineRef.current;
    return e ? d.shown + CATEGORY_COUNT * Math.round((dialValue(e.pos) - d.shown) / CATEGORY_COUNT) : d.shown;
  };

  /** Turn the dial to a notch and let the stack follow to that collection's cover */
  const landDial = useCallback(
    (notch: number) => {
      const d = dialRef.current;
      d.gesture = false;
      d.lock = notch;
      engineRef.current?.goToRaw(dialToPos(notch));
      kickDial();
    },
    [kickDial]
  );

  const applyFrame = useCallback((pos: number, settle: number, tilt: number = settle) => {
    const p = paramsRef.current;
    const u = unitRef.current;
    const stacked: { i: number; z: number }[] = [];
    for (let i = 0; i < CRATE_ITEMS.length; i += 1) {
      const el = cardRefs.current[i];
      if (!el) continue;
      const pose = poseCard(loopDistance(i, pos), settle, p, u, tilt);
      if (!pose.visible) {
        if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden';
        continue;
      }
      // The card open in full screen keeps its pose (closing flies back to it) but stays hidden
      el.style.visibility = openIndexRef.current === i ? 'hidden' : 'visible';
      el.style.transform = pose.transform;
      stacked.push({ i, z: pose.zIndex });
      const opacity = String(pose.opacity);
      if (el.style.opacity !== opacity) el.style.opacity = opacity;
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
    // Overlap order: hand out z-index by place in the pile rather than the raw rank value, so a
    // card's z-index only changes when two cards actually swap. Every change makes the browser
    // re-sort its GPU layers, and the raw value changed on several cards every frame. Equal ranks
    // keep DOM order (the later card on top), exactly as equal z-index values did. Counted down
    // from the top card, since cards come and go at the bottom of the pile.
    stacked.sort((a, b) => b.z - a.z || b.i - a.i);
    for (let k = 0; k < stacked.length; k += 1) {
      const el = cardRefs.current[stacked[k].i]!;
      const z = String(1000 - k);
      if (el.style.zIndex !== z) el.style.zIndex = z;
    }
    // Decoding while the stack moves makes WebKit stutter: keep background decodes for quiet moments
    if (engineRef.current?.isMoving) holdPrefetch(250);

    kickDial();

    // After a person's spin (stack or dial) comes to rest, the front card pops up with a "tok"
    const eng = engineRef.current;
    if (eng?.isSoft) handSpunRef.current = false;
    else if (eng?.isMoving && openIndexRef.current === null) handSpunRef.current = true;
    if (
      handSpunRef.current &&
      eng &&
      !eng.isMoving &&
      openIndexRef.current === null &&
      lastSettleRef.current < POP_AT &&
      settle >= POP_AT
    ) {
      handSpunRef.current = false;
      playPop();
    }
    lastSettleRef.current = settle;

    const nearest = wrap(Math.round(pos), SLOT_COUNT);
    if (nearest !== currentRef.current) {
      // A detent click for every card passed under a person's hand (never in the idle showcase,
      // nor while full screen pages the stack underneath)
      const engine = engineRef.current;
      // (a dial gesture clicks once per collection instead)
      if (engine?.isMoving && !engine.isSoft && openIndexRef.current === null && dialRef.current.lock === null) {
        playTick(CRATE_ITEMS[nearest].categoryIndex !== CRATE_ITEMS[currentRef.current].categoryIndex);
      }
      currentRef.current = nearest;
      setCurrent(nearest);
    }
  }, [kickDial]);

  useEffect(() => {
    const engine = new CrateEngine(
      CRATE_ITEMS.length,
      () => paramsRef.current,
      () => unitRef.current,
      ({ pos, settle, tilt }) => applyFrame(pos, settle, tilt)
    );
    engineRef.current = engine;
    // Open on the Running cover, which stands at the front of its group
    engine.jumpTo(SLOT_OF[CRATE_CATEGORIES.find((c) => c.id === 'running')?.firstIndex ?? 0]);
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

  // A new aim re-poses the stack where it stands: its nearby cards
  // have just mounted their blur layers and would otherwise stay sharp until the next move
  useLayoutEffect(() => {
    const e = engineRef.current;
    if (e) applyFrame(e.pos, e.settle, e.tilt);
  }, [current, applyFrame]);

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

  // Quietly download the display images in stack order, then let the service worker fill the
  // offline cache, so precaching never competes with what is on screen
  useEffect(() => {
    let cancelled = false;
    warmDisplayBytes(CRATE_ITEMS.map((item) => item.photo.src)).then(() => {
      if (!cancelled) registerServiceWorker();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Sound may only start from a tap or key press: wake the click synth on the first one
  useEffect(() => {
    const opts = { capture: true, passive: true } as const;
    window.addEventListener('pointerdown', unlockTick, opts);
    window.addEventListener('touchend', unlockTick, opts);
    window.addEventListener('keydown', unlockTick, opts);
    return () => {
      window.removeEventListener('pointerdown', unlockTick, opts);
      window.removeEventListener('touchend', unlockTick, opts);
      window.removeEventListener('keydown', unlockTick, opts);
    };
  }, []);

  // Idle showcase: on start, and after a minute without a touch, the stack walks through every
  // spread on its own, one at a time, going round the endless loop. Any touch,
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
      e.goTo(e.current - 1, true);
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
    releaseDial();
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
      const delta = ev.deltaY * lineScale;
      const e = engineRef.current;
      if (!e) return;
      if ((ev.target as Element | null)?.closest?.('[data-dial-nav]')) {
        // Over the dial: turn the dial (a notch per DIAL_WHEEL_PER_ROW) and let the stack follow
        const d = dialRef.current;
        if (d.wheelC === null) d.wheelC = dialStart();
        d.wheelC += delta / (DIAL_WHEEL_PER_ROW * unitRef.current);
        d.lock = d.wheelC;
        e.scrub(dialToPos(d.wheelC));
        kickDial();
        window.clearTimeout(d.wheelTimer);
        d.wheelTimer = window.setTimeout(() => {
          const c = d.wheelC;
          d.wheelC = null;
          if (c !== null) landDial(Math.round(c));
        }, 140);
        return;
      }
      releaseDial();
      e.wheel(delta, performance.now());
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [kickDial, landDial, releaseDial]);

  // Dial gestures: drag to turn it (the stack follows at the dial's gearing), flick to spin, tap a
  // name to go to that collection
  const onDialPointerDown = (ev: React.PointerEvent<HTMLElement>) => {
    ev.stopPropagation();
    if (openIndex !== null || dialPointerRef.current) return;
    const d = dialRef.current;
    window.clearTimeout(d.wheelTimer);
    d.wheelC = null;
    const startC = dialStart();
    dialPointerRef.current = {
      id: ev.pointerId,
      y: ev.clientY,
      startC,
      c: startC,
      dragging: false,
      samples: [{ t: performance.now(), c: startC }],
    };
    ev.currentTarget.setPointerCapture(ev.pointerId);
  };

  const onDialPointerMove = (ev: React.PointerEvent<HTMLElement>) => {
    const g = dialPointerRef.current;
    const e = engineRef.current;
    if (!g || !e || g.id !== ev.pointerId) return;
    const dy = ev.clientY - g.y;
    if (!g.dragging) {
      if (Math.abs(dy) < TAP_SLOP) return;
      g.dragging = true;
    }
    const d = dialRef.current;
    g.c = g.startC - dy / ((DIAL_ROW + DIAL_CENTRE_GAP / 2) * unitRef.current);
    const now = performance.now();
    g.samples.push({ t: now, c: g.c });
    while (g.samples.length > 2 && g.samples[0].t < now - 100) g.samples.shift();
    d.gesture = true;
    d.lock = g.c;
    e.scrub(dialToPos(g.c));
    kickDial();
  };

  const onDialPointerUp = (ev: React.PointerEvent<HTMLElement>) => {
    const g = dialPointerRef.current;
    if (!g || g.id !== ev.pointerId) return;
    dialPointerRef.current = null;
    if (g.dragging) {
      const first = g.samples[0];
      const last = g.samples[g.samples.length - 1];
      const span = (last.t - first.t) / 1000;
      const vel = span > 0 && performance.now() - last.t < 80 ? (last.c - first.c) / span : 0;
      // A flick spins on a little, but never more than a few collections
      const spin = Math.max(-DIAL_MAX_SPIN, Math.min(DIAL_MAX_SPIN, vel * DIAL_FLICK));
      landDial(Math.round(g.c + spin));
      return;
    }
    if (ev.type !== 'pointerup') return;
    // A tap: turn to the tapped name's own place on the loop, so the dial rolls the way it reads
    const label = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>('[data-dial]');
    const j = Number(label?.dataset.dial);
    if (label && Number.isFinite(j)) landDial(j);
  };

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const e = engineRef.current;
      if (!e) return;
      // The full-screen viewer handles its own keys
      if (openIndexRef.current !== null) return;
      if (ev.target instanceof HTMLButtonElement && ev.target.dataset.dial) return;
      releaseDial();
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
  }, [handleTap, releaseDial]);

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
  // How far the cards can reach sideways: the edge blur only needs to work over that stretch
  const stackReach = useMemo(() => stackHalfWidth(params), [params]);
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
              backfaceVisibility: 'visible',
              WebkitBackfaceVisibility: 'visible',
            }}
          >
            {params.dofBlur > 0 &&
              Math.abs(loopDistance(i, current)) <= BLUR_WINDOW &&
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
      <ProgressiveBlur side="top" size={STACK_BLUR_BAND * u} span={stackReach * u} radii={STACK_BLUR_RADII} zIndex={TEXT_Z - 1} />
      <ProgressiveBlur side="bottom" size={STACK_BLUR_BAND * u} span={stackReach * u} radii={STACK_BLUR_RADII} zIndex={TEXT_Z - 1} />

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

      {/* Category dial: an endless wheel of collections, five in view, with the one in front always
          centred level with the stack. Drag, flick or scroll it to turn it; tap a name to go there.
          Labels, positions and sizes are drawn by renderDial. */}
      <nav
        data-dial-nav=""
        className="absolute"
        style={{
          left: 0,
          top: (params.centerY - DIAL_HIT) * u,
          width: 340 * u,
          height: DIAL_HIT * 2 * u,
          zIndex: TEXT_Z,
          touchAction: 'none',
        }}
        onPointerDown={onDialPointerDown}
        onPointerMove={onDialPointerMove}
        onPointerUp={onDialPointerUp}
        onPointerCancel={onDialPointerUp}
      >
        {Array.from({ length: DIAL_POOL }, (_, n) => (
          <button
            key={n}
            type="button"
            ref={(el) => {
              dialRefs.current[n] = el;
            }}
            onClick={(ev) => {
              // Keyboard only (detail 0): pointer taps are handled by the dial's own gesture
              if (ev.detail !== 0) return;
              const j = Number(ev.currentTarget.dataset.dial);
              if (Number.isFinite(j)) landDial(j);
            }}
            className="absolute whitespace-nowrap text-left outline-none"
            style={{
              left: 24 * u,
              top: DIAL_HIT * u,
              padding: `${4 * u}px 0`,
              fontSize: DIAL_FONT_ACTIVE * u,
              lineHeight: 1.15,
              letterSpacing: '-0.005em',
              transformOrigin: '0 50%',
              willChange: 'transform, opacity',
              opacity: 0,
            }}
          />
        ))}
      </nav>

      {/* Page number */}
      <div
        className="pointer-events-none absolute tabular-nums"
        style={{ right: 38 * u, top: (params.centerY - 12) * u, fontSize: 19 * u, lineHeight: 1, zIndex: TEXT_Z }}
      >
        {formatPage(active.page)}
      </div>

      {/* Bottom-right single sock cutout icon -> switches to the Socks tab */}
      {onOpenSocks && (
        <button
          type="button"
          data-socks-entry=""
          aria-label="양말 컬렉션 보기"
          onPointerDown={(ev) => {
            ev.stopPropagation();
            unlockTick();
          }}
          onClick={(ev) => {
            ev.stopPropagation();
            unlockTick();
            playPop();
            onOpenSocks();
          }}
          className="absolute border-0 bg-transparent p-0 outline-none cursor-pointer transition-transform duration-150 hover:scale-[1.08] hover:-rotate-2 active:scale-95"
          style={{
            right: 34 * u,
            bottom: 24 * u,
            height: 76 * u,
            zIndex: TEXT_Z,
            WebkitTapHighlightColor: 'transparent',
          }}
        >
          <img
            src={SOCK_TAB_ICON_SRC}
            alt="On Socks"
            draggable={false}
            className="pointer-events-none block h-full w-auto object-contain select-none"
          />
        </button>
      )}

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

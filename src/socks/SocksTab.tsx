import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_PARAMS, DESIGN_H, DESIGN_W } from '../crate/crateLayout';
import { playPop, playTick, unlockTick } from '../crate/tickSound';
import { registerServiceWorker } from '../lib/registerServiceWorker';
import {
  SOCK_CATEGORIES,
  SOCK_RING_COUNT,
  swatchBackground,
  type SockProduct,
  type SockVariant,
} from './sockCatalog';
import { getQrSvgData } from './sockQr';

/** Same header & category dial geometry as CrateApp so switching tabs feels seamless */
const TEXT_Z = 4000;
/** 3 categories (RUNNING / ALL DAY / TENNIS): show 1 above + active + 1 below so no label repeats */
const DIAL_REACH = 1;
const DIAL_ROW = 46;
const DIAL_CENTRE_GAP = 12;
const DIAL_FONT = 19;
const DIAL_FONT_ACTIVE = 34;
const DIAL_SMALL = DIAL_FONT / DIAL_FONT_ACTIVE;
const DIAL_POOL = DIAL_REACH * 2 + 3;
const DIAL_HIT = 130;
const DIAL_EASE_S = 0.07;
const DIAL_FLICK = 0.12;
const DIAL_MAX_SPIN = 2;
const DIAL_WHEEL_PER_ROW = 90;
const TAP_SLOP = 8;
/** Return automatically to the concentric screensaver after 60s without input (matches CrateApp) */
const IDLE_MS = 60_000;

const CAT_COUNT = SOCK_CATEGORIES.length;

// 5 concentric overview/screensaver rings (91% horizontal center):
// ring 0 = TENNIS, ring 1 = ALL DAY, ring 2 = RUNNING 3순위, ring 3 = RUNNING 2순위, ring 4 = RUNNING 1순위
const RING_RADIUS_FRACS = [0.24, 0.46, 0.68, 0.90, 1.12];
const RING_SOCK_SCALES = [0.160, 0.172, 0.184, 0.196, 0.208];
const RING_REPEAT_COUNTS = [3, 1, 2, 2, 5];
const RING_BASE_ANGLES = [-Math.PI * 0.18, -Math.PI * 0.11, -Math.PI * 0.06, -Math.PI * 0.03, 0];
const RING_ORBIT_SPEEDS = [0.020, 0.017, 0.014, 0.012, 0.010];
const CENTER_X_RATIO = 0.91;

const readUnit = () => Math.min(window.innerWidth / DESIGN_W, window.innerHeight / DESIGN_H);
const wrap = (i: number, n: number) => ((i % n) + n) % n;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};
const lerpAngleDeg = (fromDeg: number, toDeg: number, t: number) => {
  const diff = ((((toDeg - fromDeg) % 360) + 540) % 360) - 180;
  return fromDeg + diff * t;
};
const normalizeAngle = (rad: number) => {
  let a = rad % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
};
const shortestLoopDelta = (idx: number, pos: number, n: number) => {
  if (n <= 1) return 0;
  let d = (idx - pos) % n;
  if (d > n / 2) d -= n;
  if (d < -n / 2) d += n;
  return d;
};

/** Categories with 2 or 4 products double their arc slots ([A,B,A,B] or [A,B,C,D,A,B,C,D])
 *  so the 5-up visible arc (-2..+2) stays completely full and symmetric with zero empty side slots. */
const getArcSlotCount = (catIdx: number) => {
  const n = SOCK_CATEGORIES[catIdx].products.length;
  return n === 2 || n === 4 ? n * 2 : n;
};

interface SockSpriteDef {
  key: string;
  catIdx: number;
  ringIndex: number;
  prodIdx: number;
  variantIdx: number;
  slotIdx: number;
  totalInRing: number;
  /** Whether this sprite appears as a product hero on the curved arc */
  isArcHero: boolean;
  /** Duplicate hero copy used only in arc mode so 4-product categories fill all 5 visible slots
   *  without overcrowding their concentric ring in overview/screensaver mode */
  isArcOnly: boolean;
  /** Slot index along the arc loop (0..arcSlotCount-1); -1 for non-hero sprites */
  arcSlotIdx: number;
  product: SockProduct;
  variant: SockVariant;
}

interface SocksTabProps {
  onReturnToCrate: () => void;
}

export const SocksTab: React.FC<SocksTabProps> = ({ onReturnToCrate }) => {
  const [unit, setUnit] = useState(readUnit);
  const unitRef = useRef(unit);
  const [mode, setMode] = useState<'arc' | 'overview'>('arc');
  const [activeCatIdx, setActiveCatIdx] = useState(0);
  const [snappedProdIdx, setSnappedProdIdx] = useState(0);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [flippedVariantIdx, setFlippedVariantIdx] = useState(-1);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dialRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sockBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sockImgRefs = useRef<(HTMLImageElement | null)[]>([]);
  const hitCircleRefs = useRef<(SVGCircleElement | null)[]>([]);

  // Flatten all ring sprites grouped by concentric ringIndex (Running 1/2/3 each get their own ring)
  const { sprites, ringTotals, ringCatIdx, catMinRing } = useMemo(() => {
    const list: SockSpriteDef[] = [];
    const totals = new Array<number>(SOCK_RING_COUNT).fill(0);
    const catByRing = new Array<number>(SOCK_RING_COUNT).fill(0);
    const minRingByCat = SOCK_CATEGORIES.map(() => Infinity);

    const ringBuckets: {
      catIdx: number;
      product: SockProduct;
      prodIdx: number;
      variant: SockVariant;
      variantIdx: number;
    }[][] = Array.from({ length: SOCK_RING_COUNT }, () => []);

    SOCK_CATEGORIES.forEach((cat, catIdx) => {
      cat.products.forEach((product, prodIdx) => {
        const r = product.ringIndex;
        catByRing[r] = catIdx;
        if (r < minRingByCat[catIdx]) minRingByCat[catIdx] = r;
        product.variants.forEach((variant, variantIdx) => {
          ringBuckets[r].push({ catIdx, product, prodIdx, variant, variantIdx });
        });
      });
    });

    for (let r = 0; r < SOCK_RING_COUNT; r += 1) {
      const base = ringBuckets[r];
      const repeats = RING_REPEAT_COUNTS[r] || 1;
      const totalInRing = base.length * repeats;
      totals[r] = totalInRing;
      let slot = 0;
      for (let rep = 0; rep < repeats; rep += 1) {
        for (const item of base) {
          const slotIdx = slot++;
          const prodCount = SOCK_CATEGORIES[item.catIdx].products.length;
          const needsDoubleArc = prodCount === 2 || prodCount === 4;
          const isArcHero = item.variantIdx === 0 && (rep === 0 || (needsDoubleArc && rep === 1));
          const arcSlotIdx = isArcHero ? item.prodIdx + rep * prodCount : -1;
          list.push({
            key: `${r}-${item.product.id}-${item.variant.sku}-${rep}`,
            catIdx: item.catIdx,
            ringIndex: r,
            prodIdx: item.prodIdx,
            variantIdx: item.variantIdx,
            slotIdx,
            totalInRing,
            isArcHero,
            isArcOnly: false,
            arcSlotIdx,
            product: item.product,
            variant: item.variant,
          });
          // When a 2- or 4-product category has repeats === 1 on its overview ring (e.g. ALL DAY's 12-sock ring),
          // add an arc-only 2nd hero copy so the arc has 8 full slots while keeping the screensaver ring uncrowded.
          if (item.variantIdx === 0 && rep === 0 && needsDoubleArc && repeats === 1) {
            list.push({
              key: `${r}-${item.product.id}-${item.variant.sku}-arc2`,
              catIdx: item.catIdx,
              ringIndex: r,
              prodIdx: item.prodIdx,
              variantIdx: item.variantIdx,
              slotIdx,
              totalInRing,
              isArcHero: true,
              isArcOnly: true,
              arcSlotIdx: item.prodIdx + prodCount,
              product: item.product,
              variant: item.variant,
            });
          }
        }
      }
    }

    return {
      sprites: list,
      ringTotals: totals,
      ringCatIdx: catByRing,
      catMinRing: minRingByCat,
    };
  }, []);

  // Mutable animation state (driven at display refresh rate without React churn)
  const simRef = useRef({
    mode: 'arc' as 'arc' | 'overview',
    zoom: 1,
    zoomTarget: 1,
    activeCatIdx: 0,
    hoveredCatIdx: -1,
    // Smooth per-category overview hover opacity (replaces CSS opacity transition that caused mount flash)
    catHoverOpacity: SOCK_CATEGORIES.map(() => 1),
    ringAngles: Array.from({ length: SOCK_RING_COUNT }, (_, r) => RING_BASE_ANGLES[r] || 0),
    arcPos: 0,
    arcTarget: 0,
    arcVelocity: 0,
    arcDragging: false,
    snappedProdIdx: 0,
    // Dial physics matching CrateApp
    dialShown: 0,
    dialTarget: 0,
    dialGesture: false,
    dialNotch: 0,
    dialWheelC: null as number | null,
    dialWheelTimer: 0,
    arcWheelTimer: 0,
    needsRender: true,
    lastSvgVw: 0,
    lastSvgVh: 0,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  });

  const dragRef = useRef<{
    id: number;
    downX: number;
    downY: number;
    lastX: number;
    lastT: number;
    moved: boolean;
    captured: boolean;
    onBackdrop: boolean;
  } | null>(null);

  const dialPointerRef = useRef<{
    id: number;
    y: number;
    startC: number;
    c: number;
    dragging: boolean;
    samples: { t: number; c: number }[];
  } | null>(null);

  const dragSuppressUntilRef = useRef(0);

  // Sync every arc-hero copy of a product so duplicated 2-item arc slots (e.g. Tennis A-B-A) stay consistent
  const setPrimaryProductImage = useCallback(
    (catIdx: number, productId: string, variantIdx: number) => {
      const cat = SOCK_CATEGORIES[catIdx];
      const prod = cat?.products.find((p) => p.id === productId);
      if (!prod) return;
      const v = prod.variants[variantIdx] || prod.variants[0];
      for (let i = 0; i < sprites.length; i += 1) {
        const sp = sprites[i];
        if (sp.catIdx === catIdx && sp.isArcHero && sp.product.id === productId) {
          const img = sockImgRefs.current[i];
          if (img && img.getAttribute('src') !== v.image) {
            img.src = v.image;
            img.alt = `${prod.name} — ${v.color}`;
          }
        }
      }
    },
    [sprites]
  );

  const resetCategoryPrimaryImages = useCallback(
    (catIdx: number) => {
      const cat = SOCK_CATEGORIES[catIdx];
      if (!cat) return;
      for (const p of cat.products) {
        setPrimaryProductImage(catIdx, p.id, 0);
      }
    },
    [setPrimaryProductImage]
  );

  const updateSnappedProduct = useCallback(
    (rawArcSlot: number, playSound: boolean) => {
      const s = simRef.current;
      const cat = SOCK_CATEGORIES[s.activeCatIdx];
      const prodIdx = wrap(Math.round(rawArcSlot), cat.products.length);
      if (prodIdx !== s.snappedProdIdx) {
        s.snappedProdIdx = prodIdx;
        if (playSound) playTick(false);
        const prod = cat.products[prodIdx];
        setPrimaryProductImage(s.activeCatIdx, prod.id, 0);
        setSnappedProdIdx(prodIdx);
        setSelectedVariantIdx(0);
        setFlippedVariantIdx(-1);
      }
    },
    [setPrimaryProductImage]
  );

  const enterCategory = useCallback(
    (catIdx: number, focusProdIdx = 0, fromDial = false) => {
      const s = simRef.current;
      const wasOverview = s.mode === 'overview';
      resetCategoryPrimaryImages(s.activeCatIdx);

      s.hoveredCatIdx = -1;
      s.activeCatIdx = catIdx;
      s.mode = 'arc';
      s.zoomTarget = 1;
      s.arcPos = focusProdIdx;
      s.arcTarget = focusProdIdx;
      s.arcVelocity = 0;
      s.snappedProdIdx = focusProdIdx;
      s.needsRender = true;

      if (!fromDial) {
        const delta = shortestLoopDelta(catIdx, s.dialTarget, CAT_COUNT);
        s.dialTarget += delta;
      }

      resetCategoryPrimaryImages(catIdx);
      setMode('arc');
      setActiveCatIdx(catIdx);
      setSnappedProdIdx(focusProdIdx);
      setSelectedVariantIdx(0);
      setFlippedVariantIdx(-1);
      if (wasOverview) playPop();
    },
    [resetCategoryPrimaryImages]
  );

  const exitToOverview = useCallback(
    (silent = false) => {
      const s = simRef.current;
      if (s.mode === 'overview') return;
      resetCategoryPrimaryImages(s.activeCatIdx);
      s.mode = 'overview';
      s.zoomTarget = 0;
      s.arcVelocity = 0;
      s.needsRender = true;
      setMode('overview');
      setFlippedVariantIdx(-1);
      if (!silent) playTick(false);
    },
    [resetCategoryPrimaryImages]
  );

  const landDial = useCallback(
    (notch: number) => {
      const s = simRef.current;
      const target = Math.round(notch);
      s.dialGesture = false;
      s.dialTarget = target;
      const catIdx = wrap(target, CAT_COUNT);
      if (s.mode === 'overview') {
        enterCategory(catIdx, 0, true);
      } else if (catIdx !== s.activeCatIdx) {
        s.zoom = Math.min(s.zoom, 0.35);
        enterCategory(catIdx, 0, true);
      }
    },
    [enterCategory]
  );

  const stepArc = useCallback(
    (dir: number) => {
      const s = simRef.current;
      if (s.mode !== 'arc') return;
      const cat = SOCK_CATEGORIES[s.activeCatIdx];
      if (cat.products.length <= 1) return;
      s.arcTarget = Math.round(s.arcTarget) + dir;
      s.arcVelocity = 0;
      updateSnappedProduct(s.arcTarget, true);
    },
    [updateSnappedProduct]
  );

  const pickClosestQuarterProduct = useCallback(
    (ringIdx: number) => {
      const s = simRef.current;
      const baseAngle = s.ringAngles[ringIdx];
      const total = ringTotals[ringIdx] || 1;
      const quarterMid = -Math.PI * 0.25;
      let bestProdIdx = 0;
      let bestDist = Infinity;
      for (const sp of sprites) {
        if (sp.ringIndex !== ringIdx || sp.isArcOnly) continue;
        const a = normalizeAngle(baseAngle + (sp.slotIdx * Math.PI * 2) / total - quarterMid);
        const dist = Math.abs(a);
        if (dist < bestDist) {
          bestDist = dist;
          bestProdIdx = sp.prodIdx;
        }
      }
      return bestProdIdx;
    },
    [ringTotals, sprites]
  );

  // Render the left-center category dial identically to CrateApp.tsx
  const renderDial = useCallback((c: number) => {
    const u = unitRef.current;
    const base = Math.floor(c) - DIAL_REACH - 1;
    for (let n = 0; n < DIAL_POOL; n += 1) {
      const el = dialRefs.current[n];
      if (!el) continue;
      const j = base + n;
      const off = j - c;
      const ao = Math.abs(off);
      const name = SOCK_CATEGORIES[wrap(j, CAT_COUNT)].name;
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

  // Synchronous scene renderer — called once in useLayoutEffect before first paint (zero flash!) and every rAF
  const applySceneFrame = useCallback(() => {
    const s = simRef.current;
    renderDial(s.dialShown);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const minDim = Math.min(vw, vh);
    const quarterSpan = Math.min(vw * 1.05, vh * 1.24);
    const stageCx = vw * CENTER_X_RATIO;
    const stageCy = vh * 1.06;

    const z = s.zoom;
    const zEase = smoothstep(0, 1, z);
    const activeCat = SOCK_CATEGORIES[s.activeCatIdx];
    const activeMinRing = catMinRing[s.activeCatIdx];
    const arcSlotCount = getArcSlotCount(s.activeCatIdx);
    const isTwoProdTriplet = activeCat.products.length === 2;

    const arcCenterX = vw * 0.5;
    const arcTopY = vh * 0.485;
    const arcRadius = Math.max(vw * 0.88, vh * 1.18, 860);
    const arcStepAngle = Math.min(0.32, Math.max(0.22, (Math.min(vw, 1380) * 0.235) / arcRadius));

    const centerSockPx = Math.min(350, vh * 0.41, vw * 0.52);
    const centerScale = centerSockPx / 240;

    // Only touch SVG hit-ring attributes when the viewport dimensions actually change
    if (vw !== s.lastSvgVw || vh !== s.lastSvgVh) {
      s.lastSvgVw = vw;
      s.lastSvgVh = vh;
      const hitBand = Math.max(58, quarterSpan * 0.20);
      for (let r = 0; r < SOCK_RING_COUNT; r += 1) {
        const hit = hitCircleRefs.current[r];
        if (!hit) continue;
        const baseR = quarterSpan * RING_RADIUS_FRACS[r];
        hit.setAttribute('cx', stageCx.toFixed(1));
        hit.setAttribute('cy', stageCy.toFixed(1));
        hit.setAttribute('r', baseR.toFixed(1));
        hit.setAttribute('stroke-width', hitBand.toFixed(1));
      }
    }

    // Cull off-screen & invisible sprites with visibility: hidden so Safari/iPadOS WebKit
    // never allocates GPU backing stores for ~60-80 unseen 900x900 sock PNGs.
    const cullPad = 260;
    const paintSprite = (
      el: HTMLButtonElement,
      x: number,
      y: number,
      rotDeg: number,
      sc: number,
      op: number,
      zIdx: number,
      tabIdx: number
    ) => {
      const hidden =
        op < 0.01 || x < -cullPad || x > vw + cullPad || y < -cullPad || y > vh + cullPad;
      if (hidden) {
        if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden';
        if (el.style.pointerEvents !== 'none') el.style.pointerEvents = 'none';
        if (el.tabIndex !== -1) el.tabIndex = -1;
        return;
      }
      if (el.style.visibility !== '') el.style.visibility = '';
      const transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rotDeg.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      if (el.style.transform !== transform) el.style.transform = transform;
      const opStr = op.toFixed(3);
      if (el.style.opacity !== opStr) el.style.opacity = opStr;
      const zStr = String(zIdx);
      if (el.style.zIndex !== zStr) el.style.zIndex = zStr;
      const pe = op < 0.05 ? 'none' : 'auto';
      if (el.style.pointerEvents !== pe) el.style.pointerEvents = pe;
      if (el.tabIndex !== tabIdx) el.tabIndex = tabIdx;
    };

    for (let i = 0; i < sprites.length; i += 1) {
      const el = sockBtnRefs.current[i];
      if (!el) continue;
      const sp = sprites[i];
      const baseR = quarterSpan * RING_RADIUS_FRACS[sp.ringIndex];

      const orbitAngle = s.ringAngles[sp.ringIndex] + (sp.slotIdx * Math.PI * 2) / sp.totalInRing;
      const ovX = stageCx + Math.sin(orbitAngle) * baseR;
      const ovY = stageCy - Math.cos(orbitAngle) * baseR;
      const ovScale = (minDim * RING_SOCK_SCALES[sp.ringIndex]) / 240;
      const radialRotDeg = (orbitAngle * 180) / Math.PI;
      const ovHoverOpacity = sp.isArcOnly ? 0 : s.catHoverOpacity[sp.catIdx];

      if (sp.catIdx !== s.activeCatIdx) {
        const isInner = sp.ringIndex < activeMinRing;
        const exitR = baseR * lerp(1, isInner ? 0.35 : 1.75, zEase);
        const x = stageCx + Math.sin(orbitAngle) * exitR;
        const y = stageCy - Math.cos(orbitAngle) * exitR;
        const sc = ovScale * lerp(1, isInner ? 0.55 : 1.35, zEase);
        const op = (1 - smoothstep(0.0, 0.42, z)) * ovHoverOpacity;

        paintSprite(
          el,
          x,
          y,
          radialRotDeg,
          sc,
          op,
          5 + sp.ringIndex,
          s.mode === 'overview' && !sp.isArcOnly ? 0 : -1
        );
        continue;
      }

      // Active category: map to arc slot (2- or 4-product categories double their slots for symmetric fill)
      const slotForArc = sp.isArcHero ? sp.arcSlotIdx : sp.prodIdx;
      const d = shortestLoopDelta(slotForArc, s.arcPos, arcSlotCount);
      const absD = Math.abs(d);
      const thetaArc = d * arcStepAngle;

      const arcX = arcCenterX + Math.sin(thetaArc) * arcRadius;
      const arcY = arcTopY + (1 - Math.cos(thetaArc)) * arcRadius * 1.15;

      let arcScale: number;
      if (absD <= 1) {
        arcScale = lerp(centerScale, centerScale * 0.55, smoothstep(0, 1, absD));
      } else if (absD <= 2) {
        arcScale = lerp(centerScale * 0.55, centerScale * 0.43, smoothstep(1, 2, absD));
      } else {
        arcScale = lerp(centerScale * 0.43, centerScale * 0.34, smoothstep(2, 3, absD));
      }

      const arcYAdjusted = arcY + Math.min(absD, 1.4) * centerSockPx * 0.04;
      const arcRotDeg = ((thetaArc * 180) / Math.PI) * 0.38;

      if (!sp.isArcHero) {
        const x = lerp(ovX, arcX, zEase);
        const y = lerp(ovY, arcYAdjusted, zEase);
        const sc = lerp(ovScale, arcScale * 0.72, zEase);
        const rot = lerpAngleDeg(radialRotDeg, arcRotDeg, zEase);
        const op = (1 - smoothstep(0.0, 0.42, z)) * ovHoverOpacity;

        paintSprite(
          el,
          x,
          y,
          rot,
          sc,
          op,
          Math.round(18 - absD * 3),
          s.mode === 'overview' ? 0 : -1
        );
        continue;
      }

      let arcOpacity = 1;
      if (isTwoProdTriplet) {
        // Keep exactly 3 visible socks (B-A-B / A-B-A); hide the 4th opposite-side copy cleanly
        if (absD > 1.35) {
          arcOpacity = lerp(0.9, 0, smoothstep(1.35, 1.85, absD));
        } else if (absD > 0.6) {
          arcOpacity = lerp(1, 0.9, smoothstep(0.6, 1.2, absD));
        }
      } else if (absD > 2.35) {
        arcOpacity = lerp(0.88, 0, smoothstep(2.35, 3.1, absD));
      } else if (absD > 0.6) {
        arcOpacity = lerp(1, 0.88, smoothstep(0.6, 2.0, absD));
      }

      const x = lerp(ovX, arcX, zEase);
      const y = lerp(ovY, arcYAdjusted, zEase);
      const sc = lerp(ovScale, arcScale, zEase);
      const rot = lerpAngleDeg(radialRotDeg, arcRotDeg, zEase);
      const op = lerp(ovHoverOpacity, arcOpacity, zEase);

      paintSprite(el, x, y, rot, sc, op, Math.round(30 - absD * 5), op < 0.15 ? -1 : 0);
    }
  }, [catMinRing, renderDial, sprites]);

  // Paint initial Running arc frame synchronously before browser paints (eliminates any bottom-right flash)
  useLayoutEffect(() => {
    applySceneFrame();
  }, [applySceneFrame]);

  // Ensure direct #socks visits in Safari also register & update the Service Worker
  useEffect(() => {
    const timer = window.setTimeout(() => registerServiceWorker(), 1500);
    return () => window.clearTimeout(timer);
  }, []);

  // Main animation loop (zoom morph, calm overview drift, arc easing, dial easing + notch ticks)
  useEffect(() => {
    const onResize = () => {
      const next = readUnit();
      unitRef.current = next;
      simRef.current.needsRender = true;
      setUnit(next);
    };
    window.addEventListener('resize', onResize);

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMq = (e: MediaQueryListEvent) => {
      simRef.current.reducedMotion = e.matches;
      simRef.current.needsRender = true;
    };
    mq.addEventListener('change', onMq);

    let rafId = 0;
    let prevTs = performance.now();

    const frame = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - prevTs) / 1000));
      prevTs = ts;
      const s = simRef.current;
      let dirty = s.needsRender;
      s.needsRender = false;

      // 1. Zoom interpolation
      const prevZoom = s.zoom;
      if (s.zoom !== s.zoomTarget) {
        const zoomRate = s.reducedMotion ? 22 : 8.2;
        s.zoom += (s.zoomTarget - s.zoom) * (1 - Math.exp(-zoomRate * dt));
        if (Math.abs(s.zoom - s.zoomTarget) < 0.0008) s.zoom = s.zoomTarget;
        if (s.zoom !== prevZoom) dirty = true;
      }

      // 2. Smooth overview hover dimming
      const hasOverviewHover = s.mode === 'overview' && s.hoveredCatIdx !== -1;
      const hoverAlpha = 1 - Math.exp(-12 * dt);
      for (let i = 0; i < CAT_COUNT; i += 1) {
        const targetOp = hasOverviewHover && s.hoveredCatIdx !== i ? 0.28 : 1;
        const diff = targetOp - s.catHoverOpacity[i];
        if (Math.abs(diff) > 0.001) {
          s.catHoverOpacity[i] += diff * hoverAlpha;
          if (Math.abs(targetOp - s.catHoverOpacity[i]) < 0.001) s.catHoverOpacity[i] = targetOp;
          dirty = true;
        }
      }

      // 3. Calm clockwise drift in overview (5 concentric rings: Tennis, All Day, Running 3/2/1)
      const orbitFactor = 1 - smoothstep(0, 0.45, s.zoom);
      if (!s.reducedMotion && orbitFactor > 0.001) {
        for (let r = 0; r < SOCK_RING_COUNT; r += 1) {
          const hoverSlow = s.hoveredCatIdx === ringCatIdx[r] ? 0.25 : 1;
          const speed = RING_ORBIT_SPEEDS[r] || 0.014;
          s.ringAngles[r] += speed * hoverSlow * orbitFactor * dt;
        }
        dirty = true;
      }

      // 4. Arc carousel easing
      if (s.arcDragging) {
        dirty = true;
      } else if (s.arcPos !== s.arcTarget) {
        const arcRate = s.reducedMotion ? 24 : 11.5;
        s.arcPos += (s.arcTarget - s.arcPos) * (1 - Math.exp(-arcRate * dt));
        if (Math.abs(s.arcPos - s.arcTarget) < 0.0005) s.arcPos = s.arcTarget;
        dirty = true;
      }

      // 5. Category dial easing & detent notch tick (exact CrateApp feel)
      if (s.dialGesture) {
        if (s.dialShown !== s.dialTarget) {
          s.dialShown = s.dialTarget;
          dirty = true;
        }
      } else if (s.dialShown !== s.dialTarget) {
        s.dialShown += (s.dialTarget - s.dialShown) * (1 - Math.exp(-dt / DIAL_EASE_S));
        if (Math.abs(s.dialTarget - s.dialShown) < 0.0005) s.dialShown = s.dialTarget;
        dirty = true;
      }
      const notch = Math.round(s.dialShown);
      if (wrap(notch, CAT_COUNT) !== wrap(s.dialNotch, CAT_COUNT)) {
        playTick(true);
      }
      s.dialNotch = notch;

      if (dirty) applySceneFrame();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      mq.removeEventListener('change', onMq);
    };
  }, [applySceneFrame, ringCatIdx]);

  // Automatically enter the 5-ring concentric screensaver after 60s of inactivity
  useEffect(() => {
    let lastInput = performance.now();
    const onInput = () => {
      lastInput = performance.now();
    };
    const opts = { capture: true, passive: true } as const;
    window.addEventListener('pointerdown', onInput, opts);
    window.addEventListener('wheel', onInput, opts);
    window.addEventListener('keydown', onInput, opts);
    const timer = window.setInterval(() => {
      if (simRef.current.mode === 'arc' && performance.now() - lastInput >= IDLE_MS) {
        exitToOverview(true);
      }
    }, 1000);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pointerdown', onInput, opts);
      window.removeEventListener('wheel', onInput, opts);
      window.removeEventListener('keydown', onInput, opts);
    };
  }, [exitToOverview]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      unlockTick();
      const s = simRef.current;
      if (e.key === 'Escape') {
        if (s.mode === 'arc') {
          e.preventDefault();
          exitToOverview();
        }
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepArc(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepArc(-1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        landDial(Math.round(s.dialTarget) + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        landDial(Math.round(s.dialTarget) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exitToOverview, landDial, stepArc]);

  // Stage pointer/drag/outside-tap & wheel
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      unlockTick();
      const s = simRef.current;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-dial-nav]')) {
        e.preventDefault();
        const rowPx = DIAL_WHEEL_PER_ROW * unitRef.current;
        const base = s.dialWheelC ?? s.dialShown;
        const nextC = base + e.deltaY / rowPx;
        s.dialWheelC = nextC;
        s.dialGesture = false;
        s.dialTarget = nextC;
        window.clearTimeout(s.dialWheelTimer);
        s.dialWheelTimer = window.setTimeout(() => {
          s.dialWheelC = null;
          landDial(Math.round(s.dialTarget));
        }, 120);
        return;
      }

      if (s.mode !== 'arc') return;
      const cat = SOCK_CATEGORIES[s.activeCatIdx];
      if (cat.products.length <= 1) return;
      e.preventDefault();
      const dominant = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      s.arcTarget += dominant / 340;
      updateSnappedProduct(s.arcTarget, true);
      window.clearTimeout(s.arcWheelTimer);
      s.arcWheelTimer = window.setTimeout(() => {
        s.arcTarget = Math.round(s.arcTarget);
        updateSnappedProduct(s.arcTarget, true);
      }, 140);
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [landDial, updateSnappedProduct]);

  const onStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    unlockTick();
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (
      target.closest('[data-swatch-dock]') ||
      target.closest('[data-dial-nav]') ||
      target.closest('[data-tab-return]')
    ) {
      return;
    }
    dragRef.current = {
      id: e.pointerId,
      downX: e.clientX,
      downY: e.clientY,
      lastX: e.clientX,
      lastT: performance.now(),
      moved: false,
      captured: false,
      onBackdrop: !target.closest('[data-sock-node]'),
    };
    if (simRef.current.mode === 'arc') {
      simRef.current.arcDragging = true;
      simRef.current.arcVelocity = 0;
    }
  };

  const onStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = dragRef.current;
    if (!g || g.id !== e.pointerId) return;
    if (!g.moved && Math.hypot(e.clientX - g.downX, e.clientY - g.downY) > TAP_SLOP) {
      g.moved = true;
      if (!g.captured) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
          g.captured = true;
        } catch {
          // ignore if pointer is no longer active
        }
      }
    }
    const s = simRef.current;
    if (s.mode === 'arc') {
      const cat = SOCK_CATEGORIES[s.activeCatIdx];
      if (cat.products.length > 1) {
        const now = performance.now();
        const dt = Math.max(0.004, (now - g.lastT) / 1000);
        const dx = e.clientX - g.lastX;
        const stepPx = Math.max(210, Math.min(window.innerWidth * 0.28, 340));
        const deltaIdx = -dx / stepPx;
        s.arcPos += deltaIdx;
        s.arcTarget = s.arcPos;
        s.arcVelocity = deltaIdx / dt;
        g.lastX = e.clientX;
        g.lastT = now;
        updateSnappedProduct(s.arcPos, true);
      }
    }
  };

  const onStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = dragRef.current;
    if (!g || g.id !== e.pointerId) return;
    dragRef.current = null;
    if (g.captured && e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const s = simRef.current;
    if (s.mode === 'arc') {
      s.arcDragging = false;
      if (!g.moved && g.onBackdrop) {
        exitToOverview();
        return;
      }
      if (g.moved) {
        // Guard against Safari synthetic click arriving slightly after pointerup
        dragSuppressUntilRef.current = performance.now() + 260;
        const cat = SOCK_CATEGORIES[s.activeCatIdx];
        if (cat.products.length > 1) {
          const momentum = Math.max(-1.6, Math.min(1.6, s.arcVelocity * 0.16));
          s.arcTarget = Math.round(s.arcPos + momentum);
          s.arcVelocity = 0;
          updateSnappedProduct(s.arcTarget, true);
        }
      }
    }
  };

  // Dial pointer gestures (exact CrateApp physics)
  const onDialPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    unlockTick();
    if (e.button !== 0) return;
    e.stopPropagation();
    const s = simRef.current;
    window.clearTimeout(s.dialWheelTimer);
    s.dialWheelC = null;
    e.currentTarget.setPointerCapture(e.pointerId);
    const startC = s.dialShown;
    dialPointerRef.current = {
      id: e.pointerId,
      y: e.clientY,
      startC,
      c: startC,
      dragging: false,
      samples: [{ t: performance.now(), c: startC }],
    };
  };

  const onDialPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const g = dialPointerRef.current;
    if (!g || g.id !== e.pointerId) return;
    const dy = e.clientY - g.y;
    if (!g.dragging && Math.abs(dy) > TAP_SLOP) {
      g.dragging = true;
      simRef.current.dialGesture = true;
    }
    if (!g.dragging) return;
    const c = g.startC - dy / ((DIAL_ROW + DIAL_CENTRE_GAP / 2) * unitRef.current);
    g.c = c;
    const now = performance.now();
    g.samples.push({ t: now, c });
    while (g.samples.length > 2 && now - g.samples[0].t > 120) g.samples.shift();
    simRef.current.dialTarget = c;
  };

  const onDialPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    const g = dialPointerRef.current;
    if (!g || g.id !== e.pointerId) return;
    dialPointerRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!g.dragging) {
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-dial]');
      const j = target ? Number(target.dataset.dial) : NaN;
      if (Number.isFinite(j)) landDial(j);
      return;
    }
    const first = g.samples[0];
    const last = g.samples[g.samples.length - 1];
    const dt = (last.t - first.t) / 1000;
    const v = dt > 0.005 ? (last.c - first.c) / dt : 0;
    const spin = Math.max(-DIAL_MAX_SPIN, Math.min(DIAL_MAX_SPIN, v * DIAL_FLICK));
    landDial(Math.round(g.c + spin));
  };

  const handleChipClick = (product: SockProduct, vIdx: number) => {
    unlockTick();
    const prevSelected = selectedVariantIdx;
    const wasFlipped = flippedVariantIdx === vIdx;
    setSelectedVariantIdx(vIdx);
    setPrimaryProductImage(activeCatIdx, product.id, vIdx);

    if (prevSelected !== vIdx) {
      setFlippedVariantIdx(vIdx);
      playPop();
    } else {
      setFlippedVariantIdx(wasFlipped ? -1 : vIdx);
      playTick(false);
    }
  };

  const activeCategory = SOCK_CATEGORIES[activeCatIdx];
  const activeProduct = activeCategory.products[snappedProdIdx] || activeCategory.products[0];
  const activeVariant = activeProduct.variants[selectedVariantIdx] || activeProduct.variants[0];

  const sortedRingsForHit = useMemo(
    () =>
      Array.from({ length: SOCK_RING_COUNT }, (_, ringIdx) => ({
        ringIdx,
        catIdx: ringCatIdx[ringIdx],
      })).sort((a, b) => b.ringIdx - a.ringIdx),
    [ringCatIdx]
  );

  return (
    <div
      ref={stageRef}
      className="fixed inset-0 overflow-clip bg-white select-none"
      style={{ touchAction: 'none', cursor: mode === 'arc' ? 'grab' : 'default' }}
      onPointerDown={onStagePointerDown}
      onPointerMove={onStagePointerMove}
      onPointerUp={onStagePointerUp}
      onPointerCancel={onStagePointerUp}
    >
      {/* Invisible concentric ring hit targets for overview/screensaver mode */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full" style={{ zIndex: 2 }} aria-hidden="true">
        {sortedRingsForHit.map(({ ringIdx, catIdx }) => (
          <circle
            key={ringIdx}
            ref={(el) => {
              hitCircleRefs.current[ringIdx] = el;
            }}
            fill="none"
            stroke="transparent"
            style={{ pointerEvents: mode === 'overview' ? 'stroke' : 'none', cursor: 'pointer' }}
            onPointerEnter={() => {
              if (simRef.current.mode === 'overview') simRef.current.hoveredCatIdx = catIdx;
            }}
            onPointerLeave={() => {
              if (simRef.current.hoveredCatIdx === catIdx) simRef.current.hoveredCatIdx = -1;
            }}
            onClick={(e) => {
              if (simRef.current.mode !== 'overview') return;
              e.stopPropagation();
              unlockTick();
              enterCategory(catIdx, pickClosestQuarterProduct(ringIdx));
            }}
          />
        ))}
      </svg>

      {/* Unified sock sprite layer (starts opacity: 0 until synchronous useLayoutEffect positions it — zero flash) */}
      <div className="pointer-events-none absolute inset-0" style={{ zIndex: 10 }}>
        {sprites.map((sp, i) => (
          <button
            key={sp.key}
            ref={(el) => {
              sockBtnRefs.current[i] = el;
            }}
            type="button"
            data-sock-node=""
            aria-label={`${sp.product.name} — ${sp.variant.color}`}
            className="absolute left-0 top-0 flex items-center justify-center border-0 bg-transparent p-0 outline-none"
            style={{
              width: 240,
              height: 240,
              marginLeft: -120,
              marginTop: -120,
              opacity: 0,
              visibility: 'hidden',
              pointerEvents: 'none',
              cursor: 'pointer',
              WebkitTapHighlightColor: 'transparent',
            }}
            onPointerEnter={() => {
              if (simRef.current.mode === 'overview') simRef.current.hoveredCatIdx = sp.catIdx;
            }}
            onPointerLeave={() => {
              if (simRef.current.mode === 'overview' && simRef.current.hoveredCatIdx === sp.catIdx) {
                simRef.current.hoveredCatIdx = -1;
              }
            }}
            onClick={(e) => {
              e.stopPropagation();
              unlockTick();
              if (performance.now() < dragSuppressUntilRef.current) return;
              const s = simRef.current;
              if (s.mode === 'overview') {
                enterCategory(sp.catIdx, sp.prodIdx);
              } else if (s.activeCatIdx === sp.catIdx && sp.isArcHero) {
                const slotCount = getArcSlotCount(sp.catIdx);
                const delta = shortestLoopDelta(sp.arcSlotIdx, s.arcTarget, slotCount);
                if (Math.abs(delta) > 0.1) {
                  s.arcTarget += delta;
                  s.arcVelocity = 0;
                  updateSnappedProduct(s.arcTarget, true);
                }
              }
            }}
          >
            <img
              ref={(el) => {
                sockImgRefs.current[i] = el;
              }}
              src={sp.variant.image}
              alt={`${sp.product.name} — ${sp.variant.color}`}
              draggable={false}
              decoding="async"
              className="pointer-events-none block h-full w-full object-contain"
            />
          </button>
        ))}
      </div>

      {/* Focused product title, colorway & price header — true horizontal center (no double -50% translate) */}
      <div
        className="pointer-events-none absolute inset-x-0 text-center transition-all duration-300"
        style={{
          top: Math.max(84, 128 * unit),
          zIndex: 25,
          opacity: mode === 'arc' ? 1 : 0,
          transform: mode === 'arc' ? 'translateY(0)' : 'translateY(8px)',
        }}
        aria-hidden={mode !== 'arc'}
      >
        <h2
          className="m-0 font-bold text-[#0c0c0d]"
          style={{ fontSize: Math.max(16, 20 * unit), letterSpacing: '-0.02em', lineHeight: 1.2 }}
        >
          {activeProduct.name}
        </h2>
        <p
          className="mt-1 font-normal text-[#3a3a3e]"
          style={{ fontSize: Math.max(13, 15 * unit), letterSpacing: '-0.01em', lineHeight: 1.3 }}
        >
          {activeVariant.color}
        </p>
        <p
          className="mt-0.5 font-normal tabular-nums text-[#6e6e73]"
          style={{ fontSize: Math.max(12, 13.5 * unit), letterSpacing: '0.01em', lineHeight: 1.3 }}
        >
          ₩{activeProduct.priceKRW.toLocaleString('ko-KR')}
        </p>
      </div>

      {/* Bottom circular color chips that 3D flip to reveal scannable SKU QR */}
      <div
        data-swatch-dock=""
        className="absolute left-1/2 flex flex-col items-center transition-all duration-300"
        style={{
          bottom: Math.max(40, 68 * unit),
          zIndex: 30,
          opacity: mode === 'arc' ? 1 : 0,
          pointerEvents: mode === 'arc' ? 'auto' : 'none',
          transform: mode === 'arc' ? 'translate(-50%, 0)' : 'translate(-50%, 14px)',
        }}
        aria-hidden={mode !== 'arc'}
      >
        <div className="flex flex-nowrap items-center justify-center" style={{ gap: Math.max(14, 22 * unit) }}>
          {activeProduct.variants.map((v, vIdx) => {
            const isSelected = vIdx === selectedVariantIdx;
            const isFlipped = vIdx === flippedVariantIdx;
            const qr = getQrSvgData(v.sku);
            const chipSize = Math.max(72, Math.min(98, 92 * unit));
            return (
              <button
                key={v.sku}
                type="button"
                aria-pressed={isFlipped}
                aria-label={isFlipped ? `${v.color} QR (${v.sku})` : `${v.color} 선택 및 QR (${v.sku})`}
                className={`sock-chip-btn${isSelected ? ' is-selected' : ''}${isFlipped ? ' is-flipped' : ''}`}
                style={{ width: chipSize, height: chipSize }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleChipClick(activeProduct, vIdx);
                }}
              >
                <span className="sock-chip-inner">
                  <span className="sock-chip-face sock-chip-front">
                    <span className="sock-chip-swatch" style={{ background: swatchBackground(v.swatch) }} />
                  </span>
                  <span className="sock-chip-face sock-chip-back">
                    <span className="sock-chip-qr">
                      <svg
                        viewBox={`0 0 ${qr.dim} ${qr.dim}`}
                        role="img"
                        aria-label={`${activeProduct.name} ${v.color} SKU ${v.sku}`}
                        shapeRendering="crispEdges"
                      >
                        <rect width={qr.dim} height={qr.dim} fill="#ffffff" />
                        <path d={qr.path} fill="#0a0a0a" />
                      </svg>
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Header — exact same placement, font size, weight, tracking & z-index as CrateApp */}
      <div
        className="pointer-events-none absolute font-bold"
        style={{
          left: 24 * unit,
          top: 22 * unit,
          fontSize: 40 * unit,
          lineHeight: 1,
          letterSpacing: '-0.01em',
          zIndex: TEXT_Z,
        }}
      >
        DREAM
      </div>
      <div
        className="pointer-events-none absolute font-bold"
        style={{
          right: 38 * unit,
          top: 22 * unit,
          fontSize: 40 * unit,
          lineHeight: 1,
          letterSpacing: '-0.01em',
          zIndex: TEXT_Z,
        }}
      >
        ON
      </div>

      {/* Left-center category dial — exact same placement, sizing, physics & tick sound as CrateApp */}
      <nav
        data-dial-nav=""
        aria-label="Sock categories"
        className="absolute"
        style={{
          left: 0,
          top: (DEFAULT_PARAMS.centerY - DIAL_HIT) * unit,
          width: 340 * unit,
          height: DIAL_HIT * 2 * unit,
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
            onPointerEnter={(ev) => {
              const j = Number(ev.currentTarget.dataset.dial);
              if (simRef.current.mode === 'overview' && Number.isFinite(j)) {
                simRef.current.hoveredCatIdx = wrap(j, CAT_COUNT);
              }
            }}
            onPointerLeave={() => {
              if (simRef.current.mode === 'overview') simRef.current.hoveredCatIdx = -1;
            }}
            onClick={(ev) => {
              if (ev.detail !== 0) return;
              const j = Number(ev.currentTarget.dataset.dial);
              if (Number.isFinite(j)) landDial(j);
            }}
            className="absolute whitespace-nowrap text-left outline-none cursor-pointer"
            style={{
              left: 24 * unit,
              top: DIAL_HIT * unit,
              padding: `${4 * unit}px 0`,
              fontSize: DIAL_FONT_ACTIVE * unit,
              lineHeight: 1.15,
              letterSpacing: '-0.005em',
              transformOrigin: '0 50%',
              opacity: 0,
            }}
          />
        ))}
      </nav>

      {/* Bottom-right solid black return button — high contrast & matches visual weight of the main sock icon */}
      <button
        type="button"
        data-tab-return=""
        aria-label="룩북 메인으로 돌아가기"
        onClick={(e) => {
          e.stopPropagation();
          unlockTick();
          playPop();
          onReturnToCrate();
        }}
        className="absolute flex items-center justify-center rounded-full bg-[#0c0c0d] text-white cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95"
        style={{
          right: 34 * unit,
          bottom: 28 * unit,
          width: Math.max(46, 54 * unit),
          height: Math.max(46, 54 * unit),
          zIndex: TEXT_Z,
        }}
      >
        <svg aria-hidden="true" width={22 * unit} height={22 * unit} viewBox="0 0 24 24" fill="none">
          <rect x="4" y="6.5" width="16" height="10.5" rx="1.5" stroke="currentColor" strokeWidth="1.65" />
          <path d="M6.5 19.8H17.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.72" />
          <path d="M8.5 3.7H15.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.72" />
        </svg>
      </button>
    </div>
  );
};

export default SocksTab;

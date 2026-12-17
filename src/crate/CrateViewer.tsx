import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useIsPresent,
  useMotionValue,
  useTransform,
  type MotionValue,
} from "framer-motion";
import {
  ArrowDownUp,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  QrCode,
  X,
} from "lucide-react";
import type { CutoutPhoto, QrCodeItem } from "../data/testBuildFolders";
import { SHEET_DESIGN_H, SHEET_DESIGN_W } from "../lib/sheetLayout";
import {
  devicePixels,
  holdPrefetch,
  setPrefetchWindow,
} from "../lib/bitmapStore";
import { BitmapCanvas } from "../components/BitmapCanvas";
import type { RectBox } from "../components/CutoutLightbox";
import {
  CRATE_ITEMS,
  BLUR_EDGE,
  BLUR_PADS,
  BLUR_WIDTH,
  CRATE_CATEGORIES,
  GENDER_LABEL,
  blurSrc,
  crateOrder,
} from "./crateItems";

export type Rect = RectBox;

interface CrateViewerProps {
  index: number;
  /** Where the card sat in the stack: the open animation starts here. Closing flies back to the
   *  rect passed as AnimatePresence `custom`, since paging may have changed the card. */
  originRect: Rect;
  fullRect: Rect;
  u: number;
  /** A cutout, QR or pinch-zoom layer is open on top: ignore gestures and keys */
  blocked: boolean;
  /** Pinch-zoom has lifted the spread into its own layer: hide ours */
  lifted: boolean;
  /** The element showing the current spread, for cutout and pinch-zoom geometry */
  pageRef: React.MutableRefObject<HTMLDivElement | null>;
  /** Men's looks then women's within every category (full screen only; the stack keeps its order) */
  grouped: boolean;
  onGroupedChange: (grouped: boolean) => void;
  onIndexChange: (index: number) => void;
  onCutoutTap: (cutout: CutoutPhoto, originRect: Rect) => void;
  onOpenQr: (qr: QrCodeItem, siblings: QrCodeItem[]) => void;
  onClose: () => void;
}

const TAP_SLOP = 8;
const PAGE_SPRING = {
  type: "spring" as const,
  stiffness: 320,
  damping: 36,
  mass: 0.9,
};
const MOTION_HOLD_MS = 450;

interface DragState {
  id: number;
  x: number;
  y: number;
  t: number;
  horizontal: boolean | null;
  cutoutId: string | null;
  samples: { t: number; x: number }[];
}

/**
 * Full-screen spread. Swipe left/right (or arrow keys) to page through the crate; tap empty space
 * or swipe up/down to go back to the stack. Tapping a photo on the spread enlarges it; the bottom
 * bar offers QR codes and regrouping men's and women's looks within each category.
 */
export const CrateViewer: React.FC<CrateViewerProps> = ({
  index,
  originRect,
  fullRect,
  u,
  blocked,
  lifted,
  pageRef,
  grouped,
  onGroupedChange,
  onIndexChange,
  onCutoutTap,
  onOpenQr,
  onClose,
}) => {
  const item = CRATE_ITEMS[index];

  const order = useMemo(() => crateOrder(grouped), [grouped]);
  const position = order.indexOf(index);
  const last = order.length - 1;
  const pitch = fullRect.width + PAGE_GAP;

  const x = useMotionValue(-position * pitch);
  // Vertical pull-to-close: the spread follows the finger and shrinks a little
  const y = useMotionValue(0);
  const pullScale = useTransform(
    y,
    (v) => 1 - Math.min(1, Math.abs(v) / fullRect.height) * 0.18,
  );
  // Neighbour pages peek in at the sides once the spread has opened; during the open and close
  // morph only the one card shows
  const [paging, setPaging] = useState(false);
  const [opened, setOpened] = useState(false);
  const isPresent = useIsPresent();
  const showNeighbours = (opened && isPresent) || paging;
  const positionRef = useRef(position);
  positionRef.current = position;
  const orderRef = useRef(order);
  orderRef.current = order;
  // Category picker above the category name in the bottom bar
  const [menuOpen, setMenuOpen] = useState(false);
  const menuOpenRef = useRef(menuOpen);
  menuOpenRef.current = menuOpen;
  const blockedRef = useRef(blocked);
  blockedRef.current = blocked;
  const drag = useRef<DragState | null>(null);
  const pointers = useRef(new Set<number>());

  // Regrouping moves the current spread to another slot of the track: follow it without animating
  useLayoutEffect(() => {
    x.set(-positionRef.current * pitch);
  }, [order, pitch, x]);

  // Keep the spreads around the current one decoded at full-screen size
  useEffect(() => {
    const w = devicePixels(fullRect.width);
    const h = devicePixels(fullRect.height);
    const near = [0, 1, -1, 2, -2]
      .map((k) => order[position + k])
      .filter((i): i is number => i !== undefined)
      .map((i) => ({ src: CRATE_ITEMS[i].photo.src, width: w, height: h }));
    setPrefetchWindow(near);
  }, [order, position, fullRect.width, fullRect.height]);

  const goToPosition = useCallback(
    (target: number, velocity = 0) => {
      const clamped = Math.min(
        orderRef.current.length - 1,
        Math.max(0, target),
      );
      holdPrefetch(MOTION_HOLD_MS);
      setPaging(true);
      if (clamped !== positionRef.current)
        onIndexChange(orderRef.current[clamped]);
      animate(x, -clamped * pitch, { ...PAGE_SPRING, velocity }).then(() => {
        if (positionRef.current === clamped) setPaging(false);
      });
    },
    [onIndexChange, pitch, x],
  );

  // Jump straight to a category's first spread (in the current order); no slide across the pages between
  const jumpToCategory = useCallback(
    (categoryIndex: number) => {
      setMenuOpen(false);
      const target = orderRef.current.findIndex(
        (i) => CRATE_ITEMS[i].categoryIndex === categoryIndex,
      );
      if (target < 0 || target === positionRef.current) return;
      x.stop();
      x.set(-target * pitch);
      setPaging(false);
      onIndexChange(orderRef.current[target]);
    },
    [onIndexChange, pitch, x],
  );

  useEffect(() => {
    if (blocked) setMenuOpen(false);
  }, [blocked]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (blockedRef.current) return;
      if (menuOpenRef.current) {
        if (ev.key === "Escape") {
          setMenuOpen(false);
          ev.preventDefault();
        }
        return;
      }
      if (ev.key === "ArrowRight" || ev.key === "ArrowDown")
        goToPosition(positionRef.current + 1);
      else if (ev.key === "ArrowLeft" || ev.key === "ArrowUp")
        goToPosition(positionRef.current - 1);
      else if (ev.key === "Escape" || ev.key === "Enter" || ev.key === " ")
        onClose();
      else return;
      ev.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goToPosition, onClose]);

  const cutoutRect = (cutoutId: string): Rect | null => {
    const page = pageRef.current;
    const cutout = item.photo.cutouts?.find((c) => c.id === cutoutId);
    if (!page || !cutout) return null;
    const r = page.getBoundingClientRect();
    return {
      left: r.left + (cutout.x / SHEET_DESIGN_W) * r.width,
      top: r.top + (cutout.y / SHEET_DESIGN_H) * r.height,
      width: (cutout.width / SHEET_DESIGN_W) * r.width,
      height: (cutout.height / SHEET_DESIGN_H) * r.height,
    };
  };

  const cancelDrag = () => {
    if (!drag.current) return;
    drag.current = null;
    animate(y, 0, PAGE_SPRING);
    goToPosition(positionRef.current);
  };

  const onPointerDown = (ev: React.PointerEvent<HTMLDivElement>) => {
    ev.stopPropagation();
    // A tap anywhere outside the open category picker just closes it
    if (menuOpenRef.current) {
      setMenuOpen(false);
      return;
    }
    pointers.current.add(ev.pointerId);
    if (blocked) return;
    // A second finger means pinch-zoom: let it have the gesture
    if (pointers.current.size > 1) {
      cancelDrag();
      return;
    }
    ev.currentTarget.setPointerCapture(ev.pointerId);
    x.stop();
    const cutoutEl = (ev.target as HTMLElement).closest<HTMLElement>(
      "[data-cutout]",
    );
    drag.current = {
      id: ev.pointerId,
      x: ev.clientX,
      y: ev.clientY,
      t: performance.now(),
      horizontal: null,
      cutoutId: cutoutEl?.dataset.cutout ?? null,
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
      holdPrefetch(MOTION_HOLD_MS);
      if (d.horizontal) setPaging(true);
    }
    if (!d.horizontal) {
      y.set(dy);
      return;
    }
    const now = performance.now();
    d.samples.push({ t: now, x: ev.clientX });
    while (d.samples.length > 2 && d.samples[0].t < now - 100)
      d.samples.shift();
    const pos = positionRef.current;
    const atEdge = (pos === 0 && dx > 0) || (pos === last && dx < 0);
    x.set(-pos * pitch + (atEdge ? dx * 0.3 : dx));
  };

  const onPointerUp = (ev: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(ev.pointerId);
    const d = drag.current;
    if (!d || d.id !== ev.pointerId) return;
    drag.current = null;
    const dx = ev.clientX - d.x;
    const dy = ev.clientY - d.y;

    if (d.horizontal === null) {
      if (ev.type !== "pointerup" || Math.hypot(dx, dy) >= TAP_SLOP) return;
      const cutout = d.cutoutId
        ? item.photo.cutouts?.find((c) => c.id === d.cutoutId)
        : undefined;
      const rect = cutout ? cutoutRect(cutout.id) : null;
      if (cutout && rect) onCutoutTap(cutout, rect);
      else onClose();
      return;
    }

    if (!d.horizontal) {
      // Swipe up or down: back to browsing the stack
      const span = (performance.now() - d.t) / 1000;
      const flick =
        span > 0 && Math.abs(dy) > 40 * u && Math.abs(dy) / span > 600;
      animate(y, 0, PAGE_SPRING);
      if (Math.abs(dy) > fullRect.height * 0.12 || flick) onClose();
      return;
    }

    const first = d.samples[0];
    const lastSample = d.samples[d.samples.length - 1];
    const span = (lastSample.t - first.t) / 1000;
    const velocity = span > 0 ? (lastSample.x - first.x) / span : 0;
    const pos = positionRef.current;
    let target = pos;
    if (dx < -fullRect.width * 0.18 || velocity < -450) target = pos + 1;
    else if (dx > fullRect.width * 0.18 || velocity > 450) target = pos - 1;
    goToPosition(target, velocity);
  };

  const visiblePositions = [
    position - 2,
    position - 1,
    position,
    position + 1,
    position + 2,
  ].filter((p) => p >= 0 && p <= last);
  // Phones: the bar drops its text labels so it fits the screen width
  const compact = window.innerWidth < 600;
  const qrCodes = item.photo.qrCodes ?? [];
  const inCategory = order.filter(
    (i) => CRATE_ITEMS[i].categoryIndex === item.categoryIndex,
  );
  const categoryPos = inCategory.indexOf(index);
  const tag = item.gender ? GENDER_LABEL[item.gender] : "COVER";

  return (
    <motion.div
      // clip, not hidden: an overflow-hidden box can still be scrolled by focus and arrow keys,
      // which would slide the whole full-screen layer off its place
      className="absolute inset-0 overflow-clip"
      style={{ zIndex: 5000, touchAction: "none" }}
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
        transition={{ type: "spring", stiffness: 260, damping: 30, mass: 0.9 }}
        onAnimationComplete={() => setOpened(true)}
      >
        <motion.div
          className="absolute inset-0"
          style={{ y, scale: pullScale }}
        >
          <motion.div className="absolute inset-0" style={{ x }}>
            {visiblePositions.map((p) => {
              const photo = CRATE_ITEMS[order[p]].photo;
              const isCurrent = p === position;
              return (
                <ViewerPage
                  key={photo.id}
                  p={p}
                  x={x}
                  pitch={pitch}
                  rect={fullRect}
                  photo={photo}
                  isCurrent={isCurrent}
                  pageRef={isCurrent ? pageRef : null}
                  visible={
                    (isCurrent && !lifted) || (!isCurrent && showNeighbours)
                  }
                />
              );
            })}
          </motion.div>
        </motion.div>
      </motion.div>

      {/* Bottom bar */}
      <AnimatePresence>
        {!lifted && (
          <motion.div
            key="hud"
            initial={{ opacity: 0, y: 12 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: { delay: 0.18, duration: 0.22 },
            }}
            exit={{ opacity: 0, y: 8, transition: { duration: 0.12 } }}
            onPointerDown={(ev) => ev.stopPropagation()}
            className="absolute flex h-12 items-center gap-1 rounded-full bg-black px-2 text-white shadow-[0_10px_30px_rgba(0,0,0,0.22)]"
            style={{
              left: "50%",
              x: "-50%",
              bottom:
                "max(20px, calc(env(safe-area-inset-bottom, 0px) + 14px))",
            }}
          >
            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  key="category-menu"
                  role="listbox"
                  aria-label="카테고리 선택"
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformOrigin: "bottom left" }}
                  className="absolute bottom-[calc(100%+10px)] left-0 flex min-w-[184px] flex-col gap-0.5 rounded-2xl bg-black p-1.5 text-white shadow-[0_14px_40px_rgba(0,0,0,0.28)]"
                >
                  {CRATE_CATEGORIES.map((category, categoryIndex) => {
                    const selected = categoryIndex === item.categoryIndex;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => jumpToCategory(categoryIndex)}
                        className={`flex h-9 w-full items-center justify-between gap-3 rounded-xl px-3 text-left outline-none transition-colors ${
                          selected
                            ? "bg-white text-black"
                            : "text-white/75 active:bg-white/15"
                        }`}
                      >
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] whitespace-nowrap">
                          {category.name}
                        </span>
                        {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={menuOpen}
              aria-label={`카테고리 선택 (현재: ${item.categoryName})`}
              onClick={() => setMenuOpen((open) => !open)}
              className={`flex h-9 items-center gap-1.5 rounded-full pr-2.5 pl-3 outline-none transition-colors ${
                menuOpen ? "bg-white/15" : "active:bg-white/15"
              }`}
            >
              <span className="text-[11px] font-bold uppercase tracking-[0.12em] whitespace-nowrap">
                {item.categoryName}
              </span>
              <ChevronUp
                className={`h-3.5 w-3.5 shrink-0 text-white/60 transition-transform duration-200 ${
                  menuOpen ? "rotate-180 text-white/90" : ""
                }`}
              />
            </button>
            <Divider />
            <HudButton
              label="이전 페이지"
              onClick={() => goToPosition(position - 1)}
              disabled={position === 0}
            >
              <ChevronLeft className="h-4 w-4" />
            </HudButton>
            <span
              className={`${compact ? "min-w-[52px]" : "min-w-[116px]"} text-center text-[11px] font-medium tabular-nums tracking-[0.08em] whitespace-nowrap`}
            >
              {!compact && (
                <>
                  <span className="text-white/55">{tag}</span>
                  <span className="mx-1.5 text-white/30">·</span>
                </>
              )}
              {String(categoryPos + 1).padStart(2, "0")} /{" "}
              {String(inCategory.length).padStart(2, "0")}
            </span>
            <HudButton
              label="다음 페이지"
              onClick={() => goToPosition(position + 1)}
              disabled={position === last}
            >
              <ChevronRight className="h-4 w-4" />
            </HudButton>
            <Divider />
            <button
              type="button"
              aria-pressed={grouped}
              aria-label="카테고리마다 남성·여성 순으로 모아 보기"
              onClick={() => onGroupedChange(!grouped)}
              className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold tracking-[0.08em] whitespace-nowrap outline-none transition-colors ${
                grouped
                  ? "bg-white text-black"
                  : "text-white/85 active:bg-white/15"
              }`}
            >
              <ArrowDownUp className="h-3.5 w-3.5" />
              {compact ? "M/W" : "MEN / WOMEN"}
            </button>
            {qrCodes.length > 0 && (
              <>
                <Divider />
                <button
                  type="button"
                  aria-label={`QR 코드 보기 (${qrCodes.length}개)`}
                  onClick={() => onOpenQr(qrCodes[0], qrCodes)}
                  className="flex h-9 items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold tracking-[0.08em] outline-none active:bg-white/15"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  {compact
                    ? ""
                    : `QR${qrCodes.length > 1 ? ` · ${qrCodes.length}` : ""}`}
                </button>
              </>
            )}
            <Divider />
            <HudButton label="닫기" onClick={onClose}>
              <X className="h-4 w-4" />
            </HudButton>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

/** Blur level (1..3) the neighbouring spreads are shown at, like a lens focused on the middle one */
const NEIGHBOUR_BLUR_LEVEL = 3;
/** Blurred copies hold no fine detail, so they are drawn at half size and scaled up */
const BLUR_RASTER = 0.5;

/**
 * One spread on the full-screen track. Away from the middle it fades into its pre-blurred
 * Gaussian copy (edges and all), so the neighbours read as out of focus rather than fogged over;
 * sliding into the middle brings it back into focus.
 */
const ViewerPage: React.FC<{
  p: number;
  x: MotionValue<number>;
  pitch: number;
  rect: Rect;
  photo: (typeof CRATE_ITEMS)[number]["photo"];
  isCurrent: boolean;
  pageRef: React.MutableRefObject<HTMLDivElement | null> | null;
  visible: boolean;
}> = ({ p, x, pitch, rect, photo, isCurrent, pageRef, visible }) => {
  // 0 in the middle, 1 a whole page away
  const away = useTransform(x, (v) =>
    Math.min(1, Math.abs(v + p * pitch) / pitch),
  );
  const blurOpacity = useTransform(away, (a) => Math.min(1, a * 1.6));
  // The sharp page stays fully on under the fading blur, so the page never turns see-through
  const sharpOpacity = useTransform(blurOpacity, (o) => (o < 0.999 ? 1 : 0));
  const k = NEIGHBOUR_BLUR_LEVEL - 1;
  const off = ((BLUR_PADS[k] + BLUR_EDGE) / BLUR_WIDTH) * rect.width;
  const w = rect.width + off * 2;
  const h = rect.height + off * 2;
  return (
    <div
      ref={
        pageRef
          ? (el) => {
              pageRef.current = el;
            }
          : undefined
      }
      className="absolute top-0 h-full w-full"
      style={{ left: p * pitch, visibility: visible ? "visible" : "hidden" }}
    >
      {/* Sharp page, with the blurred copy fading in over it */}
      <motion.div
        className="absolute inset-0 overflow-hidden bg-white"
        style={{ opacity: sharpOpacity, outline: "1px solid rgba(0,0,0,0.08)" }}
      >
        <BitmapCanvas src={photo.src} width={rect.width} height={rect.height} />
      </motion.div>
      <motion.div
        aria-hidden
        className="pointer-events-none absolute"
        style={{
          left: -off,
          top: -off,
          width: w * BLUR_RASTER,
          height: h * BLUR_RASTER,
          scale: 1 / BLUR_RASTER,
          transformOrigin: "0 0",
          opacity: blurOpacity,
        }}
      >
        <BitmapCanvas
          src={blurSrc(photo.src, NEIGHBOUR_BLUR_LEVEL)}
          width={w * BLUR_RASTER}
          height={h * BLUR_RASTER}
        />
      </motion.div>
      {isCurrent &&
        photo.cutouts?.map((cutout) => (
          <div
            key={cutout.id}
            data-cutout={cutout.id}
            aria-label={
              cutout.label ? `확대 보기: ${cutout.label}` : "사진 확대 보기"
            }
            className="absolute cursor-zoom-in"
            style={{
              left: `${(cutout.x / SHEET_DESIGN_W) * 100}%`,
              top: `${(cutout.y / SHEET_DESIGN_H) * 100}%`,
              width: `${(cutout.width / SHEET_DESIGN_W) * 100}%`,
              height: `${(cutout.height / SHEET_DESIGN_H) * 100}%`,
            }}
          />
        ))}
    </div>
  );
};

/** Space between spreads in full screen (CSS px) */
const PAGE_GAP = 14;

const Divider = () => <span className="h-4 w-px shrink-0 bg-white/20" />;

const HudButton: React.FC<{
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}> = ({ label, onClick, disabled, children }) => (
  <button
    type="button"
    aria-label={label}
    onClick={onClick}
    disabled={disabled}
    className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 outline-none transition-colors active:bg-white/15 disabled:text-white/25"
  >
    {children}
  </button>
);

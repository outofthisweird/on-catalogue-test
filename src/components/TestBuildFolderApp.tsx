import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useMotionValue,
  useTransform,
  type MotionValue,
  type PanInfo,
} from 'framer-motion';
import { Maximize2 } from 'lucide-react';
import type {
  CutoutPhoto,
  LookbookPhoto,
  QrCodeItem,
  TestBuildFolder,
} from '../data/testBuildFolders';
import { PinchZoomPreview, type PreviewSession } from './PinchZoomPreview';
import {
  CutoutLightbox,
  type CutoutLightboxSession,
  type RectBox,
} from './CutoutLightbox';
import { QrLightbox, type QrLightboxSession } from './QrLightbox';
import { PresentationView } from './PresentationView';
import { BitmapCanvas } from './BitmapCanvas';
import {
  devicePixels,
  holdPrefetch,
  setPrefetchWindow,
  warmDisplayBytes,
  type BitmapSpec,
} from '../lib/bitmapStore';
import {
  computeFolderSheetLayout,
  computePresentationSheet,
  SHEET_DESIGN_H,
  SHEET_DESIGN_W,
  STACK_PEEK_PX,
  type Size,
} from '../lib/sheetLayout';
import { registerServiceWorker } from '../lib/registerServiceWorker';

interface TestBuildFolderAppProps {
  folders: TestBuildFolder[];
}

type StageMode = 'stack' | 'peek' | 'open';

interface FlyingCardState {
  flipId: number;
  photo: LookbookPhoto;
  direction: -1 | 1; // -1 = sweep left to back, +1 = sweep right to back
  startX: number;
  startRotate: number;
  sheetWidth: number;
  sheetHeight: number;
  backDepth: number;
}

const IPAD_LANDSCAPE_ASPECT = 4 / 3;
const STACK_SCALE_STEP = 0.012;

// Synchronized folder transition timings (settle timers strictly exceed animation durations)
const FLAP_OPEN_DURATION_S = 0.46;
const FLAP_CLOSE_DURATION_S = 0.26;
const FLAP_CLOSE_SETTLE_MS = 275;
const FOLDER_SLIDE_BEAT_MS = 250;
const DEPTH1_WARM_DELAY_MS = 500;
// Image prefetching stays paused until every open / flip / slide animation has come to rest
const MOTION_SETTLE_MS = 560;

// Compensate for center-origin scale shrinkage so each deeper sheet's top edge peeks cleanly above the front sheet
const getStackCardY = (depth: number, sheetHeight: number) => {
  if (depth === 0) return 0;
  const scaleShrinkHalfH = (sheetHeight * depth * STACK_SCALE_STEP) / 2;
  return -(scaleShrinkHalfH + depth * STACK_PEEK_PX);
};

/**
 * Flipped sheet animation:
 * Phase 1 (zIndex 45, front): sweeps cleanly out left or right until clear of the stack.
 * Phase 2 (zIndex 2, back): drops behind the entire image stack and tucks smoothly into the back slot.
 */
const FlyingDeckCard: React.FC<{
  card: FlyingCardState;
  sheetWidth: number;
  sheetHeight: number;
  onComplete: (flipId: number) => void;
}> = ({ card, sheetWidth, sheetHeight, onComplete }) => {
  const controls = useAnimationControls();
  const [behind, setBehind] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    let cancelled = false;

    const clearX = card.direction * card.sheetWidth * 1.015;
    const remainingDist = Math.abs(clearX - card.startX);
    const outDuration = Math.max(
      0.13,
      Math.min(0.22, (remainingDist / Math.max(card.sheetWidth, 1)) * 0.22)
    );
    const backY = getStackCardY(card.backDepth, card.sheetHeight);
    const backScale = 1 - card.backDepth * STACK_SCALE_STEP;

    const run = async () => {
      await controls.start({
        x: clearX,
        y: 8,
        rotate: card.direction * 2.8,
        scale: 0.945,
        transition: {
          duration: outDuration,
          ease: [0.22, 0.85, 0.36, 1],
        },
      });
      if (cancelled) return;

      // Clear of deck: drop behind all stacked sheets with zero visual pop
      setBehind(true);

      await controls.start({
        x: 0,
        y: backY,
        rotate: 0,
        scale: backScale,
        transition: {
          duration: 0.27,
          ease: [0.22, 1, 0.36, 1],
        },
      });
      if (!cancelled) {
        onCompleteRef.current(card.flipId);
      }
    };

    run();
    return () => {
      cancelled = true;
      controls.stop();
    };
    // Run once per flip instance
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <motion.div
      initial={{
        x: card.startX,
        y: 0,
        rotate: card.startRotate,
        scale: 1,
      }}
      animate={controls}
      style={{
        width: sheetWidth,
        height: sheetHeight,
        zIndex: behind ? 2 : 45,
        willChange: 'transform',
      }}
      className="absolute bg-white pointer-events-none select-none overflow-hidden shadow-[0_8px_28px_rgba(0,0,0,0.16)]"
    >
      <BitmapCanvas src={card.photo.src} width={sheetWidth} height={sheetHeight} />
      <div
        className="absolute inset-0 pointer-events-none bg-black transition-opacity duration-200"
        style={{ opacity: behind ? 0.1 : 0 }}
      />
    </motion.div>
  );
};

/**
 * Isolated draggable top card so releasing a swipe never leaks spring momentum
 * into the newly promoted sheet underneath.
 */
const ActiveTopSheet: React.FC<{
  photo: LookbookPhoto;
  sheetWidth: number;
  sheetHeight: number;
  canDrag: boolean;
  canClickCutouts: boolean;
  isLiftedInPreview: boolean;
  animateFromStack: boolean;
  sheetRef: React.RefObject<HTMLDivElement | null>;
  sharedDragAbs: MotionValue<number>;
  onInteractStart: () => void;
  onDragPeekDir: (dir: -1 | 0 | 1) => void;
  onSwipeCommit: (step: 1 | -1, sweepDir: -1 | 1, startX: number, startRotate: number) => void;
  onCutoutClick: (cutout: CutoutPhoto, originRect: RectBox) => void;
}> = ({
  photo,
  sheetWidth,
  sheetHeight,
  canDrag,
  canClickCutouts,
  isLiftedInPreview,
  animateFromStack,
  sheetRef,
  sharedDragAbs,
  onInteractStart,
  onDragPeekDir,
  onSwipeCommit,
  onCutoutClick,
}) => {
  const localDragX = useMotionValue(0);
  const localRotate = useTransform(localDragX, [-320, 0, 320], [-2.6, 0, 2.6]);
  const [isDragging, setIsDragging] = useState(false);
  const wasDraggedRef = useRef(false);
  const pointerDownRef = useRef<{ id: string; x: number; y: number } | null>(null);

  useEffect(() => {
    const unsubscribe = localDragX.on('change', (val) => {
      sharedDragAbs.set(Math.abs(val));
    });
    return () => {
      unsubscribe();
      sharedDragAbs.set(0);
    };
  }, [localDragX, sharedDragAbs]);

  // Snap drag to 0 cleanly if drag gets disabled (e.g. second finger placed for pinch)
  useEffect(() => {
    if (!canDrag) {
      setIsDragging(false);
      localDragX.set(0);
      sharedDragAbs.set(0);
    }
  }, [canDrag, localDragX, sharedDragAbs]);

  const handleDragStart = () => {
    onInteractStart();
    setIsDragging(true);
    wasDraggedRef.current = true;
  };

  const handleDrag = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (!canDrag) return;
    if (Math.abs(info.offset.x) > 4) {
      wasDraggedRef.current = true;
    }
    if (info.offset.x < -8) {
      onDragPeekDir(-1);
    } else if (info.offset.x > 8) {
      onDragPeekDir(1);
    }
  };

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setIsDragging(false);
    if (!canDrag) {
      localDragX.set(0);
      sharedDragAbs.set(0);
      onDragPeekDir(0);
      return;
    }

    const currentX = localDragX.get();
    const currentRot = (currentX / 320) * 2.6;

    if (info.offset.x < -58 || info.velocity.x < -320) {
      // Swiped left -> next photo, current card sweeps LEFT to back of stack
      onSwipeCommit(1, -1, currentX, currentRot);
    } else if (info.offset.x > 58 || info.velocity.x > 320) {
      // Swiped right -> prev photo, current card sweeps RIGHT to back of stack
      onSwipeCommit(-1, 1, currentX, currentRot);
    } else {
      onDragPeekDir(0);
    }

    window.setTimeout(() => {
      wasDraggedRef.current = false;
    }, 100);
  };

  return (
    <motion.div
      ref={sheetRef}
      style={{
        width: sheetWidth,
        height: sheetHeight,
        zIndex: 25,
        x: localDragX,
        rotate: localRotate,
        opacity: isLiftedInPreview ? 0 : 1,
        willChange: isDragging ? 'transform' : 'auto',
      }}
      initial={
        animateFromStack
          ? {
              scale: 1 - STACK_SCALE_STEP,
              y: getStackCardY(1, sheetHeight),
            }
          : false
      }
      animate={{
        scale: 1,
        y: 0,
      }}
      transition={{
        type: 'spring',
        stiffness: 380,
        damping: 33,
        mass: 0.85,
      }}
      drag={canDrag ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.62}
      onPointerDown={onInteractStart}
      onDragStart={handleDragStart}
      onDrag={handleDrag}
      onDragEnd={handleDragEnd}
      className="absolute bg-white overflow-hidden sheet-elevation cursor-grab active:cursor-grabbing"
    >
      <BitmapCanvas src={photo.src} width={sheetWidth} height={sheetHeight} />

      {/* Interactive rectangular cutout photo hotspots (excludes transparent 누끼 shots) */}
      {photo.cutouts?.map((cutout) => (
        <button
          key={cutout.id}
          type="button"
          tabIndex={canClickCutouts ? 0 : -1}
          aria-label={cutout.label ? `확대 보기: ${cutout.label}` : '사진 확대 보기'}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            wasDraggedRef.current = false;
            pointerDownRef.current = {
              id: cutout.id,
              x: e.clientX,
              y: e.clientY,
            };
          }}
          onClick={(e) => {
            const down = pointerDownRef.current;
            pointerDownRef.current = null;
            if (!canClickCutouts || wasDraggedRef.current) return;
            if (Math.abs(localDragX.get()) > 4) return;
            if (down && down.id === cutout.id) {
              const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
              if (moved > 7) return;
            }
            e.stopPropagation();
            const rect = e.currentTarget.getBoundingClientRect();
            onCutoutClick(cutout, {
              left: rect.left,
              top: rect.top,
              width: rect.width,
              height: rect.height,
            });
          }}
          style={{
            left: `${(cutout.x / SHEET_DESIGN_W) * 100}%`,
            top: `${(cutout.y / SHEET_DESIGN_H) * 100}%`,
            width: `${(cutout.width / SHEET_DESIGN_W) * 100}%`,
            height: `${(cutout.height / SHEET_DESIGN_H) * 100}%`,
            pointerEvents: canClickCutouts ? 'auto' : 'none',
          }}
          className="absolute p-0 m-0 border-0 bg-transparent outline-none cursor-zoom-in focus-visible:shadow-[inset_0_0_0_2px_rgba(0,0,0,0.55)]"
        />
      ))}
    </motion.div>
  );
};

export const TestBuildFolderApp: React.FC<TestBuildFolderAppProps> = ({ folders }) => {
  const [mode, setMode] = useState<StageMode>('stack');
  const [selectedFolderIdx, setSelectedFolderIdx] = useState<number>(folders.length - 1);

  // Active photo index within the currently open folder (always resets to 0 = cover on close or folder switch)
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState<number>(0);
  // Only animate ActiveTopSheet rising from depth-1 when promoted by a swipe, not on initial folder open
  const [hasFlippedInSession, setHasFlippedInSession] = useState(false);
  // True while folding the flap shut to close to stack or switch folders (prevents rim flicker / snap)
  const [isClosingToStack, setIsClosingToStack] = useState(false);
  // Defer mounting the hidden depth-1 spread image until the flap open animation settles (or user interacts)
  const [depth1ImageReady, setDepth1ImageReady] = useState(false);
  // Activate GPU layer hint on the solid-color flap only during its active 3D fold transition
  const [isFlapAnimating, setIsFlapAnimating] = useState(false);
  // Active cards currently animating to the back of the deck
  const [flyingCards, setFlyingCards] = useState<FlyingCardState[]>([]);
  // Direction the user is currently dragging (-1 left -> next, +1 right -> prev, 0 idle)
  const [dragPeekDir, setDragPeekDir] = useState<-1 | 0 | 1>(0);
  // Multi-touch guard so 2-finger pinch never triggers 1-finger horizontal drag
  const [isMultiTouch, setIsMultiTouch] = useState(false);

  // Top-layer pinch-to-zoom preview session
  const [previewSession, setPreviewSession] = useState<PreviewSession | null>(null);
  // Single-click rectangular cutout centered lightbox session
  const [cutoutSession, setCutoutSession] = useState<CutoutLightboxSession | null>(null);
  // Single-click QR sticker enlarged scan lightbox session
  const [qrSession, setQrSession] = useState<QrLightboxSession | null>(null);
  // Full-viewport presentation mode state
  const [isPresentationMode, setIsPresentationMode] = useState(false);
  const [presentationSlideDir, setPresentationSlideDir] = useState<-1 | 0 | 1>(0);

  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const deckSlotRef = useRef<HTMLDivElement>(null);
  const activeSheetRef = useRef<HTMLDivElement>(null);
  const presentationSheetRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<Size>({ width: 1024, height: 768 });
  const [isStageMeasured, setIsStageMeasured] = useState(false);

  const openTimerRef = useRef<number | null>(null);
  const openingTargetRef = useRef<number | null>(null);
  const qrImagesRef = useRef<HTMLImageElement[]>([]);
  const flipSeqRef = useRef(0);

  // Trackpad horizontal scroll gesture & inertia tracking
  const wheelStateRef = useRef({
    accumX: 0,
    lastTime: 0,
    lastAbsX: 0,
    lockedUntil: 0,
    inInertiaTail: false,
    closedLockUntil: 0,
  });

  // Live drag distance drives subtle promotion of the next card underneath
  const sharedDragAbs = useMotionValue(0);
  const nextScaleFromDrag = useTransform(sharedDragAbs, [0, 240], [1 - STACK_SCALE_STEP, 1]);

  // Quietly download the light display images (current bytes stay in worker memory), then let the
  // service worker fill the offline cache so it never competes with what is on screen
  useEffect(() => {
    let cancelled = false;
    const covers = folders.map((folder) => folder.photos[0].src);
    const rest = folders.flatMap((folder) => folder.photos.slice(1).map((photo) => photo.src));
    warmDisplayBytes([...covers, ...rest]).then(() => {
      if (!cancelled) registerServiceWorker();
    });

    // QR stickers are ~10KB each: keep them all loaded
    const stickers = folders.flatMap((folder) =>
      folder.photos.flatMap((photo) => photo.qrCodes?.map((qr) => qr.src) ?? [])
    );
    const timer = window.setTimeout(() => {
      qrImagesRef.current = stickers.map((src) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
        return img;
      });
    }, 1200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [folders]);

  // Fit stage to fixed iPad landscape aspect ratio (4:3) with transparent letterbox margins
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const update = () => {
      const availW = el.clientWidth || 1024;
      const availH = el.clientHeight || 768;

      let width = availW;
      let height = width / IPAD_LANDSCAPE_ASPECT;
      if (height > availH) {
        height = availH;
        width = height * IPAD_LANDSCAPE_ASPECT;
      }

      const next = { width: Math.max(1, Math.floor(width)), height: Math.max(1, Math.floor(height)) };
      setStageSize((prev) =>
        prev.width === next.width && prev.height === next.height ? prev : next
      );
      setIsStageMeasured(true);
    };
    update();

    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  // Multi-touch detection so pinch gestures cleanly preempt horizontal drag
  useEffect(() => {
    const onTouch = (e: TouchEvent) => {
      const multi = e.touches.length >= 2;
      setIsMultiTouch(multi);
      if (multi) {
        setDragPeekDir(0);
      }
    };
    window.addEventListener('touchstart', onTouch, { passive: true });
    window.addEventListener('touchend', onTouch, { passive: true });
    window.addEventListener('touchcancel', onTouch, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouch);
      window.removeEventListener('touchend', onTouch);
      window.removeEventListener('touchcancel', onTouch);
    };
  }, []);

  const clearOpenTimer = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    openingTargetRef.current = null;
  }, []);

  useEffect(() => () => clearOpenTimer(), [clearOpenTimer]);

  // Quietly enable the depth-1 sheet image right after the flap open animation settles
  useEffect(() => {
    if (mode === 'stack') {
      setIsFlapAnimating(false);
    }
    if (mode !== 'open') {
      setDepth1ImageReady(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setDepth1ImageReady(true);
    }, DEPTH1_WARM_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [mode, selectedFolderIdx]);

  // GPU layer hint for the folders and buried cards, only from the first frame of an open / close / switch
  // until it comes to rest (derived, so it is already set in the commit that starts the animation).
  // Page flips do not use it: promoting the whole deck costs more than the flip itself.
  const motionKey = `${mode}:${selectedFolderIdx}`;
  const [restingMotionKey, setRestingMotionKey] = useState(motionKey);
  useEffect(() => {
    const timer = window.setTimeout(() => setRestingMotionKey(motionKey), MOTION_SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [motionKey]);
  const movingLayerHint = motionKey === restingMotionKey ? 'auto' : 'transform';

  const activeFolder = folders[selectedFolderIdx];
  const activePhotos = activeFolder.photos;
  const currentPhoto = activePhotos[currentPhotoIndex] ?? activePhotos[0];

  // Exact proportional SVG-derived dimensions (50 / 1400) — never stretched across viewports
  const tabHeight =
    (stageSize.width * (folders[0]?.tabHeight ?? 50)) / (folders[0]?.viewBoxWidth ?? 1400);
  const stackStep = tabHeight;
  const bottomPeekHeight = tabHeight;

  // Maximal 1440:1024 sheet dimensions that fit cleanly inside the open folder
  const sheetRectDims = useMemo(
    () => computeFolderSheetLayout(stageSize, folders, selectedFolderIdx),
    [stageSize, folders, selectedFolderIdx]
  );

  // Keep the pages the visitor can reach next decoded at their exact on-screen size
  useEffect(() => {
    if (!isStageMeasured) return;
    const specFor = (src: string, size: Size): BitmapSpec => ({
      src,
      width: devicePixels(size.width),
      height: devicePixels(size.height),
    });
    const presentationSize = computePresentationSheet({
      width: window.innerWidth,
      height: window.innerHeight,
    });
    const specs: BitmapSpec[] = [];

    if (mode === 'open') {
      holdPrefetch(MOTION_SETTLE_MS);
      // Whole folder, nearest pages first: 0, +1, -1, +2, -2, ...
      const total = activePhotos.length;
      const byDistance = activePhotos
        .map((photo, i) => {
          const ahead = (i - currentPhotoIndex + total) % total;
          return { src: photo.src, distance: Math.min(ahead * 2 - 1, (total - ahead) * 2) };
        })
        .sort((a, b) => a.distance - b.distance)
        .map(({ src }) => src);

      if (isPresentationMode) {
        byDistance.slice(0, 5).forEach((src) => specs.push(specFor(src, presentationSize)));
      }
      byDistance.forEach((src) => specs.push(specFor(src, sheetRectDims)));
      specs.push(specFor(byDistance[0], presentationSize));
    } else if (mode === 'peek') {
      holdPrefetch(MOTION_SETTLE_MS);
    }

    // Covers of every folder, then the pages one swipe away from them
    const layouts = folders.map((_, idx) => computeFolderSheetLayout(stageSize, folders, idx));
    [0, 1, -1].forEach((offset) => {
      folders.forEach(({ photos }, idx) => {
        const photo = photos[(offset + photos.length) % photos.length];
        specs.push(specFor(photo.src, layouts[idx]));
      });
    });
    setPrefetchWindow(specs);
  }, [
    activePhotos,
    currentPhotoIndex,
    folders,
    isPresentationMode,
    isStageMeasured,
    mode,
    sheetRectDims,
    stageSize,
  ]);

  // Flip top photo to the very back of the folder's image stack (both left & right)
  const flipPhoto = useCallback(
    (step: 1 | -1, sweepDir: -1 | 1, startX = 0, startRotate = 0) => {
      if (mode !== 'open' || previewSession || cutoutSession || qrSession) return;
      const total = activePhotos.length;
      if (total <= 1) return;

      const outgoingPhoto = activePhotos[currentPhotoIndex];
      const nextIdx = (currentPhotoIndex + step + total) % total;

      const flipId = ++flipSeqRef.current;
      setFlyingCards((prev) => [
        ...prev.slice(-1),
        {
          flipId,
          photo: outgoingPhoto,
          direction: sweepDir,
          startX,
          startRotate,
          sheetWidth: sheetRectDims.width,
          sheetHeight: sheetRectDims.height,
          backDepth: total - 1,
        },
      ]);

      setHasFlippedInSession(true);
      setDepth1ImageReady(true);
      setCurrentPhotoIndex(nextIdx);
      setDragPeekDir(0);
    },
    [
      activePhotos,
      currentPhotoIndex,
      cutoutSession,
      mode,
      previewSession,
      qrSession,
      sheetRectDims.width,
      sheetRectDims.height,
    ]
  );

  const handleSheetInteractStart = useCallback(() => {
    holdPrefetch(MOTION_SETTLE_MS);
    setDepth1ImageReady(true);
  }, []);

  const handleFlyingComplete = useCallback((flipId: number) => {
    setFlyingCards((prev) => prev.filter((item) => item.flipId !== flipId));
  }, []);

  const enterPresentationMode = useCallback(() => {
    if (mode !== 'open' || previewSession || cutoutSession || qrSession) return;
    setFlyingCards([]);
    setDragPeekDir(0);
    setPresentationSlideDir(0);
    setIsPresentationMode(true);
  }, [cutoutSession, mode, previewSession, qrSession]);

  const exitPresentationMode = useCallback(() => {
    setIsPresentationMode(false);
  }, []);

  // Within-folder circular stepping for presentation mode
  const stepPresentationPhoto = useCallback(
    (step: 1 | -1) => {
      if (previewSession || cutoutSession || qrSession) return;
      const total = activePhotos.length;
      if (total <= 1) return;
      const nextIdx = (currentPhotoIndex + step + total) % total;
      setPresentationSlideDir(step);
      setCurrentPhotoIndex(nextIdx);
    },
    [activePhotos.length, currentPhotoIndex, cutoutSession, previewSession, qrSession]
  );

  const selectPresentationFolder = useCallback(
    (idx: number) => {
      if (previewSession || cutoutSession || qrSession) return;
      const clamped = Math.max(0, Math.min(folders.length - 1, idx));
      if (clamped === selectedFolderIdx) return;
      setPresentationSlideDir(0);
      setHasFlippedInSession(false);
      setCurrentPhotoIndex(0);
      setSelectedFolderIdx(clamped);
    },
    [cutoutSession, folders.length, previewSession, qrSession, selectedFolderIdx]
  );

  // Clean close back to cabinet stack, always resetting active sheet back to cover (index 0)
  const closeActiveFolder = useCallback(() => {
    clearOpenTimer();
    setFlyingCards([]);
    setDragPeekDir(0);
    setHasFlippedInSession(false);
    setDepth1ImageReady(false);

    if (mode === 'open') {
      setIsClosingToStack(true);
      setMode('peek');
      openTimerRef.current = window.setTimeout(() => {
        openTimerRef.current = null;
        setIsClosingToStack(false);
        setCurrentPhotoIndex(0);
        setMode('stack');
      }, FLAP_CLOSE_SETTLE_MS);
    } else if (mode === 'peek') {
      setIsClosingToStack(false);
      setCurrentPhotoIndex(0);
      setMode('stack');
    }
  }, [clearOpenTimer, mode]);

  // Synchronized physical folder open / close / switch without overlapping or truncated animations
  const selectAndOpenFolder = useCallback(
    (idx: number) => {
      if (previewSession || cutoutSession || qrSession) return;

      // Ignore duplicate tap on a folder that is already mid-slide toward opening
      if (mode === 'peek' && !isClosingToStack && openingTargetRef.current === idx) {
        return;
      }

      // Clicking the already-open folder tab folds it shut back to stack & resets to cover
      if (mode === 'open' && idx === selectedFolderIdx) {
        closeActiveFolder();
        return;
      }

      clearOpenTimer();
      setFlyingCards([]);
      setDragPeekDir(0);
      setHasFlippedInSession(false);
      setDepth1ImageReady(false);

      // Switching directly from one open folder to another:
      // 1. Fold current flap completely shut over current spread
      // 2. Switch folder & reset to cover (index 0), slide front folder(s) cleanly
      // 3. Unfold target folder's flap onto its cover image
      if (mode === 'open' && idx !== selectedFolderIdx) {
        setIsClosingToStack(true);
        setMode('peek');
        openingTargetRef.current = idx;
        openTimerRef.current = window.setTimeout(() => {
          setIsClosingToStack(false);
          setCurrentPhotoIndex(0);
          setSelectedFolderIdx(idx);
          openTimerRef.current = window.setTimeout(() => {
            openTimerRef.current = null;
            openingTargetRef.current = null;
            setMode('open');
          }, FOLDER_SLIDE_BEAT_MS);
        }, FLAP_CLOSE_SETTLE_MS);
        return;
      }

      // Opening from 'stack' or 'peek'
      const isFrontMost = idx === folders.length - 1;
      const isAlreadyPositioned =
        (mode === 'peek' && idx === selectedFolderIdx) ||
        (mode === 'stack' && isFrontMost);

      setIsClosingToStack(false);
      setCurrentPhotoIndex(0);
      setSelectedFolderIdx(idx);

      if (isAlreadyPositioned) {
        // No folder needs to slide out of the way — unfold flap immediately on frame 1
        setMode('open');
        return;
      }

      // Drop front folder(s) to the bottom first, then unfold flap smoothly
      setMode('peek');
      openingTargetRef.current = idx;
      openTimerRef.current = window.setTimeout(() => {
        openTimerRef.current = null;
        openingTargetRef.current = null;
        setMode('open');
      }, FOLDER_SLIDE_BEAT_MS);
    },
    [
      clearOpenTimer,
      closeActiveFolder,
      cutoutSession,
      folders.length,
      isClosingToStack,
      mode,
      previewSession,
      qrSession,
      selectedFolderIdx,
    ]
  );

  const peekFolder = useCallback(
    (idx: number) => {
      clearOpenTimer();
      const clamped = Math.max(0, Math.min(folders.length - 1, idx));
      if (mode === 'peek' && !isClosingToStack && clamped === selectedFolderIdx) return;
      setIsClosingToStack(false);
      setHasFlippedInSession(false);
      setCurrentPhotoIndex(0);
      setSelectedFolderIdx(clamped);
      setMode('peek');
    },
    [clearOpenTimer, folders.length, isClosingToStack, mode, selectedFolderIdx]
  );

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (previewSession || cutoutSession || qrSession) return;

      if (isPresentationMode) {
        if (e.key === 'Escape' || e.key === 'f' || e.key === 'F') {
          e.preventDefault();
          exitPresentationMode();
          return;
        }
        if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
          e.preventDefault();
          stepPresentationPhoto(1);
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          stepPresentationPhoto(-1);
        } else if (e.key === 'ArrowDown' && folders.length > 1) {
          e.preventDefault();
          selectPresentationFolder((selectedFolderIdx + 1) % folders.length);
        } else if (e.key === 'ArrowUp' && folders.length > 1) {
          e.preventDefault();
          selectPresentationFolder((selectedFolderIdx - 1 + folders.length) % folders.length);
        } else if ((e.key === 'q' || e.key === 'Q') && currentPhoto?.qrCodes?.length) {
          e.preventDefault();
          setQrSession({
            photoId: currentPhoto.id,
            qr: currentPhoto.qrCodes[0],
          });
        }
        return;
      }

      if (e.key === 'Escape') {
        if (mode === 'open' || mode === 'peek') {
          closeActiveFolder();
        }
        return;
      }

      if (mode === 'open') {
        if (e.key === 'f' || e.key === 'F') {
          e.preventDefault();
          enterPresentationMode();
        } else if (e.key === 'ArrowRight' || e.key === ' ') {
          e.preventDefault();
          flipPhoto(1, -1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          flipPhoto(-1, 1);
        } else if (e.key === 'ArrowDown' && selectedFolderIdx < folders.length - 1) {
          e.preventDefault();
          selectAndOpenFolder(selectedFolderIdx + 1);
        } else if (e.key === 'ArrowUp' && selectedFolderIdx > 0) {
          e.preventDefault();
          selectAndOpenFolder(selectedFolderIdx - 1);
        }
      } else {
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
          e.preventDefault();
          peekFolder(mode === 'stack' ? 0 : selectedFolderIdx + 1);
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
          e.preventDefault();
          peekFolder(mode === 'stack' ? folders.length - 1 : selectedFolderIdx - 1);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectAndOpenFolder(selectedFolderIdx);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    closeActiveFolder,
    currentPhoto,
    cutoutSession,
    enterPresentationMode,
    exitPresentationMode,
    flipPhoto,
    folders.length,
    isPresentationMode,
    mode,
    peekFolder,
    previewSession,
    qrSession,
    selectAndOpenFolder,
    selectPresentationFolder,
    selectedFolderIdx,
    stepPresentationPhoto,
  ]);

  // Horizontal scroll to flip photos in open folder (with macOS trackpad inertia filtering)
  const handleWheel = (e: React.WheelEvent) => {
    // Ignore trackpad pinch-zoom (handled by PinchZoomPreview) and ignore while presentation, preview, cutout, or QR lightbox is open
    if (e.ctrlKey || isPresentationMode || previewSession || cutoutSession || qrSession) return;

    const now = Date.now();
    const ws = wheelStateRef.current;

    if (mode === 'open') {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);

      // Respond strictly to horizontal scrolling (left & right)
      if (absX < 3 || absX < absY * 0.7) return;

      if (now - ws.lastTime > 125) {
        ws.accumX = 0;
        ws.inInertiaTail = false;
      }

      if (ws.inInertiaTail) {
        // Break out of inertia tail only when a fresh flick spikes upward after cooldown
        if (absX > ws.lastAbsX + 10 && now > ws.lockedUntil) {
          ws.inInertiaTail = false;
          ws.accumX = 0;
        } else {
          ws.lastAbsX = absX;
          ws.lastTime = now;
          return;
        }
      }

      ws.accumX += e.deltaX;
      ws.lastAbsX = absX;
      ws.lastTime = now;

      if (Math.abs(ws.accumX) >= 34 && now > ws.lockedUntil) {
        const scrollingRight = ws.accumX > 0;
        ws.lockedUntil = now + 320;
        ws.inInertiaTail = true;
        ws.accumX = 0;

        if (scrollingRight) {
          // Two-finger swipe left (deltaX > 0): next photo, card sweeps LEFT to back of stack
          flipPhoto(1, -1);
        } else {
          // Two-finger swipe right (deltaX < 0): prev photo, card sweeps RIGHT to back of stack
          flipPhoto(-1, 1);
        }
      }
      return;
    }

    // Closed cabinet: vertical scroll riffles between ALL DAY and TRAIN
    if (now < ws.closedLockUntil) return;
    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(delta) > 18) {
      ws.closedLockUntil = now + 260;
      if (mode === 'stack') {
        peekFolder(delta > 0 ? 0 : folders.length - 1);
      } else {
        const next = selectedFolderIdx + (delta > 0 ? 1 : -1);
        if (next >= 0 && next < folders.length) {
          peekFolder(next);
        } else if (next >= folders.length) {
          setIsClosingToStack(false);
          setCurrentPhotoIndex(0);
          setMode('stack');
        }
      }
    }
  };

  // Ensure cutout & QR lightboxes close cleanly if folder closes or spread switches
  useEffect(() => {
    if (mode !== 'open' && cutoutSession) {
      setCutoutSession(null);
    }
    if (qrSession && (mode !== 'open' || currentPhoto?.id !== qrSession.photoId)) {
      setQrSession(null);
    }
  }, [mode, cutoutSession, qrSession, currentPhoto?.id]);

  // Compute exact live screen rect of any cutout on the active spread (for FLIP open/close)
  const getCutoutOriginRect = useCallback(
    (cutoutId: string): RectBox | null => {
      const slotEl = isPresentationMode
        ? presentationSheetRef.current
        : (deckSlotRef.current ?? activeSheetRef.current);
      const cutout = currentPhoto?.cutouts?.find((c) => c.id === cutoutId);
      if (!slotEl || !cutout) return null;
      const sheetRect = slotEl.getBoundingClientRect();
      if (sheetRect.width <= 0 || sheetRect.height <= 0) return null;
      return {
        left: sheetRect.left + (cutout.x / SHEET_DESIGN_W) * sheetRect.width,
        top: sheetRect.top + (cutout.y / SHEET_DESIGN_H) * sheetRect.height,
        width: (cutout.width / SHEET_DESIGN_W) * sheetRect.width,
        height: (cutout.height / SHEET_DESIGN_H) * sheetRect.height,
      };
    },
    [currentPhoto, isPresentationMode]
  );

  const handleCutoutClick = useCallback(
    (cutout: CutoutPhoto, originRect: RectBox) => {
      if ((!isPresentationMode && mode !== 'open') || previewSession || qrSession || !currentPhoto) {
        return;
      }
      setCutoutSession({
        photoId: currentPhoto.id,
        cutout,
        originRect,
      });
    },
    [currentPhoto, isPresentationMode, mode, previewSession, qrSession]
  );

  const handleQrClick = useCallback(
    (qr: QrCodeItem) => {
      if ((!isPresentationMode && mode !== 'open') || previewSession || cutoutSession || !currentPhoto) {
        return;
      }
      setQrSession({
        photoId: currentPhoto.id,
        qr,
      });
    },
    [currentPhoto, cutoutSession, isPresentationMode, mode, previewSession]
  );

  const handleSelectSiblingQr = useCallback(
    (qr: QrCodeItem) => {
      if (!currentPhoto) return;
      setQrSession({
        photoId: currentPhoto.id,
        qr,
      });
    },
    [currentPhoto]
  );

  const handleSelectSiblingCutout = useCallback(
    (cutout: CutoutPhoto) => {
      if (!currentPhoto) return;
      const originRect = getCutoutOriginRect(cutout.id) ?? cutoutSession?.originRect;
      if (!originRect) return;
      setCutoutSession({
        photoId: currentPhoto.id,
        cutout,
        originRect,
      });
    },
    [currentPhoto, cutoutSession?.originRect, getCutoutOriginRect]
  );

  // Provide exact stationary home bounding rect for the active sheet to PinchZoomPreview
  const getActivePreviewTarget = useCallback((): PreviewSession | null => {
    const slotEl = isPresentationMode
      ? presentationSheetRef.current
      : (deckSlotRef.current ?? activeSheetRef.current);
    if ((!isPresentationMode && mode !== 'open') || cutoutSession || qrSession || !slotEl || !currentPhoto) {
      return null;
    }
    const rect = slotEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      photoId: currentPhoto.id,
      src: currentPhoto.src,
      homeRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
    };
  }, [mode, isPresentationMode, cutoutSession, qrSession, currentPhoto]);

  // Folder vertical positioning: keeps earlier SVG tab labels 100% unobstructed when a front folder opens
  const getFolderTargetY = (idx: number): number => {
    if (mode === 'stack') {
      return idx * stackStep;
    }

    if (idx <= selectedFolderIdx) {
      return idx * stackStep;
    }
    const frontOffset = idx - selectedFolderIdx - 1;
    return stageSize.height - bottomPeekHeight + frontOffset * 3;
  };

  // Compute circular stack order for the currently active folder
  // When dragging right, stage the previous card directly underneath at depth 1
  const orderedStack = useMemo(() => {
    const total = activePhotos.length;
    const result: Array<{ photo: LookbookPhoto; depth: number }> = [];
    const stepSign = dragPeekDir === 1 ? -1 : 1;
    for (let depth = 0; depth < total; depth++) {
      const idx = (currentPhotoIndex + depth * stepSign + total) % total;
      result.push({ photo: activePhotos[idx], depth });
    }
    return result;
  }, [activePhotos, currentPhotoIndex, dragPeekDir]);

  const flyingPhotoIds = useMemo(
    () => new Set(flyingCards.map((c) => c.photo.id)),
    [flyingCards]
  );

  return (
    <div
      onWheel={handleWheel}
      className="relative w-full h-full bg-transparent p-3 sm:p-4 overflow-hidden select-none"
    >
      {/* Transparent letterbox wrapper — centers fixed iPad landscape (4:3) stage without stretching */}
      <div
        ref={viewportRef}
        className="relative w-full h-full flex items-center justify-center bg-transparent"
      >
        {/* Fixed-aspect (4:3 iPad landscape) physical folder cabinet stage */}
        <div
          ref={stageRef}
          className="relative shrink-0 overflow-hidden bg-transparent"
          style={{
            width: stageSize.width,
            height: stageSize.height,
          }}
        >
          {folders.map((folder, idx) => {
            const isSelected = mode !== 'stack' && idx === selectedFolderIdx;
            const isDroppedBottom = mode !== 'stack' && idx > selectedFolderIdx;
            const isFlapOpen = mode === 'open' && isSelected;
            const showPaperRim = isSelected && !isFlapOpen && !isClosingToStack;
            const targetY = getFolderTargetY(idx);
            const zIndex = isDroppedBottom ? 50 + idx : 10 + idx;
            const folderTabHeight = (stageSize.width * folder.tabHeight) / folder.viewBoxWidth;
            const folderCapHeight = (stageSize.width * folder.capHeight) / folder.viewBoxWidth;
            const folderCornerRadius = (stageSize.width * 32) / folder.viewBoxWidth;
            const folderBodyHeight = Math.max(
              0,
              stageSize.height - idx * stackStep - folderTabHeight
            );
            const bodyCanOpen =
              mode === 'stack' || (mode === 'peek' && isSelected && !isClosingToStack);

            return (
              <motion.div
                key={folder.id}
                initial={false}
                animate={{ y: targetY }}
                transition={{
                  type: 'spring',
                  stiffness: 380,
                  damping: 36,
                  mass: 0.85,
                }}
                style={{
                  zIndex,
                  height: stageSize.height,
                  willChange: movingLayerHint,
                }}
                className="absolute inset-x-0 top-0 pointer-events-none"
              >
                {/* EXACT FIGMA ROUNDED UNION TOP CAP (Group 118..122.svg) — uniform scale, zero distortion */}
                <svg
                  viewBox={`0 0 ${folder.viewBoxWidth} ${folder.capHeight}`}
                  preserveAspectRatio="xMinYMin meet"
                  style={{ height: folderCapHeight }}
                  className="block w-full pointer-events-none select-none overflow-visible"
                >
                  <path
                    d={folder.capPath}
                    fill={folder.color}
                    onClick={() => {
                      if (bodyCanOpen) {
                        selectAndOpenFolder(idx);
                      }
                    }}
                    className={
                      bodyCanOpen ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'
                    }
                  />
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label={folder.name}
                    onClick={(e) => {
                      e.stopPropagation();
                      selectAndOpenFolder(idx);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        selectAndOpenFolder(idx);
                      }
                    }}
                    className="pointer-events-auto cursor-pointer outline-none"
                  >
                    <rect
                      x={folder.tabX}
                      y={0}
                      width={folder.tabWidth}
                      height={folder.tabHeight + 4}
                      rx={18}
                      fill="transparent"
                    />
                    <path d={folder.labelPath} fill="#000000" />
                  </g>
                </svg>

                {/* SOLID COLORED FOLDER BODY (aligned seamlessly 1px below rounded Union cap) */}
                <div
                  style={{
                    top: folderCapHeight - 1,
                    height: Math.max(
                      0,
                      stageSize.height - idx * stackStep - folderCapHeight + 1
                    ),
                    backgroundColor: folder.color,
                    borderBottomLeftRadius: folderCornerRadius,
                    borderBottomRightRadius: folderCornerRadius,
                  }}
                  onClick={() => {
                    if (bodyCanOpen) {
                      selectAndOpenFolder(idx);
                    }
                  }}
                  className={`pointer-events-auto absolute inset-x-0 overflow-hidden ${
                    bodyCanOpen ? 'cursor-pointer' : ''
                  }`}
                />

                {/* OPEN FOLDER INTERIOR LAYER (starts cleanly at y = folderTabHeight) */}
                <div
                  style={{
                    top: folderTabHeight,
                    height: folderBodyHeight,
                    borderBottomLeftRadius: folderCornerRadius,
                    borderBottomRightRadius: folderCornerRadius,
                  }}
                  className="pointer-events-none absolute inset-x-0 overflow-hidden"
                >
                {/* PHOTO STACK INSIDE SELECTED FOLDER */}
                {isSelected && (
                  <motion.div
                    initial={{ y: 14 }}
                    animate={{
                      y: isFlapOpen ? 0 : 14,
                    }}
                    transition={{
                      type: 'spring',
                      stiffness: 360,
                      damping: 34,
                      mass: 0.85,
                    }}
                    style={{
                      paddingTop: sheetRectDims.padTop,
                      paddingBottom: sheetRectDims.padBottom,
                      willChange: movingLayerHint,
                    }}
                    className="relative w-full h-full flex items-center justify-center overflow-hidden"
                  >
                    {/* GPU-composited paper-stack edge rim during peek beat (scaleY instead of layout height) */}
                    <motion.div
                      initial={{ opacity: 0, scaleY: 0 }}
                      animate={{
                        opacity: showPaperRim ? 1 : 0,
                        scaleY: showPaperRim ? 1 : 0,
                      }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      style={{
                        height: 16,
                        transformOrigin: 'top center',
                      }}
                      className="absolute top-0 inset-x-[14px] paper-stack-rim pointer-events-none"
                    />

                    {/* CENTERED 1440:1024 PHOTO DECK */}
                    <div
                      ref={deckSlotRef}
                      style={{
                        width: sheetRectDims.width,
                        height: sheetRectDims.height,
                      }}
                      className="relative flex items-center justify-center pointer-events-auto"
                    >
                      {/* PER-PAGE QR CODE STICKERS IN THE LEFT FOLDER MARGIN */}
                      {isFlapOpen && sheetRectDims.leftMargin > 28 && (
                        <AnimatePresence mode="wait">
                          {currentPhoto?.qrCodes && currentPhoto.qrCodes.length > 0 && (() => {
                            const qrList = currentPhoto.qrCodes;
                            const qrW = Math.max(
                              30,
                              Math.round(
                                Math.min(
                                  sheetRectDims.leftMargin * 0.56,
                                  sheetRectDims.width * (70 / 1120)
                                )
                              )
                            );
                            const qrH = Math.round(qrW * (174 / 150));
                            const topPad = Math.round(sheetRectDims.height * 0.052);
                            const bottomPad = Math.round(sheetRectDims.height * 0.065);
                            const availH = Math.max(
                              qrH,
                              sheetRectDims.height - topPad - bottomPad
                            );
                            const naturalGap = Math.round(sheetRectDims.height * 0.072);
                            const maxGap =
                              qrList.length > 1
                                ? Math.floor((availH - qrList.length * qrH) / (qrList.length - 1))
                                : 0;
                            const gap = Math.max(6, Math.min(naturalGap, maxGap));
                            const offsetScale = stageSize.width / 1400;

                            return (
                              <motion.div
                                key={`${activeFolder.id}-${currentPhoto.id}-qrs`}
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                                style={{
                                  right: '100%',
                                  top: 0,
                                  width: sheetRectDims.leftMargin,
                                  height: sheetRectDims.height,
                                  paddingTop: topPad,
                                  paddingBottom: bottomPad,
                                  gap,
                                  zIndex: 20,
                                }}
                                className="absolute flex flex-col items-center pointer-events-none"
                              >
                                {qrList.map((qr, qrIdx) => {
                                  const rot = qr.rotation ?? (qrIdx % 2 === 0 ? -4.5 : 4.0);
                                  const tx = Math.round((qr.offsetX ?? 0) * offsetScale);
                                  return (
                                    <motion.button
                                      key={qr.id}
                                      type="button"
                                      aria-label={`${qr.label} QR 코드 확대`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleQrClick(qr);
                                      }}
                                      initial={{ opacity: 0, scale: 0.84, x: tx, rotate: rot }}
                                      animate={{ opacity: 1, scale: 1, x: tx, rotate: rot }}
                                      whileTap={{ scale: 0.96 }}
                                      transition={{
                                        type: 'spring',
                                        stiffness: 420,
                                        damping: 28,
                                        delay: qrIdx * 0.025,
                                      }}
                                      style={{
                                        width: qrW,
                                        height: qrH,
                                      }}
                                      className="pointer-events-auto shrink-0 p-0 border-0 bg-white cursor-zoom-in outline-none focus-visible:ring-2 focus-visible:ring-black/70"
                                    >
                                      <img
                                        src={qr.src}
                                        alt={`${qr.label} QR 코드`}
                                        draggable={false}
                                        className="w-full h-full object-contain block pointer-events-none select-none"
                                      />
                                    </motion.button>
                                  );
                                })}
                              </motion.div>
                            );
                          })()}
                        </AnimatePresence>
                      )}

                      {/* Flying cards sweeping out left/right and tucking behind the stack */}
                      {flyingCards.map((card) => (
                        <FlyingDeckCard
                          key={card.flipId}
                          card={card}
                          sheetWidth={sheetRectDims.width}
                          sheetHeight={sheetRectDims.height}
                          onComplete={handleFlyingComplete}
                        />
                      ))}

                      {/* Buried static stack layers (rendered back-to-front, depth 4 -> 1).
                          Only depth 1 mounts its full-res image (once open settles or user interacts);
                          deeper cards only show a 3.5px white paper rim, avoiding ~160MB of wasted decode. */}
                      {[...orderedStack]
                        .filter(({ depth }) => depth > 0)
                        .reverse()
                        .map(({ photo, depth }) => {
                          const isHiddenByFlight = flyingPhotoIds.has(photo.id);
                          const baseScale = 1 - depth * STACK_SCALE_STEP;
                          const baseY = getStackCardY(depth, sheetRectDims.height);
                          const stackZ = 25 - depth;
                          const shouldRenderImage = depth === 1 && depth1ImageReady;

                          return (
                            <motion.div
                              key={photo.id}
                              style={{
                                width: sheetRectDims.width,
                                height: sheetRectDims.height,
                                zIndex: stackZ,
                                scale: depth === 1 ? nextScaleFromDrag : baseScale,
                                opacity: isHiddenByFlight ? 0 : 1,
                                willChange: movingLayerHint,
                              }}
                              initial={false}
                              animate={{
                                y: baseY,
                                ...(depth !== 1 ? { scale: baseScale } : {}),
                              }}
                              transition={{
                                type: 'spring',
                                stiffness: 340,
                                damping: 32,
                              }}
                              className="absolute bg-white overflow-hidden pointer-events-none shadow-[0_2px_10px_rgba(0,0,0,0.12)]"
                            >
                              {shouldRenderImage && (
                                <BitmapCanvas
                                  src={photo.src}
                                  width={sheetRectDims.width}
                                  height={sheetRectDims.height}
                                />
                              )}
                              <div
                                className="absolute inset-0 pointer-events-none bg-black"
                                style={{ opacity: Math.min(0.12, depth * 0.025) }}
                              />
                            </motion.div>
                          );
                        })}

                      {/* Active draggable top sheet (depth 0) */}
                      {currentPhoto && (
                        <ActiveTopSheet
                          key={`${activeFolder.id}-${currentPhoto.id}`}
                          photo={currentPhoto}
                          sheetWidth={sheetRectDims.width}
                          sheetHeight={sheetRectDims.height}
                          canDrag={
                            isFlapOpen &&
                            !isPresentationMode &&
                            !previewSession &&
                            !cutoutSession &&
                            !qrSession &&
                            !isMultiTouch
                          }
                          canClickCutouts={
                            isFlapOpen &&
                            !isPresentationMode &&
                            !previewSession &&
                            !cutoutSession &&
                            !qrSession &&
                            !isMultiTouch
                          }
                          isLiftedInPreview={
                            previewSession !== null && previewSession.photoId === currentPhoto.id
                          }
                          animateFromStack={hasFlippedInSession}
                          sheetRef={activeSheetRef}
                          sharedDragAbs={sharedDragAbs}
                          onInteractStart={handleSheetInteractStart}
                          onDragPeekDir={setDragPeekDir}
                          onSwipeCommit={flipPhoto}
                          onCutoutClick={handleCutoutClick}
                        />
                      )}
                    </div>
                  </motion.div>
                )}

                {/* UNFOLDING 3D FRONT COVER FLAP OF THE SELECTED FOLDER */}
                {isSelected && (
                  <div
                    style={{
                      top: Math.max(0, folderCapHeight - folderTabHeight - 1),
                      perspective: 1800,
                    }}
                    className="absolute inset-x-0 bottom-0 z-40 pointer-events-none"
                  >
                    <motion.div
                      initial={{
                        rotateX: 0,
                        y: 0,
                        opacity: 1,
                      }}
                      animate={{
                        rotateX: isFlapOpen ? -102 : 0,
                        y: isFlapOpen ? 56 : showPaperRim ? 16 : 0,
                        opacity: isFlapOpen ? 0 : 1,
                      }}
                      transition={{
                        duration: isFlapOpen ? FLAP_OPEN_DURATION_S : FLAP_CLOSE_DURATION_S,
                        ease: isFlapOpen ? [0.22, 1, 0.36, 1] : [0.32, 0.72, 0, 1],
                      }}
                      onAnimationStart={() => setIsFlapAnimating(true)}
                      onAnimationComplete={() => setIsFlapAnimating(false)}
                      style={{
                        backgroundColor: folder.color,
                        borderBottomLeftRadius: folderCornerRadius,
                        borderBottomRightRadius: folderCornerRadius,
                        transformOrigin: 'bottom center',
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        willChange: isFlapAnimating ? 'transform, opacity' : 'auto',
                        pointerEvents: isFlapOpen ? 'none' : 'auto',
                      }}
                      className={`absolute inset-0 ${
                        isClosingToStack ? '' : 'front-flap-shadow'
                      }`}
                    >
                      <div
                        className="w-full h-[2px] bg-white/30 transition-opacity duration-200"
                        style={{ opacity: showPaperRim ? 1 : 0 }}
                      />
                    </motion.div>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
          {/* Minimal presentation mode entry trigger in the open top-right tab-bar space */}
          <AnimatePresence>
            {mode === 'open' && !isPresentationMode && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                style={{ height: Math.max(36, tabHeight) }}
                className="absolute top-0 right-0 z-[70] flex items-center pr-0.5 pointer-events-none"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    enterPresentationMode();
                  }}
                  aria-label="프레젠테이션 모드로 보기"
                  className="pointer-events-auto flex items-center gap-1.5 h-8 sm:h-9 px-3 rounded-full bg-black/[0.05] active:bg-black/[0.15] border border-black/[0.09] text-black/80 transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-black/60"
                >
                  <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-[10.5px] font-semibold tracking-[0.12em] uppercase">
                    Present
                  </span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Full-viewport edge-to-edge presentation mode */}
      <AnimatePresence>
        {isPresentationMode && (
          <PresentationView
            folders={folders}
            selectedFolderIdx={selectedFolderIdx}
            currentPhotoIndex={currentPhotoIndex}
            slideDirection={presentationSlideDir}
            isMultiTouch={isMultiTouch}
            isLiftedInPreview={
              previewSession !== null && previewSession.photoId === currentPhoto?.id
            }
            isBlockedByOverlay={Boolean(previewSession || cutoutSession || qrSession)}
            sheetRef={presentationSheetRef}
            onStepPhoto={stepPresentationPhoto}
            onSelectFolder={selectPresentationFolder}
            onCutoutClick={handleCutoutClick}
            onOpenQr={handleQrClick}
            onExit={exitPresentationMode}
          />
        )}
      </AnimatePresence>

      {/* Zero-chrome pinch-to-zoom top-layer preview */}
      <PinchZoomPreview
        enabled={(mode === 'open' || isPresentationMode) && !cutoutSession && !qrSession}
        getActiveTarget={getActivePreviewTarget}
        session={previewSession}
        onSessionChange={setPreviewSession}
      />

      {/* Centered rectangular cutout photo zoom lightbox (outer margin shows spread & folder peeking through) */}
      <CutoutLightbox
        session={cutoutSession}
        spreadSrc={currentPhoto?.src ?? ''}
        siblings={currentPhoto?.cutouts ?? []}
        getOriginRect={getCutoutOriginRect}
        onSelectCutout={handleSelectSiblingCutout}
        onClose={() => setCutoutSession(null)}
      />

      {/* Centered QR sticker zoom lightbox for effortless scanning */}
      <QrLightbox
        session={qrSession}
        siblings={currentPhoto?.qrCodes ?? []}
        onSelectQr={handleSelectSiblingQr}
        onClose={() => setQrSession(null)}
      />
    </div>
  );
};

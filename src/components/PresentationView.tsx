import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  type PanInfo,
} from 'framer-motion';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  QrCode,
  X,
} from 'lucide-react';
import type {
  CutoutPhoto,
  LookbookPhoto,
  QrCodeItem,
  TestBuildFolder,
} from '../data/testBuildFolders';
import type { RectBox } from './CutoutLightbox';

const SHEET_DESIGN_W = 1440;
const SHEET_DESIGN_H = 1024;
const SHEET_ASPECT = SHEET_DESIGN_W / SHEET_DESIGN_H;
const HUD_AUTO_HIDE_MS = 2800;

interface PresentationViewProps {
  folders: TestBuildFolder[];
  selectedFolderIdx: number;
  currentPhotoIndex: number;
  slideDirection: -1 | 0 | 1;
  isMultiTouch: boolean;
  isLiftedInPreview: boolean;
  isBlockedByOverlay: boolean;
  sheetRef: React.RefObject<HTMLDivElement | null>;
  onStepPhoto: (step: 1 | -1) => void;
  onSelectFolder: (idx: number) => void;
  onCutoutClick: (cutout: CutoutPhoto, originRect: RectBox) => void;
  onOpenQr: (qr: QrCodeItem) => void;
  onExit: () => void;
}

const slideVariants = {
  enter: (dir: -1 | 0 | 1) => ({
    x: dir === 0 ? 0 : dir * 56,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (dir: -1 | 0 | 1) => ({
    x: dir === 0 ? 0 : -dir * 56,
    opacity: 0,
  }),
};

const PresentationSlide: React.FC<{
  photo: LookbookPhoto;
  width: number;
  height: number;
  direction: -1 | 0 | 1;
  canDrag: boolean;
  canClickCutouts: boolean;
  isLiftedInPreview: boolean;
  onSwipeCommit: (step: 1 | -1) => void;
  onCutoutClick: (cutout: CutoutPhoto, originRect: RectBox) => void;
  onCanvasTap: () => void;
}> = ({
  photo,
  width,
  height,
  direction,
  canDrag,
  canClickCutouts,
  isLiftedInPreview,
  onSwipeCommit,
  onCutoutClick,
  onCanvasTap,
}) => {
  const dragX = useMotionValue(0);
  const [isDragging, setIsDragging] = useState(false);
  const wasDraggedRef = useRef(false);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const cutoutDownRef = useRef<{ id: string; x: number; y: number } | null>(null);

  useEffect(() => {
    if (!canDrag) {
      setIsDragging(false);
      dragX.set(0);
    }
  }, [canDrag, dragX]);

  return (
    <motion.div
      custom={direction}
      variants={slideVariants}
      initial="enter"
      animate={isLiftedInPreview ? { x: 0, opacity: 0 } : 'center'}
      exit="exit"
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      style={{
        width,
        height,
        x: dragX,
        willChange: isDragging ? 'transform' : 'auto',
      }}
      drag={canDrag ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.32}
      onDragStart={() => {
        setIsDragging(true);
        wasDraggedRef.current = true;
      }}
      onDrag={(_, info: PanInfo) => {
        if (Math.abs(info.offset.x) > 4) {
          wasDraggedRef.current = true;
        }
      }}
      onDragEnd={(_, info: PanInfo) => {
        setIsDragging(false);
        if (!canDrag) {
          dragX.set(0);
          return;
        }

        if (info.offset.x < -56 || info.velocity.x < -300) {
          onSwipeCommit(1);
        } else if (info.offset.x > 56 || info.velocity.x > 300) {
          onSwipeCommit(-1);
        }

        window.setTimeout(() => {
          wasDraggedRef.current = false;
        }, 100);
      }}
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        wasDraggedRef.current = false;
        pointerDownRef.current = { x: e.clientX, y: e.clientY };
      }}
      onClick={(e) => {
        const down = pointerDownRef.current;
        pointerDownRef.current = null;
        if (wasDraggedRef.current || Math.abs(dragX.get()) > 4) return;
        if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
        onCanvasTap();
      }}
      className="absolute inset-0 bg-white overflow-hidden select-none touch-none"
    >
      <img
        src={photo.src}
        alt=""
        draggable={false}
        className="w-full h-full object-contain block pointer-events-none select-none"
      />

      {photo.cutouts?.map((cutout) => (
        <button
          key={cutout.id}
          type="button"
          tabIndex={canClickCutouts ? 0 : -1}
          aria-label={cutout.label ? `확대 보기: ${cutout.label}` : '사진 확대 보기'}
          onPointerDown={(e) => {
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            wasDraggedRef.current = false;
            cutoutDownRef.current = {
              id: cutout.id,
              x: e.clientX,
              y: e.clientY,
            };
          }}
          onClick={(e) => {
            const down = cutoutDownRef.current;
            cutoutDownRef.current = null;
            if (!canClickCutouts || wasDraggedRef.current) return;
            if (Math.abs(dragX.get()) > 4) return;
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

export const PresentationView: React.FC<PresentationViewProps> = ({
  folders,
  selectedFolderIdx,
  currentPhotoIndex,
  slideDirection,
  isMultiTouch,
  isLiftedInPreview,
  isBlockedByOverlay,
  sheetRef,
  onStepPhoto,
  onSelectFolder,
  onCutoutClick,
  onOpenQr,
  onExit,
}) => {
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  const [hudVisible, setHudVisible] = useState(true);
  const hideTimerRef = useRef<number | null>(null);

  const wheelStateRef = useRef({
    accumX: 0,
    lastTime: 0,
    lastAbsX: 0,
    lockedUntil: 0,
    inInertiaTail: false,
  });

  const activeFolder = folders[selectedFolderIdx];
  const activePhotos = activeFolder.photos;
  const currentPhoto = activePhotos[currentPhotoIndex] ?? activePhotos[0];
  const totalPhotos = activePhotos.length;
  const qrCodes = currentPhoto?.qrCodes ?? [];

  useEffect(() => {
    const update = () => {
      setViewport({
        width: window.innerWidth || 1024,
        height: window.innerHeight || 768,
      });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleAutoHide = useCallback(() => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      setHudVisible(false);
    }, HUD_AUTO_HIDE_MS);
  }, [clearHideTimer]);

  const wakeHud = useCallback(() => {
    setHudVisible(true);
    scheduleAutoHide();
  }, [scheduleAutoHide]);

  const toggleHud = useCallback(() => {
    setHudVisible((prev) => {
      const next = !prev;
      if (next) {
        scheduleAutoHide();
      } else {
        clearHideTimer();
      }
      return next;
    });
  }, [clearHideTimer, scheduleAutoHide]);

  // Brief HUD reveal when entering presentation mode
  useEffect(() => {
    scheduleAutoHide();
    return () => clearHideTimer();
  }, [scheduleAutoHide, clearHideTimer]);

  // Compute edge-to-edge 1440:1024 spread dimensions within the full viewport
  const sheetDims = useMemo(() => {
    let width = viewport.width;
    let height = width / SHEET_ASPECT;
    if (height > viewport.height) {
      height = viewport.height;
      width = height * SHEET_ASPECT;
    }
    return {
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
    };
  }, [viewport.width, viewport.height]);

  const handleWheel = (e: React.WheelEvent) => {
    e.stopPropagation();
    if (e.ctrlKey || isBlockedByOverlay || totalPhotos <= 1) return;

    const absX = Math.abs(e.deltaX);
    const absY = Math.abs(e.deltaY);
    if (absX < 3 || absX < absY * 0.7) return;

    const now = Date.now();
    const ws = wheelStateRef.current;

    if (now - ws.lastTime > 125) {
      ws.accumX = 0;
      ws.inInertiaTail = false;
    }

    if (ws.inInertiaTail) {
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
      ws.lockedUntil = now + 300;
      ws.inInertiaTail = true;
      ws.accumX = 0;
      onStepPhoto(scrollingRight ? 1 : -1);
    }
  };

  const handleSwitchFolder = () => {
    if (folders.length <= 1) return;
    const nextIdx = (selectedFolderIdx + 1) % folders.length;
    onSelectFolder(nextIdx);
    wakeHud();
  };

  const formatPageNum = (n: number) => String(n).padStart(2, '0');
  const canInteract = !isBlockedByOverlay && !isMultiTouch;
  const showHud = hudVisible && !isBlockedByOverlay;

  return (
    <motion.div
      role="region"
      aria-label="프레젠테이션 모드"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      onWheel={handleWheel}
      onClick={(e) => {
        if (e.target === e.currentTarget && canInteract) {
          toggleHud();
        }
      }}
      className="fixed inset-0 z-[80] bg-white flex items-center justify-center overflow-hidden select-none touch-none"
    >
      {/* Full-viewport maximal 1440:1024 spread slot */}
      <div
        ref={sheetRef}
        style={{
          width: sheetDims.width,
          height: sheetDims.height,
        }}
        className="relative shrink-0 bg-white"
      >
        <AnimatePresence initial={false} mode="popLayout" custom={slideDirection}>
          {currentPhoto && (
            <PresentationSlide
              key={`${activeFolder.id}-${currentPhoto.id}`}
              photo={currentPhoto}
              width={sheetDims.width}
              height={sheetDims.height}
              direction={slideDirection}
              canDrag={canInteract && totalPhotos > 1}
              canClickCutouts={canInteract}
              isLiftedInPreview={isLiftedInPreview}
              onSwipeCommit={(step) => {
                onStepPhoto(step);
              }}
              onCutoutClick={onCutoutClick}
              onCanvasTap={toggleHud}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Auto-hide minimal Swiss floating HUD capsule */}
      <AnimatePresence>
        {showHud && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{
              bottom: 'max(20px, calc(env(safe-area-inset-bottom, 0px) + 14px))',
            }}
            className="fixed left-1/2 -translate-x-1/2 z-[85] flex items-center gap-1 h-12 px-2 rounded-full bg-neutral-950/86 text-white backdrop-blur-md border border-white/12 shadow-[0_12px_36px_rgba(0,0,0,0.24)]"
          >
            {/* Folder switcher */}
            <button
              type="button"
              onClick={handleSwitchFolder}
              aria-label={`폴더 전환 (현재: ${activeFolder.name})`}
              className="flex items-center gap-2 h-9 pl-3 pr-2.5 rounded-full active:bg-white/18 transition-colors cursor-pointer outline-none"
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: activeFolder.color }}
              />
              <span className="text-[11px] font-semibold tracking-[0.1em] uppercase whitespace-nowrap">
                {activeFolder.name}
              </span>
              {folders.length > 1 && (
                <ArrowLeftRight className="w-3.5 h-3.5 text-white/55 shrink-0" />
              )}
            </button>

            <span className="w-px h-4 bg-white/15 shrink-0" />

            {/* Within-folder slide controls */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  onStepPhoto(-1);
                  wakeHud();
                }}
                aria-label="이전 페이지"
                className="flex items-center justify-center w-9 h-9 rounded-full text-white/85 active:bg-white/18 transition-colors cursor-pointer outline-none"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="min-w-[52px] text-center text-[12px] font-medium tabular-nums tracking-[0.06em] text-white/90">
                {formatPageNum(currentPhotoIndex + 1)} / {formatPageNum(totalPhotos)}
              </span>
              <button
                type="button"
                onClick={() => {
                  onStepPhoto(1);
                  wakeHud();
                }}
                aria-label="다음 페이지"
                className="flex items-center justify-center w-9 h-9 rounded-full text-white/85 active:bg-white/18 transition-colors cursor-pointer outline-none"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Conditional QR quick trigger (when active spread has QR codes) */}
            {qrCodes.length > 0 && (
              <>
                <span className="w-px h-4 bg-white/15 shrink-0" />
                <button
                  type="button"
                  onClick={() => {
                    onOpenQr(qrCodes[0]);
                  }}
                  aria-label={`QR 코드 보기 (${qrCodes.length}개)`}
                  className="flex items-center gap-1.5 h-9 px-3 rounded-full text-white/90 active:bg-white/18 transition-colors cursor-pointer outline-none"
                >
                  <QrCode className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-[11px] font-medium tracking-[0.06em] tabular-nums">
                    QR
                    {qrCodes.length > 1 ? ` · ${qrCodes.length}` : ''}
                  </span>
                </button>
              </>
            )}

            <span className="w-px h-4 bg-white/15 shrink-0" />

            {/* Exit presentation mode */}
            <button
              type="button"
              onClick={onExit}
              aria-label="프레젠테이션 모드 종료"
              className="flex items-center justify-center w-9 h-9 rounded-full text-white/85 active:bg-white/20 transition-colors cursor-pointer outline-none"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  type PanInfo,
} from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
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
  const [isCategoryMenuOpen, setIsCategoryMenuOpen] = useState(false);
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
    if (isCategoryMenuOpen) {
      setIsCategoryMenuOpen(false);
      wakeHud();
      return;
    }
    setHudVisible((prev) => {
      const next = !prev;
      if (next) {
        scheduleAutoHide();
      } else {
        clearHideTimer();
      }
      return next;
    });
  }, [clearHideTimer, isCategoryMenuOpen, scheduleAutoHide, wakeHud]);

  // Keep HUD visible while category menu is open; resume auto-hide once closed
  useEffect(() => {
    if (isCategoryMenuOpen) {
      setHudVisible(true);
      clearHideTimer();
      return;
    }
    if (hudVisible && !isBlockedByOverlay) {
      scheduleAutoHide();
    }
    return () => clearHideTimer();
  }, [isCategoryMenuOpen, hudVisible, isBlockedByOverlay, scheduleAutoHide, clearHideTimer]);

  // Close category popup if another overlay opens or HUD hides
  useEffect(() => {
    if (isBlockedByOverlay || !hudVisible) {
      setIsCategoryMenuOpen(false);
    }
  }, [isBlockedByOverlay, hudVisible]);

  // Close category popup on Escape before exiting presentation mode
  useEffect(() => {
    if (!isCategoryMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setIsCategoryMenuOpen(false);
        wakeHud();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isCategoryMenuOpen, wakeHud]);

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
    if (e.ctrlKey || isBlockedByOverlay || isCategoryMenuOpen || totalPhotos <= 1) return;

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

  const handleToggleCategoryMenu = () => {
    if (folders.length <= 1) return;
    setIsCategoryMenuOpen((prev) => !prev);
  };

  const handleSelectCategory = (idx: number) => {
    onSelectFolder(idx);
    setIsCategoryMenuOpen(false);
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
              canDrag={canInteract && !isCategoryMenuOpen && totalPhotos > 1}
              canClickCutouts={canInteract && !isCategoryMenuOpen}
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

      {/* Transparent click-outside backdrop while category picker popup is open */}
      {showHud && isCategoryMenuOpen && (
        <div
          aria-hidden="true"
          onClick={(e) => {
            e.stopPropagation();
            setIsCategoryMenuOpen(false);
            wakeHud();
          }}
          className="fixed inset-0 z-[84]"
        />
      )}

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
            className="fixed left-1/2 -translate-x-1/2 z-[85]"
          >
            {/* Compact category picker popover */}
            <AnimatePresence>
              {isCategoryMenuOpen && folders.length > 1 && (
                <motion.div
                  role="listbox"
                  aria-label="카테고리 선택"
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformOrigin: 'bottom left' }}
                  className="absolute bottom-[calc(100%+10px)] left-0 min-w-[184px] p-1.5 rounded-2xl bg-neutral-950/92 text-white backdrop-blur-md border border-white/12 shadow-[0_14px_40px_rgba(0,0,0,0.32)] flex flex-col gap-0.5"
                >
                  {folders.map((folder, idx) => {
                    const isSelected = idx === selectedFolderIdx;
                    return (
                      <button
                        key={folder.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelectCategory(idx)}
                        className={`flex items-center justify-between gap-3 w-full h-9 px-3 rounded-xl text-left transition-colors cursor-pointer outline-none ${
                          isSelected
                            ? 'bg-white/15 text-white'
                            : 'text-white/75 hover:bg-white/10 hover:text-white active:bg-white/18'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: folder.color }}
                          />
                          <span className="text-[11px] font-semibold tracking-[0.1em] uppercase whitespace-nowrap">
                            {folder.name}
                          </span>
                        </span>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-white/90 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Bottom HUD capsule bar */}
            <div className="flex items-center gap-1 h-12 px-2 rounded-full bg-neutral-950/86 text-white backdrop-blur-md border border-white/12 shadow-[0_12px_36px_rgba(0,0,0,0.24)]">
            {/* Folder category menu trigger */}
            <button
              type="button"
              onClick={handleToggleCategoryMenu}
              aria-expanded={isCategoryMenuOpen}
              aria-haspopup="listbox"
              aria-label={`카테고리 선택 (현재: ${activeFolder.name})`}
              className={`flex items-center gap-2 h-9 pl-3 pr-2.5 rounded-full transition-colors cursor-pointer outline-none ${
                isCategoryMenuOpen
                  ? 'bg-white/15 text-white'
                  : 'hover:bg-white/10 active:bg-white/18'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: activeFolder.color }}
              />
              <span className="text-[11px] font-semibold tracking-[0.1em] uppercase whitespace-nowrap">
                {activeFolder.name}
              </span>
              {folders.length > 1 && (
                <ChevronUp
                  className={`w-3.5 h-3.5 text-white/60 shrink-0 transition-transform duration-200 ${
                    isCategoryMenuOpen ? 'rotate-180 text-white/90' : ''
                  }`}
                />
              )}
            </button>

            <span className="w-px h-4 bg-white/15 shrink-0" />

            {/* Within-folder slide controls */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setIsCategoryMenuOpen(false);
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
                  setIsCategoryMenuOpen(false);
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
                    setIsCategoryMenuOpen(false);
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
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

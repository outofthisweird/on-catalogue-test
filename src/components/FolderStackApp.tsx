import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
} from 'framer-motion';
import type { ColorwayVariant, DetailCrop, FolderBinder } from '../data/binders';
import { PureSheetCanvas } from './PureSheetCanvas';
import { DetailCropArtwork } from './EditorialVisuals';
import { tactileAudio } from '../utils/tactileAudio';

interface FolderStackAppProps {
  folders: FolderBinder[];
}

type StageMode = 'stack' | 'peek' | 'open';

export const FolderStackApp: React.FC<FolderStackAppProps> = ({ folders }) => {
  const [mode, setMode] = useState<StageMode>('stack');
  const [selectedFolderIdx, setSelectedFolderIdx] = useState<number>(folders.length - 1);
  const [hoveredFolderIdx, setHoveredFolderIdx] = useState<number | null>(null);

  // Per-folder remembered sheet index & colorway state
  const [sheetIndexMap, setSheetIndexMap] = useState<Record<string, number>>({});
  const [sheetDirection, setSheetDirection] = useState<number>(1);
  const [colorwayMap, setColorwayMap] = useState<Record<string, number>>({});
  const [isRifflingSheets, setIsRifflingSheets] = useState(false);

  // Lifted detail photo (no chrome, click anywhere to drop back)
  const [inspected, setInspected] = useState<{
    detail: DetailCrop;
    colorway?: ColorwayVariant;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const [containerHeight, setContainerHeight] = useState<number>(800);
  const openTimerRef = useRef<number | null>(null);
  const wheelLockRef = useRef<number>(0);
  const paperRimRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateHeight = () => {
      if (containerRef.current) {
        setContainerHeight(containerRef.current.clientHeight);
      }
    };
    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  const clearOpenTimer = () => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
  };

  useEffect(() => () => clearOpenTimer(), []);

  const activeFolder = folders[selectedFolderIdx];
  const currentSheetIndex = sheetIndexMap[activeFolder.id] ?? 0;
  const currentSheet = activeFolder.sheets[currentSheetIndex] ?? activeFolder.sheets[0];

  const goToSheet = useCallback(
    (nextIdx: number, riffleIntensity = 1) => {
      const clamped = Math.max(0, Math.min(activeFolder.sheets.length - 1, nextIdx));
      if (clamped === currentSheetIndex) return;
      setSheetDirection(clamped > currentSheetIndex ? 1 : -1);
      setSheetIndexMap((prev) => ({ ...prev, [activeFolder.id]: clamped }));
      setInspected(null);
      tactileAudio.playPaperRiffle(clamped, riffleIntensity);
    },
    [activeFolder.id, activeFolder.sheets.length, currentSheetIndex]
  );

  // Seamless 2-beat physical folder opening: Image 1 -> Image 2 (peek paper rim) -> Image 3 (flap unfolds)
  const selectAndOpenFolder = useCallback(
    (idx: number) => {
      clearOpenTimer();
      setInspected(null);

      // Clicking the already-open folder tab folds it shut back to Image 1
      if (mode === 'open' && idx === selectedFolderIdx) {
        tactileAudio.playBinderClose();
        setMode('peek');
        openTimerRef.current = window.setTimeout(() => {
          setMode('stack');
        }, 280);
        return;
      }

      // If switching from another open folder: fold current flap briefly, sweep to new folder, unfold!
      if (mode === 'open' && idx !== selectedFolderIdx) {
        tactileAudio.playBinderClose();
        setMode('peek');
        openTimerRef.current = window.setTimeout(() => {
          setSelectedFolderIdx(idx);
          tactileAudio.playBinderOpen();
          openTimerRef.current = window.setTimeout(() => {
            setMode('open');
          }, 300);
        }, 210);
        return;
      }

      // From 'stack' or 'peek': drop front folders to bottom (Image 2), then unfold front flap (Image 3)
      const wasPeekingSame = mode === 'peek' && idx === selectedFolderIdx;
      setSelectedFolderIdx(idx);
      setMode('peek');
      tactileAudio.playBinderOpen();

      openTimerRef.current = window.setTimeout(
        () => {
          setMode('open');
        },
        wasPeekingSame ? 40 : 320
      );
    },
    [mode, selectedFolderIdx]
  );

  // Riffle folders into Image 2 (peek) without unfolding yet (great for trackpad vertical scroll)
  const peekFolder = useCallback(
    (idx: number) => {
      clearOpenTimer();
      const clamped = Math.max(0, Math.min(folders.length - 1, idx));
      if (mode === 'peek' && clamped === selectedFolderIdx) return;
      setSelectedFolderIdx(clamped);
      setMode('peek');
      tactileAudio.playBinderScrub(clamped);
    },
    [folders.length, mode, selectedFolderIdx]
  );

  // Keyboard support for effortless MacBook testing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inspected) {
          tactileAudio.playPhotoInspect(false);
          setInspected(null);
        } else if (mode === 'open') {
          clearOpenTimer();
          tactileAudio.playBinderClose();
          setMode('peek');
          openTimerRef.current = window.setTimeout(() => setMode('stack'), 280);
        } else if (mode === 'peek') {
          tactileAudio.playBinderClose();
          setMode('stack');
        }
        return;
      }

      if (mode === 'open') {
        if (e.key === 'ArrowRight' || e.key === ' ') {
          e.preventDefault();
          goToSheet(currentSheetIndex + 1);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          goToSheet(currentSheetIndex - 1);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (selectedFolderIdx < folders.length - 1) selectAndOpenFolder(selectedFolderIdx + 1);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (selectedFolderIdx > 0) selectAndOpenFolder(selectedFolderIdx - 1);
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
    currentSheetIndex,
    folders.length,
    goToSheet,
    inspected,
    mode,
    peekFolder,
    selectAndOpenFolder,
    selectedFolderIdx,
  ]);

  // MacBook trackpad two-finger scroll:
  // - In 'stack' / 'peek': vertical scroll smoothly riffles through the 5 binders (Image 2)!
  // - In 'open': horizontal scroll flips sheets smoothly; strong vertical scroll up closes back to peek/stack.
  const handleWheel = (e: React.WheelEvent) => {
    if (inspected) return;
    const now = Date.now();
    if (now - wheelLockRef.current < 240) return;

    if (mode === 'open') {
      const horiz = Math.abs(e.deltaX) >= Math.abs(e.deltaY);
      const delta = horiz ? e.deltaX : e.deltaY;
      if (Math.abs(delta) > 22) {
        wheelLockRef.current = now;
        goToSheet(delta > 0 ? currentSheetIndex + 1 : currentSheetIndex - 1);
      }
    } else {
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(delta) > 18) {
        wheelLockRef.current = now;
        if (mode === 'stack') {
          peekFolder(delta > 0 ? 0 : folders.length - 1);
        } else {
          const next = selectedFolderIdx + (delta > 0 ? 1 : -1);
          if (next >= 0 && next < folders.length) {
            peekFolder(next);
          } else if (next >= folders.length) {
            setMode('stack');
            tactileAudio.playBinderScrub(folders.length - 1);
          }
        }
      }
    }
  };

  // Real-time 1:1 horizontal drag physics for active sheet inside open folder
  const dragX = useMotionValue(0);
  const sheetRotate = useTransform(dragX, [-260, 0, 260], [-2.4, 0, 2.4]);
  const nextSheetScale = useTransform(dragX, [-260, 0, 260], [1, 0.985, 1]);

  const handleSheetDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -70 || info.velocity.x < -380) {
      if (currentSheetIndex < activeFolder.sheets.length - 1) {
        goToSheet(currentSheetIndex + 1, 1.2);
      }
    } else if (info.offset.x > 70 || info.velocity.x > 380) {
      if (currentSheetIndex > 0) {
        goToSheet(currentSheetIndex - 1, 1.2);
      }
    }
  };

  // Top paper-stack rim "촤라락" scrub inside an open folder
  const scrubPaperRim = (clientX: number) => {
    const rim = paperRimRef.current;
    if (!rim) return;
    const rect = rim.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(0.9999, (clientX - rect.left) / rect.width));
    const idx = Math.floor(ratio * activeFolder.sheets.length);
    goToSheet(idx, 1.35);
  };

  // Vertical layout geometry matching Images 1–4
  const TAB_HEIGHT = 48;
  const STACK_STEP = 28; // Vertical step between staggered tabs in Image 1

  const getFolderTargetY = (idx: number): number => {
    if (mode === 'stack') {
      const base = idx * STACK_STEP;
      // Gentle physical dip when hovering/riffling over a binder behind the front ones
      if (hoveredFolderIdx !== null && idx > hoveredFolderIdx) {
        return base + 22;
      }
      return base;
    }

    // In 'peek' (Image 2) or 'open' (Image 3 & 4):
    // Folders <= selected tuck neatly behind the active tab along the top edge
    if (idx < selectedFolderIdx) {
      return Math.min(12, (selectedFolderIdx - idx) * 4);
    }
    if (idx === selectedFolderIdx) {
      return 0;
    }
    // Folders > selected drop cleanly to the very bottom edge (TENNIS, OUTDOOR peeking up!)
    const frontOffset = idx - selectedFolderIdx - 1;
    return containerHeight - 28 + frontOffset * 3;
  };

  const nextSheetPreview =
    activeFolder.sheets[currentSheetIndex + 1] ?? activeFolder.sheets[currentSheetIndex - 1];

  return (
    <div
      onWheel={handleWheel}
      className="relative w-full h-full bg-white px-3 pt-3 pb-0 sm:px-4 sm:pt-4 sm:pb-0 overflow-hidden select-none"
    >
      {/* Full-bleed physical folder cabinet stage */}
      <div
        ref={containerRef}
        className="relative w-full h-full overflow-hidden"
        style={{ perspective: 1800 }}
      >
        {folders.map((folder, idx) => {
          const isSelected = mode !== 'stack' && idx === selectedFolderIdx;
          const isDroppedBottom = mode !== 'stack' && idx > selectedFolderIdx;
          const targetY = getFolderTargetY(idx);
          const isFlapOpen = mode === 'open' && isSelected;

          // Z-order: back-to-front natural stack (0 behind 1 behind 2 behind 3 behind 4)
          // Dropped bottom tabs stay above the open sheet bottom rim just like Images 2, 3, 4!
          const zIndex = isDroppedBottom ? 40 + idx : 10 + idx;

          return (
            <motion.div
              key={folder.id}
              initial={false}
              animate={{
                y: targetY,
              }}
              transition={{
                type: 'spring',
                stiffness: 340,
                damping: 34,
                mass: 0.9,
              }}
              style={{
                zIndex,
                height: containerHeight,
              }}
              className="absolute inset-x-0 top-0 pointer-events-none"
            >
              {/* STAGGERED FOLDER TAB (ALL DAY, TRAIN, RUNNING, TENNIS, OUTDOOR) */}
              <button
                type="button"
                onMouseEnter={() => {
                  if (mode === 'stack' && hoveredFolderIdx !== idx) {
                    setHoveredFolderIdx(idx);
                    tactileAudio.playBinderScrub(idx);
                  }
                }}
                onMouseLeave={() => {
                  if (mode === 'stack') setHoveredFolderIdx(null);
                }}
                onClick={() => selectAndOpenFolder(idx)}
                style={{
                  left: `${folder.tabLeftPercent}%`,
                  width: `${folder.tabWidthPercent}%`,
                  height: TAB_HEIGHT,
                  backgroundColor: folder.color,
                }}
                className="pointer-events-auto absolute top-0 text-left px-2 pt-0.5 cursor-pointer focus:outline-none"
              >
                <span className="block text-[clamp(18px,2.3vw,30px)] font-medium leading-none tracking-[-0.02em] text-black whitespace-nowrap">
                  {folder.name}
                </span>
              </button>

              {/* FOLDER BODY (Back Panel + Layered Paper Stack + Unfolding Front Flap) */}
              <div
                style={{
                  top: TAB_HEIGHT - 1,
                  height: Math.max(200, containerHeight - TAB_HEIGHT + 4),
                  backgroundColor: folder.color,
                }}
                onClick={() => {
                  if (mode === 'stack' || (mode === 'peek' && isSelected)) {
                    selectAndOpenFolder(idx);
                  }
                }}
                className={`pointer-events-auto absolute inset-x-0 folder-drop-shadow ${
                  mode === 'stack' || (mode === 'peek' && isSelected) ? 'cursor-pointer' : ''
                }`}
              >
                {/* LAYERED WHITE PAPER STACK INSIDE SELECTED FOLDER (Image 2 -> Image 3 -> Image 4) */}
                {isSelected && (
                  <motion.div
                    initial={false}
                    animate={{
                      top: isFlapOpen ? 0 : 18,
                    }}
                    transition={{
                      type: 'spring',
                      stiffness: 340,
                      damping: 32,
                    }}
                    className="absolute inset-x-[9px] bottom-0 flex flex-col"
                  >
                    {/* Physical multi-layered paper stack top rim (Image 2 visible thickness -> subtle scrub edge when open) */}
                    <motion.div
                      ref={paperRimRef}
                      initial={false}
                      animate={{
                        height: isFlapOpen ? 4 : 18,
                        opacity: isFlapOpen ? 0.55 : 1,
                      }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                      onPointerDown={(e) => {
                        if (mode !== 'open') return;
                        e.stopPropagation();
                        e.currentTarget.setPointerCapture(e.pointerId);
                        setIsRifflingSheets(true);
                        scrubPaperRim(e.clientX);
                      }}
                      onPointerMove={(e) => {
                        if (isRifflingSheets) scrubPaperRim(e.clientX);
                      }}
                      onPointerUp={() => setIsRifflingSheets(false)}
                      onPointerCancel={() => setIsRifflingSheets(false)}
                      className={`relative w-full paper-stack-rim shrink-0 ${
                        isFlapOpen ? 'cursor-ew-resize' : 'cursor-pointer'
                      }`}
                    />

                    {/* PAPER SHEETS STACK (Revealed smoothly as front flap folds down!) */}
                    <div className="relative flex-1 w-full bg-white overflow-hidden">
                      {/* Invisible top edge riffle strip (top 22px of sheet lets you scrub horizontally "촤라락") */}
                      {isFlapOpen && (
                        <div
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            e.currentTarget.setPointerCapture(e.pointerId);
                            setIsRifflingSheets(true);
                            scrubPaperRim(e.clientX);
                          }}
                          onPointerMove={(e) => {
                            if (isRifflingSheets) scrubPaperRim(e.clientX);
                          }}
                          onPointerUp={() => setIsRifflingSheets(false)}
                          onPointerCancel={() => setIsRifflingSheets(false)}
                          className="absolute top-0 inset-x-0 h-5 z-30 cursor-ew-resize"
                        />
                      )}

                      {/* Underlying next sheet peeking right underneath when dragging/riffling */}
                      {nextSheetPreview && (
                        <motion.div
                          style={{ scale: nextSheetScale }}
                          animate={{
                            x: isRifflingSheets ? 10 : 0,
                            rotate: isRifflingSheets ? 0.8 : 0,
                          }}
                          className="absolute inset-0 pointer-events-none opacity-95"
                        >
                          <PureSheetCanvas
                            sheet={nextSheetPreview}
                            colorwayIndex={colorwayMap[nextSheetPreview.id] ?? 0}
                            onCycleColorway={() => {}}
                            onInspectDetail={() => {}}
                          />
                        </motion.div>
                      )}

                      {/* Active Draggable Sheet */}
                      <AnimatePresence initial={false} custom={sheetDirection} mode="popLayout">
                        <motion.div
                          key={currentSheet.id}
                          custom={sheetDirection}
                          style={{
                            x: dragX,
                            rotate: sheetRotate,
                          }}
                          initial={{
                            x: sheetDirection > 0 ? '92%' : '-92%',
                            rotate: sheetDirection > 0 ? 1.8 : -1.8,
                            opacity: 0.9,
                          }}
                          animate={{
                            x: 0,
                            rotate: isRifflingSheets ? -0.7 : 0,
                            opacity: 1,
                          }}
                          exit={{
                            x: sheetDirection > 0 ? '-102%' : '102%',
                            rotate: sheetDirection > 0 ? -2.4 : 2.4,
                            opacity: 0.75,
                          }}
                          transition={{
                            type: 'spring',
                            stiffness: isRifflingSheets ? 520 : 350,
                            damping: isRifflingSheets ? 36 : 33,
                            mass: 0.85,
                          }}
                          drag={isFlapOpen ? 'x' : false}
                          dragConstraints={{ left: 0, right: 0 }}
                          dragElastic={0.42}
                          onDragEnd={handleSheetDragEnd}
                          className="absolute inset-0 bg-white sheet-elevation cursor-grab active:cursor-grabbing"
                        >
                          <PureSheetCanvas
                            sheet={currentSheet}
                            colorwayIndex={colorwayMap[currentSheet.id] ?? 0}
                            onCycleColorway={() => {
                              const count = currentSheet.colorways?.length ?? 1;
                              setColorwayMap((prev) => ({
                                ...prev,
                                [currentSheet.id]: ((prev[currentSheet.id] ?? 0) + 1) % count,
                              }));
                            }}
                            onInspectDetail={(detail, colorway) => {
                              setInspected({ detail, colorway });
                            }}
                          />
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}

                {/* UNFOLDING 3D FRONT COVER FLAP OF THE SELECTED FOLDER (Image 2 -> Image 3!) */}
                {isSelected && (
                  <motion.div
                    initial={false}
                    animate={{
                      rotateX: isFlapOpen ? -102 : 0,
                      y: isFlapOpen ? 48 : 0,
                      opacity: isFlapOpen ? 0 : 1,
                    }}
                    transition={{
                      duration: isFlapOpen ? 0.56 : 0.34,
                      ease: isFlapOpen ? [0.22, 1, 0.36, 1] : [0.4, 0, 0.2, 1],
                    }}
                    style={{
                      top: 34,
                      backgroundColor: folder.color,
                      transformOrigin: 'bottom center',
                      transformStyle: 'preserve-3d',
                      pointerEvents: isFlapOpen ? 'none' : 'auto',
                    }}
                    className="absolute inset-x-0 bottom-0 z-30 front-flap-shadow"
                  >
                    {/* Subtle paper crease highlight along top edge of front cover flap */}
                    <div className="w-full h-[2px] bg-white/30" />
                  </motion.div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Zero-chrome lifted detail crop zoom (click anywhere to drop back onto paper) */}
      <AnimatePresence>
        {inspected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              tactileAudio.playPhotoInspect(false);
              setInspected(null);
            }}
            className="fixed inset-0 z-[100] bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-8 cursor-zoom-out"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.86, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 12 }}
              transition={{ type: 'spring', stiffness: 390, damping: 30 }}
              className="w-full max-w-[560px] aspect-[4/3] bg-white shadow-2xl overflow-hidden"
            >
              <DetailCropArtwork
                detail={inspected.detail}
                activeColorway={inspected.colorway}
                expanded
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import type { ColorwayVariant, DetailCrop, ZineSheet } from '../data/binders';
import {
  CutoutModelFigure,
  DetailCropArtwork,
  HeroBleedArtwork,
} from './EditorialVisuals';
import { tactileAudio } from '../utils/tactileAudio';

interface PureSheetCanvasProps {
  sheet: ZineSheet;
  colorwayIndex: number;
  onCycleColorway: () => void;
  onInspectDetail: (detail: DetailCrop, activeColorway?: ColorwayVariant) => void;
}

export const PureSheetCanvas: React.FC<PureSheetCanvasProps> = ({
  sheet,
  colorwayIndex,
  onCycleColorway,
  onInspectDetail,
}) => {
  const [pulseKey, setPulseKey] = useState(0);

  const colorways = sheet.colorways ?? [];
  const activeColorway = colorways[colorwayIndex % Math.max(1, colorways.length)];
  const details = sheet.details ?? [];
  const poses = sheet.poses ?? ['seated', 'walk', 'front', 'hold'];

  const handleModelClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (colorways.length <= 1) return;
    tactileAudio.playColorSwitch();
    setPulseKey((k) => k + 1);
    onCycleColorway();
  };

  const handleDetailClick = (e: React.MouseEvent, detail: DetailCrop) => {
    e.stopPropagation();
    tactileAudio.playPhotoInspect(true);
    onInspectDetail(detail, activeColorway);
  };

  const formatCaption = (detail?: DetailCrop) => {
    if (!detail || !activeColorway) return '';
    return `${detail.captionPrefix} (${activeColorway[detail.colorKey]})`;
  };

  // --- FULL-BLEED CHAPTER COVER (Image 3: DREAM ON / ALL DAY) ---
  if (sheet.layout === 'cover') {
    return (
      <div
        className="relative w-full h-full overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${sheet.heroPalette.bgFrom} 0%, ${sheet.heroPalette.bgTo} 100%)`,
        }}
      >
        {/* Minimal architectural / street cover visual */}
        <motion.div
          initial={{ scale: 1.04 }}
          animate={{ scale: 1 }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 pointer-events-none"
        >
          <svg
            viewBox="0 0 1000 660"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full opacity-45"
          >
            {/* Concrete ceiling & columns */}
            <rect x="0" y="0" width="1000" height="120" fill="#1A1F18" fillOpacity="0.45" />
            <rect x="520" y="60" width="140" height="470" fill="#B6B4A8" fillOpacity="0.35" />
            <rect x="468" y="0" width="18" height="580" fill="#DEDCD4" fillOpacity="0.55" />
            <rect x="0" y="555" width="1000" height="105" fill="#7D786E" fillOpacity="0.45" />
            {/* Standing street figures */}
            <circle cx="215" cy="295" r="24" fill="#D5D0C3" />
            <rect x="184" y="324" width="62" height="215" rx="18" fill="#D5D0C3" />
            <circle cx="545" cy="300" r="22" fill="#ECEAE2" />
            <rect x="518" y="328" width="54" height="210" rx="16" fill="#ECEAE2" />
            <circle cx="705" cy="298" r="23" fill="#C9735B" />
            <rect x="676" y="326" width="58" height="212" rx="16" fill="#C9735B" />
          </svg>
        </motion.div>

        {/* Exact Cover Typography (DREAM ON / ALL DAY) */}
        <div className="relative z-10 w-full h-full flex items-center justify-between px-[7%]">
          <span className="text-white text-[clamp(18px,2.2vw,30px)] font-bold tracking-[0.04em]">
            {sheet.coverCopy?.leftWord}
          </span>
          <span className="text-white text-[clamp(44px,6.8vw,96px)] font-bold tracking-[-0.03em] leading-none">
            {sheet.coverCopy?.rightWord}
          </span>
        </div>
      </div>
    );
  }

  // Reusable clickable cutout strip (Click any model to cycle colorway — zero badges!)
  const renderInteractiveModels = (countClass = 'w-[22%]') => (
    <div
      onClick={handleModelClick}
      onPointerDown={(e) => e.stopPropagation()}
      className="flex items-end justify-between gap-2 w-full h-full cursor-pointer"
    >
      {poses.map((pose, idx) => (
        <motion.div
          key={`${sheet.id}-${pose}-${idx}`}
          animate={{
            scale: pulseKey > 0 ? [1, 1.05, 1] : 1,
          }}
          transition={{ duration: 0.24 }}
          whileHover={{ y: -4 }}
          whileTap={{ scale: 0.96 }}
          className={`${countClass} max-h-full flex items-end justify-center`}
        >
          {activeColorway && (
            <CutoutModelFigure
              pose={pose}
              colorway={activeColorway}
              gender={sheet.gender}
              className="w-full h-auto max-h-full"
            />
          )}
        </motion.div>
      ))}
    </div>
  );

  // --- LAYOUT 1: AD17.M EXACT COLLAGE (Image 4!) ---
  if (sheet.layout === 'ad17-collage') {
    const heroCaption =
      sheet.heroCaptionPrefix && activeColorway && sheet.heroCaptionColorKey
        ? `${sheet.heroCaptionPrefix} (${activeColorway[sheet.heroCaptionColorKey]})`
        : '';

    return (
      <div className="relative w-full h-full bg-white overflow-hidden">
        {/* Top-left outlined size spec & top-center height spec (Image 4) */}
        {sheet.sizeSpec && (
          <div className="absolute top-[2.5%] left-[2.5%] z-20 text-[clamp(10px,1.15vw,15px)] leading-[1.35] outline-spec-text pointer-events-none">
            {sheet.sizeSpec.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>
        )}
        {sheet.heightSpec && (
          <div className="absolute top-[2.2%] left-[47%] z-20 text-[clamp(10px,1.15vw,15px)] outline-spec-text pointer-events-none">
            {sheet.heightSpec}
          </div>
        )}

        {/* RIGHT FULL-BLEED HERO (Track Pack 35L) */}
        <div className="absolute top-0 right-0 bottom-0 w-[41%]">
          <HeroBleedArtwork sheet={sheet} activeColorway={activeColorway} variant="right" />
          {heroCaption && (
            <span className="absolute top-[46%] right-[6%] text-[clamp(8px,0.85vw,11px)] text-black/80 pointer-events-none">
              {heroCaption}
            </span>
          )}
        </div>

        {/* TOP-CENTER TWO RECTANGULAR HOODIE CROPS */}
        <div className="absolute top-[7%] left-[21%] w-[38%] h-[36%] flex gap-[2px]">
          {details[0] && (
            <button
              type="button"
              onClick={(e) => handleDetailClick(e, details[0])}
              onPointerDown={(e) => e.stopPropagation()}
              className="w-1/2 h-full overflow-hidden cursor-zoom-in transition-transform hover:scale-[1.015]"
            >
              <DetailCropArtwork detail={details[0]} activeColorway={activeColorway} />
            </button>
          )}
          {details[1] && (
            <button
              type="button"
              onClick={(e) => handleDetailClick(e, details[1])}
              onPointerDown={(e) => e.stopPropagation()}
              className="w-1/2 h-full overflow-hidden cursor-zoom-in transition-transform hover:scale-[1.015]"
            >
              <DetailCropArtwork detail={details[1]} activeColorway={activeColorway} />
            </button>
          )}
        </div>
        {details[0] && (
          <div className="absolute top-[44%] left-[46%] text-[clamp(8px,0.82vw,11px)] text-black/80 pointer-events-none">
            {formatCaption(details[0])}
          </div>
        )}

        {/* MID-LEFT HORIZONTAL CROP (Focus Tech Sweatpants) */}
        {details[2] && (
          <>
            <button
              type="button"
              onClick={(e) => handleDetailClick(e, details[2])}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-[34%] left-[2.5%] w-[22.5%] h-[17.5%] overflow-hidden cursor-zoom-in transition-transform hover:scale-[1.015]"
            >
              <DetailCropArtwork detail={details[2]} activeColorway={activeColorway} />
            </button>
            <div className="absolute top-[52.5%] left-[20%] text-[clamp(8px,0.82vw,11px)] text-black/80 pointer-events-none">
              {formatCaption(details[2])}
            </div>
          </>
        )}

        {/* BOTTOM-LEFT VERTICAL CROP (Cloudmuse) */}
        {details[3] && (
          <>
            <button
              type="button"
              onClick={(e) => handleDetailClick(e, details[3])}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-[53%] left-[1%] w-[18.5%] h-[36%] overflow-hidden cursor-zoom-in transition-transform hover:scale-[1.015]"
            >
              <DetailCropArtwork detail={details[3]} activeColorway={activeColorway} />
            </button>
            <div className="absolute top-[89.8%] left-[7.5%] text-[clamp(8px,0.82vw,11px)] text-black/80 pointer-events-none">
              {formatCaption(details[3])}
            </div>
          </>
        )}

        {/* BOTTOM-CENTER 4 INTERACTIVE CUTOUT SILHOUETTES (Click to switch colorway!) */}
        {sheet.cutoutCaptionPrefix && (
          <div className="absolute top-[63%] left-[26%] text-[clamp(8px,0.82vw,11px)] text-black/80 pointer-events-none">
            {sheet.cutoutCaptionPrefix}
          </div>
        )}
        <div className="absolute bottom-[3.5%] left-[20.5%] w-[41.5%] h-[39%]">
          {renderInteractiveModels('w-[24%]')}
        </div>
      </div>
    );
  }

  // --- LAYOUT 2: AD18.W EDITORIAL MIX ---
  if (sheet.layout === 'ad18-collage') {
    return (
      <div className="relative w-full h-full bg-white overflow-hidden">
        {sheet.sizeSpec && (
          <div className="absolute top-[2.5%] left-[2.5%] z-20 text-[clamp(10px,1.15vw,15px)] leading-[1.35] outline-spec-text pointer-events-none">
            {sheet.sizeSpec.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>
        )}

        {/* Bottom-left tall portrait */}
        <div className="absolute bottom-0 left-[2%] w-[24%] h-[56%]">
          <HeroBleedArtwork sheet={sheet} activeColorway={activeColorway} variant="portrait" />
        </div>

        {/* Center top lifestyle crop */}
        {details[0] && (
          <>
            <button
              type="button"
              onClick={(e) => handleDetailClick(e, details[0])}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-[11%] left-[29%] w-[39%] h-[42%] overflow-hidden cursor-zoom-in transition-transform hover:scale-[1.015]"
            >
              <DetailCropArtwork detail={details[0]} activeColorway={activeColorway} />
            </button>
            <div className="absolute top-[54%] left-[29%] text-[clamp(8px,0.82vw,11px)] text-black/80 pointer-events-none">
              {formatCaption(details[0])}
            </div>
          </>
        )}

        {/* Top-right sneaker crop */}
        {details[1] && (
          <>
            <button
              type="button"
              onClick={(e) => handleDetailClick(e, details[1])}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-[3%] right-[3%] w-[26%] h-[42%] overflow-hidden cursor-zoom-in transition-transform hover:scale-[1.015]"
            >
              <DetailCropArtwork detail={details[1]} activeColorway={activeColorway} />
            </button>
            <div className="absolute top-[46%] right-[3%] text-[clamp(8px,0.82vw,11px)] text-black/80 pointer-events-none">
              {formatCaption(details[1])}
            </div>
          </>
        )}

        {/* Bottom-right interactive cutout poses */}
        <div className="absolute bottom-[3.5%] right-[4%] w-[46%] h-[42%]">
          {renderInteractiveModels('w-[30%]')}
        </div>
      </div>
    );
  }

  // --- LAYOUT 3: AD19.M LEFT BLEED ---
  if (sheet.layout === 'ad19-collage') {
    return (
      <div className="relative w-full h-full bg-white overflow-hidden">
        {/* Left full-bleed hero */}
        <div className="absolute inset-y-0 left-0 w-[39%]">
          <HeroBleedArtwork sheet={sheet} activeColorway={activeColorway} variant="left" />
        </div>

        {/* Top-right two detail crops */}
        {details[0] && (
          <>
            <button
              type="button"
              onClick={(e) => handleDetailClick(e, details[0])}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-[10%] left-[44%] w-[24%] h-[28%] overflow-hidden cursor-zoom-in transition-transform hover:scale-[1.015]"
            >
              <DetailCropArtwork detail={details[0]} activeColorway={activeColorway} />
            </button>
            <div className="absolute top-[39%] left-[44%] text-[clamp(8px,0.82vw,11px)] text-black/80 pointer-events-none">
              {formatCaption(details[0])}
            </div>
          </>
        )}
        {details[1] && (
          <>
            <button
              type="button"
              onClick={(e) => handleDetailClick(e, details[1])}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute top-[6%] right-[3%] w-[26%] h-[30%] overflow-hidden cursor-zoom-in transition-transform hover:scale-[1.015]"
            >
              <DetailCropArtwork detail={details[1]} activeColorway={activeColorway} />
            </button>
            <div className="absolute top-[37%] right-[3%] text-[clamp(8px,0.82vw,11px)] text-black/80 pointer-events-none">
              {formatCaption(details[1])}
            </div>
          </>
        )}

        {/* Bottom-right 4 interactive cutout models */}
        <div className="absolute bottom-[4%] left-[42%] right-[3%] h-[46%]">
          {renderInteractiveModels('w-[23%]')}
        </div>
      </div>
    );
  }

  // --- LAYOUT 4: AD20.W DUAL FRAME ---
  return (
    <div className="relative w-full h-full bg-white overflow-hidden">
      {/* Left portrait + bottom shoe crop */}
      <div className="absolute top-0 left-0 w-[26%] h-[56%]">
        <HeroBleedArtwork sheet={sheet} activeColorway={activeColorway} variant="portrait" />
      </div>
      {details[0] && (
        <>
          <button
            type="button"
            onClick={(e) => handleDetailClick(e, details[0])}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-[5%] left-[6%] w-[21%] h-[34%] overflow-hidden cursor-zoom-in transition-transform hover:scale-[1.015]"
          >
            <DetailCropArtwork detail={details[0]} activeColorway={activeColorway} />
          </button>
          <div className="absolute bottom-[1.5%] left-[6%] text-[clamp(8px,0.82vw,11px)] text-black/80 pointer-events-none">
            {formatCaption(details[0])}
          </div>
        </>
      )}

      {/* Center dynamic cutout silhouettes + metallic studio crop */}
      <div className="absolute top-[6%] left-[29%] w-[44%] h-[48%]">
        {renderInteractiveModels('w-[23%]')}
      </div>
      {details[1] && (
        <button
          type="button"
          onClick={(e) => handleDetailClick(e, details[1])}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-[6%] left-[31%] w-[38%] h-[34%] overflow-hidden cursor-zoom-in transition-transform hover:scale-[1.015]"
        >
          <DetailCropArtwork detail={details[1]} activeColorway={activeColorway} />
        </button>
      )}

      {/* Right full-bleed profile frame */}
      <div className="absolute inset-y-0 right-0 w-[24%]">
        <HeroBleedArtwork sheet={sheet} activeColorway={activeColorway} variant="right" />
      </div>
    </div>
  );
};

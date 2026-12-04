import React from 'react';
import { motion } from 'framer-motion';
import type { ColorwayVariant, DetailCrop, ZineSheet } from '../data/binders';

interface CutoutModelFigureProps {
  pose: 'seated' | 'walk' | 'front' | 'hold' | 'side' | 'back' | 'dynamic';
  colorway: ColorwayVariant;
  gender?: 'M' | 'W';
  className?: string;
}

/**
 * Minimal cutout figure silhouette.
 * Replace with real Figma transparent WebP cutouts (<img src={...} />) for production.
 */
export const CutoutModelFigure: React.FC<CutoutModelFigureProps> = ({
  pose,
  colorway,
  gender = 'M',
  className = '',
}) => {
  const skinHex = '#DFC2AE';
  const hairHex = '#191817';
  const isWomen = gender === 'W';

  const renderPose = () => {
    switch (pose) {
      case 'seated':
        return (
          <g>
            {/* Minimal bench frame like AD17.M */}
            <path d="M12 88 L88 88 M22 88 L18 124 M78 88 L82 124 M14 68 L84 68" stroke="#9EA4AA" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="48" cy="28" r="7.5" fill={skinHex} />
            <path d="M40.5 26C41.5 19.5 54.5 19.5 55.5 26C52 23.5 44 23.5 40.5 26Z" fill={hairHex} />
            {/* Open hoodie over white tee */}
            <motion.path d="M33 39 L63 39 L66 78 L31 78 Z" animate={{ fill: colorway.topHex }} transition={{ duration: 0.25 }} />
            <rect x="43" y="40" width="11" height="36" fill="#FFFFFF" />
            {/* Seated legs */}
            <motion.path d="M31 78 L50 78 L42 122 L32 122 Z" animate={{ fill: colorway.bottomHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M50 78 L68 78 L73 122 L62 122 Z" animate={{ fill: colorway.bottomHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="24" y="120" width="17" height="7" rx="3" animate={{ fill: colorway.shoeHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="61" y="120" width="17" height="7" rx="3" animate={{ fill: colorway.shoeHex }} transition={{ duration: 0.25 }} />
          </g>
        );
      case 'walk':
        return (
          <g>
            <circle cx="52" cy="18" r="7.5" fill={skinHex} />
            <path d="M44.5 16.5C45 10 58 9.5 59.5 16C56 13.5 48 13.5 44.5 16.5Z" fill={hairHex} />
            {/* White tee or top */}
            <motion.path d={isWomen ? 'M41 30 L61 29 L64 66 L39 66 Z' : 'M38 29 L64 28 L65 71 L37 71 Z'} animate={{ fill: isWomen ? colorway.topHex : '#F5F4F0' }} transition={{ duration: 0.25 }} />
            {/* Sling bag across body */}
            <motion.rect x="27" y="47" width="22" height="24" rx="5" animate={{ fill: colorway.accentHex }} transition={{ duration: 0.25 }} />
            {/* Holding hoodie in hand */}
            <motion.path d="M62 56 L77 54 L73 88 L60 84 Z" animate={{ fill: colorway.topHex }} transition={{ duration: 0.25 }} />
            {/* Striding legs */}
            <motion.path d="M41 71 L52 71 L41 127 L31 124 Z" animate={{ fill: colorway.bottomHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M52 71 L63 71 L74 125 L63 127 Z" animate={{ fill: colorway.bottomHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="25" y="124" width="17" height="7" rx="3" animate={{ fill: colorway.shoeHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="62" y="125" width="18" height="7" rx="3" animate={{ fill: colorway.shoeHex }} transition={{ duration: 0.25 }} />
          </g>
        );
      case 'hold':
        return (
          <g>
            <circle cx="50" cy="18" r="7.5" fill={skinHex} />
            <path d="M42.5 16.5C43 10 57 10 57.5 16.5C54 13.8 46 13.8 42.5 16.5Z" fill={hairHex} />
            <rect x="36" y="29" width="28" height="42" rx="3" fill="#F5F4F0" />
            {/* Tote on left shoulder */}
            <motion.rect x="25" y="48" width="18" height="25" rx="4" animate={{ fill: colorway.accentHex }} transition={{ duration: 0.25 }} />
            {/* Draped hoodie in right hand */}
            <motion.path d="M64 60 L76 62 L80 105 L66 104 Z" animate={{ fill: colorway.topHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M38 71 L49 71 L48 128 L39 128 Z" animate={{ fill: colorway.bottomHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M51 71 L62 71 L61 128 L52 128 Z" animate={{ fill: colorway.bottomHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="35" y="127" width="14" height="7" rx="3" animate={{ fill: colorway.shoeHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="52" y="127" width="14" height="7" rx="3" animate={{ fill: colorway.shoeHex }} transition={{ duration: 0.25 }} />
          </g>
        );
      case 'side':
        return (
          <g>
            <circle cx="50" cy="18" r="7.5" fill={skinHex} />
            <path d="M43 16C44 9.5 55 9.5 57.5 15.5C53 14 47 15 43 16Z" fill={hairHex} />
            <motion.path d="M42 29 C54 28 62 34 61 72 L40 72 C39 50 40 36 42 29 Z" animate={{ fill: colorway.topHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M36 58 L64 62 L62 76 L37 74 Z" animate={{ fill: colorway.accentHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M42 73 L58 73 L55 128 L43 128 Z" animate={{ fill: colorway.bottomHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="42" y="127" width="19" height="7" rx="3" animate={{ fill: colorway.shoeHex }} transition={{ duration: 0.25 }} />
          </g>
        );
      case 'back':
        return (
          <g>
            <circle cx="50" cy="18" r="7.5" fill={hairHex} />
            <motion.path d="M35 30 L65 30 L62 73 L38 73 Z" animate={{ fill: colorway.topHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M35 31 L29 68 L35 69 L40 42 Z" animate={{ fill: colorway.topHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M65 31 L71 68 L65 69 L60 42 Z" animate={{ fill: colorway.topHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="38" y="70" width="24" height="6" animate={{ fill: colorway.accentHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M39 75 L49 75 L47 128 L38 128 Z" animate={{ fill: colorway.bottomHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M51 75 L61 75 L62 128 L53 128 Z" animate={{ fill: colorway.bottomHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="36" y="127" width="13" height="7" rx="3" animate={{ fill: colorway.shoeHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="52" y="127" width="13" height="7" rx="3" animate={{ fill: colorway.shoeHex }} transition={{ duration: 0.25 }} />
          </g>
        );
      case 'dynamic':
        return (
          <g>
            <circle cx="53" cy="20" r="7" fill={skinHex} />
            <path d="M46 18C47 11 59 11 60 17.5C56 15 49 15 46 18Z" fill={hairHex} />
            <motion.path d="M40 31 L63 29 L59 69 L38 71 Z" animate={{ fill: colorway.topHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M40 32 L18 22 L21 17 L44 28 Z" animate={{ fill: colorway.topHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M61 31 L82 44 L78 49 L58 39 Z" animate={{ fill: colorway.topHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M39 70 L50 70 L32 124 L22 121 Z" animate={{ fill: colorway.bottomHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M50 70 L60 70 L76 112 L65 116 Z" animate={{ fill: colorway.bottomHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="17" y="121" width="16" height="7" rx="3" animate={{ fill: colorway.shoeHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="66" y="112" width="17" height="7" rx="3" transform="rotate(-12 66 112)" animate={{ fill: colorway.shoeHex }} transition={{ duration: 0.25 }} />
          </g>
        );
      case 'front':
      default:
        return (
          <g>
            <circle cx="50" cy="18" r="7.5" fill={skinHex} />
            <path d="M42.5 16.5C43 10 57 10 57.5 16.5C54 13.8 46 13.8 42.5 16.5Z" fill={hairHex} />
            <motion.path d="M35 29 L65 29 L63 72 L37 72 Z" animate={{ fill: colorway.topHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M35 30 L27 68 L33 70 L39 42 Z" animate={{ fill: colorway.topHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M65 30 L73 68 L67 70 L61 42 Z" animate={{ fill: colorway.topHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="27" y="54" width="21" height="22" rx="4" animate={{ fill: colorway.accentHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M38 72 L49 72 L47 128 L37 128 Z" animate={{ fill: colorway.bottomHex }} transition={{ duration: 0.25 }} />
            <motion.path d="M51 72 L62 72 L63 128 L53 128 Z" animate={{ fill: colorway.bottomHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="34" y="127" width="15" height="7" rx="3" animate={{ fill: colorway.shoeHex }} transition={{ duration: 0.25 }} />
            <motion.rect x="52" y="127" width="15" height="7" rx="3" animate={{ fill: colorway.shoeHex }} transition={{ duration: 0.25 }} />
          </g>
        );
    }
  };

  return (
    <svg viewBox="0 0 100 138" className={className} fill="none">
      {renderPose()}
    </svg>
  );
};

interface DetailCropArtworkProps {
  detail: DetailCrop;
  activeColorway?: ColorwayVariant;
  expanded?: boolean;
}

export const DetailCropArtwork: React.FC<DetailCropArtworkProps> = ({
  detail,
  activeColorway,
}) => {
  const top = activeColorway?.topHex || '#A7C3B9';
  const bottom = activeColorway?.bottomHex || '#7A6C4E';
  const accent = activeColorway?.accentHex || '#ECE8DC';
  const shoe = activeColorway?.shoeHex || '#203E8C';

  return (
    <div
      className="relative w-full h-full overflow-hidden flex items-center justify-center"
      style={{ backgroundColor: detail.moodBg }}
    >
      {detail.kind === 'hoodie' && (
        <svg viewBox="0 0 180 220" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <rect width="180" height="220" fill="#B9B5AE" />
          {/* Hooded figure portrait */}
          <motion.path d="M22 220 L38 118 C48 64 62 34 90 34 C118 34 132 64 142 118 L158 220 Z" animate={{ fill: top }} transition={{ duration: 0.28 }} />
          <ellipse cx="90" cy="78" rx="22" ry="28" fill="#DFC2AE" />
          <path d="M68 72 C72 52 108 52 112 72 C102 62 78 62 68 72 Z" fill="#1C1B1A" />
          <line x1="90" y1="112" x2="90" y2="220" stroke="#000000" strokeOpacity="0.16" strokeWidth="1.5" />
        </svg>
      )}

      {detail.kind === 'hoodie-alt' && (
        <svg viewBox="0 0 180 220" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <rect width="180" height="220" fill="#D5D2CB" />
          <circle cx="92" cy="24" r="24" fill="#DFC2AE" />
          {/* Open zip hoodie + white tee + sweatpants */}
          <motion.path d="M36 52 L146 52 L152 178 L32 178 Z" animate={{ fill: top }} transition={{ duration: 0.28 }} />
          <rect x="74" y="54" width="38" height="122" fill="#F8F8F6" />
          <motion.rect x="44" y="176" width="96" height="44" animate={{ fill: bottom }} transition={{ duration: 0.28 }} />
          {/* Crossbody cream bag */}
          <motion.rect x="20" y="128" width="44" height="52" rx="8" animate={{ fill: accent }} transition={{ duration: 0.28 }} />
        </svg>
      )}

      {detail.kind === 'shoe-hang' && (
        <svg viewBox="0 0 240 130" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <rect width="240" height="130" fill="#E6E4DF" />
          {/* Sweatpants waist/thighs */}
          <motion.rect x="44" y="0" width="110" height="130" animate={{ fill: bottom }} transition={{ duration: 0.28 }} />
          {/* Cream tote peek on right */}
          <motion.ellipse cx="195" cy="40" rx="46" ry="52" animate={{ fill: accent }} transition={{ duration: 0.28 }} />
          {/* Hanging pair of sneakers */}
          <line x1="125" y1="0" x2="112" y2="56" stroke="#18191B" strokeWidth="2" />
          <line x1="138" y1="0" x2="152" y2="62" stroke="#18191B" strokeWidth="2" />
          <motion.path d="M88 68 C100 50 132 48 164 68 L160 84 L84 82 Z" transform="rotate(14 124 70)" animate={{ fill: shoe }} transition={{ duration: 0.28 }} />
          <motion.path d="M62 88 C74 72 108 70 138 88 L134 104 L58 102 Z" transform="rotate(-10 98 92)" animate={{ fill: shoe }} transition={{ duration: 0.28 }} />
        </svg>
      )}

      {detail.kind === 'shoe-hem' && (
        <svg viewBox="0 0 180 230" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <rect width="180" height="230" fill="#5D5147" />
          {/* Sweatpant leg cuff + On logo */}
          <motion.path d="M10 0 L132 0 L118 158 L44 158 Z" animate={{ fill: bottom }} transition={{ duration: 0.28 }} />
          <text x="64" y="96" fill="#181817" fillOpacity="0.45" fontSize="14" fontWeight="700" transform="rotate(90 64 96)">
            ON
          </text>
          {/* Close-up sneaker with CloudTec midsole */}
          <motion.path d="M36 168 C48 142 92 138 134 156 C154 164 164 176 160 192 L30 192 Z" animate={{ fill: shoe }} transition={{ duration: 0.28 }} />
          <rect x="26" y="188" width="138" height="20" rx="9" fill="#1C2438" />
          {[44, 68, 92, 116, 140].map((cx) => (
            <ellipse key={cx} cx={cx} cy="199" rx="7" ry="4" fill="#3B496B" />
          ))}
        </svg>
      )}

      {detail.kind === 'fabric' && (
        <svg viewBox="0 0 200 140" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <motion.rect width="200" height="140" animate={{ fill: top }} transition={{ duration: 0.28 }} />
          <line x1="0" y1="96" x2="200" y2="96" stroke={accent} strokeWidth="2.5" />
          <circle cx="144" cy="96" r="6" fill="#141413" />
        </svg>
      )}

      {detail.kind === 'elevator' && (
        <div className="w-full h-full relative flex items-center justify-center bg-gradient-to-r from-[#9ea4aa] via-[#d2d6da] to-[#8f969c]">
          <div className="absolute inset-y-0 left-1/2 w-[1px] bg-black/15" />
          <motion.div className="w-20 h-28 rounded-t-full" animate={{ backgroundColor: top }} transition={{ duration: 0.28 }} />
          <motion.div className="absolute bottom-4 w-16 h-5 rounded-full" animate={{ backgroundColor: shoe }} transition={{ duration: 0.28 }} />
        </div>
      )}

      {detail.kind === 'portrait' && (
        <svg viewBox="0 0 200 160" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <rect width="200" height="160" fill={detail.moodBg} />
          <circle cx="100" cy="56" r="22" fill="#DFC2AE" />
          <path d="M78 52 C80 28 120 28 122 52 C112 42 88 42 78 52 Z" fill="#1E1C1B" />
          <motion.path d="M46 160 C52 104 74 90 100 90 C126 90 148 104 154 160 Z" animate={{ fill: accent }} transition={{ duration: 0.28 }} />
        </svg>
      )}

      {detail.kind === 'bag' && (
        <svg viewBox="0 0 180 180" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
          <rect width="180" height="180" fill={detail.moodBg} />
          <motion.rect x="40" y="54" width="100" height="96" rx="18" animate={{ fill: accent }} transition={{ duration: 0.28 }} />
          <text x="90" y="110" textAnchor="middle" fill="#181817" fontSize="22" fontWeight="700">
            ON
          </text>
        </svg>
      )}
    </div>
  );
};

interface HeroBleedArtworkProps {
  sheet: ZineSheet;
  activeColorway?: ColorwayVariant;
  variant?: 'right' | 'left' | 'portrait';
}

export const HeroBleedArtwork: React.FC<HeroBleedArtworkProps> = ({
  sheet,
  activeColorway,
  variant = 'right',
}) => {
  const topColor = activeColorway?.topHex || sheet.heroPalette.subjectHex;
  const bottomColor = activeColorway?.bottomHex || '#7A6C4E';
  const bagColor = activeColorway?.accentHex || sheet.heroPalette.highlightHex;

  return (
    <div className="relative w-full h-full overflow-hidden bg-white">
      <svg viewBox="0 0 320 460" preserveAspectRatio="xMidYMid slice" className="w-full h-full">
        {/* Clean studio white background */}
        <rect width="320" height="460" fill="#FFFFFF" />
        {/* Model neck / chin at top */}
        <ellipse cx={variant === 'left' ? 120 : 215} cy="16" rx="44" ry="38" fill="#DFC2AE" />
        {/* White inner tee */}
        <path
          d={
            variant === 'left'
              ? 'M70 30 L175 30 L165 390 L60 390 Z'
              : 'M155 30 L275 30 L265 390 L145 390 Z'
          }
          fill="#F9F9F7"
        />
        {/* Oversized hoodie / jacket body + sleeve */}
        <motion.path
          d={
            variant === 'left'
              ? 'M0 44 C45 32 105 40 132 105 L145 400 L0 400 Z'
              : 'M42 150 C62 72 124 38 188 46 L205 140 L320 115 L320 415 L74 415 Z'
          }
          animate={{ fill: topColor }}
          transition={{ duration: 0.3 }}
        />
        {/* Pants peeking at very bottom */}
        <motion.rect x="85" y="405" width="215" height="60" animate={{ fill: bottomColor }} transition={{ duration: 0.3 }} />
        {/* Large held duffel / tote pack (Track Pack 35L style like Image 4) */}
        <path
          d="M92 210 C80 104 128 60 180 120"
          stroke={bagColor}
          strokeWidth="12"
          strokeLinecap="round"
          fill="none"
        />
        <motion.path
          d="M95 162 C160 120 265 104 316 146 L316 374 C248 408 140 392 98 320 C76 280 74 196 95 162 Z"
          animate={{ fill: bagColor }}
          transition={{ duration: 0.3 }}
        />
        {/* Hand gripping pack */}
        <ellipse cx="268" cy="276" rx="42" ry="26" fill="#D5B29A" />
        {/* Minimal ON logo on bag */}
        <text
          x="196"
          y="258"
          textAnchor="middle"
          fill="#141413"
          fontSize="36"
          fontWeight="700"
          letterSpacing="-1"
          transform="rotate(-22 196 258)"
        >
          on
        </text>
      </svg>
    </div>
  );
};

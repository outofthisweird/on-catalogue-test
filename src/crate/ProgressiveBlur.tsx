import React from 'react';
import { motion } from 'framer-motion';

type Side = 'left' | 'right' | 'top' | 'bottom';

/**
 * Background blur along one screen edge, like Figma's background blur, growing linearly from the
 * inner edge (sharp) to the screen's edge: stacked backdrop blurs of increasing radius, each masked
 * to an overlapping band, so focus falls off smoothly instead of one blur fading in over sharp
 * pixels (which only looks hazy).
 */
export const ProgressiveBlur: React.FC<{
  side: Side;
  /** Depth of the band from the screen edge (CSS px) */
  size: number;
  visible?: boolean;
  radii?: number[];
  zIndex?: number;
}> = ({ side, size, visible = true, radii = [1, 2, 4, 8, 16, 24], zIndex }) => {
  const step = 100 / (radii.length + 1);
  const dir = `to ${side}`;
  const horizontal = side === 'left' || side === 'right';
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute"
      style={{
        [side]: 0,
        ...(horizontal ? { top: 0, bottom: 0, width: size } : { left: 0, right: 0, height: size }),
        zIndex,
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: visible ? 1 : 0 }}
      transition={{ duration: 0.2 }}
    >
      {radii.map((r, i) => {
        // Bands run from the inner edge (0%) out to the screen's edge (100%)
        const a = i * step;
        const last = i === radii.length - 1;
        const mask = last
          ? `linear-gradient(${dir}, transparent ${a}%, black ${a + step}%)`
          : `linear-gradient(${dir}, transparent ${a}%, black ${a + step}%, black ${a + step * 2}%, transparent ${a + step * 3}%)`;
        return (
          <div
            key={r}
            className="absolute inset-0"
            style={{
              backdropFilter: `blur(${r}px)`,
              WebkitBackdropFilter: `blur(${r}px)`,
              maskImage: mask,
              WebkitMaskImage: mask,
            }}
          />
        );
      })}
    </motion.div>
  );
};

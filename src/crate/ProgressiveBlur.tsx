import React from 'react';
import { motion } from 'framer-motion';

type Side = 'left' | 'right' | 'top' | 'bottom';

/**
 * Background blur along one screen edge, like Figma's background blur, growing linearly from the
 * inner edge (sharp) to the screen's edge: stacked backdrop blurs of increasing radius, each masked
 * to an overlapping band, so focus falls off smoothly instead of one blur fading in over sharp
 * pixels (which only looks hazy).
 *
 * Each blur layer only covers the stretch its mask lets through, plus 3 sigma so the blur near its
 * ends still reads the same neighbours. A backdrop blur costs the GPU its whole box on every frame
 * the stack moves, so this halves the work against full-depth layers with no visible difference.
 */
/** Full length along the band, or a centred stretch `half` px to either side of the middle */
function across(half: number | null, horizontal: boolean): React.CSSProperties {
  if (half === null) return horizontal ? { top: 0, bottom: 0 } : { left: 0, right: 0 };
  const start = `max(0px, calc(50% - ${half.toFixed(1)}px))`;
  const end = `min(100%, calc(50% + ${half.toFixed(1)}px))`;
  return horizontal
    ? { top: start, height: `calc(${end} - ${start})` }
    : { left: start, width: `calc(${end} - ${start})` };
}

export const ProgressiveBlur: React.FC<{
  side: Side;
  /** Depth of the band from the screen edge (CSS px) */
  size: number;
  visible?: boolean;
  radii?: number[];
  zIndex?: number;
  /** Half the width of the content along the band, about the screen's centre line (CSS px).
   *  Past it lies only flat background, which a blur leaves unchanged, so the layers stop there */
  span?: number;
}> = ({ side, size, visible = true, radii = [1, 2, 4, 8, 16, 24], zIndex, span }) => {
  const step = size / (radii.length + 1);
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
        // Distances from the inner edge (0) out to the screen's edge (size), in CSS px
        const a = i * step;
        const last = i === radii.length - 1;
        const margin = Math.ceil(r * 3);
        const from = Math.max(0, a - margin);
        const to = last ? size : Math.min(size, a + step * 3 + margin);
        const at = (t: number) => `${(t - from).toFixed(2)}px`;
        const mask = last
          ? `linear-gradient(${dir}, transparent ${at(a)}, black ${at(a + step)})`
          : `linear-gradient(${dir}, transparent ${at(a)}, black ${at(a + step)}, black ${at(a + step * 2)}, transparent ${at(a + step * 3)})`;
        return (
          <div
            key={r}
            className="absolute"
            style={{
              [side]: size - to,
              ...(horizontal ? { width: to - from } : { height: to - from }),
              ...across(span === undefined || !Number.isFinite(span) ? null : span + margin, horizontal),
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

/**
 * Geometry of the record-crate stack.
 *
 * Everything is in 1440 x 1024 design px and multiplied by the viewport unit `u` at render time.
 * A card's place is a pure function of d = (card index - scroll position) and of `settle`
 * (0 while the stack is moving, 1 once it has come to rest on a card).
 */
export const DESIGN_W = 1440;
export const DESIGN_H = 1024;
export const SPREAD_ASPECT = 1440 / 1024;

export interface CrateParams {
  /** Card width at rest in the centre (design px) */
  cardWidth: number;
  /** Vertical centre of the stack (design px from the top) */
  centerY: number;
  /** Camera distance for perspective() */
  perspective: number;
  /** Max tilt of cards away from the centre (deg) */
  tiltMax: number;
  /** While moving: tilt of cards passing the centre (deg, near 90 = only the top edge shows) */
  skimCenter: number;
  /** While moving: tilt of cards far from the centre (deg) */
  skimTilt: number;
  /** While moving: how many cards it takes to ease from skimCenter to skimTilt */
  skimRange: number;
  /** Extra tilt of the centre card so its top leans toward the viewer (deg, negative = toward) */
  centerTilt: number;
  /** How sharply a card flips as it crosses the centre (higher = snappier "LP flip") */
  tiltSharpness: number;
  /** Max vertical spread of the stack from the centre (design px) */
  spreadY: number;
  /** How fast the spacing compresses away from the centre (cards) */
  spreadFalloff: number;
  /** Depth pushed back for cards above the centre (design px) */
  depthUp: number;
  /** Depth pushed back for cards below the centre (design px) */
  depthDown: number;
  /** Lift of the centre card toward the viewer, always on (design px) */
  liftBase: number;
  /** Extra lift once settled (design px) */
  liftSettled: number;
  /** Upward rise of the centre card once settled (design px) */
  riseSettled: number;
  /** Extra scale of the centre card once settled */
  zoomSettled: number;
  /** Neighbours pushed apart around the settled centre card (design px) */
  gapSettled: number;
  /** Drag distance for one card (design px) */
  dragPerCard: number;
  /** Seconds of flick velocity carried into the landing spot */
  inertia: number;
  /** Spring stiffness for snapping */
  stiffness: number;
  /** Delay before the centre card rises (ms) */
  settleDelay: number;
  /** Rise animation time constant (ms) */
  settleTime: number;
  /** Cards drawn on each side of the centre */
  visibleRange: number;
}

export const DEFAULT_PARAMS: CrateParams = {
  cardWidth: 700,
  centerY: 548,
  perspective: 1500,
  tiltMax: 68,
  centerTilt: -12,
  skimCenter: 82,
  skimTilt: 62,
  skimRange: 3,
  tiltSharpness: 1.6,
  spreadY: 470,
  spreadFalloff: 3.4,
  depthUp: 260,
  depthDown: 40,
  liftBase: 40,
  liftSettled: 70,
  riseSettled: 14,
  zoomSettled: 0.05,
  gapSettled: 50,
  dragPerCard: 96,
  inertia: 0.22,
  stiffness: 140,
  settleDelay: 140,
  settleTime: 110,
  visibleRange: 7,
};

export interface CardPose {
  transform: string;
  zIndex: number;
  opacity: number;
  /** 0..1, how much this card is "the one in the centre" */
  focus: number;
  visible: boolean;
}

const smoothstep = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

export function poseCard(d: number, settle: number, p: CrateParams, u: number): CardPose {
  const ad = Math.abs(d);
  if (ad > p.visibleRange + 0.5) {
    return { transform: '', zIndex: 0, opacity: 0, visible: false, focus: 0 };
  }

  // 1 at the centre, 0 one card away
  const focus = smoothstep(1 - ad);
  const settledFocus = focus * settle;

  // Resting: the sharp curve stands the centre card upright and leans its neighbours away.
  const restAngle = p.tiltMax * Math.tanh(p.tiltSharpness * d) + p.centerTilt * focus;
  // Moving: no card ever opens up. Cards passing the centre lie almost flat, so the finger only
  // skims their top edges like thumbing through LPs; a card crossing the centre goes from one thin
  // strip to the other, never through a face-on flip. d = 0 leans like the cards above it.
  const skimSide = d > 0 ? 1 : -1;
  const skimAngle =
    skimSide * (p.skimCenter + (p.skimTilt - p.skimCenter) * smoothstep(ad / Math.max(0.1, p.skimRange)));
  const angle = skimAngle + (restAngle - skimAngle) * settle;
  const y =
    p.spreadY * Math.tanh(d / p.spreadFalloff) +
    p.gapSettled * settle * Math.tanh(d * 2) -
    p.riseSettled * settledFocus;
  const recede = 1 - Math.exp(-ad / 1.6);
  const z = -(d < 0 ? p.depthUp : p.depthDown) * recede + p.liftBase * focus + p.liftSettled * settledFocus;
  const scale = 1 + p.zoomSettled * settledFocus;

  const transform =
    `perspective(${(p.perspective * u).toFixed(1)}px) ` +
    `translate3d(0, ${(y * u).toFixed(2)}px, ${(z * u).toFixed(2)}px) ` +
    `rotateX(${angle.toFixed(3)}deg) scale(${scale.toFixed(4)})`;

  return {
    transform,
    zIndex: 1000 - Math.round(ad * 20),
    opacity: Math.min(1, Math.max(0, (p.visibleRange + 0.5 - ad) / 1.5)),
    focus,
    visible: true,
  };
}

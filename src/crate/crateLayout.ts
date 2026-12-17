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
  /** While moving: tilt of the card at the aim (deg). Lower = seen more from the front, like
   *  looking into an LP crate at an angle rather than straight down on it */
  skimCenter: number;
  /** While moving: tilt where a card hands over from leaning back to leaning forward (deg, near 90
   *  = almost edge-on, so the hand-over never reads as a flip) */
  skimEdge: number;
  /** While moving: where that hand-over happens, in cards below the aim */
  skimCross: number;
  /** While moving: tilt of cards far from the aim (deg) */
  skimTilt: number;
  /** While moving: how many cards it takes to ease toward skimTilt */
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
  /** Depth of field: blur levels gained per card away from the aim (0 = off) */
  dofBlur: number;
  /** Depth of field: highest blur level any card reaches (up to 3) */
  dofMax: number;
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
  skimCenter: 60,
  skimEdge: 86,
  skimCross: 0.55,
  skimTilt: 70,
  skimRange: 3,
  tiltSharpness: 1.6,
  spreadY: 470,
  spreadFalloff: 3.4,
  depthUp: 260,
  depthDown: 40,
  dofBlur: 1,
  dofMax: 3,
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
  /** The card has turned over and shows its back */
  backside: boolean;
  /** Depth of field: blur level, 0 (sharp) .. 3, fractional between levels */
  blur: number;
}

const smoothstep = (t: number) => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/**
 * Distance used for overlap order (B/paper). A card leaving the aim downward keeps its place in
 * front of the one arriving from above until it has tipped edge-on at `cross`, so the swap happens
 * while it is only a thin line instead of popping the arriving card over it mid-move.
 */
function stackRank(d: number, cross: number) {
  if (d <= 0) return -d;
  if (d <= cross) return (d * (1 - cross)) / cross;
  return 1 - cross + ((d - cross) * cross) / (1 - cross);
}

/** Where a card sits in 3D (design px, degrees), before it becomes a CSS transform */
function cardGeometry(d: number, settle: number, p: CrateParams, tilt: number) {
  const ad = Math.abs(d);
  // 1 at the centre, 0 one card away
  const focus = smoothstep(1 - ad);
  const settledFocus = focus * settle;

  const range = Math.max(0.1, p.skimRange);
  const cross = Math.max(0.05, p.skimCross);
  // Resting: the sharp curve stands the centre card upright and leans its neighbours away.
  let restAngle = p.tiltMax * Math.tanh(p.tiltSharpness * d) + p.centerTilt * focus;
  // Moving: cards keep leaning so the finger skims across their tops instead of flipping each one.
  // The card at the aim leans back at a readable angle (seen obliquely from in front, like looking
  // into an LP crate); just below the aim a card lies almost edge-on and hands over to the
  // forward-leaning side there, so the swap is invisible.
  let skimAngle: number;
  if (d <= cross) {
    const lean =
      d >= 0
        ? p.skimCenter + (p.skimEdge - p.skimCenter) * smoothstep(d / cross)
        : p.skimCenter + (p.skimTilt - p.skimCenter) * smoothstep(-d / range);
    skimAngle = -lean;
  } else {
    skimAngle = p.skimEdge + (p.skimTilt - p.skimEdge) * smoothstep((d - cross) / range);
  }
  if (d > cross) {
    // Same plane, turned over: keeps rotating forward past edge-on instead of swapping sides,
    // so a passing card really flips and then shows its back
    skimAngle -= 180;
    if (restAngle > 0) restAngle -= 180;
  }
  const angle = skimAngle + (restAngle - skimAngle) * tilt;
  const y =
    p.spreadY * Math.tanh(d / p.spreadFalloff) +
    p.gapSettled * settle * Math.tanh(d * 2) -
    p.riseSettled * settledFocus;
  const recede = 1 - Math.exp(-ad / 1.6);
  const z = (d < 0 ? -p.depthUp : -p.depthDown) * recede + p.liftBase * focus + p.liftSettled * settledFocus;
  const scale = 1 + p.zoomSettled * settledFocus;
  return { ad, cross, focus, angle, y, z, scale };
}

export function poseCard(
  d: number,
  settle: number,
  p: CrateParams,
  u: number,
  /** Blend of rest (1) vs skim (0) tilt; defaults to settle */
  tilt: number = settle
): CardPose {
  if (Math.abs(d) > p.visibleRange + 0.5) {
    return { transform: '', zIndex: 0, opacity: 0, visible: false, focus: 0, backside: false, blur: 0 };
  }
  const { ad, cross, focus, angle, y, z, scale } = cardGeometry(d, settle, p, tilt);

  const transform =
    `perspective(${(p.perspective * u).toFixed(1)}px) ` +
    `translate3d(0, ${(y * u).toFixed(2)}px, ${(z * u).toFixed(2)}px) ` +
    `rotateX(${angle.toFixed(3)}deg) scale(${scale.toFixed(4)})`;

  return {
    transform,
    zIndex: 1000 - Math.round(stackRank(d, cross) * 20),
    opacity: Math.min(1, Math.max(0, (p.visibleRange + 0.5 - ad) / 1.5)),
    focus,
    visible: true,
    backside: angle < -90 || angle > 90,
    // Sharp at the aim, one level softer per card away, so resting cards sit on whole levels and
    // the in-between blends only show while the stack moves
    blur: Math.min(p.dofMax, p.dofBlur * ad),
  };
}

/**
 * Widest any card can reach to either side of the stack's centre line, in design px, over every
 * pose the stack can take. Wider than the card itself where a tilted card's near edge comes
 * toward the camera. Outside this the screen is plain background, so effects that only change what
 * is behind them (the edge blur) have nothing to do there.
 */
export function stackHalfWidth(p: CrateParams): number {
  const halfW = p.cardWidth / 2;
  const halfH = halfW / SPREAD_ASPECT;
  let widest = halfW;
  const reach = p.visibleRange + 0.5;
  for (let d = -reach; d <= reach; d += 0.02) {
    for (let settle = 0; settle <= 1.0001; settle += 0.125) {
      for (let tilt = 0; tilt <= 1.0001; tilt += 0.125) {
        const g = cardGeometry(d, settle, p, tilt);
        const near = g.z + halfH * g.scale * Math.abs(Math.sin((g.angle * Math.PI) / 180));
        // A point at or past the camera would be projected without bound; treat it as full width
        if (near >= p.perspective * 0.95) return Infinity;
        widest = Math.max(widest, (halfW * g.scale * p.perspective) / (p.perspective - near));
      }
    }
  }
  // Room for poses between the samples
  return widest * 1.03;
}

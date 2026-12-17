/**
 * The crate's detent click. Every candidate is synthesised once into two short sample buffers
 * (a card, and the notch into a new collection) when sound is unlocked, so each click only starts a
 * buffer: nothing to download, nothing built per frame. Browsers only allow audio after a tap or key
 * press, so `unlockTick` runs from those gestures; until then `playTick` stays silent.
 *
 * Candidates are compared on /sound-lab.html (dev server only). The pick is kept in localStorage
 * under TICK_STORAGE_KEY so the crate on the dev server can be tried with it; DEFAULT_TICK is what ships.
 */

export interface TickSound {
  id: string;
  name: string;
  description: string;
  /** Where it comes from, for grouping on the sound lab */
  source: string;
  /** Overall level of this candidate */
  level: number;
  /** Synthesised: the card click (strong = false) and the collection notch (strong = true) */
  make: (rate: number, strong: boolean) => Float32Array;
}

export const TICK_STORAGE_KEY = 'crate-tick-sound';
export const DEFAULT_TICK = 'pencil';

// ---------------------------------------------------------------------------------------------
// Small offline DSP kit

const seeded = (seed: number) => () => {
  // Fixed noise per candidate, so a sound is the same every time the page loads
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return (seed / 0xffffffff) * 2 - 1;
};

/** RBJ biquad, run over a whole buffer */
function biquad(x: Float32Array, rate: number, type: 'bp' | 'lp' | 'hp', f: number, q: number) {
  const w = (2 * Math.PI * f) / rate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  let b0: number, b1: number, b2: number;
  if (type === 'bp') {
    b0 = alpha;
    b1 = 0;
    b2 = -alpha;
  } else if (type === 'lp') {
    b0 = (1 - cos) / 2;
    b1 = 1 - cos;
    b2 = b0;
  } else {
    b0 = (1 + cos) / 2;
    b1 = -(1 + cos);
    b2 = b0;
  }
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i += 1) {
    const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}

/** A burst of noise: `attack` s rise, then exponential decay with time constant `tau` s, from `at` s */
function burst(n: number, rate: number, rnd: () => number, at: number, attack: number, tau: number, amp = 1) {
  const x = new Float32Array(n);
  const start = Math.floor(at * rate);
  for (let i = start; i < n; i += 1) {
    const t = (i - start) / rate;
    const env = Math.min(1, t / Math.max(attack, 1e-5)) * Math.exp(-t / tau);
    x[i] = rnd() * env * amp;
  }
  return x;
}

/** A sine with a soft attack and exponential decay */
function tone(n: number, rate: number, f: number, attack: number, tau: number, amp = 1, at = 0) {
  const x = new Float32Array(n);
  const start = Math.floor(at * rate);
  for (let i = start; i < n; i += 1) {
    const t = (i - start) / rate;
    x[i] = Math.sin(2 * Math.PI * f * t) * Math.min(1, t / attack) * Math.exp(-t / tau) * amp;
  }
  return x;
}

function mix(...parts: [Float32Array, number][]) {
  const out = new Float32Array(parts[0][0].length);
  for (const [x, g] of parts) for (let i = 0; i < out.length; i += 1) out[i] += x[i] * g;
  return out;
}

function normalise(x: Float32Array) {
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) for (let i = 0; i < x.length; i += 1) x[i] /= peak;
  // 1 ms fade at the end so the buffer never stops on a click
  const fade = Math.min(x.length, 48);
  for (let i = 0; i < fade; i += 1) x[x.length - 1 - i] *= i / fade;
  return x;
}

const len = (rate: number, s: number) => Math.ceil(rate * s);

// ---------------------------------------------------------------------------------------------
// Candidates

export const TICK_SOUNDS: TickSound[] = [
  {
    id: 'crown',
    source: '합성',
    name: '시계 용두',
    description: '음정 없이 아주 짧은 이중 딸깍. 손목시계 용두나 고급 노브를 돌릴 때의 촘촘한 걸림.',
    level: 0.7,
    make(rate, strong) {
      const n = len(rate, 0.03);
      const rnd = seeded(11);
      // The detent spring: a click as it drops in, and a fainter one as it seats
      const ex = mix(
        [burst(n, rate, rnd, 0, 0.0001, 0.0007), 1],
        [burst(n, rate, rnd, strong ? 0.0075 : 0.0055, 0.0001, 0.0006), 0.4]
      );
      const f = strong ? 2600 : 3600;
      return normalise(
        mix(
          [biquad(ex, rate, 'bp', f, 6), 1],
          [biquad(ex, rate, 'bp', f * 2.1, 5), 0.5],
          [biquad(ex, rate, 'bp', strong ? 900 : 1400, 4), strong ? 0.5 : 0.25]
        )
      );
    },
  },
  {
    id: 'sleeve',
    source: '합성',
    name: 'LP 슬리브',
    description: '두꺼운 종이 재킷 모서리끼리 스치는 부드러운 "툭". 레코드 크레이트 콘셉트와 가장 맞닿은 소리.',
    level: 0.7,
    make(rate, strong) {
      const n = len(rate, 0.06);
      const rnd = seeded(23);
      const ex = burst(n, rate, rnd, 0, 0.0008, strong ? 0.009 : 0.006);
      const paper = biquad(biquad(ex, rate, 'bp', strong ? 750 : 1100, 0.9), rate, 'lp', 3000, 0.7);
      const body = tone(n, rate, strong ? 120 : 170, 0.001, strong ? 0.014 : 0.009);
      return normalise(mix([paper, 1], [body, 0.35]));
    },
  },
  {
    id: 'felt',
    source: '합성',
    name: '펠트 우드',
    description: '천을 댄 나무토막을 손끝으로 두드린 둥근 "똑". 이전 우드 소리보다 짧고 실제 공명에 가깝게.',
    level: 0.75,
    make(rate, strong) {
      const n = len(rate, 0.08);
      const rnd = seeded(37);
      // A felt mallet: a soft, rounded hit exciting a few resonant modes of the block
      const ex = biquad(burst(n, rate, rnd, 0, 0.0006, 0.0012), rate, 'lp', 2500, 0.7);
      const k = strong ? 0.7 : 1;
      return normalise(
        mix(
          [biquad(ex, rate, 'bp', 520 * k, 22), 1],
          [biquad(ex, rate, 'bp', 1380 * k, 16), 0.45],
          [biquad(ex, rate, 'bp', 2480 * k, 9), 0.18]
        )
      );
    },
  },
  {
    id: 'haptic',
    source: '합성',
    name: '햅틱',
    description: '소리라기보다 진동에 가까운 낮고 짧은 "틱". 화면을 누르는 감각만 살짝 더해 주는 정도.',
    level: 0.75,
    make(rate, strong) {
      const n = len(rate, 0.03);
      const rnd = seeded(41);
      const f = strong ? 110 : 160;
      // One and a half cycles under a smooth window, plus a faint edge so it reads on small speakers
      const cycles = 1.5;
      const dur = cycles / f;
      const x = new Float32Array(n);
      for (let i = 0; i < n; i += 1) {
        const t = i / rate;
        if (t > dur) break;
        x[i] = Math.sin(2 * Math.PI * f * t) * Math.sin((Math.PI * t) / dur) ** 2;
      }
      const edge = biquad(burst(n, rate, rnd, 0, 0.0001, 0.0005), rate, 'bp', 2200, 2);
      return normalise(mix([x, 1], [edge, 0.18]));
    },
  },
  {
    id: 'pencil',
    source: '합성',
    name: '연필 톡',
    description: '연필 끝으로 책상을 가볍게 두드린 건조하고 가는 "톡". 또렷하지만 울림이 거의 없음.',
    level: 0.45,
    make(rate, strong) {
      const n = len(rate, 0.03);
      const rnd = seeded(53);
      const ex = burst(n, rate, rnd, 0, 0.0001, 0.0009);
      const f = strong ? 1600 : 2300;
      return normalise(
        mix(
          [biquad(ex, rate, 'bp', f, 7), 1],
          [biquad(ex, rate, 'bp', f * 2.4, 4), 0.35],
          [tone(n, rate, strong ? 240 : 320, 0.0005, 0.004), 0.25]
        )
      );
    },
  },
  {
    id: 'marble',
    source: '합성',
    name: '나무 구슬',
    description: '나무 주판알이 옆 알에 부딪히는 맑고 짧은 "딱". 우드 계열 중 가장 또렷한 편.',
    level: 0.9,
    make(rate, strong) {
      const n = len(rate, 0.05);
      const rnd = seeded(67);
      const ex = burst(n, rate, rnd, 0, 0.0001, 0.0004);
      const f = strong ? 1250 : 1750;
      return normalise(
        mix(
          [biquad(ex, rate, 'bp', f, 30), 1],
          [biquad(ex, rate, 'bp', f * 2.76, 18), 0.3],
          [biquad(ex, rate, 'hp', 4000, 0.7), 0.15]
        )
      );
    },
  },
];

// ---------------------------------------------------------------------------------------------
// Playback

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let buffers: { id: string; card: AudioBuffer; notch: AudioBuffer; level: number } | null = null;
/** The "tok" as the front card rises out of the stack once it comes to rest */
let popBuffer: AudioBuffer | null = null;
let lastAt = 0;

/** Ticks closer together than this merge into one, so a fast flick patters instead of buzzing (s) */
const MIN_GAP = 0.035;

const storedTick = () => {
  try {
    return window.localStorage.getItem(TICK_STORAGE_KEY);
  } catch {
    return null;
  }
};

// The crate ships DEFAULT_TICK; a pick from the sound lab only applies on the dev server
let selected = (import.meta.env.DEV ? storedTick() : null) ?? DEFAULT_TICK;

const findSound = (id: string) =>
  TICK_SOUNDS.find((s) => s.id === id) ?? TICK_SOUNDS.find((s) => s.id === DEFAULT_TICK)!;

/** A rounder, lower knock than the card click: the record being lifted and set down on its edge */
function makePop(rate: number) {
  const n = len(rate, 0.045);
  const rnd = seeded(91);
  const ex = burst(n, rate, rnd, 0, 0.0002, 0.0012);
  return normalise(
    mix(
      [biquad(ex, rate, 'bp', 1150, 6), 1],
      [biquad(ex, rate, 'bp', 2700, 4), 0.3],
      [tone(n, rate, 210, 0.0008, 0.007), 0.45]
    )
  );
}

/** Make the selected candidate's buffers; resolves once it can play */
function build(): Promise<void> {
  const c = ctx;
  if (!c) return Promise.resolve();
  const sound = findSound(selected);
  const toBuffer = (data: Float32Array) => {
    const b = c.createBuffer(1, data.length, c.sampleRate);
    b.getChannelData(0).set(data);
    return b;
  };
  if (!popBuffer) popBuffer = toBuffer(makePop(c.sampleRate));
  if (buffers?.id === sound.id) return Promise.resolve();
  buffers = {
    id: sound.id,
    card: toBuffer(sound.make(c.sampleRate, false)),
    notch: toBuffer(sound.make(c.sampleRate, true)),
    level: sound.level,
  };
  return Promise.resolve();
}

/** Switch the click (sound lab); `remember` keeps it for the crate on this browser */
export function setTickSound(id: string, remember = false): Promise<void> {
  selected = findSound(id).id;
  if (remember) {
    try {
      window.localStorage.setItem(TICK_STORAGE_KEY, selected);
    } catch {
      // private mode: the choice just lasts this visit
    }
  }
  return build();
}

export function unlockTick() {
  if (!ctx) {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    out = ctx.createGain();
    out.connect(ctx.destination);
  }
  void build();
  if (ctx.state === 'suspended') void ctx.resume();
}

/** One detent. `strong` marks the step into a new collection. */
export function playTick(strong = false) {
  if (!ctx || !out || !buffers || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  const gap = now - lastAt;
  if (gap < MIN_GAP) return;
  lastAt = now;
  const src = ctx.createBufferSource();
  src.buffer = strong ? buffers.notch : buffers.card;
  // The faintest pitch drift so a run of clicks does not sound like a machine
  src.playbackRate.value = (0.985 + Math.random() * 0.03);
  const g = ctx.createGain();
  // Quick runs play softer, like a thumb riffling through
  g.gain.value = buffers.level * (strong ? 1 : 0.85) * (gap < 0.09 ? 0.7 : 1);
  src.connect(g).connect(out);
  src.start(now);
}

/** The front card popping up out of the stack after a person's spin comes to rest */
export function playPop() {
  if (!ctx || !out || !popBuffer || !buffers || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  lastAt = now;
  const src = ctx.createBufferSource();
  src.buffer = popBuffer;
  const g = ctx.createGain();
  g.gain.value = buffers.level * 1.1;
  src.connect(g).connect(out);
  src.start(now);
}

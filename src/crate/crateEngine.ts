import type { CrateParams } from './crateLayout';

type Mode = 'idle' | 'drag' | 'wheel' | 'spring';

/** Showcase spring: about 2s from card to card, easing in and out */
const SOFT_STIFFNESS = 8;
/** Showcase rise and sink of the front card (time constants, s) */
const SOFT_RISE = 0.25;
const SOFT_SINK = 0.1;

interface Sample {
  t: number;
  pos: number;
}

export interface CrateFrame {
  pos: number;
  settle: number;
  /** How far the cards' tilt follows the resting curve (1) rather than the skim lean (0) */
  tilt: number;
}

/**
 * Scroll physics for the crate, an endless loop: finger drag, flick inertia, a critically damped
 * spring that lands on a whole card, and a separate `settle` value that rises once the stack rests.
 * Runs its own rAF loop and sleeps when nothing moves, so React never re-renders per frame.
 */
export class CrateEngine {
  pos = 0;
  vel = 0;
  settle = 0;
  tilt = 0;
  private mode: Mode = 'idle';
  private target = 0;
  private restSince = 0;
  private samples: Sample[] = [];
  private dragStartY = 0;
  private dragStartPos = 0;
  private wheelTimer = 0;
  private raf = 0;
  private lastT = 0;
  /** Showcase pacing: a slow, eased spring and a slow rise and fall of the front card */
  private soft = false;

  constructor(
    private count: number,
    private getParams: () => CrateParams,
    /** Pixels per design px, for converting finger travel into cards */
    private getUnit: () => number,
    private onFrame: (frame: CrateFrame) => void
  ) {}

  get isMoving() {
    return this.mode !== 'idle';
  }

  /** Index of the card currently nearest the centre */
  get current() {
    return this.wrapIndex(Math.round(this.pos));
  }

  /** Moving at a gentle showcase pace rather than under a person's hand */
  get isSoft() {
    return this.soft;
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    window.clearTimeout(this.wheelTimer);
  }

  dragStart(y: number, t: number) {
    window.clearTimeout(this.wheelTimer);
    this.soft = false;
    this.mode = 'drag';
    this.dragStartY = y;
    this.dragStartPos = this.pos;
    this.vel = 0;
    this.samples = [{ t, pos: this.pos }];
    this.kick();
  }

  dragMove(y: number, t: number) {
    if (this.mode !== 'drag') return;
    const perCard = this.getParams().dragPerCard * this.getUnit();
    this.pos = this.dragStartPos - (y - this.dragStartY) / perCard;
    this.pushSample(t);
    this.kick();
  }

  dragEnd(t: number) {
    if (this.mode !== 'drag') return;
    this.pushSample(t);
    this.vel = this.sampleVelocity(t);
    this.springTo(this.pos + this.vel * this.getParams().inertia);
  }

  /** Trackpad / mouse wheel. deltaY in CSS px. */
  wheel(deltaY: number, t: number) {
    if (this.mode === 'drag') return;
    if (this.mode !== 'wheel') {
      this.soft = false;
      this.mode = 'wheel';
      this.samples = [{ t, pos: this.pos }];
    }
    const perCard = this.getParams().dragPerCard * this.getUnit();
    this.pos += deltaY / perCard;
    this.pushSample(t);
    this.kick();
    window.clearTimeout(this.wheelTimer);
    this.wheelTimer = window.setTimeout(() => {
      this.vel = this.sampleVelocity(performance.now());
      this.springTo(this.pos + this.vel * 0.08);
    }, 120);
  }

  /**
   * Spring to a card the short way round the loop; `soft` moves it slowly and lets the front
   * card rise and sink gently
   */
  goTo(index: number, soft = false) {
    const delta = this.wrapIndex(Math.round(index) - Math.round(this.pos));
    this.goToRaw(Math.round(this.pos) + (delta > this.count / 2 ? delta - this.count : delta), soft);
  }

  /** Hold the stack at a position set from outside (the category dial), as if under a finger */
  scrub(pos: number) {
    window.clearTimeout(this.wheelTimer);
    this.soft = false;
    this.mode = 'drag';
    this.vel = 0;
    this.pos = pos;
    this.kick();
  }

  /** Spring to an unwrapped position on the endless loop (laps included) */
  goToRaw(pos: number, soft = false) {
    window.clearTimeout(this.wheelTimer);
    this.soft = soft;
    this.springTo(pos);
  }

  /** Seconds the stack has rested on its card, or 0 while moving */
  restedFor(now = performance.now()) {
    return this.mode === 'idle' ? (now - this.restSince) / 1000 : 0;
  }

  /** Put the stack on a card instantly, already risen (used while paging in full screen) */
  jumpTo(index: number) {
    window.clearTimeout(this.wheelTimer);
    this.pos = this.target = this.wrapIndex(index);
    this.vel = 0;
    this.mode = 'idle';
    this.restSince = performance.now() - this.getParams().settleDelay;
    this.settle = 1;
    this.tilt = 1;
    this.onFrame({ pos: this.pos, settle: this.settle, tilt: this.tilt });
  }

  step(delta: number) {
    const base = this.mode === 'spring' ? this.target : Math.round(this.pos);
    this.goToRaw(base + delta);
  }

  kick() {
    if (this.raf) return;
    this.lastT = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private springTo(landing: number) {
    this.target = Math.round(landing);
    this.mode = 'spring';
    this.kick();
  }

  private tick = (now: number) => {
    this.raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - this.lastT) / 1000));
    this.lastT = now;
    const p = this.getParams();

    if (this.mode === 'spring') {
      // Critically damped: lands without bouncing past the record
      const k = this.soft ? SOFT_STIFFNESS : p.stiffness;
      const c = 2 * Math.sqrt(k);
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / steps;
      for (let i = 0; i < steps; i += 1) {
        const a = -k * (this.pos - this.target) - c * this.vel;
        this.vel += a * h;
        this.pos += this.vel * h;
      }
      if (Math.abs(this.pos - this.target) < (this.soft ? 0.004 : 0.0005) && Math.abs(this.vel) < 0.01) {
        this.pos = this.target;
        this.vel = 0;
        this.mode = 'idle';
        this.restSince = now;
        // The loop has no ends: fold the position back into the first lap so it never grows
        const lap = Math.floor(this.pos / this.count) * this.count;
        this.pos -= lap;
        this.target -= lap;
      }
    }

    // The centre card rises only after the stack has been still for a moment, and drops at once
    const delay = this.soft ? 0 : p.settleDelay;
    const resting = this.mode === 'idle' && now - this.restSince >= delay;
    // Showcase: the front card rises as the stack nears a whole card and sinks as it leaves,
    // so rise and travel blend into one wave instead of waiting for the landing
    const goal = this.soft
      ? Math.max(0, 1 - Math.abs(this.pos - Math.round(this.pos)) * 3.2)
      : resting
        ? 1
        : 0;
    const tau = this.soft
      ? goal > this.settle
        ? SOFT_RISE
        : SOFT_SINK
      : (goal > this.settle ? p.settleTime : p.settleTime * 0.5) / 1000;
    this.settle += (goal - this.settle) * (1 - Math.exp(-dt / Math.max(0.001, tau)));
    if (Math.abs(goal - this.settle) < 0.001) this.settle = goal;
    // In the showcase the tilt eases from the resting pose to the skim lean across the whole move,
    // reaching the skim lean just as the passing card turns edge-on (where B flips it over), then
    // eases back: no quick tip at the start, no flip seen face-on, no snap upright at the end
    if (this.soft) {
      const off = Math.abs(this.pos - Math.round(this.pos)); // 0 on a card, 0.5 halfway
      const t = Math.min(1, Math.max(0, off / 0.42));
      this.tilt = 1 - t * t * (3 - 2 * t);
    } else {
      this.tilt = this.settle;
    }

    this.onFrame({ pos: this.pos, settle: this.settle, tilt: this.tilt });

    // Drag and wheel get frames from kick() as input arrives; keep running only for what moves alone
    const settling = this.settle !== goal;
    const waitingForDelay = this.mode === 'idle' && !resting;
    if (this.mode === 'spring' || settling || waitingForDelay) this.kick();
  };

  private wrapIndex(i: number) {
    return ((i % this.count) + this.count) % this.count;
  }

  private pushSample(t: number) {
    this.samples.push({ t, pos: this.pos });
    const cutoff = t - 100;
    while (this.samples.length > 2 && this.samples[0].t < cutoff) this.samples.shift();
  }

  private sampleVelocity(now: number) {
    const recent = this.samples.filter((s) => now - s.t <= 100);
    if (recent.length < 2) return 0;
    const first = recent[0];
    const last = recent[recent.length - 1];
    const span = (last.t - first.t) / 1000;
    if (span <= 0) return 0;
    return (last.pos - first.pos) / span;
  }
}

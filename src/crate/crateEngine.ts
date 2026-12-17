import type { CrateParams } from './crateLayout';

type Mode = 'idle' | 'drag' | 'wheel' | 'spring' | 'drift';

interface Sample {
  t: number;
  pos: number;
}

export interface CrateFrame {
  pos: number;
  settle: number;
}

/**
 * Scroll physics for the crate: finger drag with rubber-banding, flick inertia, a critically damped
 * spring that lands on a whole card, and a separate `settle` value that rises once the stack rests.
 * Runs its own rAF loop and sleeps when nothing moves, so React never re-renders per frame.
 */
export class CrateEngine {
  pos = 0;
  vel = 0;
  settle = 0;
  private mode: Mode = 'idle';
  private target = 0;
  private restSince = 0;
  private samples: Sample[] = [];
  private dragStartY = 0;
  private dragStartPos = 0;
  private wheelTimer = 0;
  private raf = 0;
  private lastT = 0;
  private driftSpeed = 0;
  private driftGoal = 0;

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

  /** Gliding on its own (idle showcase) */
  get isDrifting() {
    return this.mode === 'drift';
  }

  /** At the last card (or past it) */
  get atEnd() {
    return this.pos >= this.count - 1 - 0.001;
  }

  /**
   * Glide forward on its own at `cardsPerSecond`, the centre card staying risen the whole way.
   * Eases in from rest; stops at the last card. Any drag, wheel or goTo takes over.
   */
  drift(cardsPerSecond: number) {
    window.clearTimeout(this.wheelTimer);
    if (this.mode !== 'drift') this.driftSpeed = 0;
    this.driftGoal = cardsPerSecond;
    this.mode = 'drift';
    this.kick();
  }

  /** Leave the glide and land on the nearest card ahead */
  stopDrift() {
    if (this.mode !== 'drift') return;
    this.vel = this.driftSpeed;
    this.springTo(Math.ceil(this.pos - 0.15));
  }

  /** Index of the card currently nearest the centre */
  get current() {
    return this.clampIndex(Math.round(this.pos));
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    window.clearTimeout(this.wheelTimer);
  }

  dragStart(y: number, t: number) {
    window.clearTimeout(this.wheelTimer);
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
    const raw = this.dragStartPos - (y - this.dragStartY) / perCard;
    this.pos = this.rubber(raw);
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
      this.mode = 'wheel';
      this.samples = [{ t, pos: this.pos }];
    }
    const perCard = this.getParams().dragPerCard * this.getUnit();
    this.pos = this.rubber(this.pos + deltaY / perCard);
    this.pushSample(t);
    this.kick();
    window.clearTimeout(this.wheelTimer);
    this.wheelTimer = window.setTimeout(() => {
      this.vel = this.sampleVelocity(performance.now());
      this.springTo(this.pos + this.vel * 0.08);
    }, 120);
  }

  goTo(index: number) {
    window.clearTimeout(this.wheelTimer);
    this.springTo(index);
  }

  /** Put the stack on a card instantly, already risen (used while paging in full screen) */
  jumpTo(index: number) {
    window.clearTimeout(this.wheelTimer);
    this.pos = this.target = this.clampIndex(index);
    this.vel = 0;
    this.mode = 'idle';
    this.restSince = performance.now() - this.getParams().settleDelay;
    this.settle = 1;
    this.onFrame({ pos: this.pos, settle: this.settle });
  }

  step(delta: number) {
    const base = this.mode === 'spring' ? this.target : this.current;
    this.goTo(base + delta);
  }

  kick() {
    if (this.raf) return;
    this.lastT = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private springTo(landing: number) {
    this.target = this.clampIndex(Math.round(landing));
    this.mode = 'spring';
    this.kick();
  }

  private tick = (now: number) => {
    this.raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - this.lastT) / 1000));
    this.lastT = now;
    const p = this.getParams();

    if (this.mode === 'drift') {
      // Ease up to speed over about a second, then glide; stop on the last card
      this.driftSpeed += (this.driftGoal - this.driftSpeed) * (1 - Math.exp(-dt / 0.6));
      this.pos = Math.min(this.count - 1, this.pos + this.driftSpeed * dt);
      if (this.pos >= this.count - 1) {
        this.vel = 0;
        this.target = this.count - 1;
        this.mode = 'idle';
        this.restSince = now - p.settleDelay;
      }
    }

    if (this.mode === 'spring') {
      // Critically damped: lands without bouncing past the record
      const k = p.stiffness;
      const c = 2 * Math.sqrt(k);
      const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / steps;
      for (let i = 0; i < steps; i += 1) {
        const a = -k * (this.pos - this.target) - c * this.vel;
        this.vel += a * h;
        this.pos += this.vel * h;
      }
      if (Math.abs(this.pos - this.target) < 0.0005 && Math.abs(this.vel) < 0.01) {
        this.pos = this.target;
        this.vel = 0;
        this.mode = 'idle';
        this.restSince = now;
      }
    }

    // The centre card rises only after the stack has been still for a moment, and drops at once
    // While drifting the stack stays in its risen, resting look
    const resting = this.mode === 'drift' || (this.mode === 'idle' && now - this.restSince >= p.settleDelay);
    const goal = resting ? 1 : 0;
    const tau = (goal > this.settle ? p.settleTime : p.settleTime * 0.5) / 1000;
    this.settle += (goal - this.settle) * (1 - Math.exp(-dt / Math.max(0.001, tau)));
    if (Math.abs(goal - this.settle) < 0.001) this.settle = goal;

    this.onFrame({ pos: this.pos, settle: this.settle });

    // Drag and wheel get frames from kick() as input arrives; keep running only for what moves alone
    const settling = this.settle !== goal;
    const waitingForDelay = this.mode === 'idle' && !resting;
    if (this.mode === 'spring' || this.mode === 'drift' || settling || waitingForDelay) this.kick();
  };

  private clampIndex(i: number) {
    return Math.min(this.count - 1, Math.max(0, i));
  }

  /** Resist dragging past the first and last card */
  private rubber(raw: number) {
    const max = this.count - 1;
    const band = (over: number) => 0.6 * (1 - 1 / (over * 0.9 + 1));
    if (raw < 0) return -band(-raw);
    if (raw > max) return max + band(raw - max);
    return raw;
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

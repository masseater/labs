import { CRITICAL_DAMPING, FULL, HALVES, NO_AMOUNT, START, STEP, TAU } from "#/consts.ts";
import type { ExValues } from "#/drive-avatar/index.ts";
import { Curves } from "#/num.ts";
import type { Final, Params, Tune } from "#/rig/index.ts";

/** @hime5 utsushimi.face.face */
const FACE = {
  lookDown: 0.05,
  pitch: 25,
  downSpan: 31,
  shutLink: -0.2,
  wideLink: 1.6,
  bounceGain: 0.5,
  bounceRate: 4.6,
  bounceSoft: 0.42,
  bounceFirm: 0.28,
  substep: 0.008,
  tiny: 1e-5,
  upLink: 0.22,
  downLink: 0.1,
  browMax: 1.2,
  micOpen: 0.3,
};

/** @hime5 utsushimi.face.face-input */
export interface FaceInput {
  readonly ex: Readonly<ExValues>;
  readonly tune: Tune;
  readonly micOn: boolean;
  readonly dt: number;
}

const dampingOf = (bounce: number): number => {
  if (bounce <= FULL) {
    return Curves.lerp(FULL, FACE.bounceSoft, bounce);
  }
  return Curves.lerp(FACE.bounceSoft, FACE.bounceFirm, bounce - FULL);
};

export class FaceState {
  readonly #face: Final;
  #eyeRest = FULL;
  #browOn = false;
  #browX = NO_AMOUNT;
  #browV = NO_AMOUNT;

  public constructor(current: Readonly<Params>) {
    this.#face = { ...current, mouthFormBase: NO_AMOUNT };
  }

  public get face(): Readonly<Final> {
    return this.#face;
  }

  public get eyeRest(): number {
    return this.#eyeRest;
  }

  public readonly compute = (current: Readonly<Params>, input: FaceInput): void => {
    Object.assign(this.#face, current);
    this.#eyes(current, input);
    this.#brows(current, input);
    this.#rest(input);
  };

  readonly #eyes = (current: Readonly<Params>, input: FaceInput): void => {
    const face = this.#face;
    const { ex, tune } = input;
    const lookDown =
      FULL -
      FACE.lookDown *
        Curves.clamp(
          ((-current.pitch / FACE.pitch) * tune.downMax) / FACE.downSpan,
          NO_AMOUNT,
          FULL,
        );
    face.eyeR *= ex.eyeMul * ex.eyeMulR * lookDown;
    face.eyeL *= ex.eyeMul * ex.eyeMulL * lookDown;
    this.#eyeRest = ex.eyeMul * lookDown;
    face.eyeSmile = Curves.clamp(face.eyeSmile + ex.eyeSmile, NO_AMOUNT, FULL);
  };

  readonly #brows = (current: Readonly<Params>, input: FaceInput): void => {
    const face = this.#face;
    const { ex } = input;
    const browLink = this.#browLink(current, input);
    face.browY = Curves.clamp(face.browY + ex.browY + browLink, -FACE.browMax, FACE.browMax);
    face.browAngle = Curves.clamp(face.browAngle + ex.browAngle, -FACE.browMax, FACE.browMax);
    face.browShow = Curves.clamp(face.browShow + ex.browShow, NO_AMOUNT, FULL);
  };

  readonly #browLink = (current: Readonly<Params>, input: FaceInput): number => {
    const face = this.#face;
    const open = (current.eyeR + current.eyeL) / HALVES;
    const target =
      FACE.shutLink * Curves.clamp(FULL - open, NO_AMOUNT, FULL) +
      FACE.wideLink * Math.max(open - FULL, NO_AMOUNT);
    const link = this.#bounce(target, input);
    return (
      input.tune.link *
      (FACE.upLink * Math.max(-face.gazeY, NO_AMOUNT) -
        FACE.downLink * Math.max(face.gazeY, NO_AMOUNT) +
        link)
    );
  };

  readonly #bounce = (target: number, input: FaceInput): number => {
    const bounce = input.tune.browBounce;
    if (bounce <= NO_AMOUNT) {
      this.#browOn = false;
      return target;
    }
    const goal = target * (FULL + FACE.bounceGain * Math.min(bounce, FULL));
    this.#begin(goal);
    if (input.dt > FACE.tiny) {
      this.#settle(goal, input.dt, dampingOf(bounce));
    }
    return this.#browX;
  };

  readonly #begin = (goal: number): void => {
    if (this.#browOn) {
      return;
    }
    this.#browOn = true;
    this.#browX = goal;
    this.#browV = NO_AMOUNT;
  };

  readonly #settle = (goal: number, dt: number, damping: number): void => {
    const omega = TAU * FACE.bounceRate;
    const steps = Math.max(FULL, Math.ceil(dt / FACE.substep));
    const step = dt / steps;
    for (let index = START; index < steps; index += STEP) {
      this.#browV +=
        (omega * omega * (goal - this.#browX) - CRITICAL_DAMPING * damping * omega * this.#browV) *
        step;
      this.#browX += this.#browV * step;
    }
  };

  readonly #rest = (input: FaceInput): void => {
    const face = this.#face;
    const { ex } = input;
    face.eyeTilt = Curves.clamp(face.eyeTilt + ex.eyeTilt, -FULL, FULL);
    face.eyeJito = Curves.clamp(face.eyeJito + ex.eyeJito, NO_AMOUNT, FULL);
    face.eyeShut = Curves.clamp(face.eyeShut + ex.eyeShut, NO_AMOUNT, FULL);
    face.irisSize = Curves.clamp(face.irisSize + ex.irisSize, -FULL, FULL);
    face.cheek = Curves.clamp(face.cheek + ex.cheek, NO_AMOUNT, FULL);
    face.browForm = Curves.clamp(face.browForm + ex.browForm, -FACE.browMax, FACE.browMax);
    this.#mouth(input);
  };

  readonly #mouth = (input: FaceInput): void => {
    const face = this.#face;
    const { ex } = input;
    const micScale = Number(input.micOn) * FACE.micOpen + Number(!input.micOn) * FULL;
    face.mouthOpen = Curves.clamp(face.mouthOpen + ex.mouthOpen * micScale, NO_AMOUNT, FULL);
    face.mouthFormBase = face.mouthForm;
    face.mouthForm = Curves.clamp(face.mouthForm + ex.mouthForm, -FACE.browMax, FACE.browMax);
    face.mouthWidth *= ex.mouthWidth;
    face.mouthWave = Curves.clamp(face.mouthWave + ex.mouthWave, NO_AMOUNT, FULL);
    face.mouthTongue = Curves.clamp(face.mouthTongue + ex.mouthTongue, NO_AMOUNT, FULL);
  };
}

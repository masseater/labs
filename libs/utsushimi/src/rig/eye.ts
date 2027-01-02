import { Option, pipe } from "effect";

import { AXIS, FULL, HALVES, NO_AMOUNT, STEP } from "#/consts.ts";
import { Curves } from "#/num.ts";
import { Cells } from "#/vec.ts";
import type { Vec } from "#/vec.ts";

import { Group, GROUP_DEFAULTS } from "./head-space/index.ts";
import type { Head } from "./head-space/index.ts";
import { Jig } from "./jig.ts";
import { EYE_SIDE } from "./key-picture/index.ts";
import type { EyeSide, EyeInput, EyeMap, KeyEye } from "./key-picture/index.ts";
import type { EyeCurve, Layer } from "./load-avatar/index.ts";

/** @hime5 utsushimi.eye.eye */
const EYE = {
  depth: 0.65,
  narrow: 0.55,
  pitchDepth: 0.75,
  shift: 0.154,
  lens: 1.12,
  lensDefault: 78,
  innerCorner: 0.12,
  outerCorner: 0.88,
  minScale: 0.35,
  lashMax: 1.5,
  lashTurn: 0.25,
};

const { read } = Cells;

/** @hime5 utsushimi.eye.eye-state */
export interface EyeState {
  readonly open: number;
  readonly smile: number;
  readonly gazeX: number;
  readonly gazeY: number;
}

/** @hime5 utsushimi.eye.eye-parts */
export interface EyeParts {
  readonly side: EyeSide;
  readonly curve: EyeCurve;
  readonly keyEye: KeyEye;
  readonly lensLayer: Option.Option<Layer>;
}

/** @hime5 utsushimi.eye.lines */
interface Lines {
  readonly left: number;
  readonly count: number;
  readonly upper: Float32Array;
  readonly lower: Float32Array;
  readonly lids: { readonly upper: Float32Array; readonly lower: Float32Array };
}

const linesOf = (curve: EyeCurve): Lines => ({
  left: curve.xa,
  count: curve.upper.length,
  upper: Float32Array.from(curve.upper),
  lower: Float32Array.from(curve.lower),
  lids: {
    upper: new Float32Array(curve.upper.length),
    lower: new Float32Array(curve.upper.length),
  },
});

const groupOf = (head: Head, curve: EyeCurve): Group => {
  const [anchorX, anchorY] = curve.iris;
  const radius = head.faceRadius;
  return new Group(head, {
    ...GROUP_DEFAULTS,
    anchorX,
    anchorY,
    depth: EYE.depth * radius,
    narrow: EYE.narrow,
    pitchDepth: EYE.pitchDepth * radius,
    eyeShift: EYE.shift * radius,
  });
};

const lensOf = (layer: Option.Option<Layer>): readonly [number, number] =>
  pipe(
    layer,
    Option.match({
      onNone: () => [EYE.lensDefault * EYE.lens, EYE.lensDefault * EYE.lens] as const,
      onSome: (found) =>
        [(found.width / HALVES) * EYE.lens, (found.height / HALVES) * EYE.lens] as const,
    }),
  );

export class Eye {
  public readonly side: EyeSide;
  public readonly lens: readonly [number, number];
  public readonly group: Group;
  public readonly jig: Jig;
  public readonly keyEye: KeyEye;
  public readonly map: EyeMap;
  readonly #iris: readonly [number, number];
  readonly #head: Head;
  readonly #lines: Lines;
  readonly #sign: number;
  #state: EyeState = { open: FULL, smile: NO_AMOUNT, gazeX: NO_AMOUNT, gazeY: NO_AMOUNT };

  public constructor(head: Head, parts: EyeParts) {
    this.side = parts.side;
    this.lens = lensOf(parts.lensLayer);
    this.group = groupOf(head, parts.curve);
    this.jig = new Jig(parts.side === EYE_SIDE.left);
    this.keyEye = parts.keyEye;
    this.#iris = parts.curve.iris;
    this.#head = head;
    this.#lines = linesOf(parts.curve);
    this.#sign = Curves.signOf(parts.curve.iris[AXIS.x] - head.centerX);
    this.map = { lashX: this.lashX, apply: this.group.apply };
  }

  public get centerX(): number {
    return this.#iris[AXIS.x];
  }

  public get centerY(): number {
    return this.#iris[AXIS.y];
  }

  public get state(): EyeState {
    return this.#state;
  }

  public readonly update = (input: EyeInput & EyeState): void => {
    this.#state = {
      open: input.open,
      smile: input.smile,
      gazeX: input.gazeX,
      gazeY: input.gazeY,
    };
    this.keyEye.update(input, this.#lines.lids);
    this.group.update();
  };

  public readonly lidDy = (at: Vec): number => {
    const lines = this.#lines;
    const index = Curves.clamp(Math.round(at.x - lines.left), NO_AMOUNT, lines.count - STEP);
    const upper = read(lines.upper, index);
    const lower = read(lines.lower, index);
    const ratio = Curves.clamp((at.y - upper) / Math.max(lower - upper, FULL), NO_AMOUNT, FULL);
    return Curves.lerp(
      read(lines.lids.upper, index) - upper,
      read(lines.lids.lower, index) - lower,
      ratio,
    );
  };

  public readonly lashX = (x: number): number => {
    const far = this.#farOf();
    if (far <= NO_AMOUNT) {
      return x;
    }
    const corner = this.#cornerX();
    const reach = (x - corner) * this.#sign;
    if (reach <= NO_AMOUNT) {
      return x;
    }
    const stretch = Curves.lerp(
      FULL,
      FULL / Math.max(this.group.scaleX, EYE.minScale),
      Math.min(this.#head.tune.lash, EYE.lashMax) * Curves.sstep(NO_AMOUNT, EYE.lashTurn, far),
    );
    return corner + this.#sign * reach * stretch;
  };

  readonly #farOf = (): number => {
    const { tune, pose } = this.#head;
    if (tune.lash === NO_AMOUNT) {
      return NO_AMOUNT;
    }
    return Curves.clamp(this.#sign * pose.sinY, NO_AMOUNT, FULL);
  };

  readonly #cornerX = (): number => {
    const { left, count } = this.#lines;
    if (this.#sign < NO_AMOUNT) {
      return left + EYE.innerCorner * count;
    }
    return left + EYE.outerCorner * count;
  };
}

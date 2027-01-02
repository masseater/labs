import { Option } from "effect";

import { FULL, NO_AMOUNT } from "#/consts.ts";
import { Curves } from "#/num.ts";
import { Vec } from "#/vec.ts";

import { Geometry } from "./geometry.ts";
import type { Head } from "./head.ts";
import type { Surface } from "./surfaces.ts";

/** @hime5 utsushimi.group.parabola */
const PARABOLA = 2;

/** @hime5 utsushimi.group.group-options */
export interface GroupOptions {
  readonly anchorX: number;
  readonly anchorY: number;
  readonly depth: number;
  readonly surface: Option.Option<Surface>;
  readonly narrow: number;
  readonly pitchDepth: number;
  readonly lead: number;
  readonly leadFit: Option.Option<number>;
  readonly asym: number;
  readonly asymWidth: number;
  readonly fit: Option.Option<readonly [number, number]>;
  readonly round: number;
  readonly mouthPitch: number;
  readonly eyeShift: number;
  readonly axis: Option.Option<number>;
  readonly axisRight: Option.Option<number>;
}

/** @hime5 utsushimi.group.group-defaults */
export const GROUP_DEFAULTS = {
  depth: NO_AMOUNT,
  surface: Option.none<Surface>(),
  narrow: NO_AMOUNT,
  pitchDepth: NO_AMOUNT,
  lead: NO_AMOUNT,
  leadFit: Option.none<number>(),
  asym: NO_AMOUNT,
  asymWidth: FULL,
  fit: Option.none<readonly [number, number]>(),
  round: NO_AMOUNT,
  mouthPitch: NO_AMOUNT,
  eyeShift: NO_AMOUNT,
  axis: Option.none<number>(),
  axisRight: Option.none<number>(),
};

/** @hime5 utsushimi.group.limit */
const LIMIT = {
  side: 20,
  minScale: 0.35,
  minMouth: 0.5,
  shear: 0.25,
  asym: 0.7,
  reach: 0.3,
  tiny: 1e-9,
};

const sideOf = (head: Head, anchorX: number): number => {
  if (anchorX < head.centerX - LIMIT.side) {
    return -FULL;
  }
  if (anchorX > head.centerX + LIMIT.side) {
    return FULL;
  }
  return NO_AMOUNT;
};

const pick = <Value>(head: Head, choice: { readonly up: Value; readonly down: Value }): Value => {
  if (head.pose.sinP > NO_AMOUNT) {
    return choice.up;
  }
  return choice.down;
};

const leadOf = (head: Head, options: GroupOptions): number =>
  Option.match(options.leadFit, {
    onNone: () => options.lead,
    onSome: (fit) =>
      Curves.lerp(options.lead, fit, Curves.clamp(head.tune.mouthFit, NO_AMOUNT, FULL)),
  });

const placeByDepth = (head: Head, options: GroupOptions, at: Vec): Vec => {
  const { tune, pose } = head;
  const depth = options.depth * tune.depth;
  Geometry.rotMap(head, at.set(options.anchorX, options.anchorY), depth);
  const lead = depth * leadOf(head, options) * tune.solid * pose.sinY;
  const shift = options.eyeShift * tune.eyeFit * tune.depth * pose.sinY;
  return at.set(
    at.x +
      lead * Number(options.lead !== NO_AMOUNT) +
      shift * Number(options.eyeShift !== NO_AMOUNT && tune.eyeFit > NO_AMOUNT),
    at.y,
  );
};

const fitY = (head: Head, options: GroupOptions, y: number): number =>
  Option.match(options.fit, {
    onNone: () => y,
    onSome: ([up, down]) => {
      if (head.tune.faceFit <= NO_AMOUNT) {
        return y;
      }
      const depth =
        pick(head, { up, down }) *
        head.tune.depth *
        head.pose.cosY *
        pick(head, { up: FULL, down: Geometry.PITCH.down });
      return Curves.lerp(
        y,
        Geometry.pitchY(head, options.anchorY, depth),
        Math.min(head.tune.faceFit, FULL),
      );
    },
  });

const pitchedY = (head: Head, options: GroupOptions, y: number): number => {
  if (options.pitchDepth === NO_AMOUNT) {
    return y;
  }
  const scale = pick(head, { up: FULL, down: Geometry.PITCH.down });
  return Geometry.pitchY(
    head,
    options.anchorY,
    options.pitchDepth * head.tune.depth * head.pose.cosY * scale,
  );
};

const axisOf = (head: Head, options: GroupOptions): number => {
  const left = Option.getOrElse(options.axis, () => options.anchorX);
  if (Option.isSome(options.axisRight) && head.pose.sinY > NO_AMOUNT) {
    return options.axisRight.value;
  }
  return left;
};

export class Group {
  readonly #head: Head;
  readonly #options: GroupOptions;
  readonly #side: number;
  readonly #anchor = new Vec();
  #scaleX = FULL;
  #scaleY = FULL;
  #shear = NO_AMOUNT;
  #asym = NO_AMOUNT;
  #round = NO_AMOUNT;
  #roundWeight = NO_AMOUNT;
  #roundReach = NO_AMOUNT;
  #bend = NO_AMOUNT;
  #axis: number;

  public constructor(head: Head, options: GroupOptions) {
    this.#head = head;
    this.#options = options;
    this.#side = sideOf(head, options.anchorX);
    this.#axis = Option.getOrElse(options.axis, () => options.anchorX);
  }

  public get anchorX(): number {
    return this.#options.anchorX;
  }

  public get anchorY(): number {
    return this.#options.anchorY;
  }

  public get scaleX(): number {
    return this.#scaleX;
  }

  public readonly update = (): void => {
    this.#place();
    this.#scale();
    this.#skew();
  };

  public readonly apply = (at: Vec): void => {
    const head = this.#head;
    const lx = at.x - this.#options.anchorX;
    const ly = at.y - this.#options.anchorY;
    const bend = this.#bendAt(lx);
    at.set(
      this.#anchor.x + this.#scaleX * lx - this.#offsetAt(at.x) + head.pose.tilt * ly,
      this.#anchor.y + this.#shear * lx + this.#scaleY * ly + bend,
    );
    Geometry.headPose(head, at);
  };

  readonly #place = (): void => {
    const head = this.#head;
    const options = this.#options;
    const at = this.#anchor;
    if (Option.isSome(options.surface)) {
      Geometry.surfMap(head, options.surface.value, at.set(options.anchorX, options.anchorY));
    } else {
      placeByDepth(head, options, at);
    }
    at.set(at.x, fitY(head, options, pitchedY(head, options, at.y)));
  };

  readonly #scale = (): void => {
    const { pose, tune } = this.#head;
    const options = this.#options;
    this.#scaleX = Math.max(LIMIT.minScale, pose.cosY - options.narrow * this.#side * pose.sinY);
    this.#scaleY = pose.cosP;
    if (options.mouthPitch !== NO_AMOUNT) {
      const size = Math.max(
        LIMIT.minMouth,
        FULL - tune.mouthDownSize * Math.max(NO_AMOUNT, -pose.sinP),
      );
      this.#scaleX *= size;
      this.#scaleY *= size;
      this.#bend = tune.mouthPitchBend * pose.sinP * options.mouthPitch;
    }
  };

  readonly #skew = (): void => {
    const { pose, tune } = this.#head;
    const options = this.#options;
    this.#shear = LIMIT.shear * pose.sinY * pose.sinP;
    const limit = LIMIT.asym * this.#scaleX;
    this.#asym =
      Curves.clamp(options.asym * tune.solid * pose.sinY, -limit, limit) *
      Number(options.asym !== NO_AMOUNT);
    this.#axis = axisOf(this.#head, options);
    this.#rounding();
  };

  readonly #rounding = (): void => {
    const { pose, tune } = this.#head;
    const options = this.#options;
    this.#roundWeight = NO_AMOUNT;
    this.#round = NO_AMOUNT;
    if (options.round !== NO_AMOUNT) {
      this.#roundWeight = Curves.clamp(tune.mouthFit, NO_AMOUNT, FULL);
    }
    if (this.#roundWeight > NO_AMOUNT) {
      this.#round = (tune.solid * pose.sinY) / (PARABOLA * options.round);
    }
    this.#roundReach = (LIMIT.reach * this.#scaleX) / Math.max(Math.abs(this.#round), LIMIT.tiny);
  };

  readonly #offsetAt = (x: number): number => {
    let offset = NO_AMOUNT;
    if (this.#asym !== NO_AMOUNT) {
      const reach = x - this.#axis;
      offset = (this.#asym * reach * reach) / Math.hypot(reach, this.#options.asymWidth);
    }
    if (this.#roundWeight > NO_AMOUNT) {
      const reach = Math.abs(x - this.#axis);
      const held = Math.min(reach, this.#roundReach);
      offset = Curves.lerp(
        offset,
        this.#round * held * (PARABOLA * reach - held),
        this.#roundWeight,
      );
    }
    return offset;
  };

  readonly #bendAt = (lx: number): number => {
    if (this.#bend === NO_AMOUNT) {
      return NO_AMOUNT;
    }
    const along = lx / this.#options.mouthPitch;
    return this.#bend * along * along;
  };
}

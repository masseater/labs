import { Option } from "effect";

import { FULL, NO_AMOUNT } from "#/consts.ts";
import { Curves } from "#/num.ts";
import { makeHead, SurfaceSet } from "#/rig/index.ts";
import type { AvatarSpec, Hair, Head, Rig, Tune } from "#/rig/index.ts";

import { Posture } from "./posture.ts";

export class Ticker {
  #frame = NO_AMOUNT;
  #idle = true;

  public get frame(): number {
    return this.#frame;
  }

  public get idle(): boolean {
    return this.#idle;
  }

  public readonly tick = (frame: number, idle: boolean): void => {
    this.#frame = frame;
    this.#idle = idle;
  };
}

/** @hime5 utsushimi.rig.rig-setup */
export interface RigSetup {
  readonly spec: AvatarSpec;
  readonly tune: Tune;
  readonly hair: Hair;
}

/** @hime5 utsushimi.rig.built-rig */
export interface BuiltRig {
  readonly posture: Posture;
  readonly head: Head;
  readonly hair: Hair;
  readonly clock: Ticker;
  readonly rig: Rig;
}

const buildRig = (setup: RigSetup): BuiltRig => {
  const { spec, tune } = setup;
  const posture = new Posture();
  const head = makeHead({ spec, tune, pose: posture.pose, body: posture.body });
  const { hair } = setup;
  const clock = new Ticker();
  const rig: Rig = {
    head,
    surfaces: SurfaceSet.make(head, spec),
    hair,
    clock,
    wrap: Curves.clamp(spec.hairWrap ?? NO_AMOUNT, NO_AMOUNT, FULL),
    hasClumps: Option.isSome(Option.fromNullishOr(spec.hairClumps)),
  };
  return { posture, head, hair, clock, rig };
};

/** @hime5 utsushimi.rig.rigging */
export const Rigging = { build: buildRig };

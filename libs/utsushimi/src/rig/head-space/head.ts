import { Number as Numeric, Array as Arr } from "effect";

import { FULL, NO_AMOUNT, STEP } from "#/consts.ts";
import type { AvatarSpec } from "#/rig/load-avatar/index.ts";

import type { Tune } from "./tables.ts";

/** @hime5 utsushimi.head.pose */
export interface Pose {
  sinY: number;
  cosY: number;
  sinP: number;
  cosP: number;
  sinR: number;
  cosR: number;
  offsetX: number;
  offsetY: number;
  down: number;
  tilt: number;
}

/** @hime5 utsushimi.head.body-state */
export interface BodyState {
  breath: number;
  sway: number;
  roll: number;
  act: number;
  shoulder: number;
}

/** @hime5 utsushimi.rig.head.head */
export interface Head {
  readonly centerX: number;
  readonly pivotY: number;
  readonly faceTop: number;
  readonly faceHeight: number;
  readonly faceRadius: number;
  readonly faceRows: readonly number[];
  readonly tiltOrigin: number;
  readonly bodyBottom: number;
  readonly pose: Readonly<Pose>;
  readonly body: Readonly<BodyState>;
  readonly tune: Tune;
}

/** @hime5 utsushimi.head.head */
export const HEAD = {
  pivotY: 820,
  rollX: 1500,
  rollY: 1140,
  bodyX: 1500,
} as const;

export const restPose = (): Pose => ({
  sinY: NO_AMOUNT,
  cosY: FULL,
  sinP: NO_AMOUNT,
  cosP: FULL,
  sinR: NO_AMOUNT,
  cosR: FULL,
  offsetX: NO_AMOUNT,
  offsetY: NO_AMOUNT,
  down: NO_AMOUNT,
  tilt: NO_AMOUNT,
});

export const restBody = (): BodyState => ({
  breath: NO_AMOUNT,
  sway: NO_AMOUNT,
  roll: NO_AMOUNT,
  act: NO_AMOUNT,
  shoulder: NO_AMOUNT,
});

export const makeHead = (parts: {
  readonly spec: AvatarSpec;
  readonly tune: Tune;
  readonly pose: Readonly<Pose>;
  readonly body: Readonly<BodyState>;
}): Head => {
  const { face } = parts.spec.curves;
  return {
    centerX: face.cx,
    pivotY: HEAD.pivotY,
    faceTop: face.y0,
    faceHeight: face.radius.length,
    faceRadius: Arr.match(face.radius, {
      onEmpty: () => Number.NEGATIVE_INFINITY,
      onNonEmpty: Arr.max(Numeric.Order),
    }),
    faceRows: face.radius,
    tiltOrigin: face.y0 + face.radius.length - STEP,
    bodyBottom: parts.spec.yMax,
    pose: parts.pose,
    body: parts.body,
    tune: parts.tune,
  };
};

import { Option, Record as Rec, String as Str, pipe } from "effect";

import { Branch } from "#/branch.ts";
import { HALVES, NO_AMOUNT } from "#/consts.ts";
import { FACE, UNMASKED } from "#/gl/index.ts";
import { EYE_SIDE } from "#/rig/key-picture/index.ts";

import { BodyParts } from "./body-part.ts";
import { EyeParts } from "./eye-part.ts";
import type { Layer } from "./load-avatar/index.ts";
import type { Part, Scene } from "./part.ts";

/** @hime5 utsushimi.diff-part.iris-diff */
const IRIS_DIFF = /ハート|しいたけ|ぐるぐる|闇/u;

/** @hime5 utsushimi.diff-part.bare-diff */
const BARE_DIFF = /汗|涙/u;

/** @hime5 utsushimi.diff-part.side-suffix */
const SIDE_SUFFIX = /[RL]$/u;

const attachedToEye = (scene: Scene, key: string): boolean =>
  pipe(
    Option.fromNullishOr(scene.spec.diffAttach),
    Option.flatMap(Rec.get(key)),
    Option.exists((side) => side === "eye"),
  );

const diffBase = (scene: Scene, layer: Layer, key: string): Part => {
  if (IRIS_DIFF.test(layer.name)) {
    const right = layer.left + layer.width / HALVES < scene.rig.head.centerX;
    return EyeParts.eyePart(scene, layer, Branch.pick(right, EYE_SIDE.right, EYE_SIDE.left));
  }
  if (attachedToEye(scene, key)) {
    return EyeParts.eyeFollowPart(scene, UNMASKED);
  }
  return BodyParts.skinPart(scene.rig, Branch.pick(BARE_DIFF.test(layer.name), UNMASKED, FACE));
};

const diffPart = (scene: Scene, layer: Layer): Part => {
  const key = pipe(layer.name, Str.replace(SIDE_SUFFIX, ""));
  const base = diffBase(scene, layer, key);
  const weight = (): number => scene.diffs.get(key) ?? NO_AMOUNT;
  const blush = key === "赤面";
  return {
    ...base,
    alpha: (): number => {
      if (blush) {
        return base.alpha() * Math.max(weight(), scene.face.cheek);
      }
      return base.alpha() * weight();
    },
    diff: Option.some(key),
  };
};

/** @hime5 utsushimi.diff-part.diff-parts */
export const DiffParts = { diffPart };

import { Option, String as Str } from "effect";

import { FULL } from "#/consts.ts";
import { UNMASKED } from "#/gl/index.ts";
import type { Selector } from "#/gl/index.ts";

import type { Eye } from "./eye.ts";
import type { Rig, Deform } from "./hair-sway/index.ts";
import type { Group, EyeTune, Params, UserTaste } from "./head-space/index.ts";
import { EYE_SIDE } from "./key-picture/index.ts";
import type { EyeSide } from "./key-picture/index.ts";
import type { AvatarSpec, Layer } from "./load-avatar/index.ts";

/** @hime5 utsushimi.part.part */
export interface Part {
  readonly cell: number;
  readonly deform: Deform;
  readonly first: Selector;
  readonly second: Selector;
  readonly alpha: () => number;
  readonly lashFree: boolean;
  readonly diff: Option.Option<string>;
}

const opaque = (): number => FULL;

/** @hime5 utsushimi.part.part-defaults */
export const PART_DEFAULTS = {
  first: UNMASKED,
  second: UNMASKED,
  alpha: opaque,
  lashFree: false,
  diff: Option.none<string>(),
};

/** @hime5 utsushimi.part.final */
export type Final = Params & { mouthFormBase: number };

/** @hime5 utsushimi.part.scene */
export interface Scene {
  readonly rig: Rig;
  readonly spec: AvatarSpec;
  readonly byName: ReadonlyMap<string, Layer>;
  readonly face: Readonly<Final>;
  readonly diffs: ReadonlyMap<string, number>;
  readonly eyes: Readonly<Record<EyeSide, Eye>>;
  readonly brows: Readonly<Record<EyeSide, Group>>;
  readonly nose: Group;
  readonly eyeTune: EyeTune;
  readonly user: UserTaste;
}

export const sideOfName = (name: string): EyeSide => {
  if (Str.endsWith(EYE_SIDE.right)(name)) {
    return EYE_SIDE.right;
  }
  return EYE_SIDE.left;
};

import { FULL, NO_AMOUNT } from "#/consts.ts";
import type { VowelShape } from "#/rig/load-avatar/index.ts";

import type { ShapeMod } from "./mouth-shape.ts";

export const shapeModOf = (shape: VowelShape): ShapeMod => ({
  open: shape.open ?? FULL,
  width: shape.width ?? FULL,
  offset: shape.offset ?? NO_AMOUNT,
});

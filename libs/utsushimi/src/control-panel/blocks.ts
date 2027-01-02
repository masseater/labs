import { Effect } from "effect";

import type { PanelParts } from "#/control-panel/parts.ts";

import { Preferences } from "./adjust/index.ts";
import type { BlockSetup } from "./block-setup.ts";
import { Chrome, Export, Expressions, Modes, Obs, Placement } from "./controls/index.ts";
import { Mic } from "./mic.ts";

const build = Effect.fn(function* build(
  parts: PanelParts,
  setup: BlockSetup,
): Effect.fn.Return<void> {
  const { root } = setup.view;
  yield* Preferences.build(parts, setup);
  yield* Export.wire(parts, setup.sections);
  yield* Expressions.wire(parts, root);
  yield* Chrome.wire(parts, root);
  yield* Modes.wire(parts, setup.view);
  yield* Mic.wire(parts, setup.view);
  yield* Obs.wire(parts, root);
  yield* Placement.wire(parts, root);
});

/** @hime5 utsushimi.blocks.blocks */
export const Blocks = { build };

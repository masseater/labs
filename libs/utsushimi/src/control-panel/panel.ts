import { Effect } from "effect";
import type { HttpClient } from "effect/http";

import type { PanelParts } from "#/control-panel/parts.ts";
import { Resets } from "#/control-panel/resets.ts";
import { Tunings } from "#/keep-settings/index.ts";

import { Blocks } from "./blocks.ts";
import { KnobBoard } from "./knobs/index.ts";
import { Manuals } from "./manual.ts";
import { Shell } from "./shell.ts";
import { Starts } from "./starts.ts";

/** @hime5 utsushimi.panel.panel-handle */
export interface PanelHandle {
  readonly tick: () => void;
}

/** @internal */
export const mount = Effect.fn(function* mount(
  parts: PanelParts,
): Effect.fn.Return<PanelHandle, never, HttpClient.HttpClient> {
  const view = yield* Shell.insert(parts);
  const sections = Shell.sectionsOf(parts, view.root);
  const manual = yield* Manuals.make(parts, view.root);
  const tools = {
    manual,
    board: new KnobBoard(parts.tuning.tune, () => {
      Tunings.saveTune(parts.keys, parts.tuning.tune);
    }),
    resets: new Resets(),
  };
  yield* Blocks.build(parts, { view, sections, tools });
  yield* Starts.begin(parts, view);
  return { tick: manual.sync };
});

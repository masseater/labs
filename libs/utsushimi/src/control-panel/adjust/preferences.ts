import { Effect } from "effect";

import type { BlockSetup } from "#/control-panel/block-setup.ts";
import { Dom } from "#/control-panel/dom/index.ts";
import type { PanelParts } from "#/control-panel/parts.ts";

import { Author } from "./author.ts";
import { Feelings } from "./feel.ts";
import { Limits } from "./limits.ts";
import { Lip } from "./lip.ts";
import { RigSections } from "./rig-sections.ts";
import { Vowels } from "./vowels.ts";

const resetAll = Effect.fn(function* resetAll(setup: BlockSetup): Effect.fn.Return<void> {
  const reset = yield* Dom.el("button", {
    id: "prefreset",
    className: "wide",
    text: "好みを全部もとに戻す",
    title:
      "動きの好み・向きの上限・マイクの口パク・母音の口の大きさを、このキャラの初期値に戻します（覚えた声は、消しません）",
    style: "margin-top:14px",
  });
  reset.addEventListener("click", setup.tools.resets.runAll);
  Dom.find(setup.view.root, "#p_reset", HTMLElement).append(reset);
});

const build = Effect.fn(function* build(
  parts: PanelParts,
  setup: BlockSetup,
): Effect.fn.Return<void> {
  const { root } = setup.view;
  const { resets } = setup.tools;
  yield* Feelings.wire(parts, { root, resets });
  yield* Limits.wire(parts, { root, tools: setup.tools });
  yield* Author.wire(parts, { root, board: setup.tools.board });
  yield* RigSections.wire(parts, setup.sections);
  yield* Vowels.wire(parts, { root, resets });
  yield* Lip.wire(parts, { view: setup.view, resets });
  yield* resetAll(setup);
});

/** @hime5 utsushimi.preferences.preferences */
export const Preferences = { build };

import { Effect, Array as Arr, Option } from "effect";

import { Dom } from "#/control-panel/dom/index.ts";
import { Boards } from "#/control-panel/knobs/index.ts";
import type { KnobBoard } from "#/control-panel/knobs/index.ts";
import type { PanelParts } from "#/control-panel/parts.ts";
import type { TuneKey } from "#/keep-settings/index.ts";

import { LIMIT_KEYS } from "./limit-keys.ts";
import { TuneSpecs } from "./tune-specs.ts";

const wireHair = (parts: PanelParts, root: ParentNode): Effect.Effect<void> =>
  Effect.sync(() => {
    const box = Dom.find(root, "#hair", HTMLInputElement);
    box.checked = parts.showHair.on;
    box.addEventListener("change", () => {
      parts.showHair.set(box.checked);
    });
  });

const wireTune = Effect.fn(function* wireTune(
  root: ParentNode,
  board: KnobBoard<TuneKey>,
): Effect.fn.Return<void> {
  const holder = Dom.find(root, "#tune", HTMLElement);
  yield* Boards.build(
    board,
    holder,
    TuneSpecs.specs(Arr.difference(TuneSpecs.keys, LIMIT_KEYS), Option.none()),
  );
  const reset = yield* Dom.el("button", {
    text: "顔の動き・髪の揺れを初期値に戻す（向きの上限も）",
    style: "margin-top:6px",
  });
  reset.addEventListener("click", () => {
    board.reset(TuneSpecs.keys);
  });
  holder.append(reset);
});

const wire = Effect.fn(function* wire(
  parts: PanelParts,
  at: {
    readonly root: ParentNode;
    readonly board: KnobBoard<TuneKey>;
  },
): Effect.fn.Return<void> {
  yield* wireHair(parts, at.root);
  yield* wireTune(at.root, at.board);
});

/** @hime5 utsushimi.author.author */
export const Author = { wire };

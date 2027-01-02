import { Effect, Array as Arr, pipe } from "effect";

import { Dom } from "#/control-panel/dom/index.ts";
import { Boards, KnobBoard, Sliders } from "#/control-panel/knobs/index.ts";
import type { SliderSpec } from "#/control-panel/knobs/index.ts";
import type { PanelParts } from "#/control-panel/parts.ts";
import { VOWEL_KANA } from "#/control-panel/vowel-kana.ts";
import { Tunings } from "#/keep-settings/index.ts";
import { SHAPE_TABLE } from "#/rig/index.ts";
import type { ShapeKnob } from "#/rig/index.ts";
import type { Vowel } from "#/vowels.ts";

/** @hime5 utsushimi.vowel-group.shape-labels */
const SHAPE_LABELS: Readonly<Record<ShapeKnob, string>> = {
  open: "開き（倍率）",
  width: "幅（倍率）",
  offset: "上下の位置",
};

/** @hime5 utsushimi.vowel-group.shape-keys */
const SHAPE_KEYS: readonly ShapeKnob[] = ["open", "width", "offset"];

/** @hime5 utsushimi.vowel-group.vowel-group */
export interface VowelGroup {
  readonly element: HTMLElement;
  readonly reset: () => void;
}

const shapeSpec = (key: ShapeKnob): SliderSpec => {
  const spec = { label: SHAPE_LABELS[key], ...SHAPE_TABLE[key] };
  if (key === "offset") {
    return spec;
  }
  return { ...spec, format: Sliders.percent };
};

const vowelGroup = Effect.fn(function* vowelGroup(
  parts: PanelParts,
  vowel: Vowel,
  box: HTMLElement,
): Effect.fn.Return<VowelGroup> {
  const element = yield* Dom.el("div", { style: "display:none" });
  box.append(element);
  const board = new KnobBoard(parts.tuning.shapes[vowel], () => {
    Tunings.saveShapes(parts.keys, parts.tuning.shapes);
  });
  yield* Boards.build(
    board,
    element,
    pipe(
      SHAPE_KEYS,
      Arr.map((key) => [key, shapeSpec(key)] as const),
    ),
  );
  const again = yield* Dom.el("button", {
    text: `「${VOWEL_KANA[vowel]}」を初期値に戻す`,
    style: "margin-top:4px",
  });
  again.addEventListener("click", () => {
    board.reset(SHAPE_KEYS);
  });
  element.append(again);
  return {
    element,
    reset: (): void => {
      board.reset(SHAPE_KEYS);
    },
  };
});

/** @hime5 utsushimi.vowel-group.vowel-groups */
export const VowelGroups = { make: vowelGroup };

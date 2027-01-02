import { Effect, Array as Arr, Record as Rec, pipe } from "effect";

import { Dom } from "#/control-panel/dom/index.ts";
import { Boards, KnobBoard } from "#/control-panel/knobs/index.ts";
import type { PanelParts } from "#/control-panel/parts.ts";
import { SectionParts } from "#/control-panel/sections.ts";
import type { SectionState } from "#/control-panel/sections.ts";
import type { EyeKey } from "#/keep-settings/index.ts";
import { Tunings } from "#/keep-settings/index.ts";
import { EYE_TUNE_TABLE, PHYS_TABLE } from "#/rig/index.ts";
import type { Phys, PhysKnob } from "#/rig/index.ts";
import { SEQUENTIAL } from "#/sequential.ts";

/** @hime5 utsushimi.rig-sections.eye-labels */
const EYE_LABELS: Readonly<Record<EyeKey, string>> = {
  puru: "瞳のぷるん",
  lens: "瞳の中のふくらみ",
  shimmer: "瞳のうるみ",
  gazeBounce: "視線のはずみ",
};

/** @hime5 utsushimi.rig-sections.phys-labels */
const PHYS_LABELS = {
  gain: "大きさ",
  stiffness: "速さ",
  damping: "止まりやすさ",
} as const;

/** @hime5 utsushimi.rig-sections.phys-keys */
const PHYS_KEYS = ["gain", "stiffness", "damping"] as const satisfies readonly PhysKnob[];

/** @hime5 utsushimi.rig-sections.eye-keys */
const EYE_KEYS = Rec.keys(EYE_TUNE_TABLE);

const physRows = Effect.fn(function* physRows(
  parts: PanelParts,
  root: HTMLElement,
  phys: Phys,
): Effect.fn.Return<() => void> {
  yield* Dom.add(root, [
    Dom.el("div", {
      text: phys.spec.label ?? phys.spec.id,
      style: "margin-top:6px;color:#cfd3e0",
    }),
  ]);
  const board = new KnobBoard(phys.tuning, () => {
    Tunings.savePhys(parts.keys, parts.physics);
  });
  yield* Boards.build(
    board,
    root,
    pipe(
      PHYS_KEYS,
      Arr.map((key) => [key, { label: PHYS_LABELS[key], ...PHYS_TABLE[key] }] as const),
    ),
  );
  return () => {
    board.reset(PHYS_KEYS);
  };
});

const physicsSection = Effect.fn(function* physicsSection(
  parts: PanelParts,
  sections: SectionState,
): Effect.fn.Return<void> {
  if (!Arr.isReadonlyArrayNonEmpty(parts.physics)) {
    return;
  }
  const root = yield* SectionParts.add(sections, {
    name: "physics",
    title: `揺れ物（${parts.physics.length} 個）`,
  });
  const resets = yield* Effect.forEach(
    parts.physics,
    (phys) => physRows(parts, root, phys),
    SEQUENTIAL,
  );
  const reset = yield* Dom.el("button", { text: "揺れ物を初期値に戻す", style: "margin-top:6px" });
  reset.addEventListener("click", () => {
    for (const each of resets) {
      each();
    }
  });
  root.append(reset);
});

const eyeHead = Effect.fn(function* eyeHead(
  parts: PanelParts,
  root: HTMLElement,
): Effect.fn.Return<void> {
  yield* Dom.add(root, [
    Dom.el("div", {
      text: "まばたきのあと、瞳がぷるんと揺れます。「まばたきさせる」を押すと、すぐに見られます。0 にすると、その動きは無くなります。",
      style: "color:#9aa0b0;margin-bottom:6px",
    }),
  ]);
  const blink = yield* Dom.el("button", {
    id: "blinkNow",
    text: "まばたきさせる",
    style: "margin-bottom:6px",
  });
  blink.addEventListener("click", parts.director.blinkNow);
  root.append(blink);
});

const eyeSection = Effect.fn(function* eyeSection(
  parts: PanelParts,
  sections: SectionState,
): Effect.fn.Return<void> {
  const { eyeTune } = parts.tuning;
  const root = yield* SectionParts.add(sections, {
    name: "eye",
    title: "瞳の動き（ぷるん・うるみ）",
  });
  yield* eyeHead(parts, root);
  const board = new KnobBoard(eyeTune, () => {
    Tunings.saveEye(parts.keys, eyeTune);
  });
  yield* Boards.build(
    board,
    root,
    pipe(
      EYE_KEYS,
      Arr.map((key) => [key, { label: EYE_LABELS[key], ...EYE_TUNE_TABLE[key] }] as const),
    ),
  );
  const reset = yield* Dom.el("button", {
    text: "瞳の動きを初期値に戻す",
    style: "margin-top:6px",
  });
  reset.addEventListener("click", () => {
    board.reset(EYE_KEYS);
  });
  root.append(reset);
});

const wire = Effect.fn(function* wire(
  parts: PanelParts,
  sections: SectionState,
): Effect.fn.Return<void> {
  yield* physicsSection(parts, sections);
  yield* eyeSection(parts, sections);
});

/** @hime5 utsushimi.rig-sections.rig-sections */
export const RigSections = { wire };

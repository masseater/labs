import { Effect, Array as Arr, Record as Rec, pipe } from "effect";

import { Dom } from "#/control-panel/dom/index.ts";
import { Boards, KnobBoard, Sliders } from "#/control-panel/knobs/index.ts";
import type { PanelParts } from "#/control-panel/parts.ts";
import type { Resets } from "#/control-panel/resets.ts";
import { Tunings } from "#/keep-settings/index.ts";
import type { UserKey } from "#/keep-settings/index.ts";
import { USER_TABLE } from "#/rig/index.ts";

import { TASTE_STEP } from "./taste-step.ts";
import { Tastes } from "./tastes.ts";

/** @hime5 utsushimi.feel.user-labels */
const USER_LABELS: Readonly<Record<UserKey, string>> = {
  sway: "髪と飾りの揺れ",
  body: "体の動き（呼吸・ゆれ）",
  puru: "瞳のぷるん",
};

/** @hime5 utsushimi.feel.taste */
type Taste = Readonly<Record<UserKey, number>>;

/** @hime5 utsushimi.feel.presets */
const PRESETS: readonly (readonly [string, Taste])[] = [
  ["おちついた", { sway: 0.5, body: 0.6, puru: 0.6 }],
  ["ふつう", { sway: 1, body: 1, puru: 1 }],
  ["元気", { sway: 1.5, body: 1.4, puru: 1.4 }],
];

/** @hime5 utsushimi.feel.plain */
const PLAIN: Taste = { sway: 1, body: 1, puru: 1 };

/** @hime5 utsushimi.feel.near */
const NEAR = 0.005;

/** @hime5 utsushimi.feel.user-keys */
const USER_KEYS = Rec.keys(USER_TABLE);

/** @hime5 utsushimi.feel.specs */
const SPECS = pipe(
  USER_KEYS,
  Arr.map(
    (key) =>
      [
        key,
        {
          label: USER_LABELS[key],
          ...USER_TABLE[key],
          step: TASTE_STEP,
          format: Sliders.percent,
        },
      ] as const,
  ),
);

class Feel {
  readonly #parts: PanelParts;
  readonly #row: HTMLElement;
  readonly #board: KnobBoard<UserKey>;

  public constructor(parts: PanelParts, row: HTMLElement) {
    this.#parts = parts;
    this.#row = row;
    this.#board = new KnobBoard(parts.tuning.user, this.#changed);
  }

  public get board(): KnobBoard<UserKey> {
    return this.#board;
  }

  public readonly choose = (taste: Taste): void => {
    this.#board.resetTo(USER_KEYS, (key) => taste[key]);
  };

  public readonly mark = (): void => {
    const { values } = this.#parts.tuning.user;
    for (const [index, [, taste]] of PRESETS.entries()) {
      const near = pipe(
        USER_KEYS,
        Arr.every((key) => Math.abs(values[key] - taste[key]) < NEAR),
      );
      for (const button of Dom.all(this.#row, `button[data-i="${index}"]`, HTMLElement)) {
        button.classList.toggle("on", near);
      }
    }
  };

  readonly #changed = (): void => {
    Tunings.saveUser(this.#parts.keys, {
      user: this.#parts.tuning.user,
      list: this.#parts.physics,
    });
    this.mark();
  };
}

const presetButton = Effect.fn(function* presetButton(
  feel: Feel,
  parts: PanelParts,
  at: { readonly index: number; readonly name: string; readonly taste: Taste },
): Effect.fn.Return<HTMLElement> {
  const button = yield* Dom.el("button", { text: at.name });
  button.dataset["i"] = String(at.index);
  button.addEventListener("click", () => {
    feel.choose(at.taste);
    parts.director.preview();
  });
  return button;
});

const lookButton = Effect.fn(function* lookButton(
  parts: PanelParts,
): Effect.fn.Return<HTMLElement> {
  const look = yield* Dom.el("button", {
    id: "feelpreview",
    className: "ghost",
    text: "▶ ためしに動かす",
    title: "顔を左右に振って、うなずきます（揺れ方の違いを見るため。動かし方が「マウス」のとき）",
  });
  look.addEventListener("click", parts.director.preview);
  return look;
});

const feelOf = Effect.fn(function* feelOf(
  parts: PanelParts,
  root: HTMLElement,
): Effect.fn.Return<Feel> {
  const row = yield* Dom.el("div", { className: "row", id: "presets", style: "margin-bottom:6px" });
  root.append(row);
  const feel = new Feel(parts, row);
  for (const [index, [name, taste]] of PRESETS.entries()) {
    yield* Dom.add(row, [presetButton(feel, parts, { index, name, taste })]);
  }
  yield* Dom.add(row, [lookButton(parts)]);
  for (const handle of yield* Boards.build(feel.board, root, SPECS)) {
    handle.input.addEventListener("change", parts.director.preview);
  }
  return feel;
});

const wire = Effect.fn(function* wire(
  parts: PanelParts,
  at: {
    readonly root: ParentNode;
    readonly resets: Resets;
  },
): Effect.fn.Return<void> {
  const holder = Dom.find(at.root, "#p_feel", HTMLElement);
  yield* Dom.add(holder, [Dom.el("h3", { text: "動きの好み" })]);
  const feel = yield* feelOf(parts, holder);
  yield* Dom.add(holder, [
    Dom.el("div", {
      className: "hint",
      text: "100% が、このキャラの初期の動きです。値を変えると、ためしに顔を振って見せます（揺れ方の違いは、動いたときに見えます）。",
    }),
  ]);
  feel.mark();
  at.resets.add(() => {
    feel.choose(PLAIN);
  });
  yield* Tastes.wire(parts, { root: holder, resets: at.resets });
});

/** @hime5 utsushimi.feel.feelings */
export const Feelings = { wire };

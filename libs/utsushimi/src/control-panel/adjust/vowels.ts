import { Effect, Option, Record as Rec, pipe } from "effect";

import { Branch } from "#/branch.ts";
import { Dom } from "#/control-panel/dom/index.ts";
import type { PanelParts } from "#/control-panel/parts.ts";
import type { Resets } from "#/control-panel/resets.ts";
import { VOWEL_KANA } from "#/control-panel/vowel-kana.ts";
import { VOWELS } from "#/vowels.ts";
import type { Vowel } from "#/vowels.ts";

import { VowelGroups } from "./vowel-group.ts";
import type { VowelGroup } from "./vowel-group.ts";

/** @hime5 utsushimi.control-panel.vowels.vector-style */
const VECTOR_STYLE = 2;

/** @hime5 utsushimi.vowels.place */
interface Place {
  readonly row: HTMLElement;
  readonly box: HTMLElement;
}

const hasVectorStyle = (parts: PanelParts): boolean =>
  pipe(
    Option.fromNullishOr(parts.spec.mouthVector),
    Option.flatMap(Rec.get("style")),
    Option.exists((found) => found === VECTOR_STYLE),
  );

const vowelHead = Effect.fn(function* vowelHead(holder: HTMLElement): Effect.fn.Return<Place> {
  yield* Dom.add(holder, [Dom.el("h3", { text: "母音の口の大きさ" })]);
  yield* Dom.add(holder, [
    Dom.el("div", {
      className: "hint",
      style: "margin:0 0 6px",
      text: "母音を押すと、その口の形で止まります。下のスライダーで、声を出したときの、いちばん大きく開いた形を決めてください。もう一度押すと、止めるのをやめます。",
    }),
  ]);
  const row = yield* Dom.el("div", { className: "row", id: "vowelrow" });
  const box = yield* Dom.el("div", { style: "margin-top:6px" });
  holder.append(row, box);
  return { row, box };
});

class VowelPicker {
  readonly #parts: PanelParts;
  readonly #buttons = new Map<Vowel, HTMLButtonElement>();
  readonly #groups = new Map<Vowel, VowelGroup>();
  #editing = Option.none<Vowel>();

  public constructor(parts: PanelParts) {
    this.#parts = parts;
  }

  public get groups(): readonly VowelGroup[] {
    return [...this.#groups.values()];
  }

  public readonly hold = (
    vowel: Vowel,
    at: { readonly button: HTMLButtonElement; readonly group: VowelGroup },
  ): void => {
    this.#buttons.set(vowel, at.button);
    this.#groups.set(vowel, at.group);
  };

  public readonly pick = (vowel: Vowel): void => {
    const editing = Option.filter(
      Option.some(vowel),
      (found) => !Option.contains(this.#editing, found),
    );
    this.#editing = editing;
    this.#parts.director.inputs.voicing.hold(editing);
    if (Option.isNone(editing) && !this.#parts.senses.micOn) {
      this.#parts.director.inputs.rest();
    }
    for (const each of VOWELS) {
      this.#mark(each, Option.contains(editing, each));
    }
  };

  readonly #mark = (vowel: Vowel, on: boolean): void => {
    for (const button of Option.toArray(Option.fromNullishOr(this.#buttons.get(vowel)))) {
      button.classList.toggle("on", on);
    }
    for (const group of Option.toArray(Option.fromNullishOr(this.#groups.get(vowel)))) {
      group.element.style.display = Branch.pick(on, "", "none");
    }
  };
}

const pickerOf = Effect.fn(function* pickerOf(
  parts: PanelParts,
  place: Place,
): Effect.fn.Return<VowelPicker> {
  const picker = new VowelPicker(parts);
  for (const vowel of VOWELS) {
    const button = yield* Dom.el("button", { text: VOWEL_KANA[vowel] });
    button.addEventListener("click", () => {
      picker.pick(vowel);
    });
    place.row.append(button);
    const group = yield* VowelGroups.make(parts, vowel, place.box);
    picker.hold(vowel, { button, group });
  }
  return picker;
});

const wire = Effect.fn(function* wire(
  parts: PanelParts,
  at: {
    readonly root: ParentNode;
    readonly resets: Resets;
  },
): Effect.fn.Return<void> {
  const holder = Dom.find(at.root, "#vowels", HTMLElement);
  if (!hasVectorStyle(parts)) {
    holder.style.display = "none";
    return;
  }
  const head = yield* vowelHead(holder);
  const picker = yield* pickerOf(parts, head);
  at.resets.add(() => {
    for (const group of picker.groups) {
      group.reset();
    }
  });
  for (const vowel of Option.toArray(parts.query.vowel)) {
    picker.pick(vowel);
  }
});

/** @hime5 utsushimi.control-panel.vowels.vowels */
export const Vowels = { wire };

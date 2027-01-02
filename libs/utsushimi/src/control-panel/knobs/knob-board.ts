import { Effect, Option } from "effect";

import { Dom } from "#/control-panel/dom/index.ts";
import type { Knobs } from "#/knobs.ts";

import { Sliders } from "./sliders.ts";
import type { Slider, SliderBind, SliderSpec } from "./sliders.ts";

export type KnobSpecs<Key extends string> = readonly (readonly [Key, SliderSpec])[];

export class KnobBoard<Key extends string> {
  readonly #knobs: Knobs<Key>;
  readonly #save: () => void;
  readonly #handles = new Map<Key, Slider>();

  public constructor(knobs: Knobs<Key>, save: () => void) {
    this.#knobs = knobs;
    this.#save = save;
  }

  public readonly bindOf = (key: Key): SliderBind => ({
    value: this.#knobs.read(key),
    change: (value): void => {
      this.#knobs.set(key, value);
      this.#save();
    },
  });

  public readonly hold = (key: Key, handle: Slider): void => {
    this.#handles.set(key, handle);
  };

  public readonly resetTo = (keys: readonly Key[], valueOf: (key: Key) => number): void => {
    for (const key of keys) {
      this.#knobs.set(key, valueOf(key));
      for (const handle of Option.toArray(Option.fromNullishOr(this.#handles.get(key)))) {
        handle.put(valueOf(key));
      }
    }
    this.#save();
  };

  public readonly reset = (keys: readonly Key[]): void => {
    this.resetTo(keys, this.#knobs.base);
  };
}

const build = Effect.fn(function* build<Key extends string>(
  board: KnobBoard<Key>,
  root: HTMLElement,
  specs: KnobSpecs<Key>,
): Effect.fn.Return<readonly Slider[]> {
  return yield* Dom.each(
    specs,
    Effect.fnUntraced(function* row([key, spec]) {
      const handle = yield* Sliders.slider(root, spec, board.bindOf(key));
      board.hold(key, handle);
      return handle;
    }),
  );
});

/** @hime5 utsushimi.knob-board.boards */
export const Boards = { build };

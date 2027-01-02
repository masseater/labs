import { Array as Arr, Option, pipe } from "effect";

import { FULL, NO_AMOUNT, STEP } from "#/consts.ts";
import { Curves } from "#/num.ts";

import STROKES from "./blink-strokes.json" with { type: "json" };

/** @hime5 utsushimi.blink.draw */
export type Draw = () => number;

/** @hime5 utsushimi.blink.stroke */
interface Stroke {
  readonly close: number;
  readonly hold: number;
  readonly open: number;
  readonly gap: number;
}

/** @hime5 utsushimi.blink.blink */
const BLINK = {
  first: 1200,
  double: 0.18,
  long: 0.27,
  anticipate: 18,
  pop: 95,
  swell: 0.05,
  overshoot: 1.04,
  popAmount: 0.04,
  cube: 3,
  soon: 0.2,
};

/** @hime5 utsushimi.blink.range */
interface Range {
  readonly low: number;
  readonly high: number;
}

/** @hime5 utsushimi.blink.stroke-ranges */
interface StrokeRanges {
  readonly close: Range;
  readonly hold: Range;
  readonly open: Range;
  readonly gap?: Range;
}

const between = (draw: Draw, range: Range): number => range.low + draw() * (range.high - range.low);

const strokeOf =
  (draw: Draw) =>
  (ranges: StrokeRanges): Stroke => ({
    close: between(draw, ranges.close),
    hold: between(draw, ranges.hold),
    open: between(draw, ranges.open),
    gap: Option.match(Option.fromNullishOr(ranges.gap), {
      onNone: () => NO_AMOUNT,
      onSome: (gap) => between(draw, gap),
    }),
  });

const patternOf = (roll: number): readonly StrokeRanges[] => {
  if (roll < BLINK.double) {
    return STROKES.double;
  }
  if (roll < BLINK.long) {
    return STROKES.long;
  }
  return STROKES.plain;
};

const strokesOf = (draw: Draw): readonly Stroke[] =>
  pipe(patternOf(draw()), Arr.map(strokeOf(draw)));

const closing = (stroke: Stroke, elapsed: number): number => {
  if (elapsed < BLINK.anticipate) {
    return FULL + BLINK.swell * Math.sin((Math.PI * elapsed) / BLINK.anticipate);
  }
  const ratio = (elapsed - BLINK.anticipate) / Math.max(FULL, stroke.close - BLINK.anticipate);
  return FULL - ratio * ratio * ratio;
};

const opening = (stroke: Stroke, elapsed: number): number =>
  (FULL - (FULL - elapsed / stroke.open) ** BLINK.cube) * BLINK.overshoot;

const popping = (elapsed: number): number =>
  FULL +
  BLINK.popAmount * (FULL - Curves.smoother(Curves.clamp(elapsed / BLINK.pop, NO_AMOUNT, FULL)));

const reopening = (stroke: Stroke, opened: number, last: boolean): Option.Option<number> => {
  if (opened < stroke.open) {
    return Option.some(opening(stroke, opened));
  }
  const tail = opened - stroke.open;
  if (tail < Number(last) * BLINK.pop + Number(!last) * stroke.gap) {
    return Option.some(popping(tail));
  }
  return Option.none();
};

const openness = (stroke: Stroke, elapsed: number, last: boolean): Option.Option<number> => {
  if (elapsed < stroke.close) {
    return Option.some(closing(stroke, elapsed));
  }
  const held = elapsed - stroke.close;
  if (held < stroke.hold) {
    return Option.some(NO_AMOUNT);
  }
  return reopening(stroke, held - stroke.hold, last);
};

export class Blink {
  readonly #draw: Draw;
  #next = BLINK.first;
  #strokes = Option.none<readonly Stroke[]>();
  #index = NO_AMOUNT;
  #start = NO_AMOUNT;

  public constructor(draw: Draw) {
    this.#draw = draw;
  }

  public get running(): boolean {
    return Option.isSome(this.#strokes);
  }

  public readonly schedule = (at: number): void => {
    this.#next = at;
  };

  public readonly openAt = (time: number): number => {
    if (Option.isNone(this.#strokes)) {
      if (time < this.#next) {
        return FULL;
      }
      this.#begin(time);
    }
    return this.#follow(
      time,
      Option.getOrElse(this.#strokes, () => []),
    );
  };

  readonly #begin = (time: number): void => {
    this.#strokes = Option.some(strokesOf(this.#draw));
    this.#index = NO_AMOUNT;
    this.#start = time;
  };

  readonly #follow = (time: number, strokes: readonly Stroke[]): number => {
    const last = this.#index === strokes.length - STEP;
    const stroke = pipe(
      Arr.get(strokes, this.#index),
      Option.getOrElse((): Stroke => ({
        close: NO_AMOUNT,
        hold: NO_AMOUNT,
        open: FULL,
        gap: NO_AMOUNT,
      })),
    );
    const open = openness(stroke, time - this.#start, last);
    if (Option.isSome(open)) {
      return open.value;
    }
    this.#advance(time, last);
    return FULL;
  };

  readonly #advance = (time: number, last: boolean): void => {
    if (last) {
      this.#strokes = Option.none();
      this.#next = time + this.#pause();
      return;
    }
    this.#index += STEP;
    this.#start = time;
  };

  readonly #pause = (): number => {
    if (this.#draw() < BLINK.soon) {
      return between(this.#draw, STROKES.soon);
    }
    return between(this.#draw, STROKES.later);
  };
}

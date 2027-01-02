import { Array as Arr, Option, pipe, Number as Numeric } from "effect";

import { AXIS, FULL, MIDPOINT, NO_AMOUNT, STEP } from "./consts.ts";

/** @hime5 utsushimi.num.smoothstep */
const SMOOTHSTEP = { rise: 3, fall: 2 };

/** @hime5 utsushimi.num.smoother */
const SMOOTHER = { six: 6, fifteen: 15, ten: 10 };

/** @hime5 utsushimi.num.round */
const ROUND = { hundredths: 100, thousandths: 1000 };

/** @hime5 utsushimi.num.knot */
export type Knot = readonly [number, number];

/** @hime5 utsushimi.num.no-knot */
const NO_KNOT: Knot = [NO_AMOUNT, NO_AMOUNT];

const clamp = (value: number, low: number, high: number): number =>
  Numeric.clamp(value, { minimum: low, maximum: high });

const lerp = (from: number, to: number, ratio: number): number => from + (to - from) * ratio;

const sstep = (low: number, high: number, value: number): number => {
  const ratio = clamp((value - low) / (high - low), NO_AMOUNT, FULL);
  return ratio * ratio * (SMOOTHSTEP.rise - SMOOTHSTEP.fall * ratio);
};

const smoother = (ratio: number): number =>
  ratio * ratio * ratio * (ratio * (ratio * SMOOTHER.six - SMOOTHER.fifteen) + SMOOTHER.ten);

const knotAt = (points: readonly Knot[], at: number): Knot =>
  Option.getOrElse(Arr.get(points, at), () => NO_KNOT);

const between = (points: readonly Knot[], at: number, height: number): number => {
  const [lowY, lowValue] = knotAt(points, at - STEP);
  const [highY, highValue] = knotAt(points, at);
  return lerp(lowValue, highValue, sstep(lowY, highY, height));
};

const knots =
  (points: readonly Knot[]) =>
  (height: number): number => {
    const [firstY, firstValue] = knotAt(points, NO_AMOUNT);
    if (height <= firstY) {
      return firstValue;
    }
    return pipe(
      Arr.findFirstIndex(points, ([knotY]) => height <= knotY),
      Option.match({
        onNone: () => knotAt(points, points.length - STEP)[AXIS.y],
        onSome: (at) => between(points, at, height),
      }),
    );
  };

const signOf = (value: number): number => {
  if (value < NO_AMOUNT) {
    return -FULL;
  }
  return FULL;
};

const mid = (from: number, to: number): number => (from + to) * MIDPOINT;

const round2 = (value: number): number => Math.round(value * ROUND.hundredths) / ROUND.hundredths;

const round3 = (value: number): number => Math.round(value * ROUND.thousandths) / ROUND.thousandths;

/** @hime5 utsushimi.num.curves */
export const Curves = { clamp, lerp, sstep, smoother, knots, signOf, mid, round2, round3 };

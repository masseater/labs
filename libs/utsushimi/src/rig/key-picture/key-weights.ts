import { Array as Arr, Option, pipe, Number as Numeric } from "effect";

import { FULL, NO_AMOUNT, STEP } from "#/consts.ts";
import { Curves } from "#/num.ts";
import type { Weights } from "#/weights.ts";

/** @hime5 utsushimi.key-weights.frame */
const FRAME = { name: 0, open: 1 } as const;

/** @hime5 utsushimi.key-weights.base */
export type Base = readonly (readonly [string, number])[];

/** @hime5 utsushimi.key-weights.axes */
export interface Axes {
  readonly open: number;
  readonly raw: number;
  readonly smile: number;
  readonly sad: number;
  readonly glare: number;
  readonly jito: number;
  readonly shut: number;
}

/** @hime5 utsushimi.key-weights.swap */
const SWAP = { from: 0.38, to: 0.62, tiny: 1e-6, power: 4 };

/** @hime5 utsushimi.key-weights.open-pictures */
const OPEN_PICTURES = new Set(["o20", "o50", "o70", "wide"]);

export const swap = (ratio: number): number => Curves.sstep(SWAP.from, SWAP.to, ratio);

/** @hime5 utsushimi.key-weights.span */
interface Span {
  readonly low: readonly [string, number];
  readonly high: readonly [string, number];
  readonly found: boolean;
}

const ratioOf = (span: Span, at: { readonly open: number; readonly minGap: number }): number => {
  if (!span.found) {
    return NO_AMOUNT;
  }
  return (
    (at.open - span.low[FRAME.open]) /
    Math.max(span.high[FRAME.open] - span.low[FRAME.open], at.minGap)
  );
};

const mixOf = (low: string, high: string, ratio: number): number => {
  if (low === high) {
    return NO_AMOUNT;
  }
  return swap(ratio);
};

const spanOf = (base: Base, open: number): Span => {
  const first = Option.getOrElse(Arr.head(base), (): readonly [string, number] => ["", NO_AMOUNT]);
  const last = Option.getOrElse(Arr.last(base), () => first);
  if (open >= last[FRAME.open]) {
    return { low: last, high: last, found: false };
  }
  const pairs = Arr.zip(base, Arr.drop(base, STEP));
  return pipe(
    pairs,
    Arr.findFirst(([low, high]) =>
      Numeric.between(open, { minimum: low[FRAME.open], maximum: high[FRAME.open] }),
    ),
    Option.match({
      onNone: (): Span => ({ low: first, high: first, found: false }),
      onSome: ([low, high]): Span => ({ low, high, found: true }),
    }),
  );
};

const smileLines = (weights: Weights, axes: Axes): Weights => {
  if (axes.smile > NO_AMOUNT) {
    weights.bump("smileClosed", axes.smile * (FULL - axes.raw));
    weights.bump("smileNarrow", axes.smile * axes.raw);
  }
  return weights;
};

const shutClosed = (weights: Weights, amount: number): Weights => {
  const closed = weights.get("closed");
  if (closed !== NO_AMOUNT) {
    weights.bump("shut", closed * amount);
    weights.set("closed", closed * (FULL - amount));
  }
  return weights;
};

const lineWeights = (
  weights: Weights,
  at: { readonly base: Base; readonly axes: Axes },
): Weights => {
  const { axes } = at;
  const span = spanOf(at.base, axes.open);
  const ratio = ratioOf(span, { open: axes.open, minGap: -Infinity });
  weights.resetAll();
  weights.bump(span.low[FRAME.name], (FULL - axes.smile) * (FULL - ratio));
  weights.bump(span.high[FRAME.name], (FULL - axes.smile) * ratio);
  smileLines(weights, axes);
  if (axes.shut > NO_AMOUNT) {
    shutClosed(weights, axes.shut);
  }
  return weights;
};

const pictureOf = (name: string): string => {
  if (OPEN_PICTURES.has(name)) {
    return "open";
  }
  return name;
};

const baseFrames = (
  weights: Weights,
  at: { readonly base: Base; readonly open: number },
): Weights => {
  const span = spanOf(at.base, at.open);
  const ratio = ratioOf(span, { open: at.open, minGap: SWAP.tiny });
  const low = pictureOf(span.low[FRAME.name]);
  const high = pictureOf(span.high[FRAME.name]);
  const mix = mixOf(low, high, ratio);
  weights.set(low, weights.get(low) + FULL - mix);
  weights.bump(high, mix);
  return weights;
};

const shutFrames = (weights: Weights, shut: number): Weights => {
  if (shut > NO_AMOUNT && weights.get("closed") !== NO_AMOUNT) {
    shutClosed(weights, swap(shut));
  }
  return weights;
};

const smileFrames = (weights: Weights, axes: Axes): Weights => {
  if (axes.smile <= NO_AMOUNT) {
    return weights;
  }
  const mix = swap(axes.smile);
  const narrow = swap(axes.raw);
  if (mix > NO_AMOUNT) {
    weights.scaleAll(FULL - mix);
    weights.bump("smileNarrow", mix * narrow);
    weights.bump("smileClosed", mix * (FULL - narrow));
  }
  return weights;
};

const fourth = (value: number): number => value * value * value * value;

const spreadMood = (
  weights: Weights,
  at: { readonly axes: Axes; readonly mix: number },
): Weights => {
  const { axes, mix } = at;
  const total = fourth(axes.sad) + fourth(axes.glare) + fourth(axes.jito);
  for (const [name, value] of [
    ["sad", axes.sad],
    ["glare", axes.glare],
    ["jito", axes.jito],
  ] as const) {
    if (value !== NO_AMOUNT) {
      weights.bump(name, (mix * fourth(value)) / total);
    }
  }
  return weights;
};

const moodFrames = (weights: Weights, axes: Axes): Weights => {
  const mood = axes.sad + axes.glare + axes.jito;
  if (mood <= NO_AMOUNT) {
    return weights;
  }
  const mix = swap(Math.min(mood, FULL));
  if (mix <= NO_AMOUNT) {
    return weights;
  }
  weights.scaleAll(FULL - mix);
  spreadMood(weights, { axes, mix });
  return weights;
};

const pictureWeights = (
  weights: Weights,
  at: { readonly base: Base; readonly axes: Axes },
): Weights => {
  weights.resetAll();
  baseFrames(weights, { base: at.base, open: at.axes.open });
  shutFrames(weights, at.axes.shut);
  smileFrames(weights, at.axes);
  moodFrames(weights, at.axes);
  return weights;
};

/** @hime5 utsushimi.key-weights.key-weights */
export const KeyWeights = { lineWeights, pictureWeights };

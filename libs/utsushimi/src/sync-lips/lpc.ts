import { Function as Fn, Option } from "effect";

import { FULL, NO_AMOUNT, START, STEP } from "#/consts.ts";

/** @hime5 utsushimi.lpc.arity */
const ARITY = 2;

/** @hime5 utsushimi.lpc.lpc */
const LPC = { whiten: 1.0001, silence: 1e-9 };

const at = (values: Float64Array, index: number): number => values[index] ?? NO_AMOUNT;

const lagProduct = (signal: Float64Array, lag: number): number => {
  let sum = NO_AMOUNT;
  for (let index = lag; index < signal.length; index += STEP) {
    sum += at(signal, index) * at(signal, index - lag);
  }
  return sum;
};

const autocorrelation = (signal: Float64Array, order: number): Float64Array => {
  const result = new Float64Array(order + STEP);
  for (let lag = START; lag <= order; lag += STEP) {
    result[lag] = lagProduct(signal, lag);
  }
  return result;
};

const reflection = (
  coefficients: Float64Array,
  correlation: Float64Array,
  step: number,
): number => {
  let accumulated = at(correlation, step);
  for (let index = STEP; index < step; index += STEP) {
    accumulated += at(coefficients, index) * at(correlation, step - index);
  }
  return accumulated;
};

const reflect = (coefficients: Float64Array, step: number, gain: number): Float64Array => {
  const previous = Float64Array.from(coefficients);
  for (let index = STEP; index < step; index += STEP) {
    coefficients[index] = at(previous, index) + gain * at(previous, step - index);
  }
  coefficients[step] = gain;
  return coefficients;
};

const levinson = (correlation: Float64Array, order: number): Option.Option<Float64Array> => {
  const coefficients = new Float64Array(order + STEP);
  coefficients[START] = FULL;
  let energy = at(correlation, START);
  for (let step = STEP; step <= order; step += STEP) {
    const gain = -reflection(coefficients, correlation, step) / energy;
    reflect(coefficients, step, gain);
    energy *= FULL - gain * gain;
    if (energy <= NO_AMOUNT) {
      return Option.none();
    }
  }
  return Option.some(coefficients);
};

export const linearPrediction: {
  (order: number): (signal: Float64Array) => Option.Option<Float64Array>;
  (signal: Float64Array, order: number): Option.Option<Float64Array>;
} = Fn.dual(ARITY, (signal: Float64Array, order: number): Option.Option<Float64Array> => {
  const correlation = autocorrelation(signal, order);
  if (at(correlation, START) < LPC.silence) {
    return Option.none();
  }
  correlation[START] = at(correlation, START) * LPC.whiten;
  return levinson(correlation, order);
});

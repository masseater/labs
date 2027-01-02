import { Array as Arr, Function as Fn, Option, pipe, Number as Num } from "effect";

import { FULL, NO_AMOUNT, START, STEP, TAU } from "#/consts.ts";

import { formantPeaks, secondFormant } from "./formants.ts";
import { linearPrediction } from "./lpc.ts";

/** @hime5 utsushimi.analyse.crossings-per-cycle */
const CROSSINGS_PER_CYCLE = 2;

/** @hime5 utsushimi.analyse.analysis */
export interface Analysis {
  readonly rms: number;
  readonly crossings: number;
  readonly first: number;
  readonly second: number;
}

/** @hime5 utsushimi.analyse.rate */
const RATE = { target: 11_025, orderPerKilohertz: 1000, orderExtra: 3 };

/** @hime5 utsushimi.analyse.window */
const WINDOW = { emphasis: 0.97, hammingBase: 0.54, hammingSwing: 0.46 };

/** @hime5 utsushimi.analyse.first-formant */
const FIRST_FORMANT = { low: 220, high: 1200, gateShare: 0.6 };

/** @hime5 utsushimi.analyse.arity */
const ARITY = 2;

/** @hime5 utsushimi.analyse.decimation */
export interface Decimation {
  readonly factor: number;
  readonly rate: number;
  readonly length: number;
  readonly order: number;
}

export const decimationOf: {
  (frameLength: number): (sampleRate: number) => Decimation;
  (sampleRate: number, frameLength: number): Decimation;
} = Fn.dual(ARITY, (sampleRate: number, frameLength: number): Decimation => {
  const factor = Math.max(FULL, Math.round(sampleRate / RATE.target));
  const rate = sampleRate / factor;
  return {
    factor,
    rate,
    length: Math.floor(frameLength / factor),
    order: Math.round(rate / RATE.orderPerKilohertz) + RATE.orderExtra,
  };
});

const sample = (samples: Float32Array, index: number): number => samples[index] ?? NO_AMOUNT;

const crosses = (samples: Float32Array, index: number): boolean =>
  index > NO_AMOUNT &&
  sample(samples, index) >= NO_AMOUNT !== sample(samples, index - STEP) >= NO_AMOUNT;

const loudness = (samples: Float32Array, sampleRate: number): readonly [number, number] => {
  let sum = NO_AMOUNT;
  let crossings = NO_AMOUNT;
  for (let index = START; index < samples.length; index += STEP) {
    sum += sample(samples, index) * sample(samples, index);
    crossings += Number(crosses(samples, index));
  }
  return [
    Math.sqrt(sum / samples.length),
    (crossings * sampleRate) / (CROSSINGS_PER_CYCLE * samples.length),
  ];
};

const average = (samples: Float32Array, start: number, factor: number): number => {
  let sum = NO_AMOUNT;
  for (let offset = START; offset < factor; offset += STEP) {
    sum += sample(samples, start + offset);
  }
  return sum / factor;
};

const hamming = (index: number, length: number): number =>
  WINDOW.hammingBase - WINDOW.hammingSwing * Math.cos((TAU * index) / (length - STEP));

const shaped = (samples: Float32Array, decimation: Decimation): Float64Array => {
  const output = new Float64Array(decimation.length);
  let previous = NO_AMOUNT;
  for (let index = START; index < decimation.length; index += STEP) {
    const value = average(samples, index * decimation.factor, decimation.factor);
    output[index] = (value - WINDOW.emphasis * previous) * hamming(index, decimation.length);
    previous = value;
  }
  return output;
};

const inFirstRange = ([frequency]: readonly [number, number]): boolean =>
  Num.between(frequency, { minimum: FIRST_FORMANT.low, maximum: FIRST_FORMANT.high });

const formantPair = (signal: Float64Array, decimation: Decimation): readonly [number, number] =>
  pipe(
    linearPrediction(signal, decimation.order),
    Option.map(formantPeaks(decimation.rate)),
    Option.flatMap((peaks) =>
      pipe(
        Arr.findFirst(peaks, inFirstRange),
        Option.map(([first]): readonly [number, number] => [
          first,
          Option.match(secondFormant(peaks, first), {
            onNone: () => NO_AMOUNT,
            onSome: ([second]) => second,
          }),
        ]),
      ),
    ),
    Option.getOrElse((): readonly [number, number] => [NO_AMOUNT, NO_AMOUNT]),
  );

/** @hime5 utsushimi.analyse.frame */
export interface Frame {
  readonly samples: Float32Array;
  readonly sampleRate: number;
  readonly gate: number;
}

export const analyseFrame = ({ samples, sampleRate, gate }: Frame): Analysis => {
  const decimation = decimationOf(sampleRate, samples.length);
  const [rms, crossings] = loudness(samples, sampleRate);
  const signal = shaped(samples, decimation);
  if (rms <= gate * FIRST_FORMANT.gateShare) {
    return { rms, crossings, first: NO_AMOUNT, second: NO_AMOUNT };
  }
  const [first, second] = formantPair(signal, decimation);
  return { rms, crossings, first, second };
};

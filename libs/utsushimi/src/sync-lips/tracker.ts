import { Array as Arr, Option, Record as Rec, pipe } from "effect";

import { FULL, NO_AMOUNT, STEP } from "#/consts.ts";
import { VOWELS, vowelRecord } from "#/vowels.ts";
import type { Vowel, VowelWeights } from "#/vowels.ts";

import type { Analysis } from "./analyse.ts";
import { FORMANT_CENTERS } from "./vowels.ts";
import type { Formants, LipSettings } from "./vowels.ts";

/** @hime5 utsushimi.tracker.gaussian-width */
const GAUSSIAN_WIDTH = 2;

/** @hime5 utsushimi.tracker.track */
const TRACK = {
  levelSpan: 9,
  breath: 3000,
  voicedLevel: 0.02,
  rise: 0.03,
  fall: 0.075,
  voicedTime: 0.05,
  formantFollow: 0.5,
  spread: 0.2,
  floor: 1e-6,
  weightTime: 0.05,
  minSamples: 8,
};

/** @hime5 utsushimi.tracker.gathering */
interface Gathering {
  count: number;
  first: number;
  second: number;
}

const sum = (values: readonly number[]): number => {
  let total = NO_AMOUNT;
  for (const value of values) {
    total += value;
  }
  return total;
};

/** @hime5 utsushimi.tracker.lip-state */
export interface LipState {
  readonly volume: number;
  readonly voiced: number;
  readonly weights: VowelWeights;
  readonly first: number;
  readonly second: number;
}

const ease = (time: number, dt: number): number => FULL - Math.exp(-dt / time);

const followFormant = (current: number, measured: number): number => {
  if (current === NO_AMOUNT) {
    return measured;
  }
  return current + (measured - current) * TRACK.formantFollow;
};

const closeness = (measured: Formants, center: Formants): number => {
  const along = Math.log(measured.first / center.first);
  const across = Math.log(measured.second / center.second);
  return (
    Math.exp(-(along * along + across * across) / (GAUSSIAN_WIDTH * TRACK.spread * TRACK.spread)) +
    TRACK.floor
  );
};

export class VowelTracker {
  readonly #settings: LipSettings;
  #volume = NO_AMOUNT;
  #voiced = NO_AMOUNT;
  #first = NO_AMOUNT;
  #second = NO_AMOUNT;
  readonly #weights: Record<Vowel, number> = vowelRecord(() => NO_AMOUNT);
  #gathering = Option.none<Gathering>();

  public constructor(settings: LipSettings) {
    this.#settings = settings;
  }

  public get state(): LipState {
    return {
      volume: this.#volume,
      voiced: this.#voiced,
      weights: { ...this.#weights },
      first: this.#first,
      second: this.#second,
    };
  }

  public read(analysis: Analysis, dt: number): LipState {
    const level = this.#level(analysis.rms);
    const speaking =
      analysis.first > NO_AMOUNT &&
      analysis.second > NO_AMOUNT &&
      analysis.crossings < TRACK.breath;
    const time = this.#volumeTime(level);
    this.#volume += (level - this.#volume) * ease(time, dt);
    const voicedNow = speaking && level > TRACK.voicedLevel;
    this.#voiced += (Number(voicedNow) - this.#voiced) * ease(TRACK.voicedTime, dt);
    if (voicedNow) {
      this.#follow(analysis, dt);
      this.#gather(analysis);
    }
    return this.state;
  }

  public gather(): void {
    this.#gathering = Option.some({ count: NO_AMOUNT, first: NO_AMOUNT, second: NO_AMOUNT });
  }

  public learned(): Option.Option<Formants> {
    const gathered = this.#gathering;
    this.#gathering = Option.none();
    return pipe(
      gathered,
      Option.filter((sums) => sums.count >= TRACK.minSamples),
      Option.map((sums) => ({
        first: Math.round(Math.exp(sums.first / sums.count)),
        second: Math.round(Math.exp(sums.second / sums.count)),
      })),
    );
  }

  #gather(analysis: Analysis): void {
    if (Option.isSome(this.#gathering)) {
      const sums = this.#gathering.value;
      sums.count += STEP;
      sums.first += Math.log(analysis.first);
      sums.second += Math.log(analysis.second);
    }
  }

  #level(rms: number): number {
    const { gate, gain } = this.#settings;
    return Math.min(FULL, Math.max(NO_AMOUNT, (rms - gate) / (gate * TRACK.levelSpan)) * gain);
  }

  #volumeTime(level: number): number {
    if (level > this.#volume) {
      return TRACK.rise;
    }
    return TRACK.fall;
  }

  #follow(analysis: Analysis, dt: number): void {
    this.#first = followFormant(this.#first, analysis.first);
    this.#second = followFormant(this.#second, analysis.second);
    const raw = this.#closeness();
    const total = sum(raw);
    const ratio = ease(TRACK.weightTime, dt);
    for (const [index, vowel] of VOWELS.entries()) {
      const share = (raw[index] ?? NO_AMOUNT) / total;
      this.#weights[vowel] += (share - this.#weights[vowel]) * ratio;
    }
  }

  #closeness(): readonly number[] {
    const measured = { first: this.#first, second: this.#second };
    return pipe(
      VOWELS,
      Arr.map((vowel) => closeness(measured, this.#center(vowel))),
    );
  }

  #center(vowel: Vowel): Formants {
    return Option.getOrElse(Rec.get(this.#settings.centers, vowel), () => {
      const { first, second } = FORMANT_CENTERS[vowel];
      return { first: first * this.#settings.scale, second: second * this.#settings.scale };
    });
  }
}

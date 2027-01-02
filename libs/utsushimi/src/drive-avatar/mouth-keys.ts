import { Array as Arr, Option, Record as Rec, pipe } from "effect";

import { Branch } from "#/branch.ts";
import { FULL, NO_AMOUNT } from "#/consts.ts";
import { Curves } from "#/num.ts";
import type { KeyMouth } from "#/rig/index.ts";
import { VOWELS } from "#/vowels.ts";
import { Weights } from "#/weights.ts";

import type { Voice } from "./vowels.ts";

/** @hime5 utsushimi.mouth-keys.mouth */
export type Mouth = Readonly<Record<string, number>>;

/** @hime5 utsushimi.mouth-keys.mouth-input */
export interface MouthInput {
  readonly dt: number;
  readonly mouth: Option.Option<Mouth>;
  readonly frown: number;
  readonly voice: Voice;
  readonly open: number;
}

/** @hime5 utsushimi.mouth-keys.keys */
const KEYS = {
  closed: "closed",
  frown: "he",
  small: "small",
  wide: "a",
  laugh: "laugh",
  follow: 13,
  tiny: 1e-5,
  frownFrom: 0.25,
  frownTo: 0.8,
  voiceGain: 1.2,
  quiet: 0.01,
  smallUntil: 0.4,
  wideUntil: 0.75,
  wideSpan: 0.35,
  laughSpan: 0.25,
};

/** @hime5 utsushimi.mouth-keys.no-mouth */
const NO_MOUTH: Mouth = { [KEYS.closed]: FULL };

/** @hime5 utsushimi.mouth-keys.open-weights */
interface OpenWeights {
  readonly small: number;
  readonly wide: number;
  readonly laugh: number;
}

const openWeights = (open: number, laughs: boolean): OpenWeights => {
  const amount = Curves.clamp(open, NO_AMOUNT, FULL);
  if (amount < KEYS.smallUntil) {
    return { small: amount / KEYS.smallUntil, wide: NO_AMOUNT, laugh: NO_AMOUNT };
  }
  if (amount < KEYS.wideUntil) {
    const ratio = (amount - KEYS.smallUntil) / KEYS.wideSpan;
    return { small: FULL - ratio, wide: ratio, laugh: NO_AMOUNT };
  }
  if (laughs) {
    const ratio = (amount - KEYS.wideUntil) / KEYS.laughSpan;
    return { small: NO_AMOUNT, wide: FULL - ratio, laugh: ratio };
  }
  return { small: NO_AMOUNT, wide: FULL, laugh: NO_AMOUNT };
};

const opensOnItsOwn = (view: KeyMouth, mouth: Mouth): boolean =>
  pipe(
    Rec.keys(mouth),
    Arr.some((name) => name !== KEYS.closed && view.has(name) && view.isOpen(name)),
  );

const frown = (
  view: KeyMouth,
  at: { readonly targets: Weights; readonly frown: number },
): Weights => {
  if (!view.has(KEYS.frown)) {
    return at.targets;
  }
  const amount = Curves.sstep(KEYS.frownFrom, KEYS.frownTo, -at.frown);
  if (amount > NO_AMOUNT) {
    at.targets.scaleAll(FULL - amount);
    at.targets.bump(KEYS.frown, amount);
  }
  return at.targets;
};

const voicedOf = (voice: Voice): number => {
  let voiced = NO_AMOUNT;
  for (const vowel of VOWELS) {
    voiced += voice.weights[vowel];
  }
  return voiced;
};

const speak = (
  view: KeyMouth,
  at: { readonly targets: Weights; readonly volume: number; readonly voice: Voice },
): Weights => {
  const voiced = voicedOf(at.voice);
  at.targets.scaleAll(FULL - at.volume);
  for (const vowel of VOWELS) {
    if (view.has(vowel)) {
      at.targets.bump(vowel, (at.volume * at.voice.weights[vowel]) / voiced);
    }
  }
  return at.targets;
};

const open = (
  view: KeyMouth,
  at: { readonly targets: Weights; readonly open: number },
): Weights => {
  const small = Branch.pick(view.has(KEYS.small), KEYS.small, KEYS.wide);
  const weights = openWeights(at.open, view.has(KEYS.laugh));
  at.targets.scaleAll(FULL - Math.min(weights.small + weights.wide + weights.laugh, FULL));
  at.targets.bump(small, weights.small);
  at.targets.bump(KEYS.wide, weights.wide);
  if (weights.laugh !== NO_AMOUNT) {
    at.targets.bump(KEYS.laugh, weights.laugh);
  }
  return at.targets;
};

const speaking = (input: MouthInput, volume: number): boolean =>
  volume > KEYS.quiet && voicedOf(input.voice) > KEYS.quiet;

export class MouthKeys {
  readonly #shown = new Map<string, number>();

  public readonly targetsOf = (view: KeyMouth, input: MouthInput): Weights => {
    const mouth = Option.getOrElse(input.mouth, () => NO_MOUTH);
    const targets = this.#fromExpression(view, { mouth, dt: input.dt });
    frown(view, { targets, frown: input.frown });
    const volume = Curves.clamp(input.voice.volume * KEYS.voiceGain, NO_AMOUNT, FULL);
    if (speaking(input, volume)) {
      speak(view, { targets, volume, voice: input.voice });
    } else if (input.open > KEYS.quiet && !opensOnItsOwn(view, mouth)) {
      open(view, { targets, open: input.open });
    }
    return targets;
  };

  readonly #fromExpression = (
    view: KeyMouth,
    input: { readonly mouth: Mouth; readonly dt: number },
  ): Weights => {
    const follow = Branch.pick(
      input.dt > KEYS.tiny,
      FULL - Math.exp(-input.dt * KEYS.follow),
      FULL,
    );
    let sum = NO_AMOUNT;
    for (const name of view.names) {
      const before = this.#shown.get(name) ?? Number(name === KEYS.closed);
      const next =
        before +
        (pipe(
          input.mouth,
          Rec.get(name),
          Option.getOrElse(() => NO_AMOUNT),
        ) -
          before) *
          follow;
      this.#shown.set(name, next);
      sum += next;
    }
    return this.#normalized(view.names, sum);
  };

  readonly #normalized = (names: readonly string[], sum: number): Weights => {
    const targets = new Weights();
    for (const name of names) {
      targets.set(name, (this.#shown.get(name) ?? NO_AMOUNT) / (sum || FULL));
    }
    return targets;
  };
}

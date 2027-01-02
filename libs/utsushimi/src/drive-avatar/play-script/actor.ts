import { Option, Predicate, pipe } from "effect";

import { AXIS, FULL, NO_AMOUNT } from "#/consts.ts";
import { Curves } from "#/num.ts";
import { Cells } from "#/vec.ts";

import { STILL } from "./gestures.ts";
import type { Motion } from "./gestures.ts";
import { Playbook } from "./playbook.ts";
import type { Cue, TimedCue } from "./script.ts";
import { Hearing } from "./speech.ts";
import type { Speech } from "./speech.ts";
import type { Line } from "./talk.ts";

/** @hime5 utsushimi.actor.stage */
export interface Stage {
  readonly now: number;
  readonly blinking: boolean;
  readonly schedule: (at: number) => void;
  readonly express: (name: string) => void;
}

/** @hime5 utsushimi.actor.actor */
const ACTOR = {
  follow: 0.6,
  duration: 0.5,
  eyeRate: 9,
  lag: 0.1,
  durationBase: 0.42,
  durationGain: 0.5,
  durationMax: 1,
  blinkJump: 0.45,
  blinkDelay: 20,
  resetStart: -9,
  resetDuration: 0.01,
  ease: 0.82,
  easeA: 10,
  easeB: 15,
  easeC: 6,
  yaw: 28,
  pitch: 25,
  arc: 4,
  arcGain: 1.6,
  rollFromYaw: 0.22,
};

/** @hime5 utsushimi.actor.rates */
const RATES = { tilt: 5, lean: 3, smile: 6, wink: 16, sink: 2.5 };

/** @hime5 utsushimi.actor.goals-by-name */
const GOAL = {
  tilt: "tilt",
  lean: "lean",
  smile: "smile",
  eye: "eye",
  wink: "wink",
  sink: "sink",
} as const;

const GOALS = [GOAL.tilt, GOAL.lean, GOAL.smile, GOAL.eye, GOAL.wink, GOAL.sink] as const;

type Goal = (typeof GOALS)[number];

/** @hime5 utsushimi.drive-avatar.actor.goals */
type Goals = Record<Goal, number>;

/** @hime5 utsushimi.actor.rest-goals */
const REST_GOALS: Goals = {
  tilt: NO_AMOUNT,
  lean: NO_AMOUNT,
  smile: NO_AMOUNT,
  eye: FULL,
  wink: NO_AMOUNT,
  sink: NO_AMOUNT,
};

const ease = (ratio: number): number => {
  const eased = Curves.clamp(ratio, NO_AMOUNT, FULL) ** ACTOR.ease;
  return eased * eased * eased * (ACTOR.easeA - ACTOR.easeB * eased + ACTOR.easeC * eased * eased);
};

const aims = (cue: Cue): boolean =>
  Predicate.isNotNullish(cue.look) ||
  Predicate.isNotNullish(cue.head) ||
  Predicate.isNotNullish(cue.follow);

/** @hime5 utsushimi.actor.head */
export interface Head {
  readonly at: readonly [number, number];
  readonly motion: Motion;
}

export class Actor {
  #look: readonly number[] = [NO_AMOUNT, NO_AMOUNT];
  #from: readonly number[] = [NO_AMOUNT, NO_AMOUNT];
  #to: readonly number[] = [NO_AMOUNT, NO_AMOUNT];
  #headStart = NO_AMOUNT;
  #headDuration = ACTOR.duration;
  #amp = NO_AMOUNT;
  #follow = ACTOR.follow;
  readonly #goals: Goals = { ...REST_GOALS };
  readonly #now: Goals = { ...REST_GOALS };
  #eyeRate = ACTOR.eyeRate;
  #line = Option.none<Line>();
  #lineStart = NO_AMOUNT;
  readonly #playbook = new Playbook();
  #eyes = { right: FULL, left: FULL };

  public get eyes(): { readonly right: number; readonly left: number } {
    return this.#eyes;
  }

  public get look(): readonly number[] {
    return this.#look;
  }

  public get smile(): number {
    return this.#now.smile;
  }

  public get lean(): number {
    return this.#now.lean;
  }

  public readonly reset = (): void => {
    this.#line = Option.none();
    this.#playbook.clear();
    this.#headStart = ACTOR.resetStart;
    this.#headDuration = ACTOR.resetDuration;
    this.#from = [NO_AMOUNT, NO_AMOUNT];
    this.#to = [NO_AMOUNT, NO_AMOUNT];
    this.#look = [NO_AMOUNT, NO_AMOUNT];
  };

  public readonly rest = (): void => {
    this.#eyes = { right: FULL, left: FULL };
  };

  public readonly fire = (timed: TimedCue, stage: Stage): void => {
    const { cue, time } = timed;
    if (aims(cue)) {
      this.#aim(cue, { time, stage });
    }
    if (cue.blink === FULL && !stage.blinking) {
      stage.schedule(stage.now);
    }
    pipe(Option.fromNullishOr(cue.expression), Option.map(stage.express));
    this.#setGoals(cue);
    this.#eyeRate = Option.getOrElse(Option.fromNullishOr(cue.eyeRate), () => ACTOR.eyeRate);
    this.#take(timed);
    this.#playbook.play(cue, time);
  };

  public readonly ease = (dt: number): void => {
    this.#follow1(GOAL.tilt, dt, RATES.tilt);
    this.#follow1(GOAL.lean, dt, RATES.lean);
    this.#follow1(GOAL.smile, dt, RATES.smile);
    this.#follow1(GOAL.eye, dt, this.#eyeRate);
    this.#follow1(GOAL.wink, dt, RATES.wink);
    this.#follow1(GOAL.sink, dt, RATES.sink);
    this.#eyes = { right: this.#now.eye, left: this.#now.eye * (FULL - this.#now.wink) };
  };

  public readonly headAt = (seconds: number): Head => {
    const at = this.#headPoint(seconds);
    const progress = Curves.clamp(
      (seconds - this.#headStart) / this.#headDuration,
      NO_AMOUNT,
      FULL,
    );
    const yaw = ACTOR.yaw * at[AXIS.x];
    const pitch =
      ACTOR.pitch * at[AXIS.y] -
      ACTOR.arc * Math.sin(Math.PI * progress) * Math.min(FULL, this.#amp * ACTOR.arcGain);
    return {
      at,
      motion: {
        ...STILL,
        yaw,
        pitch,
        roll: this.#now.tilt - ACTOR.rollFromYaw * yaw,
        bodyY: -this.#now.sink,
      },
    };
  };

  public readonly speechAt = (seconds: number): Speech => {
    const heard = Hearing.hear(this.#line, seconds - this.#lineStart);
    if (heard.done) {
      this.#line = Option.none();
    }
    return heard.speech;
  };

  public readonly gesturesAt = (seconds: number): Motion => this.#playbook.at(seconds);

  readonly #take = (timed: TimedCue): void => {
    if (Option.isSome(timed.line)) {
      this.#line = timed.line;
      this.#lineStart = timed.time;
    }
  };

  readonly #follow1 = (goal: Goal, dt: number, rate: number): void => {
    this.#now[goal] += (this.#goals[goal] - this.#now[goal]) * (FULL - Math.exp(-dt * rate));
  };

  readonly #headPoint = (seconds: number): readonly [number, number] => {
    const ratio = ease((seconds - this.#headStart) / this.#headDuration);
    return [
      Curves.lerp(Cells.at(this.#from, AXIS.x), Cells.at(this.#to, AXIS.x), ratio),
      Curves.lerp(Cells.at(this.#from, AXIS.y), Cells.at(this.#to, AXIS.y), ratio),
    ];
  };

  readonly #aim = (cue: Cue, at: { readonly time: number; readonly stage: Stage }): void => {
    this.#from = this.#headPoint(at.time);
    const before = this.#look;
    this.#look = Option.getOrElse(Option.fromNullishOr(cue.look), () => this.#look);
    this.#follow = Option.getOrElse(Option.fromNullishOr(cue.follow), () => this.#follow);
    this.#to = Option.getOrElse(Option.fromNullishOr(cue.head), (): readonly number[] => [
      Cells.at(this.#look, AXIS.x) * this.#follow,
      Cells.at(this.#look, AXIS.y) * this.#follow,
    ]);
    this.#amp = Math.hypot(
      Cells.at(this.#to, AXIS.x) - Cells.at(this.#from, AXIS.x),
      Cells.at(this.#to, AXIS.y) - Cells.at(this.#from, AXIS.y),
    );
    this.#headStart = at.time + Option.getOrElse(Option.fromNullishOr(cue.lag), () => ACTOR.lag);
    this.#headDuration = Option.getOrElse(Option.fromNullishOr(cue.duration), () =>
      Curves.clamp(
        ACTOR.durationBase + ACTOR.durationGain * this.#amp,
        ACTOR.durationBase,
        ACTOR.durationMax,
      ),
    );
    this.#blinkOnJump(cue, { before, stage: at.stage });
  };

  readonly #blinkOnJump = (
    cue: Cue,
    at: { readonly before: readonly number[]; readonly stage: Stage },
  ): void => {
    const jump = Math.hypot(
      Cells.at(this.#look, AXIS.x) - Cells.at(at.before, AXIS.x),
      Cells.at(this.#look, AXIS.y) - Cells.at(at.before, AXIS.y),
    );
    if (cue.blink !== NO_AMOUNT && jump > ACTOR.blinkJump && !at.stage.blinking) {
      at.stage.schedule(at.stage.now + ACTOR.blinkDelay);
    }
  };

  readonly #setGoals = (cue: Cue): void => {
    for (const goal of GOALS) {
      pipe(
        Option.fromNullishOr(cue[goal]),
        Option.map((value) => {
          this.#goals[goal] = value;
          return value;
        }),
      );
    }
  };
}

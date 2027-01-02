import { Option, pipe } from "effect";

import { FULL, NO_AMOUNT, TAU } from "#/consts.ts";
import { Curves } from "#/num.ts";
import type { ParamKey } from "#/rig/index.ts";

import type { ParamState } from "./params.ts";

/** @hime5 utsushimi.preview.preview */
const PREVIEW = {
  span: 2.4,
  rise: 0.12,
  fall: 0.45,
  period: 1.1,
  shakeEnd: 1.3,
  shakeOut: 1.65,
  yaw: 27,
  nod: -11,
  nodFrom: 1.5,
  nodSpan: 0.7,
  body: 0.3,
};

const shakeOf = (elapsed: number): number =>
  Math.sin((TAU * elapsed) / PREVIEW.period) *
  (FULL - Curves.sstep(PREVIEW.shakeEnd, PREVIEW.shakeOut, elapsed));

const nodOf = (elapsed: number): number =>
  Curves.clamp((elapsed - PREVIEW.nodFrom) / PREVIEW.nodSpan, NO_AMOUNT, FULL);

export class Preview {
  #start = Option.none<number>();

  public readonly begin = (seconds: number): void => {
    this.#start = Option.some(seconds);
  };

  public readonly bend = (params: ParamState, seconds: number): void => {
    pipe(
      this.#start,
      Option.map((start) => seconds - start),
      Option.match({
        onNone: () => NO_AMOUNT,
        onSome: (elapsed) => this.#shake(params, elapsed),
      }),
    );
  };

  readonly #shake = (params: ParamState, elapsed: number): number => {
    if (elapsed >= PREVIEW.span || elapsed < NO_AMOUNT) {
      this.#start = Option.none();
      return elapsed;
    }
    const mix =
      Curves.sstep(NO_AMOUNT, PREVIEW.rise, elapsed) *
      (FULL - Curves.sstep(PREVIEW.span - PREVIEW.fall, PREVIEW.span, elapsed));
    const toward = (key: ParamKey, goal: number): void => {
      params.aim(key, Curves.lerp(params.targetOf(key), goal, mix));
    };
    toward("yaw", PREVIEW.yaw * shakeOf(elapsed));
    toward("pitch", PREVIEW.nod * Math.sin(Math.PI * nodOf(elapsed)));
    toward("roll", NO_AMOUNT);
    toward("bodyX", PREVIEW.body * shakeOf(elapsed));
    return elapsed;
  };
}

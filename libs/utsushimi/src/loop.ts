import { Effect, Option } from "effect";

import type { Puppet } from "#/avatar/index.ts";
import type { PanelHandle } from "#/control-panel/index.ts";
import type { Director } from "#/drive-avatar/index.ts";
import { Curves } from "#/num.ts";

import type { ViewerQuery } from "./query.ts";
import type { Senses } from "./senses.ts";

/** @hime5 utsushimi.loop.loop */
const LOOP = { rate: 60, millis: 1000, hold: 1e-6, minDt: 0.001, maxDt: 0.1, first: 1, span: 2 };

/** @hime5 utsushimi.loop.loop-parts */
export interface LoopParts {
  readonly director: Director;
  readonly puppet: Puppet;
  readonly senses: Senses;
  readonly panel: PanelHandle;
}

const simulate = (parts: LoopParts, seconds: number): Effect.Effect<void> =>
  Effect.sync(() => {
    const { puppet } = parts;
    const frames = Math.round(seconds * LOOP.rate);
    const end = (frames * LOOP.millis) / LOOP.rate;
    const hold = (): void => {
      puppet.render(end, { dt: LOOP.hold, draw: true });
      requestAnimationFrame(hold);
    };
    requestAnimationFrame(() => {
      for (let frame = LOOP.first; frame <= frames; frame += LOOP.first) {
        puppet.step((frame * LOOP.millis) / LOOP.rate, {
          dt: LOOP.first / LOOP.rate,
          draw: frame === frames,
        });
      }
      parts.panel.tick();
      hold();
    });
  });

const live = (parts: LoopParts): Effect.Effect<void> =>
  Effect.sync(() => {
    let last = performance.now();
    const frame = (time: number): void => {
      const dt = Curves.clamp((time - last) / LOOP.millis, LOOP.minDt, LOOP.maxDt);
      last = time;
      parts.senses.tick(dt);
      parts.puppet.step(time, { dt, draw: true });
      parts.panel.tick();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });

const follow = (director: Director): Effect.Effect<void> =>
  Effect.sync(() => {
    globalThis.addEventListener("pointermove", (event) => {
      director.inputs.pointAt(
        Curves.clamp(
          (event.clientX / innerWidth) * LOOP.span - LOOP.first,
          -LOOP.first,
          LOOP.first,
        ),
        Curves.clamp(
          (event.clientY / innerHeight) * LOOP.span - LOOP.first,
          -LOOP.first,
          LOOP.first,
        ),
      );
    });
  });

const begin = Effect.fn(function* begin(
  query: ViewerQuery,
  parts: LoopParts,
): Effect.fn.Return<void> {
  yield* follow(parts.director);
  if (Option.isNone(query.sim)) {
    yield* live(parts);
    return;
  }
  for (const [x, y] of Option.toArray(query.pointer)) {
    parts.director.inputs.pointAt(x, y);
  }
  yield* simulate(parts, query.sim.value);
});

/** @hime5 utsushimi.loop.loop-functions */
export const Loop = { begin };

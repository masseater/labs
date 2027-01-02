import { Option, Record as Rec, Struct } from "effect";

import type { Knobs } from "#/knobs.ts";
import { Curves } from "#/num.ts";
import type { Bounds } from "#/rig/index.ts";

const fill = <Key extends string, Bounded extends Key>(
  knobs: Knobs<Key>,
  bounds: Readonly<Record<Bounded, Bounds>>,
  values: Readonly<Record<string, number>>,
): Knobs<Key> => {
  for (const key of Rec.keys(bounds)) {
    const found = Rec.get(values, key);
    if (Option.isSome(found)) {
      const { min, max } = Struct.get<Readonly<Record<Bounded, Bounds>>, Bounded>(key)(bounds);
      knobs.set(key, Curves.clamp(found.value, min, max));
    }
  }
  return knobs;
};

const place = <Key extends string>(
  knobs: Knobs<Key>,
  values: Readonly<Record<string, number>>,
): Knobs<Key> => {
  for (const key of Rec.keys(knobs.values)) {
    const found = Rec.get(values, key);
    if (Option.isSome(found)) {
      knobs.set(key, found.value);
    }
  }
  return knobs;
};

/** @hime5 utsushimi.restore.restore */
export const Restore = { fill, place };

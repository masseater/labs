import { Array as Arr, Option, Record as Rec, pipe } from "effect";

import { FULL, NO_AMOUNT, STEP } from "#/consts.ts";
import { Curves } from "#/num.ts";
import type { AvatarSpec, Layer } from "#/rig/load-avatar/index.ts";
import { Cells } from "#/vec.ts";

import { KeyQuad, lidShapeOf } from "./key-quad.ts";
import type { EyeSpan, LidShape } from "./key-quad.ts";
import type { Base } from "./key-weights.ts";

/** @hime5 utsushimi.rig.key-eye-build.eye-side */
export const EYE_SIDE = { right: "R", left: "L" } as const;

export const EYE_SIDES = [EYE_SIDE.right, EYE_SIDE.left] as const;

export type EyeSide = (typeof EYE_SIDES)[number];

const bySide = <Value>(make: (side: EyeSide) => Value): Record<EyeSide, Value> =>
  pipe(
    EYE_SIDES,
    Arr.map((side) => [side, make(side)] as const),
    Rec.fromEntries,
  );

/** @hime5 utsushimi.rig.key-eye-build.eye-sides-functions */
export const EyeSides = { bySide };

/** @hime5 utsushimi.rig.key-eye-build.base */
const BASE: Base = Rec.toEntries({ closed: 0, o20: 0.2, o50: 0.5, o70: 0.7, open: 1, wide: 1.2 });

/** @hime5 utsushimi.rig.key-eye-build.middle */
const MIDDLE = /^o\d+$/u;

/** @hime5 utsushimi.rig.key-eye-build.calibrate */
const CALIBRATE = { from: 0.25, to: 0.75, low: 0.03, high: 0.97, step: 0.03 };

/** @hime5 utsushimi.rig.key-eye-build.rest */
const REST = { min: 0.6, max: 1 };

/** @hime5 utsushimi.rig.key-eye-build.follow */
const FOLLOW = { lash: 1, line: 0.4 };

/** @hime5 utsushimi.key-eye-build.key-eye-parts */
export interface KeyEyeParts {
  readonly quads: ReadonlyMap<string, KeyQuad>;
  readonly open: KeyQuad;
  readonly under: Option.Option<KeyQuad>;
  readonly corner: Option.Option<KeyQuad>;
  readonly crease: Option.Option<KeyQuad>;
  readonly base: Base;
  readonly rest: number;
}

/** @hime5 utsushimi.key-eye-build.source */
export interface Source {
  readonly spec: AvatarSpec;
  readonly byName: ReadonlyMap<string, Layer>;
  readonly side: EyeSide;
  readonly eye: EyeSpan;
}

const layerOf = (source: Source, name: string): Option.Option<Layer> =>
  Option.fromNullishOr(source.byName.get(`目キー_${name}${source.side}`));

const shapesOf = (source: Source): readonly (readonly [string, LidShape])[] =>
  pipe(
    Option.fromNullishOr(source.spec.keyEye),
    Option.map((keyEye) => {
      if (source.side === EYE_SIDE.right) {
        return keyEye.right;
      }
      return keyEye.left;
    }),
    Option.map((set) => Rec.toEntries(set)),
    Option.getOrElse(() => []),
    Arr.map(([name, shape]): readonly [string, LidShape] => [name, lidShapeOf(shape)]),
  );

const quadsOf = (source: Source): ReadonlyMap<string, KeyQuad> => {
  const quads = new Map<string, KeyQuad>();
  for (const [name, shape] of shapesOf(source)) {
    const layer = layerOf(source, name);
    if (Option.isSome(layer)) {
      quads.set(
        name,
        new KeyQuad(name, { layer: layer.value, shape, above: FOLLOW.lash, eye: source.eye }),
      );
    }
  }
  return quads;
};

const lineQuad = (
  source: Source,
  parts: { readonly name: string; readonly shape: Option.Option<LidShape>; readonly above: number },
): Option.Option<KeyQuad> =>
  pipe(
    Option.all([layerOf(source, parts.name), parts.shape]),
    Option.map(
      ([layer, shape]) =>
        new KeyQuad(parts.name, { layer, shape, above: parts.above, eye: source.eye }),
    ),
  );

const heightOf = (shape: LidShape, count: number): number => {
  let sum = NO_AMOUNT;
  for (
    let index = Math.floor(count * CALIBRATE.from);
    index < Math.ceil(count * CALIBRATE.to);
    index += STEP
  ) {
    sum += Math.max(Cells.read(shape.lid, index) - Cells.read(shape.bottom, index), NO_AMOUNT);
  }
  return sum;
};

const ordered = (values: readonly number[]): boolean =>
  pipe(
    values,
    Arr.every(
      (value, index) =>
        value > CALIBRATE.low &&
        value < CALIBRATE.high &&
        (index === NO_AMOUNT || value > Cells.at(values, index - STEP) + CALIBRATE.step),
    ),
  );

const baseOf = (quads: ReadonlyMap<string, KeyQuad>, open: KeyQuad, count: number): Base => {
  const present = pipe(
    BASE,
    Arr.filter(([name]) => quads.has(name)),
  );
  const full = heightOf(open.shape, count);
  const middles = pipe(
    present,
    Arr.filter(([name]) => MIDDLE.test(name)),
    Arr.map(([name]) => name),
  );
  const ratioOf = (name: string): number =>
    pipe(
      Option.fromNullishOr(quads.get(name)),
      Option.match({
        onNone: () => NO_AMOUNT,
        onSome: (quad) => heightOf(quad.shape, count) / Math.max(full, FULL),
      }),
    );
  const ratios = pipe(middles, Arr.map(ratioOf));
  if (!(full > FULL && ordered(ratios))) {
    return present;
  }
  return pipe(
    present,
    Arr.map(([name, value]): readonly [string, number] => {
      const at = middles.indexOf(name);
      if (at < NO_AMOUNT) {
        return [name, value];
      }
      return [name, Cells.at(ratios, at)];
    }),
  );
};

const restOf = (spec: AvatarSpec): number =>
  Curves.clamp(spec.keyEyeRest ?? FULL, REST.min, REST.max);

const creaseOf = (source: Source, quads: ReadonlyMap<string, KeyQuad>): Option.Option<KeyQuad> =>
  lineQuad(source, {
    name: "crease",
    shape: pipe(
      Option.fromNullishOr(source.spec.keyEyeCrease),
      Option.flatMap((name) => Option.fromNullishOr(quads.get(name))),
      Option.map((quad) => quad.shape),
    ),
    above: FOLLOW.line,
  });

const make = (source: Source): Option.Option<KeyEyeParts> => {
  const quads = quadsOf(source);
  const open = Option.fromNullishOr(quads.get("open"));
  const closed = Option.fromNullishOr(quads.get("closed"));
  return pipe(
    Option.all([open, closed]),
    Option.map(([found]) => ({
      quads,
      open: found,
      under: lineQuad(source, {
        name: "under",
        shape: Option.some(found.shape),
        above: FOLLOW.line,
      }),
      corner: lineQuad(source, {
        name: "corner",
        shape: Option.some(found.shape),
        above: FOLLOW.lash,
      }),
      crease: creaseOf(source, quads),
      base: baseOf(quads, found, source.eye.count),
      rest: restOf(source.spec),
    })),
  );
};

/** @hime5 utsushimi.rig.key-eye-build.key-eye-build */
export const KeyEyeBuild = { make };

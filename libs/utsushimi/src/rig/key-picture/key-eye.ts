import { Array as Arr, Option, pipe } from "effect";

import { Branch } from "#/branch.ts";
import { AXES, AXIS, FULL, HALVES, NO_AMOUNT, START, STEP } from "#/consts.ts";
import { Curves } from "#/num.ts";
import { Cells, Vec } from "#/vec.ts";
import { Weights } from "#/weights.ts";

import type { KeyEyeParts } from "./key-eye-build.ts";
import { ROWS } from "./key-quad.ts";
import type { Drawn, KeyQuad, LidShape } from "./key-quad.ts";
import { KeyWeights } from "./key-weights.ts";
import type { Axes } from "./key-weights.ts";
import { LID_SPLIT } from "./lower-third.ts";

/** @hime5 utsushimi.key-eye.eye */
const EYE = {
  wide: 1.2,
  wideSpan: 0.2,
  lidGap: 2,
  dip: 4,
  rise: 1.5,
  flat: 2,
  cornerFrom: 0.62,
  cornerTo: 0.92,
  visible: 0.004,
};

const { read } = Cells;

/** @hime5 utsushimi.key-eye.eye-input */
export interface EyeInput {
  readonly open: number;
  readonly smile: number;
  readonly tilt: number;
  readonly jito: number;
  readonly shut: number;
}

/** @hime5 utsushimi.key-eye.eye-map */
export interface EyeMap {
  readonly lashX: (x: number) => number;
  readonly apply: (at: Vec) => void;
}

/** @hime5 utsushimi.key-eye.lids */
export interface Lids {
  readonly upper: Float32Array;
  readonly lower: Float32Array;
}

/** @hime5 utsushimi.key-eye.column */
interface Column {
  readonly top: number;
  readonly bottom: number;
  readonly lid: number;
  readonly restTop: number;
  readonly restBottom: number;
  readonly shape: LidShape;
  readonly index: number;
  readonly above: number;
}

const rowY = (row: number, at: Column): number => {
  const keyTop = read(at.shape.top, at.index);
  const top = keyTop + (at.top - keyTop) * at.above;
  const span = at.lid - at.bottom;
  const rows = [
    at.restTop + (at.top - keyTop) * at.above,
    top,
    (top + at.bottom) / HALVES,
    at.bottom,
    at.bottom + span / LID_SPLIT.parts,
    at.bottom + (LID_SPLIT.lower * span) / LID_SPLIT.parts,
    at.lid,
  ];
  if (row < rows.length) {
    return Cells.at(rows, row);
  }
  const keyBottom = read(at.shape.bottom, at.index);
  return (
    at.restBottom +
    (at.lid - Math.max(read(at.shape.lid, at.index), Math.max(keyBottom, keyTop + STEP)))
  );
};

/** @hime5 utsushimi.key-eye.point */
const point = new Vec();

export class KeyEye {
  readonly #parts: KeyEyeParts;
  readonly #count: number;
  readonly #top: Float32Array;
  readonly #bottom: Float32Array;
  readonly #lid: Float32Array;
  readonly #lines = new Weights();
  readonly #pictures = new Weights();
  #apert = FULL;

  public constructor(parts: KeyEyeParts, count: number) {
    this.#parts = parts;
    this.#count = count;
    this.#top = new Float32Array(count);
    this.#bottom = new Float32Array(count);
    this.#lid = new Float32Array(count);
  }

  public get apert(): number {
    return this.#apert;
  }

  public readonly update = (input: EyeInput, lids: Lids): void => {
    const axes = this.#axesOf(input);
    const { base } = this.#parts;
    KeyWeights.lineWeights(this.#lines, { base, axes });
    this.#accumulate(axes);
    this.#settle(lids);
    KeyWeights.pictureWeights(this.#pictures, { base, axes });
    for (const [name, quad] of this.#parts.quads) {
      quad.weigh(this.#pictures.get(name));
    }
  };

  public readonly under = (map: EyeMap): readonly Drawn[] => {
    const { crease, under, corner } = this.#parts;
    const drawn: Drawn[] = pipe(
      [crease, under],
      Arr.getSomes,
      Arr.map((quad) => this.#placed(quad, { dy: NO_AMOUNT, map, alpha: FULL })),
    );
    const alpha = Curves.sstep(EYE.cornerFrom, EYE.cornerTo, this.#apert);
    if (Option.isSome(corner) && alpha > EYE.visible) {
      drawn.push(this.#placed(corner.value, { dy: NO_AMOUNT, map, alpha }));
    }
    return drawn;
  };

  public readonly lash = (dy: number, map: EyeMap): readonly Drawn[] => {
    const drawn: Drawn[] = [];
    for (const quad of this.#parts.quads.values()) {
      if (quad.weight > EYE.visible) {
        drawn.push(this.#placed(quad, { dy, map, alpha: quad.weight }));
      }
    }
    return drawn;
  };

  readonly #has = (name: string): boolean => this.#parts.quads.has(name);

  readonly #axesOf = (input: EyeInput): Axes => {
    const clamped = Curves.clamp(input.open, NO_AMOUNT, EYE.wide);
    const raw = Math.min(clamped, FULL);
    const smiles = this.#has("smileClosed") && this.#has("smileNarrow");
    return {
      open: this.#restOf(clamped),
      raw,
      smile: Number(smiles) * Curves.clamp(input.smile, NO_AMOUNT, FULL),
      sad: Number(this.#has("sad")) * Curves.clamp(-input.tilt, NO_AMOUNT, FULL) * raw,
      glare: Number(this.#has("glare")) * Curves.clamp(input.tilt, NO_AMOUNT, FULL) * raw,
      jito: Number(this.#has("jito")) * Curves.clamp(input.jito, NO_AMOUNT, FULL) * raw,
      shut: Number(this.#has("shut")) * Curves.clamp(input.shut, NO_AMOUNT, FULL),
    };
  };

  readonly #restOf = (open: number): number => {
    const { rest } = this.#parts;
    if (rest >= FULL) {
      return open;
    }
    if (open <= FULL) {
      return open * rest;
    }
    return rest + ((open - FULL) * (EYE.wide - rest)) / EYE.wideSpan;
  };

  readonly #add = (shape: LidShape, weight: number): void => {
    if (weight === NO_AMOUNT) {
      return;
    }
    for (let index = START; index < this.#count; index += STEP) {
      this.#top[index] = read(this.#top, index) + weight * read(shape.top, index);
      this.#bottom[index] = read(this.#bottom, index) + weight * read(shape.bottom, index);
      this.#lid[index] = read(this.#lid, index) + weight * read(shape.lid, index);
    }
  };

  readonly #shapeOf = (name: string): Option.Option<LidShape> =>
    Option.map(Option.fromNullishOr(this.#parts.quads.get(name)), (quad) => quad.shape);

  readonly #accumulate = (axes: Axes): void => {
    this.#top.fill(NO_AMOUNT);
    this.#bottom.fill(NO_AMOUNT);
    this.#lid.fill(NO_AMOUNT);
    for (const [name, weight] of this.#lines.entries()) {
      if (weight !== NO_AMOUNT) {
        Option.map(this.#shapeOf(name), (shape) => {
          this.#add(shape, weight);
        });
      }
    }
    const mood = axes.sad + axes.glare + axes.jito;
    if (mood > NO_AMOUNT) {
      this.#add(this.#parts.open.shape, -mood);
      this.#addMood(axes);
    }
  };

  readonly #addMood = (axes: Axes): void => {
    for (const [name, weight] of [
      ["sad", axes.sad],
      ["glare", axes.glare],
      ["jito", axes.jito],
    ] as const) {
      if (weight !== NO_AMOUNT) {
        Option.map(this.#shapeOf(name), (shape) => {
          this.#add(shape, weight);
        });
      }
    }
  };

  readonly #settle = (lids: Lids): void => {
    let apert = NO_AMOUNT;
    let full = NO_AMOUNT;
    const open = this.#parts.open.shape;
    for (let index = START; index < this.#count; index += STEP) {
      apert += this.#settleColumn(index, lids);
      full += read(open.lid, index) - read(open.bottom, index);
    }
    this.#apert = apert / Math.max(full, FULL);
  };

  readonly #merge = (index: number): void => {
    const top = this.#top;
    const bottom = this.#bottom;
    const lid = this.#lid;
    if (read(lid, index) < read(bottom, index)) {
      const middle = (read(lid, index) + read(bottom, index)) / HALVES;
      lid[index] = middle;
      bottom[index] = middle;
    }
    if (read(top, index) > read(bottom, index) - EYE.lidGap) {
      top[index] = read(bottom, index) - EYE.lidGap;
    }
  };

  readonly #settleColumn = (index: number, lids: Lids): number => {
    this.#merge(index);
    const bottom = read(this.#bottom, index);
    const lid = read(this.#lid, index);
    const height = lid - bottom;
    lids.upper[index] = bottom - Math.min(EYE.dip, height);
    lids.lower[index] = Math.max(lid + Math.min(EYE.rise, height), read(lids.upper, index));
    return height;
  };

  readonly #placed = (
    quad: KeyQuad,
    at: { readonly dy: number; readonly map: EyeMap; readonly alpha: number },
  ): Drawn => {
    for (let index = START; index <= quad.columns; index += STEP) {
      this.#placeColumn(quad, { index, dy: at.dy, map: at.map });
    }
    return { layer: quad.layer, strip: quad.strip, alpha: at.alpha };
  };

  readonly #placeColumn = (
    quad: KeyQuad,
    at: { readonly index: number; readonly dy: number; readonly map: EyeMap },
  ): void => {
    const column = quad.column[at.index] ?? NO_AMOUNT;
    const first = at.index * ROWS;
    const bottom = read(this.#bottom, column);
    const flat = read(quad.shape.lid, column) - read(quad.shape.bottom, column) < EYE.flat;
    const parts: Column = {
      top: read(this.#top, column),
      bottom,
      lid: Branch.pick(flat, bottom, read(this.#lid, column)),
      restTop: read(quad.rest, first * AXES + AXIS.y),
      restBottom: read(quad.rest, (first + ROWS - STEP) * AXES + AXIS.y),
      shape: quad.shape,
      index: column,
      above: quad.above,
    };
    const x = at.map.lashX(read(quad.rest, first * AXES));
    for (let row = START; row < ROWS; row += STEP) {
      at.map.apply(point.set(x, rowY(row, parts) + at.dy));
      quad.strip.positions.set([point.x, point.y], (first + row) * AXES);
    }
  };
}

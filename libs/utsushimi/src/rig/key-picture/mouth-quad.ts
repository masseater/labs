import { AXES, ENDS, FULL, HALVES, NO_AMOUNT, START, STEP } from "#/consts.ts";
import { Curves } from "#/num.ts";
import type { KeyMouthShape, Layer } from "#/rig/load-avatar/index.ts";
import { Cells } from "#/vec.ts";

import type { Strip } from "./key-quad.ts";

/** @hime5 utsushimi.mouth-quad.mouth-grid */
export const MOUTH_GRID = { columns: 24, rows: 7, padX: 9, padY: 7, stroke: 6 };

const { read } = Cells;

/** @hime5 utsushimi.mouth-quad.mouth-columns */
export const MOUTH_COLUMNS = MOUTH_GRID.columns + ENDS + STEP;

/** @hime5 utsushimi.mouth-quad.before */
const BEFORE = -1;

/** @hime5 utsushimi.mouth-quad.after */
const AFTER = 2;

/** @hime5 utsushimi.mouth-quad.outline */
export interface Outline {
  readonly left: number;
  readonly right: number;
  readonly upper: Float32Array;
  readonly lower: Float32Array;
}

const outlineRows = (outline: Outline, along: number): readonly number[] => {
  const count = outline.upper.length;
  const at = along * (count - STEP);
  const index = Math.min(Math.floor(at), count - ENDS);
  const ratio = at - index;
  const upper = Curves.lerp(read(outline.upper, index), read(outline.upper, index + STEP), ratio);
  const lower = Math.max(
    Curves.lerp(read(outline.lower, index), read(outline.lower, index + STEP), ratio),
    upper + STEP,
  );
  const stroke = Math.min(MOUTH_GRID.stroke, (lower - upper) / HALVES);
  return [
    upper - MOUTH_GRID.padY,
    upper,
    upper + stroke,
    (upper + lower) / HALVES,
    lower - stroke,
    lower,
    lower + MOUTH_GRID.padY,
  ];
};

const outlineX = (outline: Outline, place: number): number => {
  if (place < NO_AMOUNT) {
    return outline.left - MOUTH_GRID.padX;
  }
  if (place > FULL) {
    return outline.right + MOUTH_GRID.padX;
  }
  return outline.left + (outline.right - outline.left) * place;
};

const placeOf = (column: number): number => {
  if (column === NO_AMOUNT) {
    return BEFORE;
  }
  if (column === MOUTH_COLUMNS - STEP) {
    return AFTER;
  }
  return Curves.clamp((column - STEP) / MOUTH_GRID.columns, NO_AMOUNT, FULL);
};

const indicesOf = (): Uint16Array => {
  const indices: number[] = [];
  const { rows } = MOUTH_GRID;
  for (let column = START; column < MOUTH_COLUMNS - STEP; column += STEP) {
    for (let row = START; row < rows - STEP; row += STEP) {
      const vertex = column * rows + row;
      indices.push(
        vertex,
        vertex + rows,
        vertex + STEP,
        vertex + STEP,
        vertex + rows,
        vertex + rows + STEP,
      );
    }
  }
  return Uint16Array.from(indices);
};

const uvsOf = (outline: Outline, layer: Layer): Float32Array => {
  const uvs = new Float32Array(MOUTH_COLUMNS * MOUTH_GRID.rows * AXES);
  for (let column = START; column < MOUTH_COLUMNS; column += STEP) {
    const place = placeOf(column);
    const x = outlineX(outline, place);
    const rows = outlineRows(outline, Curves.clamp(place, NO_AMOUNT, FULL));
    for (let row = START; row < MOUTH_GRID.rows; row += STEP) {
      uvs.set(
        [(x - layer.left) / layer.width, (Cells.at(rows, row) - layer.top) / layer.height],
        (column * MOUTH_GRID.rows + row) * AXES,
      );
    }
  }
  return uvs;
};

export class MouthQuad {
  public readonly name: string;
  public readonly layer: Layer;
  public readonly outline: Outline;
  public readonly open: boolean;
  public readonly places: Float32Array;
  public readonly strip: Strip;
  #weight = NO_AMOUNT;

  public constructor(
    name: string,
    parts: { readonly layer: Layer; readonly shape: KeyMouthShape },
  ) {
    const { layer, shape } = parts;
    this.name = name;
    this.layer = layer;
    this.outline = {
      left: shape.xa,
      right: shape.xb,
      upper: Float32Array.from(shape.upper),
      lower: Float32Array.from(shape.lower),
    };
    this.open = shape.open === true;
    this.places = new Float32Array(MOUTH_COLUMNS);
    for (let column = START; column < MOUTH_COLUMNS; column += STEP) {
      this.places[column] = placeOf(column);
    }
    this.strip = {
      positions: new Float32Array(MOUTH_COLUMNS * MOUTH_GRID.rows * AXES),
      uvs: uvsOf(this.outline, layer),
      indices: indicesOf(),
    };
  }

  public get weight(): number {
    return this.#weight;
  }

  public readonly weigh = (weight: number): void => {
    this.#weight = weight;
  };
}

/** @hime5 utsushimi.mouth-quad.mouth-outline */
export const MouthOutline = { rows: outlineRows, x: outlineX };

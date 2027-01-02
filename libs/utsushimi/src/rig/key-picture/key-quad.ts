import { AXES, HALVES, NO_AMOUNT, START, STEP } from "#/consts.ts";
import { Curves } from "#/num.ts";
import type { KeyEyeShape, Layer } from "#/rig/load-avatar/index.ts";
import { Cells } from "#/vec.ts";

import { LID_SPLIT } from "./lower-third.ts";

/** @hime5 utsushimi.key-quad.rows */
export const ROWS = 8;

/** @hime5 utsushimi.key-quad.quad */
const QUAD = { cellWidth: 9, minColumns: 6 };

const { read } = Cells;

/** @hime5 utsushimi.key-quad.lid-shape */
export interface LidShape {
  readonly top: Float32Array;
  readonly bottom: Float32Array;
  readonly lid: Float32Array;
  readonly closed: boolean;
}

export const lidShapeOf = (shape: KeyEyeShape): LidShape => ({
  top: Float32Array.from(shape.top),
  bottom: Float32Array.from(shape.bottom),
  lid: Float32Array.from(shape.lid),
  closed: shape.closed === true,
});

/** @hime5 utsushimi.key-quad.drawn */
export interface Drawn {
  readonly layer: Layer;
  readonly strip: Strip;
  readonly alpha: number;
}

/** @hime5 utsushimi.key-quad.strip */
export interface Strip {
  readonly positions: Float32Array;
  readonly uvs: Float32Array;
  readonly indices: Uint16Array;
}

const rowsOf = (shape: LidShape, column: number, layer: Layer): readonly number[] => {
  const top = read(shape.top, column);
  const bottom = Math.max(read(shape.bottom, column), top + STEP);
  const lid = Math.max(read(shape.lid, column), bottom);
  return [
    Math.min(layer.top, top - STEP),
    top,
    (top + bottom) / HALVES,
    bottom,
    bottom + (lid - bottom) / LID_SPLIT.parts,
    bottom + (LID_SPLIT.lower * (lid - bottom)) / LID_SPLIT.parts,
    lid,
    Math.max(layer.top + layer.height, lid + STEP),
  ];
};

const indicesOf = (columns: number): Uint16Array => {
  const indices: number[] = [];
  for (let column = START; column < columns; column += STEP) {
    for (let row = START; row < ROWS - STEP; row += STEP) {
      const vertex = column * ROWS + row;
      indices.push(
        vertex,
        vertex + ROWS,
        vertex + STEP,
        vertex + STEP,
        vertex + ROWS,
        vertex + ROWS + STEP,
      );
    }
  }
  return Uint16Array.from(indices);
};

/** @hime5 utsushimi.key-quad.eye-span */
export interface EyeSpan {
  readonly left: number;
  readonly count: number;
}

/** @hime5 utsushimi.key-quad.built */
interface Built {
  readonly columns: number;
  readonly column: Int16Array;
  readonly rest: Float32Array;
  readonly strip: Strip;
}

const fillColumn = (
  index: number,
  parts: {
    readonly layer: Layer;
    readonly shape: LidShape;
    readonly eye: EyeSpan;
    readonly built: Built;
  },
): Built => {
  const { layer, built } = parts;
  const x = layer.left + (layer.width * index) / built.columns;
  const column = Curves.clamp(Math.round(x - parts.eye.left), NO_AMOUNT, parts.eye.count - STEP);
  built.column.set([column], index);
  for (const [row, y] of rowsOf(parts.shape, column, layer).entries()) {
    const vertex = (index * ROWS + row) * AXES;
    built.rest.set([x, y], vertex);
    built.strip.uvs.set([index / built.columns, (y - layer.top) / layer.height], vertex);
  }
  return built;
};

const build = (parts: {
  readonly layer: Layer;
  readonly shape: LidShape;
  readonly eye: EyeSpan;
}): Built => {
  const columns = Math.max(QUAD.minColumns, Math.ceil(parts.layer.width / QUAD.cellWidth));
  const vertices = (columns + STEP) * ROWS;
  const built: Built = {
    columns,
    column: new Int16Array(columns + STEP),
    rest: new Float32Array(vertices * AXES),
    strip: {
      positions: new Float32Array(vertices * AXES),
      uvs: new Float32Array(vertices * AXES),
      indices: indicesOf(columns),
    },
  };
  for (let index = START; index <= columns; index += STEP) {
    fillColumn(index, { ...parts, built });
  }
  return built;
};

export class KeyQuad {
  public readonly name: string;
  public readonly layer: Layer;
  public readonly shape: LidShape;
  public readonly above: number;
  public readonly columns: number;
  public readonly column: Int16Array;
  public readonly rest: Float32Array;
  public readonly strip: Strip;
  #weight = NO_AMOUNT;

  public constructor(
    name: string,
    parts: {
      readonly layer: Layer;
      readonly shape: LidShape;
      readonly above: number;
      readonly eye: EyeSpan;
    },
  ) {
    this.name = name;
    this.layer = parts.layer;
    this.shape = parts.shape;
    this.above = parts.above;
    ({
      columns: this.columns,
      column: this.column,
      rest: this.rest,
      strip: this.strip,
    } = build(parts));
  }

  public get weight(): number {
    return this.#weight;
  }

  public readonly weigh = (weight: number): void => {
    this.#weight = weight;
  };
}

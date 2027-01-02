import { AXES, ENDS, START, STEP } from "#/consts.ts";

import type { MeshData } from "./mesh.ts";

/** @hime5 utsushimi.grid.rect */
export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** @hime5 utsushimi.grid.grid-data */
export interface GridData extends MeshData {
  readonly rest: Float32Array;
}

/** @hime5 utsushimi.grid.shape */
interface Shape {
  readonly columns: number;
  readonly rows: number;
}

const gridIndices = ({ columns, rows }: Shape): Uint16Array => {
  const indices: number[] = [];
  for (let row = START; row < rows; row += STEP) {
    for (let column = START; column < columns; column += STEP) {
      const at = row * (columns + STEP) + column;
      indices.push(
        at,
        at + STEP,
        at + columns + STEP,
        at + STEP,
        at + columns + ENDS,
        at + columns + STEP,
      );
    }
  }
  return Uint16Array.from(indices);
};

const gridPoints = (
  rect: Rect,
  { columns, rows }: Shape,
): readonly [Float32Array, Float32Array] => {
  const count = (columns + STEP) * (rows + STEP);
  const rest = new Float32Array(count * AXES);
  const uvs = new Float32Array(count * AXES);
  for (let at = START; at < count; at += STEP) {
    const column = at % (columns + STEP);
    const row = Math.floor(at / (columns + STEP));
    rest.set(
      [rect.left + (rect.width * column) / columns, rect.top + (rect.height * row) / rows],
      at * AXES,
    );
    uvs.set([column / columns, row / rows], at * AXES);
  }
  return [rest, uvs];
};

const gridData = (rect: Rect, cell: number): GridData => {
  const shape = {
    columns: Math.max(ENDS, Math.ceil(rect.width / cell)),
    rows: Math.max(ENDS, Math.ceil(rect.height / cell)),
  };
  const [rest, uvs] = gridPoints(rect, shape);
  return { rest, uvs, positions: new Float32Array(rest.length), indices: gridIndices(shape) };
};

/** @hime5 utsushimi.grid.grid */
export const Grid = { data: gridData };

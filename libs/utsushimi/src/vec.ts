import { NO_AMOUNT } from "./consts.ts";

export class Vec {
  #x = NO_AMOUNT;
  #y = NO_AMOUNT;

  public get x(): number {
    return this.#x;
  }

  public get y(): number {
    return this.#y;
  }

  public readonly set = (x: number, y: number): this => {
    this.#x = x;
    this.#y = y;
    return this;
  };

  public readonly copy = (from: Vec): this => {
    this.#x = from.x;
    this.#y = from.y;
    return this;
  };
}

const read = (values: Float32Array, index: number): number => values[index] ?? NO_AMOUNT;

const at = (values: readonly number[], index: number): number => values[index] ?? NO_AMOUNT;

/** @hime5 utsushimi.vec.cells */
export const Cells = { read, at };

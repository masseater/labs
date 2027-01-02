import { Option, Predicate, String as Str } from "effect";

import { HARNESS_SEED, seededDraw } from "#/compare-upstream/index.ts";

/** @hime5 utsushimi.harness-init.name */
const NAME = "getContext";
Math.random = seededDraw(HARNESS_SEED);

const options = (given: unknown): { readonly preserveDrawingBuffer: boolean } => {
  if (Predicate.isObject(given)) {
    return { ...given, preserveDrawingBuffer: true };
  }
  return { preserveDrawingBuffer: true };
};

const keepBuffer = (kind: string, given: unknown): unknown => {
  if (Str.startsWith("webgl")(kind)) {
    return options(given);
  }
  return given;
};

/** @hime5 utsushimi.harness-init.descriptor */
const DESCRIPTOR = Option.fromNullishOr(
  Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, NAME),
);

for (const descriptor of Option.toArray(DESCRIPTOR)) {
  const original: unknown = descriptor.value;
  if (Predicate.isFunction(original)) {
    Object.defineProperty(HTMLCanvasElement.prototype, NAME, {
      ...descriptor,
      value(this: HTMLCanvasElement, kind: string, given?: unknown): unknown {
        const context: unknown = original.call(this, kind, keepBuffer(kind, given));
        return context;
      },
    });
  }
}

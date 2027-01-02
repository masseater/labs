import { Array as Arr, Option } from "effect";
import { createProgram } from "twgl.js";

import { FRAGMENT_SHADER, VERTEX_SHADER } from "./shaders.ts";

/** @hime5 utsushimi.program.position-slot */
const POSITION_SLOT = 0;

/** @hime5 utsushimi.program.uv-slot */
const UV_SLOT = 1;

/** @hime5 utsushimi.program.line-break */
const LINE_BREAK = "\n";

/** @hime5 utsushimi.program.uniforms */
export interface Uniforms {
  readonly view: WebGLUniformLocation | null;
  readonly texture: WebGLUniformLocation | null;
  readonly mask: WebGLUniformLocation | null;
  readonly alpha: WebGLUniformLocation | null;
  readonly mode: WebGLUniformLocation | null;
  readonly select: WebGLUniformLocation | null;
  readonly selectAlso: WebGLUniformLocation | null;
  readonly tint: WebGLUniformLocation | null;
}

const link = (gl: WebGL2RenderingContext): WebGLProgram => {
  const reasons: string[] = [];
  const program = createProgram(gl, [VERTEX_SHADER, FRAGMENT_SHADER], {
    attribLocations: { aPos: POSITION_SLOT, aUV: UV_SLOT },
    errorCallback: (reason: string) => {
      reasons.push(reason);
    },
  });
  return Option.getOrThrowWith(
    Option.fromNullishOr(program),
    () => new Error(Arr.join(reasons, LINE_BREAK)),
  );
};

export const setUpProgram = (gl: WebGL2RenderingContext): Uniforms => {
  const program = link(gl);
  gl.useProgram(program);
  return {
    view: gl.getUniformLocation(program, "uView"),
    texture: gl.getUniformLocation(program, "uTex"),
    mask: gl.getUniformLocation(program, "uMask"),
    alpha: gl.getUniformLocation(program, "uAlpha"),
    mode: gl.getUniformLocation(program, "uMode"),
    select: gl.getUniformLocation(program, "uSel1"),
    selectAlso: gl.getUniformLocation(program, "uSel2"),
    tint: gl.getUniformLocation(program, "uTint"),
  };
};

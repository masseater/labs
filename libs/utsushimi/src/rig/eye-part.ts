import { Array as Arr, String as Str, pipe, Number as Numeric } from "effect";

import { Branch } from "#/branch.ts";
import { FULL, MIDPOINT, NO_AMOUNT, SQUARE } from "#/consts.ts";
import { EYE_L, EYE_R, FACE } from "#/gl/index.ts";
import type { Selector } from "#/gl/index.ts";
import { Curves } from "#/num.ts";
import { Vec } from "#/vec.ts";

import type { Eye } from "./eye.ts";
import { EYE_SIDE } from "./key-picture/index.ts";
import type { EyeSide } from "./key-picture/index.ts";
import type { Layer } from "./load-avatar/index.ts";
import { PART_DEFAULTS } from "./part.ts";
import type { Part, Scene } from "./part.ts";

/** @hime5 utsushimi.eye-part.iris */
const IRIS = /瞳ベース|瞳孔|^ハイライト|ハート|しいたけ|ぐるぐる|闇/u;

/** @hime5 utsushimi.eye-part.pupil-hiders */
const PUPIL_HIDERS: Arr.NonEmptyReadonlyArray<string> = ["ハート", "しいたけ", "ぐるぐる"];

/** @hime5 utsushimi.eye-part.lens */
const LENS = {
  gain: 4,
  power: 2.2,
  sizeX: 0.32,
  sizeY: 0.28,
  base: 0.15,
  squeeze: 0.45,
  iris: 0.2,
  gazeX: 20,
  gazeY: 13,
  drop: 10,
  highlightLag: 0.8,
  highlightJig: 1.4,
};

/** @hime5 utsushimi.eye-part.white */
const WHITE = { from: 0.05, to: 0.16 };

/** @hime5 utsushimi.eye-part.brow */
const BROW = { turn: 0.3, bend: 11, defaultAmp: 16 };

/** @hime5 utsushimi.eye-part.follow */
const FOLLOW = { cell: 20, blend: 50 };

/** @hime5 utsushimi.eye-part.cell */
const CELL = { iris: 8, lid: 12, brow: 14 };

const selectorOf = (side: EyeSide): Selector => Branch.pick(side === EYE_SIDE.right, EYE_R, EYE_L);

const lensWeight = (eye: Eye, at: Vec): number => {
  const [lensX, lensY] = eye.lens;
  const dx = at.x - eye.centerX;
  const dy = at.y - eye.centerY;
  const spread = (dx * dx) / (lensX * lensX) + (dy * dy) / (lensY * lensY);
  if (spread < FULL) {
    return (FULL - spread) ** LENS.power;
  }
  return NO_AMOUNT;
};

const irisDeform = (scene: Scene, eye: Eye, highlight: boolean): Part["deform"] => {
  const lag = Branch.pick(highlight, LENS.highlightLag, FULL);
  const jiggle = Branch.pick(highlight, LENS.highlightJig, FULL);
  return (at) => {
    const { jig, state } = eye;
    const { eyeTune, user } = scene;
    const weight = lensWeight(eye, at);
    const puru = eyeTune.puru * user.puru;
    const lens = eyeTune.lens * user.puru * weight * LENS.gain;
    const shimmer = eyeTune.shimmer * user.puru * LENS.gain * weight * jig.shimmer;
    const grow = FULL + LENS.iris * scene.face.irisSize;
    at.set(
      eye.centerX +
        (at.x - eye.centerX) *
          (FULL + puru * jig.px * (LENS.base + lens * LENS.sizeX) + shimmer) *
          grow +
        jig.jx * jiggle +
        state.gazeX * LENS.gazeX * lag,
      eye.centerY +
        (at.y - eye.centerY) *
          (FULL + puru * jig.py * (LENS.base + lens * LENS.sizeY) - shimmer * LENS.squeeze) *
          grow +
        jig.jy * jiggle +
        state.gazeY * LENS.gazeY * lag +
        (FULL - Math.min(state.open, FULL)) * LENS.drop,
    );
    eye.group.apply(at);
  };
};

const pupilAlpha = (scene: Scene): number =>
  FULL -
  pipe(
    PUPIL_HIDERS,
    Arr.map((name) => scene.diffs.get(name) ?? NO_AMOUNT),
    Arr.max(Numeric.Order),
  );

const irisPart = (scene: Scene, layer: Layer, side: EyeSide): Part => ({
  ...PART_DEFAULTS,
  cell: CELL.iris,
  first: FACE,
  second: selectorOf(side),
  deform: irisDeform(scene, scene.eyes[side], Str.startsWith("ハイライト")(layer.name)),
  alpha: (): number => {
    if (Str.startsWith("瞳孔")(layer.name)) {
      return pupilAlpha(scene);
    }
    return FULL;
  },
});

const lidPart = (scene: Scene, layer: Layer, side: EyeSide): Part => {
  const eye = scene.eyes[side];
  const white = Str.startsWith("白目")(layer.name);
  const shadow = Str.startsWith("白目影")(layer.name);
  const lift = new Vec();
  return {
    ...PART_DEFAULTS,
    cell: CELL.lid,
    first: FACE,
    second: Branch.pick(shadow, selectorOf(side), PART_DEFAULTS.second),
    deform: (at): void => {
      const dy = eye.lidDy(lift.copy(at));
      eye.group.apply(at.set(at.x, at.y + dy));
    },
    alpha: (): number => {
      if (white) {
        return Curves.sstep(WHITE.from, WHITE.to, eye.keyEye.apert);
      }
      return FULL;
    },
  };
};

const eyePart = (scene: Scene, layer: Layer, side: EyeSide): Part => {
  if (IRIS.test(layer.name)) {
    return irisPart(scene, layer, side);
  }
  return lidPart(scene, layer, side);
};

const browPart = (scene: Scene, layer: Layer, side: EyeSide): Part => {
  const group = scene.brows[side];
  const turn = Branch.pick(side === EYE_SIDE.right, FULL, -FULL);
  const amp = scene.spec.browAmp ?? BROW.defaultAmp;
  return {
    ...PART_DEFAULTS,
    cell: CELL.brow,
    deform: (at): void => {
      const { face } = scene;
      const angle = face.browAngle * turn * BROW.turn;
      const lx = at.x - group.anchorX;
      const ly = at.y - group.anchorY;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const bend =
        -face.browForm *
        BROW.bend *
        (FULL - Math.min(FULL, (lx / (MIDPOINT * layer.width)) ** SQUARE));
      group.apply(
        at.set(
          group.anchorX + lx * cos - ly * sin,
          group.anchorY + lx * sin + ly * cos - face.browY * amp + bend,
        ),
      );
    },
  };
};

const eyeFollowPart = (scene: Scene, first: Selector): Part => {
  const right = new Vec();
  const left = new Vec();
  const { centerX } = scene.rig.head;
  return {
    ...PART_DEFAULTS,
    cell: FOLLOW.cell,
    first,
    deform: (at): void => {
      const weight = Curves.sstep(centerX - FOLLOW.blend, centerX + FOLLOW.blend, at.x);
      scene.eyes.R.group.apply(right.copy(at));
      scene.eyes.L.group.apply(left.copy(at));
      at.set(Curves.lerp(right.x, left.x, weight), Curves.lerp(right.y, left.y, weight));
    },
  };
};

/** @hime5 utsushimi.eye-part.eye-parts */
export const EyeParts = { eyePart, browPart, eyeFollowPart };

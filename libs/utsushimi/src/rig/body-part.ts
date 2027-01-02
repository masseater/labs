import { Branch } from "#/branch.ts";
import { FULL, NO_AMOUNT } from "#/consts.ts";
import { FACE, UNMASKED } from "#/gl/index.ts";
import type { Selector } from "#/gl/index.ts";
import { Curves } from "#/num.ts";
import { Vec } from "#/vec.ts";

import { earDeform } from "./frame.ts";
import type { Rig } from "./hair-sway/index.ts";
import { Geometry, HEAD } from "./head-space/index.ts";
import { PART_DEFAULTS } from "./part.ts";
import type { Part } from "./part.ts";

/** @hime5 utsushimi.body-part.neck */
const NECK = {
  cell: 40,
  pinchFrom: 985,
  pinchTo: 1130,
  pinch: 0.3,
  followFrom: 1060,
  followTo: 1300,
  follow: 0.55,
  hideFrom: 985,
  hideTo: 1045,
};

/** @hime5 utsushimi.body-part.cell */
const CELL = { body: 60, skin: 28, contour: 24, line: 20, ear: 24 };

/** @hime5 utsushimi.body-part.head-point */
const headPoint = new Vec();

/** @hime5 utsushimi.body-part.skin-point */
const skinPoint = new Vec();

const neckX = (complete: boolean, at: Vec): number => {
  if (complete) {
    return at.x;
  }
  return (
    HEAD.bodyX +
    (at.x - HEAD.bodyX) *
      Curves.lerp(NECK.pinch, FULL, Curves.sstep(NECK.pinchFrom, NECK.pinchTo, at.y))
  );
};

const followHead = (rig: Rig, at: Vec, from: Vec): Vec => {
  const weight = (FULL - Curves.sstep(NECK.followFrom, NECK.followTo, from.y)) * NECK.follow;
  if (weight <= NO_AMOUNT) {
    return at;
  }
  const { pose } = rig.head;
  const rx = from.x - HEAD.rollX;
  const ry = from.y - HEAD.rollY;
  headPoint.set(
    HEAD.rollX + rx * pose.cosR - ry * pose.sinR + pose.offsetX,
    HEAD.rollY + rx * pose.sinR + ry * pose.cosR + pose.offsetY,
  );
  return at.set(Curves.lerp(at.x, headPoint.x, weight), Curves.lerp(at.y, headPoint.y, weight));
};

const hideUnderChin = (rig: Rig, at: Vec, from: Vec): Vec => {
  const hide = FULL - Curves.sstep(NECK.hideFrom, NECK.hideTo, from.y);
  if (hide <= NO_AMOUNT) {
    return at;
  }
  Geometry.surfMap(rig.head, rig.surfaces.skin, skinPoint.copy(from));
  Geometry.headPose(rig.head, skinPoint);
  return at.set(Curves.lerp(at.x, skinPoint.x, hide), Curves.lerp(at.y, skinPoint.y, hide));
};

const neckPart = (rig: Rig, complete: boolean): Part => {
  const from = new Vec();
  return {
    ...PART_DEFAULTS,
    cell: NECK.cell,
    deform: (at): void => {
      from.set(neckX(complete, at), at.y);
      Geometry.bodyT(rig.head, at.copy(from));
      followHead(rig, at, from);
      if (!complete) {
        hideUnderChin(rig, at, from);
      }
    },
  };
};

const bodyPart = (rig: Rig): Part => ({
  ...PART_DEFAULTS,
  cell: CELL.body,
  deform: (at): void => {
    Geometry.bodyT(rig.head, at);
  },
});

const skinPart = (rig: Rig, first: Selector): Part => {
  const surface = Branch.pick(first === FACE, rig.surfaces.shade, rig.surfaces.skin);
  return {
    ...PART_DEFAULTS,
    cell: CELL.skin,
    first,
    deform: (at): void => {
      Geometry.surfMap(rig.head, surface, at);
      Geometry.headPose(rig.head, at);
    },
  };
};

const contourPart = (rig: Rig, name: string): Part => {
  const line = name === "輪郭線";
  const surface = Branch.pick(name === "頬", rig.surfaces.shade, rig.surfaces.skin);
  return {
    ...PART_DEFAULTS,
    cell: Branch.pick(line, CELL.line, CELL.contour),
    first: Branch.pick(line || name === "輪郭ベース", UNMASKED, FACE),
    deform: (at): void => {
      Geometry.surfMap(rig.head, surface, at);
      Geometry.headPose(rig.head, at);
    },
  };
};

const earPart = (rig: Rig): Part => ({
  ...PART_DEFAULTS,
  cell: CELL.ear,
  deform: earDeform(rig),
});

/** @hime5 utsushimi.body-part.body-parts */
export const BodyParts = { neckPart, bodyPart, skinPart, contourPart, earPart };

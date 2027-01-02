import { Option, pipe } from "effect";

import { FULL, HALVES, NO_AMOUNT, SQUARE } from "#/consts.ts";
import { Curves } from "#/num.ts";
import type { Vec } from "#/vec.ts";

import { HEAD } from "./head.ts";
import type { Head } from "./head.ts";
import type { Surface } from "./surfaces.ts";

/** @hime5 utsushimi.geometry.surface */
const SURFACE = {
  fold: 0.8,
  foldPower: 1.5,
  tiny: 1e-4,
  span: 1.2,
  nearPower: 1.5,
  crownFrom: 0.06,
  crownTo: 0.41,
  crownShift: 0.2,
};

/** @hime5 utsushimi.geometry.face-down */
const FACE_DOWN = {
  edge: 0.8,
  bulge: 0.14,
  rise: 0.25,
  half: 0.5,
  bandFrom: 600,
  bandTo: 760,
  fadeFrom: 980,
  fadeTo: 1120,
};

/** @hime5 utsushimi.geometry.pitch */
const PITCH = { up: 1.3, down: 1.35 };

/** @hime5 utsushimi.geometry.body */
const BODY = {
  reach: 1200,
  reachMax: 1.3,
  sway: 0.18,
  stretch: 0.003,
  lift: 6,
  shoulderReach: 600,
  shoulder: 0.5,
};

/** @hime5 utsushimi.geometry.row */
interface Row {
  readonly y: number;
  readonly radius: number;
  readonly across: number;
  readonly bell: number;
  readonly near: number;
  readonly far: number;
  readonly side: number;
  readonly turn: number;
}

const rowOf = (head: Head, surface: Surface, at: Vec): Row => {
  const radius = surface.radius(at.y);
  const across = Curves.clamp((at.x - head.centerX) / radius, -FULL, FULL);
  const side = Curves.signOf(head.pose.sinY);
  const facing = across * side;
  return {
    y: at.y,
    radius,
    across,
    bell: FULL - Math.abs(across) ** SURFACE.foldPower,
    near: ((FULL - facing) / HALVES) ** SURFACE.nearPower,
    far: ((FULL + facing) / HALVES) ** SQUARE,
    side,
    turn: Math.abs(head.pose.sinY),
  };
};

/** @hime5 utsushimi.geometry.yaw-depth */
interface YawDepth {
  readonly near: number;
  readonly amount: number;
}

const yawDepth = (head: Head, surface: Surface, row: Row): YawDepth => {
  const { depth } = head.tune;
  const base = surface.edge(row.y) * surface.depth * depth;
  const raw = (surface.center(row.y) - surface.edge(row.y)) * surface.depth * depth;
  const limit = Math.min(
    (SURFACE.fold * row.radius) / (SURFACE.foldPower * Math.max(row.turn, SURFACE.tiny)),
    SURFACE.span * row.radius,
  );
  const amount = Curves.clamp(raw, -limit, limit);
  return { near: base + amount * row.bell, amount };
};

const faceDownWeight = (row: Row): number =>
  Curves.sstep(FACE_DOWN.bandFrom, FACE_DOWN.bandTo, row.y) *
  (FULL - Curves.sstep(FACE_DOWN.fadeFrom, FACE_DOWN.fadeTo, row.y)) *
  row.far;

const faceDownTurn = (row: Row): number =>
  (FACE_DOWN.half * Math.tanh(row.turn / FACE_DOWN.rise)) /
  Math.tanh(FACE_DOWN.half / FACE_DOWN.rise);

const isFacingDown = (head: Head, surface: Surface): boolean =>
  head.tune.faceDown > NO_AMOUNT && head.pose.down > NO_AMOUNT && Option.isSome(surface.downEdge);

const pitchEdgeOf = (head: Head, surface: Surface, row: Row): number => {
  const pitch = pipe(
    surface.pitchEdge,
    Option.getOrElse(() => surface.edge),
  );
  const edge = pipe(
    surface.downEdge,
    Option.filter(() => head.pose.down > NO_AMOUNT),
    Option.getOrElse(() => pitch),
  )(row.y);
  if (!isFacingDown(head, surface) || Option.isNone(surface.faceDownEdge)) {
    return edge;
  }
  const { faceDown } = head.tune;
  return (
    Curves.lerp(edge, surface.faceDownEdge.value(row.y), Math.min(faceDown, FULL)) +
    faceDown * FACE_DOWN.edge * head.faceRadius * faceDownTurn(row) * faceDownWeight(row)
  );
};

const faceDownBulge = (head: Head, surface: Surface, row: Row): number => {
  if (
    Option.isNone(surface.pitchEdge) ||
    !isFacingDown(head, surface) ||
    Option.isNone(surface.faceDownEdge)
  ) {
    return NO_AMOUNT;
  }
  return (
    head.tune.faceDown * FACE_DOWN.bulge * -head.pose.sinP * faceDownWeight(row) * faceDownTurn(row)
  );
};

const pitchDepth = (
  head: Head,
  surface: Surface,
  rowAndYaw: { readonly row: Row; readonly yaw: YawDepth },
): number => {
  const { row, yaw } = rowAndYaw;
  const { depth } = head.tune;
  if (Option.isSome(surface.dome)) {
    return surface.dome.value(row.y) * surface.depth * depth * row.bell;
  }
  if (Option.isNone(surface.pitchEdge)) {
    return yaw.near;
  }
  const edge = pitchEdgeOf(head, surface, row) * depth;
  const amount = Curves.clamp(
    surface.center(row.y) * depth - edge,
    -SURFACE.span * row.radius,
    Math.max(SURFACE.span * row.radius, yaw.amount),
  );
  return edge + amount * row.bell;
};

const crownWeight = (head: Head, surface: Surface, y: number): number => {
  if (!surface.crown) {
    return NO_AMOUNT;
  }
  return (
    FULL -
    Curves.sstep(
      head.faceTop + SURFACE.crownFrom * head.faceHeight,
      head.faceTop + SURFACE.crownTo * head.faceHeight,
      y,
    )
  );
};

const backDepth = (head: Head, depth: number): number => {
  if (head.pose.down > NO_AMOUNT && depth < NO_AMOUNT) {
    return NO_AMOUNT;
  }
  return depth;
};

const pitchY = (head: Head, y: number, depth: number): number =>
  head.pivotY + (y - head.pivotY) * head.pose.cosP - backDepth(head, depth) * head.pose.sinP;

const pitchFactor = (head: Head): number => {
  if (head.pose.sinP > NO_AMOUNT) {
    return PITCH.up;
  }
  return PITCH.down;
};

const horizontal = (
  head: Head,
  surface: Surface,
  parts: { readonly row: Row; readonly x: number; readonly depth: number; readonly bulge: number },
): number => {
  const { row, x, depth, bulge } = parts;
  const { pose } = head;
  const top = crownWeight(head, surface, row.y);
  const over = x - head.centerX - row.across * row.radius;
  const shift =
    row.side *
    (row.radius + surface.band) *
    ((FULL - pose.cosY) * row.near +
      surface.bulge(row.y) * row.turn * row.far * (FULL - top) +
      bulge * (FULL - top));
  const crownX = row.side * row.turn * head.faceRadius * top * SURFACE.crownShift;
  return (
    head.centerX +
    row.across * row.radius +
    over +
    depth * pose.sinY +
    shift +
    crownX +
    pose.tilt * (row.y - head.tiltOrigin)
  );
};

const surfMap = (head: Head, surface: Surface, at: Vec): Vec => {
  const row = rowOf(head, surface, at);
  const yaw = yawDepth(head, surface, row);
  const zp = pitchDepth(head, surface, { row, yaw });
  const bulge = faceDownBulge(head, surface, row);
  return at.set(
    horizontal(head, surface, { row, x: at.x, depth: yaw.near, bulge }),
    pitchY(head, row.y, zp * head.pose.cosY),
  );
};

const rotMap = (head: Head, at: Vec, depth: number): Vec => {
  const { pose } = head;
  const factor = pitchFactor(head);
  return at.set(
    head.centerX +
      (at.x - head.centerX) * pose.cosY +
      depth * pose.sinY +
      pose.tilt * (at.y - head.tiltOrigin),
    pitchY(head, at.y, depth * pose.cosY * factor),
  );
};

const headPose = (head: Head, at: Vec): Vec => {
  const { pose } = head;
  const rx = at.x - HEAD.rollX;
  const ry = at.y - HEAD.rollY;
  return at.set(
    HEAD.rollX + rx * pose.cosR - ry * pose.sinR + pose.offsetX,
    HEAD.rollY + rx * pose.sinR + ry * pose.cosR + pose.offsetY,
  );
};

const bodyT = (head: Head, at: Vec): Vec => {
  const { body } = head;
  const bottom = head.bodyBottom;
  const reach = Curves.clamp((bottom - at.y) / BODY.reach, NO_AMOUNT, BODY.reachMax);
  const held = Math.min(reach, FULL);
  const dx = at.x - HEAD.bodyX;
  const dy = at.y - bottom;
  const cos = Math.cos(body.roll);
  const sin = Math.sin(body.roll);
  return at.set(
    HEAD.bodyX +
      dx * cos -
      dy * sin +
      body.sway * BODY.sway * held +
      dx * BODY.stretch * body.breath * reach,
    bottom +
      dx * sin +
      dy * cos -
      body.breath * BODY.lift * reach -
      body.act * held -
      body.shoulder * Math.min(Math.abs(dx) / BODY.shoulderReach, FULL) * held * BODY.shoulder,
  );
};

/** @hime5 utsushimi.geometry.geometry */
export const Geometry = { surfMap, pitchY, pitchFactor, rotMap, headPose, bodyT, PITCH };

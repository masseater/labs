import { Branch } from "#/branch.ts";
import { DEGREE, CRITICAL_DAMPING, FULL, MIDPOINT, NO_AMOUNT, START, STEP, TAU } from "#/consts.ts";
import { Curves } from "#/num.ts";
import { Geometry, HEAD, restBody, restPose } from "#/rig/index.ts";
import type { BodyState, Final, Head, Pose, Tune, UserTaste } from "#/rig/index.ts";
import { Vec } from "#/vec.ts";

/** @hime5 utsushimi.posture.posture */
const POSTURE = {
  breathRate: 0.0018,
  breathLean: 0.45,
  breathLift: 0.25,
  shoulder: 3.2,
  headLag: 0.5,
  bodyX: 46,
  yawFollow: 0.55,
  idleRate: 0.0007,
  idleSway: 4,
  rollFollow: 0.12,
  bodyRoll: 0.02,
  springRate: 1.5,
  springDamping: 0.62,
  substep: 0.008,
  tiny: 1e-5,
  yaw: 30,
  pitch: 25,
  roll: 25,
  tilt: 0.6,
  downSpan: 31,
  headBob: 1.5,
};

/** @hime5 utsushimi.posture.posture-input */
export interface PostureInput {
  readonly face: Readonly<Final>;
  readonly tune: Tune;
  readonly user: UserTaste;
  readonly idle: boolean;
  readonly time: number;
  readonly dt: number;
  readonly act: number;
}

/** @hime5 utsushimi.posture.goals */
interface Goals {
  readonly sway: number;
  readonly roll: number;
}

const goalsOf = (input: PostureInput): Goals => {
  const { face } = input;
  const idleSway = Branch.pick(
    input.idle,
    Math.sin(input.time * POSTURE.idleRate) * POSTURE.idleSway * input.user.body,
    NO_AMOUNT,
  );
  return {
    sway: face.bodyX * POSTURE.bodyX + face.yaw * POSTURE.yawFollow + idleSway,
    roll: face.roll * DEGREE * POSTURE.rollFollow + face.bodyX * POSTURE.bodyRoll,
  };
};

export class Posture {
  readonly #pose: Pose = restPose();
  readonly #body: BodyState = restBody();
  readonly #pivot = new Vec();
  #settled = false;
  #swayX = NO_AMOUNT;
  #swayV = NO_AMOUNT;
  #rollX = NO_AMOUNT;
  #rollV = NO_AMOUNT;
  #headBob = NO_AMOUNT;

  public get pose(): Readonly<Pose> {
    return this.#pose;
  }

  public get body(): Readonly<BodyState> {
    return this.#body;
  }

  public readonly place = (head: Head, input: PostureInput): void => {
    const move = input.tune.bodyMove * input.user.body;
    this.#breathe(input, move);
    this.#lean(input, move);
    this.#turn(input);
    this.#offset(head, input.idle);
  };

  readonly #breathe = (input: PostureInput, move: number): void => {
    const body = this.#body;
    const capped = Math.min(move, FULL);
    const phase = input.time * POSTURE.breathRate;
    const breath = Branch.pick(
      input.idle,
      Math.sin(phase + POSTURE.breathLean * capped * Math.sin(phase)),
      NO_AMOUNT,
    );
    body.breath =
      (breath * MIDPOINT + MIDPOINT) * (FULL + POSTURE.breathLift * capped) * input.user.body;
    body.shoulder = Branch.pick(
      input.idle,
      (breath * MIDPOINT + MIDPOINT) * POSTURE.shoulder * move,
      NO_AMOUNT,
    );
    const late = phase - POSTURE.headLag * capped;
    this.#headBob = Branch.pick(
      input.idle,
      Math.sin(late + POSTURE.breathLean * capped * Math.sin(late)) * input.user.body,
      NO_AMOUNT,
    );
    body.act = input.act;
  };

  readonly #lean = (input: PostureInput, move: number): void => {
    const goals = goalsOf(input);
    if (!this.#settled || move <= NO_AMOUNT) {
      this.#reset(goals);
    } else if (input.dt > POSTURE.tiny) {
      this.#spring(goals, input.dt);
    }
    const capped = Math.min(move, FULL);
    this.#body.sway = Curves.lerp(goals.sway, this.#swayX, capped);
    this.#body.roll = Curves.lerp(goals.roll, this.#rollX, capped);
  };

  readonly #reset = (goals: Goals): void => {
    this.#settled = true;
    this.#swayX = goals.sway;
    this.#rollX = goals.roll;
    this.#swayV = NO_AMOUNT;
    this.#rollV = NO_AMOUNT;
  };

  readonly #spring = (goals: Goals, dt: number): void => {
    const omega = TAU * POSTURE.springRate;
    const damping = POSTURE.springDamping;
    const steps = Math.max(FULL, Math.ceil(dt / POSTURE.substep));
    const step = dt / steps;
    for (let index = START; index < steps; index += STEP) {
      this.#swayV +=
        (omega * omega * (goals.sway - this.#swayX) -
          CRITICAL_DAMPING * damping * omega * this.#swayV) *
        step;
      this.#swayX += this.#swayV * step;
      this.#rollV +=
        (omega * omega * (goals.roll - this.#rollX) -
          CRITICAL_DAMPING * damping * omega * this.#rollV) *
        step;
      this.#rollX += this.#rollV * step;
    }
  };

  readonly #turn = (input: PostureInput): void => {
    const pose = this.#pose;
    const { yaw, pitch, roll } = this.#anglesOf(input);
    pose.sinY = Math.sin(yaw);
    pose.cosY = Math.cos(yaw);
    pose.sinP = Math.sin(pitch);
    pose.cosP = Math.cos(pitch);
    pose.sinR = Math.sin(roll);
    pose.cosR = Math.cos(roll);
    this.#look(input);
  };

  readonly #look = (input: PostureInput): void => {
    const { face, tune } = input;
    const pose = this.#pose;
    pose.tilt = tune.headTilt * POSTURE.tilt * pose.sinP * pose.sinY;
    pose.down = Curves.clamp(
      ((-face.pitch / POSTURE.pitch) * tune.downMax) / POSTURE.downSpan,
      NO_AMOUNT,
      FULL,
    );
  };

  readonly #anglesOf = (
    input: PostureInput,
  ): { readonly yaw: number; readonly pitch: number; readonly roll: number } => {
    const { face, tune } = input;
    const yaw = (face.yaw / POSTURE.yaw) * tune.yawMax * DEGREE;
    const reach = Branch.pick(face.pitch > NO_AMOUNT, tune.upMax, tune.downMax);
    const pitch = (face.pitch / POSTURE.pitch) * reach * DEGREE;
    const roll = (face.roll / POSTURE.roll) * tune.rollMax * DEGREE + this.body.roll;
    return { yaw, pitch, roll };
  };

  readonly #offset = (head: Head, idle: boolean): void => {
    Geometry.bodyT(head, this.#pivot.set(HEAD.rollX, HEAD.rollY));
    this.#pose.offsetX = this.#pivot.x - HEAD.rollX;
    this.#pose.offsetY =
      this.#pivot.y - HEAD.rollY + Branch.pick(idle, this.#headBob * POSTURE.headBob, NO_AMOUNT);
  };
}

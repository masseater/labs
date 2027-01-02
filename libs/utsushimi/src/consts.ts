/** @hime5 utsushimi.consts.no-amount */
export const NO_AMOUNT = 0;

/** @hime5 utsushimi.consts.full */
export const FULL = 1;

/** @hime5 utsushimi.consts.midpoint */
export const MIDPOINT = 0.5;

/** @hime5 utsushimi.consts.start */
export const START = 0;

/** @hime5 utsushimi.consts.step */
export const STEP = 1;

/** @hime5 utsushimi.consts.critical-damping */
export const CRITICAL_DAMPING = 2;

/** @hime5 utsushimi.consts.halves */
export const HALVES = 2;

/** @hime5 utsushimi.consts.square */
export const SQUARE = 2;

/** @hime5 utsushimi.consts.axes */
export const AXES = 2;

/** @hime5 utsushimi.consts.ends */
export const ENDS = 2;

/** @hime5 utsushimi.consts.axis */
export const AXIS = { x: 0, y: 1 } as const;

/** @hime5 utsushimi.consts.half-turn-degrees */
const HALF_TURN_DEGREES = 180;

/** @hime5 utsushimi.consts.degree */
export const DEGREE = Math.PI / HALF_TURN_DEGREES;

/** @hime5 utsushimi.consts.tau */
export const TAU = Math.PI * HALVES;

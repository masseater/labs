import { FULL, NO_AMOUNT } from "#/consts.ts";

/** @hime5 utsushimi.selectors.selector */
export type Selector = readonly [number, number, number, number];

/** @hime5 utsushimi.selectors.face */
export const FACE: Selector = [FULL, NO_AMOUNT, NO_AMOUNT, NO_AMOUNT];

/** @hime5 utsushimi.selectors.eye-r */
export const EYE_R: Selector = [NO_AMOUNT, FULL, NO_AMOUNT, NO_AMOUNT];

/** @hime5 utsushimi.selectors.eye-l */
export const EYE_L: Selector = [NO_AMOUNT, NO_AMOUNT, FULL, NO_AMOUNT];

/** @hime5 utsushimi.selectors.unmasked */
export const UNMASKED: Selector = [NO_AMOUNT, NO_AMOUNT, NO_AMOUNT, NO_AMOUNT];

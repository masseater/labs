import { Array as Arr, Option, Record as Rec, pipe } from "effect";

import type { KnobSpecs, SliderSpec } from "#/control-panel/knobs/index.ts";
import type { TuneKey } from "#/keep-settings/index.ts";
import { TUNE_TABLE } from "#/rig/index.ts";

/** @hime5 utsushimi.tune-specs.tune-labels */
const TUNE_LABELS: Readonly<Record<TuneKey, string>> = {
  yawMax: "左右の上限(°)",
  upMax: "上向きの上限(°)",
  downMax: "下向きの上限(°)",
  rollMax: "かしげの上限(°)",
  depth: "顔の奥行き",
  sway: "髪の揺れやすさ",
  solid: "鼻と口の立体感",
  faceFit: "上下の向きで、鼻と口を目と一緒に動かす",
  mouthFit: "横向きで、口の形を左右に崩さない",
  mouthDownSize: "下向きで、口を小さくする",
  mouthPitchBend: "上下の向きで、口を顔の丸みに沿って曲げる",
  eyeFit: "横向きで、目と眉を、あご先に合わせて動かす",
  headTilt: "斜めで、顔の中心線を傾ける",
  faceDown: "下向きで、ほほの輪郭を、目と一緒に下げる",
  turn: "振り向きの髪の流れ",
  strand: "髪の房ごとのばらつき",
  fluff: "毛束のふわふわ",
  exprLive: "表情の切り替わりのはずみ",
  link: "まゆ・下まぶたの連動",
  browBounce: "まゆのはずみ（目の開きについて）",
  bodyMove: "体の動き（呼吸・遅れ・ひねり）",
  lash: "まつげの張り出し（横向きで、奥の目尻のまつげが輪郭の外へ出る）",
};

/** @hime5 utsushimi.tune-specs.keys */
const keys: readonly TuneKey[] = Rec.keys(TUNE_TABLE);

const specs = (list: readonly TuneKey[], step: Option.Option<number>): KnobSpecs<TuneKey> =>
  pipe(
    list,
    Arr.map((key) => {
      const spec: SliderSpec = { label: TUNE_LABELS[key], ...TUNE_TABLE[key] };
      return [
        key,
        Option.match(step, { onNone: () => spec, onSome: (found) => ({ ...spec, step: found }) }),
      ] as const;
    }),
  );

/** @hime5 utsushimi.tune-specs.tune-specs */
export const TuneSpecs = { keys, specs };

import { Effect, Option, Record as Rec } from "effect";

import type { PanelParts } from "#/control-panel/parts.ts";
import { MODE } from "#/drive-avatar/index.ts";
import { PARAM_TABLE } from "#/rig/index.ts";
import type { ParamKey } from "#/rig/index.ts";

import { Dom } from "./dom/index.ts";
import { Sliders } from "./knobs/index.ts";
import type { Slider, SliderBind } from "./knobs/index.ts";

/** @hime5 utsushimi.manual.param-labels */
const PARAM_LABELS: Readonly<Record<ParamKey, string>> = {
  yaw: "顔の左右",
  pitch: "顔の上下",
  roll: "顔のかしげ",
  bodyX: "体の左右",
  eyeR: "右目（画面左）",
  eyeL: "左目（画面右）",
  eyeSmile: "笑い目",
  gazeX: "視線 左右",
  gazeY: "視線 上下",
  browY: "眉の上下",
  browAngle: "眉の角度",
  browShow: "眉を髪の上に",
  eyeTilt: "目の傾き（困り − / にらみ +）",
  eyeJito: "ジト目",
  eyeShut: "ぎゅっと閉じる",
  irisSize: "瞳の大きさ",
  cheek: "ほほの赤み",
  browForm: "眉の形（山なり +）",
  mouthOpen: "口の開き",
  mouthForm: "口の形",
  mouthWidth: "口の幅",
  mouthRound: "口のすぼめ",
  mouthTeeth: "歯を見せる",
  mouthWave: "口の線の波",
  mouthFang: "八重歯",
  mouthTongue: "舌を出す",
  mouthY: "口の上下の位置",
  mouthTop: "口の上の線の反り",
  mouthPoint: "口の下のとがり",
  mouthLift: "口の開く向き（上へ）",
};

/** @hime5 utsushimi.manual.open */
const OPEN = "open";

export class Manual {
  readonly #parts: PanelParts;
  readonly #handles = new Map<ParamKey, Slider>();
  readonly #section: HTMLElement;

  public constructor(parts: PanelParts, root: ParentNode) {
    this.#parts = parts;
    this.#section = Dom.find(root, '.sec[data-sec="manual"]', HTMLElement);
  }

  public readonly put = (key: ParamKey, value: number): void => {
    this.#parts.director.params.aim(key, value);
    for (const handle of Option.toArray(Option.fromNullishOr(this.#handles.get(key)))) {
      handle.put(value);
    }
  };

  public readonly sync = (): void => {
    if (this.#parts.director.mode === MODE.manual || !this.#section.classList.contains(OPEN)) {
      return;
    }
    const { current } = this.#parts.director.params;
    for (const [key, handle] of this.#handles) {
      handle.put(current[key]);
    }
  };

  public readonly bindOf = (key: ParamKey): SliderBind => {
    const { director } = this.#parts;
    return {
      value: director.params.targetOf(key),
      change: (value): void => {
        director.params.aim(key, value);
        if (director.mode !== MODE.manual) {
          director.setMode(MODE.manual);
        }
      },
    };
  };

  public readonly hold = (key: ParamKey, handle: Slider): void => {
    this.#handles.set(key, handle);
  };
}

const make = Effect.fn(function* make(
  parts: PanelParts,
  root: ParentNode,
): Effect.fn.Return<Manual> {
  const manual = new Manual(parts, root);
  const holder = Dom.find(root, "#sliders", HTMLElement);
  for (const key of Rec.keys(PARAM_TABLE)) {
    const { min, max } = PARAM_TABLE[key];
    const spec = { label: PARAM_LABELS[key], min, max };
    const handle = yield* Sliders.slider(holder, spec, manual.bindOf(key));
    manual.hold(key, handle);
  }
  return manual;
});

/** @hime5 utsushimi.manual.manuals */
export const Manuals = { make };

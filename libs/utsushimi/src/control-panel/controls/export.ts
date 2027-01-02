import { Effect, Array as Arr, Option, Record as Rec, pipe } from "effect";

import { Branch } from "#/branch.ts";
import { Clipboard, Dom } from "#/control-panel/dom/index.ts";
import type { PanelParts } from "#/control-panel/parts.ts";
import { SectionParts } from "#/control-panel/sections.ts";
import type { SectionState } from "#/control-panel/sections.ts";
import { CAMERA_PARAM, MODE } from "#/drive-avatar/index.ts";
import { Tunings, StoredTable } from "#/keep-settings/index.ts";
import type { EyeKey, Table, TuneKey } from "#/keep-settings/index.ts";
import { Curves } from "#/num.ts";
import type { Vowel } from "#/vowels.ts";

const FACE_KEYS = [CAMERA_PARAM.mouthForm, CAMERA_PARAM.mouthWidth] as const;

/** @hime5 utsushimi.export.note */
const NOTE =
  "char.json の同じ名前の項目（tune・params・mouthVector・hat・physics_tune・mouthShapes・keyMouthShapes・eyeTune）と置き換えて、モデルを書き出し直すと初期値になります。口の形・口の幅は、「手で動かす」で動かしているときは、そのスライダーの今の値、それ以外のときは、今の初期値です。「動きの好み」の % は、使う人の好みなので、入りません。";

/** @hime5 utsushimi.export.area-style */
const AREA_STYLE =
  "width:100%;box-sizing:border-box;margin-top:6px;font:11px/1.4 Consolas,monospace;background:#1b1c22;color:#e8e8ea;border:1px solid #474a58;border-radius:6px";

/** @hime5 utsushimi.export.area-rows */
const AREA_ROWS = 9;

const faceOf = (parts: PanelParts): Table => {
  const { params, mode } = parts.director;
  return pipe(
    FACE_KEYS,
    Arr.map(
      (key) =>
        [
          key,
          Curves.round2(
            Branch.pick(mode === MODE.manual, params.targetOf(key), params.defaults[key]),
          ),
        ] as const,
    ),
    Rec.fromEntries,
  );
};

const optional = (key: string, value: Option.Option<unknown>): Table =>
  Option.match(value, { onNone: (): Table => ({}), onSome: (found): Table => ({ [key]: found }) });

/** @hime5 utsushimi.export.exported */
interface Exported extends Table {
  readonly tune: Readonly<Record<TuneKey, number>>;
  readonly params: Table;
  readonly keyMouthShapes: Readonly<Record<Vowel, Readonly<Record<string, number>>>>;
  readonly eyeTune: Readonly<Record<EyeKey, number>>;
}

const exportOf = (parts: PanelParts): Exported => ({
  tune: pipe(parts.tuning.tune.values, Rec.map(Curves.round2)),
  params: faceOf(parts),
  ...optional("mouthVector", Option.fromNullishOr(parts.spec.mouthVector)),
  ...optional(
    "physics_tune",
    Option.liftPredicate(Tunings.physOut(parts.physics), () =>
      Arr.isReadonlyArrayNonEmpty(parts.physics),
    ),
  ),
  keyMouthShapes: Tunings.shapesRounded(parts.tuning.shapes),
  eyeTune: pipe(parts.tuning.eyeTune.values, Rec.map(Curves.round2)),
});

const areaOf = Effect.fn(function* areaOf(): Effect.fn.Return<HTMLTextAreaElement> {
  const area = yield* Dom.el("textarea", { style: AREA_STYLE });
  area.readOnly = true;
  area.rows = AREA_ROWS;
  area.spellcheck = false;
  return area;
});

const write = Effect.fn(function* write(
  parts: PanelParts,
  at: { readonly area: HTMLTextAreaElement; readonly message: HTMLElement },
): Effect.fn.Return<void> {
  const { area, message } = at;
  if (!area.isConnected) {
    message.before(area);
  }
  area.value = StoredTable.prettyOf(exportOf(parts));
  area.select();
  yield* Clipboard.copy(area.value, (copied) => {
    message.textContent = `${Branch.pick(copied, "コピーしました。", "下の文字を選んでコピーしてください。")}${NOTE}`;
  });
});

const wire = Effect.fn(function* wire(
  parts: PanelParts,
  sections: SectionState,
): Effect.fn.Return<void> {
  const root = yield* SectionParts.add(sections, {
    name: "export",
    title: "今の調整値を書き出す（初期値にする）",
  });
  const button = yield* Dom.el("button", { text: "今の調整値を書き出す" });
  const message = yield* Dom.el("div", { style: "color:#9aa0b0;margin-top:4px" });
  const area = yield* areaOf();
  yield* Dom.on(button, { type: "click", run: () => write(parts, { area, message }) });
  root.append(button, message);
});

/** @hime5 utsushimi.export.export */
export const Export = { wire };

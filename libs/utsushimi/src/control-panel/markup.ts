import { Effect } from "effect";

import { Dom } from "./dom/index.ts";

const { el } = Dom;

/** @hime5 utsushimi.markup.backgrounds */
const BACKGROUNDS = [
  ["room", "明るい色"],
  ["dark", "暗い色"],
  ["white", "白"],
  ["green", "緑（クロマキー）"],
  ["transparent", "透過（OBS のブラウザソース用）"],
] as const;

/** @hime5 utsushimi.markup.modes */
const MODES = [
  ["mouse", "カーソルの方を向きます", "マウス"],
  ["camera", "Web カメラで、顔の動きに合わせます", "カメラ"],
  ["demo", "ひとり芝居を、くり返し再生します", "おまかせ"],
] as const;

/** @hime5 utsushimi.markup.pref-blocks */
const PREF_BLOCKS = ["p_feel", "p_limits", "p_lip", "vowels", "p_reset"] as const;

const checkbox = Effect.fn(function* checkbox(
  id: string,
  checked: boolean,
): Effect.fn.Return<HTMLInputElement> {
  const input = yield* el("input", { id });
  input.type = "checkbox";
  input.checked = checked;
  return input;
});

const head = Effect.fn(function* head(): Effect.fn.Return<HTMLElement> {
  const select = yield* el("select", { id: "modelsel", title: "モデルを切り替えます" });
  select.hidden = true;
  return yield* el("div", { className: "uihead" }, [
    yield* el("span", { className: "brand" }, [
      "Keshin2D",
      yield* el("small", { id: "modelname" }),
    ]),
    select,
    yield* el("button", {
      id: "hide",
      className: "ghost",
      title: "パネルを隠す（H キーでも切り替え）",
      text: "隠す ✕",
    }),
  ]);
});

const moving = Effect.fn(function* moving(): Effect.fn.Return<readonly HTMLElement[]> {
  const modes = yield* Dom.each(MODES, ([mode, title, text]) =>
    el("button", { data: { mode }, title, text }),
  );
  return [
    yield* el("h2", { text: "動かし方" }),
    yield* el("div", { className: "seg", id: "modes" }, modes),
    yield* el("div", { className: "row", id: "camopts" }, [
      yield* el("label", { className: "chk" }, [
        yield* checkbox("mirror", true),
        " 鏡写し（自分が右を向くと、画面でも右へ）",
      ]),
    ]),
    yield* el("div", { id: "status" }),
  ];
});

const voice = Effect.fn(function* voice(): Effect.fn.Return<readonly HTMLElement[]> {
  return [
    yield* el("h2", { text: "声と口" }),
    yield* el("div", { className: "row" }, [
      yield* el("label", { className: "chk" }, [yield* checkbox("mic", false), " マイクで口パク"]),
      yield* el("div", { id: "micmeter", title: "マイクの音の大きさ" }, [yield* el("i")]),
      yield* el("span", { id: "micvowel" }),
    ]),
    yield* el("div", { className: "row", id: "demos", style: "margin-top:6px" }),
  ];
});

const faces = Effect.fn(function* faces(): Effect.fn.Return<readonly HTMLElement[]> {
  return [
    yield* el("h2", { text: "表情" }),
    yield* el("div", { id: "exprs" }, [
      yield* el("div", { className: "row favs" }),
      yield* el("div", { className: "row more" }),
    ]),
    yield* el("div", { className: "hint" }, [
      yield* el("button", { id: "exprtoggle", className: "ghost", text: "▸ ほかの表情" }),
    ]),
  ];
});

const stage = Effect.fn(function* stage(): Effect.fn.Return<readonly HTMLElement[]> {
  const swatches = yield* Dom.each(BACKGROUNDS, ([bg, title]) =>
    el("button", { className: "sw", data: { bg }, title }),
  );
  return [
    yield* el("h2", { text: "背景と配置" }),
    yield* el("div", { className: "row", id: "bgs" }, swatches),
    yield* el("div", { className: "hint" }, [
      "画面をドラッグで位置、ホイールで大きさ。",
      yield* el("button", { id: "viewreset", className: "ghost", text: "配置を戻す" }),
    ]),
  ];
});

const section = Effect.fn(function* section(
  props: { readonly name: string; readonly className: string; readonly bodyId: string },
  title: readonly (Node | string)[],
  body: readonly HTMLElement[],
): Effect.fn.Return<HTMLElement> {
  return yield* el("div", { className: props.className, data: { sec: props.name } }, [
    yield* el("button", { className: "sechead" }, title),
    yield* el("div", { className: "secbody", id: props.bodyId }, body),
  ]);
});

const prefs = Effect.fn(function* prefs(): Effect.fn.Return<HTMLElement> {
  const blocks = yield* Dom.each(PREF_BLOCKS, (id) => el("div", { className: "blk", id }));
  return yield* section(
    { name: "prefs", className: "sec main", bodyId: "prefs" },
    ["好みに合わせる", yield* el("small", { text: "動き・向きの上限・口" })],
    blocks,
  );
});

const hairBox = Effect.fn(function* hairBox(): Effect.fn.Return<HTMLElement> {
  return yield* el("label", { className: "chk" }, [
    yield* checkbox("hair", false),
    " 髪を表示（外すと、顔の確認用）",
  ]);
});

const author = Effect.fn(function* author(): Effect.fn.Return<HTMLElement> {
  return yield* section(
    { name: "author", className: "sec", bodyId: "author" },
    ["キャラを作る人向け", yield* el("small", { text: "細かい値と書き出し" })],
    [
      yield* el("div", {
        className: "hint",
        style: "margin-top:0",
        text: "キャラの初期値を決めるための項目です。ふだん使うだけなら、開かなくてかまいません。",
      }),
      yield* el("div", { className: "row", style: "margin-top:8px" }, [yield* hairBox()]),
      yield* section(
        { name: "manual", className: "sec", bodyId: "sliders" },
        ["手で動かす（表情・向き・口）"],
        [],
      ),
      yield* section(
        { name: "tune", className: "sec", bodyId: "tune" },
        ["顔の動き・髪の揺れ（くわしく）"],
        [],
      ),
      yield* el("div", { id: "sections" }),
    ],
  );
});

const foot = Effect.fn(function* foot(): Effect.fn.Return<readonly HTMLElement[]> {
  return [
    yield* el("div", { className: "foot" }, [
      yield* el("button", {
        id: "obsurl",
        className: "wide",
        title: "今の配置・背景・動かし方・好みの値を入れた URL を作ります",
        text: "OBS 用の URL をコピー",
      }),
    ]),
    yield* el("div", { id: "obsmsg", className: "hint" }),
  ];
});

/** @hime5 utsushimi.markup.markup */
export interface Markup {
  readonly camera: HTMLVideoElement;
  readonly panel: HTMLElement;
  readonly show: HTMLButtonElement;
}

export const markup = Effect.fn(function* markup(): Effect.fn.Return<Markup> {
  const camera = yield* el("video", { id: "cam" });
  camera.playsInline = true;
  camera.muted = true;
  const panel = yield* el("div", { id: "ui" }, [
    yield* head(),
    ...(yield* moving()),
    ...(yield* voice()),
    ...(yield* faces()),
    ...(yield* stage()),
    yield* prefs(),
    yield* author(),
    ...(yield* foot()),
  ]);
  const show = yield* el("button", {
    id: "showui",
    title: "パネルを出す（H キーでも切り替え）",
    text: "☰",
  });
  return { camera, panel, show };
});

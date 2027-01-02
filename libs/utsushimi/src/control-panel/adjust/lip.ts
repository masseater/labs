import { Effect, Array as Arr, Option, Record as Rec, pipe } from "effect";

import { Dom } from "#/control-panel/dom/index.ts";
import { Boards, KnobBoard, Sliders } from "#/control-panel/knobs/index.ts";
import type { SliderSpec } from "#/control-panel/knobs/index.ts";
import type { PanelParts, PanelView } from "#/control-panel/parts.ts";
import type { Resets } from "#/control-panel/resets.ts";
import { VOWEL_KANA } from "#/control-panel/vowel-kana.ts";
import type { LipKnob } from "#/sync-lips/index.ts";
import { LIP_KNOB, LipSaved } from "#/sync-lips/index.ts";
import { VOWELS } from "#/vowels.ts";

import { Learner } from "./learner.ts";

/** @hime5 utsushimi.lip.lip-items */
const LIP_ITEMS: readonly {
  readonly key: LipKnob;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly def: number;
}[] = [
  { key: LIP_KNOB.gain, label: "口パクの大きさ", min: 0.3, max: 3, def: 1 },
  { key: LIP_KNOB.gate, label: "小さい音を無視", min: 0.002, max: 0.06, def: 0.012 },
  { key: LIP_KNOB.scale, label: "声の高さ", min: 0.85, max: 1.5, def: 1.15 },
];

/** @hime5 utsushimi.lip.gate-places */
const GATE_PLACES = 3;

/** @hime5 utsushimi.lip.keys */
const KEYS = pipe(
  LIP_ITEMS,
  Arr.map((item) => item.key),
);

/** @hime5 utsushimi.lip.seconds */
const SECONDS = 1000;

const secondsOf = (event: Event): number => event.timeStamp / SECONDS;

const lipSpec = (item: (typeof LIP_ITEMS)[number]): SliderSpec => {
  if (item.key === LIP_KNOB.gain) {
    return { ...item, format: Sliders.percent };
  }
  if (item.key === LIP_KNOB.gate) {
    return { ...item, format: (value) => value.toFixed(GATE_PLACES) };
  }
  return item;
};

const lipSliders = Effect.fn(function* lipSliders(
  parts: PanelParts,
  root: HTMLElement,
  resets: Resets,
): Effect.fn.Return<void> {
  const board = new KnobBoard(parts.lip.knobs, () => {
    LipSaved.save(parts.lip);
  });
  yield* Boards.build(
    board,
    root,
    pipe(
      LIP_ITEMS,
      Arr.map((item) => [item.key, lipSpec(item)] as const),
    ),
  );
  const defaults = pipe(
    LIP_ITEMS,
    Arr.map((item) => [item.key, item.def] as const),
    Rec.fromEntries,
  );
  resets.add(() => {
    board.resetTo(KEYS, (key) =>
      Option.getOrElse(Rec.get(defaults, key), () => parts.lip.knobs.defaults[key]),
    );
  });
});

const singleRow = Effect.fn(function* singleRow(learner: Learner): Effect.fn.Return<HTMLElement> {
  const single = yield* Dom.each(
    VOWELS,
    Effect.fnUntraced(function* again(vowel) {
      const button = yield* Dom.el("button", {
        className: "ghost mini",
        text: VOWEL_KANA[vowel],
        title: `「${VOWEL_KANA[vowel]}」だけ、覚え直す`,
      });
      button.addEventListener("click", () => {
        learner.run([vowel], button);
      });
      return button;
    }),
  );
  return yield* Dom.el("div", { className: "row hint", style: "gap:2px" }, [
    "1 つだけ覚え直す:",
    ...single,
  ]);
});

const learnRow = Effect.fn(function* learnRow(
  parts: PanelParts,
  learner: Learner,
): Effect.fn.Return<HTMLElement> {
  const wizard = yield* Dom.el("button", {
    id: "lipwiz",
    text: "声を覚えさせる",
    title: "「あ」から「お」まで、順に 1 秒ずつ、あなたの声を覚えます",
  });
  wizard.addEventListener("click", () => {
    learner.run(VOWELS, wizard);
  });
  const forget = yield* Dom.el("button", { className: "ghost", text: "忘れる" });
  forget.addEventListener("click", () => {
    parts.lip.forget();
    LipSaved.save(parts.lip);
    learner.show();
  });
  return yield* Dom.el("div", { className: "row", style: "margin-top:6px" }, [wizard, forget]);
});

const wireLip = Effect.fn(function* wireLip(
  parts: PanelParts,
  view: PanelView,
  resets: Resets,
): Effect.fn.Return<void> {
  const holder = Dom.find(view.root, "#p_lip", HTMLElement);
  yield* Dom.add(holder, [Dom.el("h3", { text: "マイクの口パク" })]);
  yield* lipSliders(parts, holder, resets);
  yield* Dom.add(holder, [
    Dom.el("div", {
      className: "hint",
      text: "口の形が声と合わないときは、「声を覚えさせる」を押して、案内のとおりに「あー」「いー」…と 1 つずつ、のばして言ってください。",
    }),
  ]);
  const info = yield* Dom.el("div", {
    id: "lipinfo",
    className: "hint",
    style: "min-height:1.5em",
  });
  const learner = new Learner(parts, { panel: view, info });
  yield* Dom.add(holder, [learnRow(parts, learner), singleRow(learner), Effect.succeed(info)]);
  learner.show();
});

const talkButton = Effect.fn(function* talkButton(
  parts: PanelParts,
): Effect.fn.Return<HTMLElement> {
  const { voicing } = parts.director.inputs;
  const talk = yield* Dom.el("button", {
    id: "talkdemo",
    text: "口パクデモ",
    title: "せりふの母音どおりに口を動かします（音は出ません）。もう一度押すと止まります",
  });
  talk.addEventListener("click", (event) => {
    if (voicing.talking) {
      voicing.talk(Option.none());
      if (!parts.senses.micOn) {
        parts.director.inputs.rest();
      }
    } else {
      voicing.talk(Option.some(secondsOf(event)));
    }
    talk.classList.toggle("on", voicing.talking);
  });
  talk.classList.toggle("on", voicing.talking);
  return talk;
});

const reciteButton = Effect.fn(function* reciteButton(
  parts: PanelParts,
  talk: HTMLElement,
): Effect.fn.Return<HTMLElement> {
  const { voicing } = parts.director.inputs;
  const recite = yield* Dom.el("button", {
    id: "aiueo",
    text: "あいうえお と言わせる",
    title: "「あ・い・う・え・お」を順に 2 回言わせます（音は出ません）",
  });
  recite.addEventListener("click", (event) => {
    voicing.talk(Option.none());
    talk.classList.toggle("on", voicing.talking);
    voicing.recite(secondsOf(event));
  });
  return recite;
});

const wireDemos = Effect.fn(function* wireDemos(
  parts: PanelParts,
  root: ParentNode,
): Effect.fn.Return<void> {
  const demos = Dom.find(root, "#demos", HTMLElement);
  const talk = yield* talkButton(parts);
  demos.append(talk);
  const recite = yield* reciteButton(parts, talk);
  Option.match(Dom.maybe(root, "#vowelrow", HTMLElement), {
    onNone: () => {
      demos.append(recite);
    },
    onSome: (row) => {
      recite.className = "ghost";
      row.append(recite);
    },
  });
});

const wire = Effect.fn(function* wire(
  parts: PanelParts,
  at: {
    readonly view: PanelView;
    readonly resets: Resets;
  },
): Effect.fn.Return<void> {
  yield* wireLip(parts, at.view, at.resets);
  yield* wireDemos(parts, at.view.root);
});

/** @hime5 utsushimi.lip.lip */
export const Lip = { wire };

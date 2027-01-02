import { Array as Arr, Effect, Option, Record as Rec, pipe } from "effect";

import { Dom } from "#/control-panel/dom/index.ts";
import type { CameraStart, PanelParts, PanelView } from "#/control-panel/parts.ts";
import { EXPRESSION, LIVE_MODES, MODE } from "#/drive-avatar/index.ts";
import type { Mode } from "#/drive-avatar/index.ts";

/** @hime5 utsushimi.modes.mode-status */
const MODE_STATUS: Readonly<Record<string, string>> = {
  mouse: "マウスカーソルの方を向きます",
  demo: "ひとり芝居を、くり返し再生します（声は出ません）",
  manual: "向きや表情を、手で止めています（上の「動かし方」を押すと、戻ります）",
};

/** @hime5 utsushimi.modes.status */
const STATUS = {
  preparing: "カメラとモデルを準備中…",
  tracking: "カメラで追従中",
  failed: "カメラを開始できませんでした: ",
};

const fail = (parts: PanelParts, view: PanelView, reason: string): Effect.Effect<void> =>
  Effect.sync(() => {
    if (parts.director.mode === MODE.camera) {
      parts.director.setMode(MODE.mouse);
    }
    view.status(`${STATUS.failed}${reason}`);
  });

const settle = Effect.fn(function* settle(
  parts: PanelParts,
  view: PanelView,
  started: CameraStart,
): Effect.fn.Return<void> {
  if (started.state === "failed") {
    yield* fail(parts, view, started.reason);
    return;
  }
  if (started.state === "ready" && parts.director.mode === MODE.camera) {
    view.camera.style.display = "block";
    view.status(STATUS.tracking);
  }
});

const startCamera = (parts: PanelParts, view: PanelView): Effect.Effect<void> =>
  Effect.sync(() => {
    if (!parts.senses.cameraReady) {
      view.status(STATUS.preparing);
    }
    parts.senses.startCamera(view.camera).pipe(
      Effect.flatMap((started) => settle(parts, view, started)),
      Effect.runFork,
    );
  });

const mark = (root: ParentNode, mode: Mode): Effect.Effect<void> =>
  Effect.sync(() => {
    for (const button of Dom.all(root, "#dirs button", HTMLElement)) {
      button.classList.remove("on");
    }
    for (const button of Dom.all(root, "#modes button", HTMLElement)) {
      button.classList.toggle("on", button.dataset["mode"] === mode);
    }
    document.body.classList.toggle("mode-camera", mode === MODE.camera);
    document.body.classList.toggle("mode-manual", mode === MODE.manual);
  });

const show = Effect.fn(function* show(
  parts: PanelParts,
  view: PanelView,
  mode: Mode,
): Effect.fn.Return<void> {
  yield* mark(view.root, mode);
  if (mode === MODE.camera) {
    yield* startCamera(parts, view);
    return;
  }
  view.camera.style.display = "none";
  view.status(
    pipe(
      Rec.get(MODE_STATUS, mode),
      Option.getOrElse(() => ""),
    ),
  );
});

const wireButtons = (parts: PanelParts, root: ParentNode): Effect.Effect<void> =>
  Effect.sync(() => {
    const { director } = parts;
    for (const button of Dom.all(root, "#modes button", HTMLElement)) {
      button.addEventListener("click", () => {
        const mode = pipe(
          LIVE_MODES,
          Arr.findFirst((live) => live === button.dataset["mode"]),
        );
        if (Option.contains(mode, MODE.mouse)) {
          director.express(EXPRESSION.normal);
        }
        for (const live of Option.toArray(mode)) {
          director.setMode(live);
        }
      });
    }
    const mirror = Dom.find(root, "#mirror", HTMLInputElement);
    mirror.addEventListener("change", () => {
      director.inputs.mirror(mirror.checked);
    });
  });

const watch = (parts: PanelParts, view: PanelView): Effect.Effect<void> =>
  Effect.sync(() => {
    parts.director.watchMode((mode) => {
      Effect.runFork(show(parts, view, mode));
    });
  });

const wire = Effect.fn(function* wire(parts: PanelParts, view: PanelView): Effect.fn.Return<void> {
  yield* wireButtons(parts, view.root);
  yield* watch(parts, view);
});

/** @hime5 utsushimi.modes.modes */
export const Modes = { wire };

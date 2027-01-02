import { Array as Arr, Duration, Effect, Fiber, Option, String as Str, pipe } from "effect";

import { Dom } from "#/control-panel/dom/index.ts";
import type { PanelParts } from "#/control-panel/parts.ts";

/** @hime5 utsushimi.chrome.backgrounds */
const BACKGROUNDS = ["room", "dark", "white", "green", "transparent"] as const;

/** @hime5 utsushimi.chrome.peek-millis */
const PEEK_MILLIS = 2500;

/** @hime5 utsushimi.chrome.peek */
const PEEK = Duration.millis(PEEK_MILLIS);

/** @hime5 utsushimi.chrome.keys */
const KEYS = 10;

/** @hime5 utsushimi.chrome.shift */
const SHIFT = 9;

/** @hime5 utsushimi.chrome.digit */
const DIGIT = /^\d$/u;

/** @hime5 utsushimi.chrome.typing */
const TYPING = new Set(["TEXTAREA", "SELECT"]);

/** @hime5 utsushimi.chrome.free-inputs */
const FREE_INPUTS = new Set(["range", "checkbox"]);

const setBackground = (root: ParentNode, background: string): Effect.Effect<void> =>
  Effect.sync(() => {
    const known = pipe(
      BACKGROUNDS,
      Arr.some((each) => each === background),
    );
    if (!known) {
      return;
    }
    for (const name of BACKGROUNDS) {
      document.body.classList.remove(`bg-${name}`);
    }
    document.body.classList.add(`bg-${background}`);
    for (const button of Dom.all(root, "#bgs button", HTMLElement)) {
      button.classList.toggle("on", button.dataset["bg"] === background);
    }
  });

const wireBackgrounds = Effect.fn(function* wireBackgrounds(
  root: ParentNode,
): Effect.fn.Return<void> {
  for (const button of Dom.all(root, "#bgs button", HTMLElement)) {
    yield* Dom.on(button, {
      type: "click",
      run: () => setBackground(root, button.dataset["bg"] ?? ""),
    });
  }
  yield* setBackground(root, "room");
});

const toggleUi = (): Effect.Effect<void> =>
  Effect.sync(() => {
    document.body.classList.toggle("noui");
  });

/** @hime5 utsushimi.chrome.unpeek */
const unpeek = pipe(
  Effect.sleep(PEEK),
  Effect.andThen(
    Effect.sync(() => {
      document.body.classList.remove("peek");
    }),
  ),
);

const wirePeek = (): Effect.Effect<void> =>
  Effect.sync(() => {
    let hide = Option.none<Fiber.Fiber<void>>();
    globalThis.addEventListener("mousemove", () => {
      if (!document.body.classList.contains("noui")) {
        return;
      }
      document.body.classList.add("peek");
      for (const fiber of Option.toArray(hide)) {
        Effect.runFork(fiber.pipe(Fiber.interrupt));
      }
      hide = pipe(unpeek, Effect.runFork, Option.some);
    });
  });

const typing = (target: EventTarget | null): boolean => {
  if (target instanceof HTMLInputElement) {
    return !FREE_INPUTS.has(target.type);
  }
  return target instanceof HTMLElement && TYPING.has(target.tagName);
};

const held = (event: KeyboardEvent): boolean =>
  event.ctrlKey || event.altKey || event.metaKey || typing(event.target);

const pressDigit = (parts: PanelParts, root: ParentNode, key: string): Effect.Effect<void> =>
  Effect.sync(() => {
    const found = pipe(
      Dom.all(root, "#exprs .favs button", HTMLElement),
      Arr.get((Number(key) + SHIFT) % KEYS),
    );
    for (const button of Option.toArray(found)) {
      parts.director.express(button.dataset["name"] ?? "");
    }
  });

const press = Effect.fn(function* press(
  parts: PanelParts,
  root: ParentNode,
  key: string,
): Effect.fn.Return<void> {
  if (Str.toLowerCase(key) === "h") {
    yield* toggleUi();
    return;
  }
  if (DIGIT.test(key)) {
    yield* pressDigit(parts, root, key);
  }
});

const wireKeys = (parts: PanelParts, root: ParentNode): Effect.Effect<void> =>
  Effect.sync(() => {
    globalThis.addEventListener("keydown", (event) => {
      if (!held(event)) {
        Effect.runFork(press(parts, root, event.key));
      }
    });
  });

const wireHide = Effect.fn(function* wireHide(root: ParentNode): Effect.fn.Return<void> {
  yield* Dom.on(Dom.find(root, "#hide", HTMLElement), { type: "click", run: toggleUi });
  yield* Dom.on(Dom.find(document, "#showui", HTMLElement), { type: "click", run: toggleUi });
});

const wire = Effect.fn(function* wire(parts: PanelParts, root: ParentNode): Effect.fn.Return<void> {
  Dom.find(root, "#modelname", HTMLElement).textContent = parts.model;
  yield* wireBackgrounds(root);
  yield* wireHide(root);
  yield* wirePeek();
  yield* wireKeys(parts, root);
  for (const background of Option.toArray(parts.query.bg)) {
    yield* setBackground(root, background);
  }
  if (parts.query.pure) {
    document.body.classList.add("noui", "pure");
  }
});

/** @hime5 utsushimi.chrome.chrome */
export const Chrome = { wire };

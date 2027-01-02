import { Effect, Option, Record as Rec, pipe } from "effect";

import { Screen } from "#/keep-settings/index.ts";
import type { Sections } from "#/keep-settings/index.ts";

import { Dom } from "./dom/index.ts";

/** @hime5 utsushimi.sections.open */
const OPEN = "open";

/** @hime5 utsushimi.sections.section */
const SECTION = ".sec";

const outerOf = (section: HTMLElement): Option.Option<HTMLElement> =>
  pipe(
    Option.fromNullishOr(section.parentElement),
    Option.flatMapNullishOr((parent) => parent.closest<HTMLElement>(SECTION)),
  );

const outersOf = (section: HTMLElement): readonly HTMLElement[] =>
  Option.match(outerOf(section), {
    onNone: () => [],
    onSome: (outer) => [outer, ...outersOf(outer)],
  });

export class SectionState {
  readonly #byUrl: readonly string[];
  readonly #root: HTMLElement;
  #open: Sections;

  public constructor(root: HTMLElement, byUrl: readonly string[]) {
    this.#root = root;
    this.#byUrl = byUrl;
    this.#open = Screen.loadSections();
  }

  public readonly wire = (section: HTMLElement): void => {
    const name = section.dataset["sec"] ?? "";
    this.#restore(section, name);
    Dom.find(section, ".sechead", HTMLElement).addEventListener("click", () => {
      section.classList.toggle(OPEN, !section.classList.contains(OPEN));
      this.#open = { ...this.#open, [name]: section.classList.contains(OPEN) };
      Screen.saveSections(this.#open);
    });
  };

  readonly #restore = (section: HTMLElement, name: string): void => {
    const byUrl = this.#byUrl.includes(name);
    section.classList.toggle(OPEN, Option.exists(Rec.get(this.#open, name), (on) => on) || byUrl);
    if (byUrl) {
      for (const outer of outersOf(section)) {
        outer.classList.add(OPEN);
      }
    }
  };

  public readonly attach = (section: HTMLElement): void => {
    Dom.find(this.#root, "#sections", HTMLElement).append(section);
    this.wire(section);
  };
}

const add = Effect.fn(function* add(
  sections: SectionState,
  { name, title }: { readonly name: string; readonly title: string },
): Effect.fn.Return<HTMLElement> {
  const body = yield* Dom.el("div", { className: "secbody" });
  const section = yield* Dom.el("div", { className: "sec", data: { sec: name } }, [
    yield* Dom.el("button", { className: "sechead", text: title }),
    body,
  ]);
  sections.attach(section);
  return body;
});

/** @hime5 utsushimi.sections.section-parts */
export const SectionParts = { add };

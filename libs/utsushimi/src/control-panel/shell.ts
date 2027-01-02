import { Effect } from "effect";

import type { PanelParts, PanelView } from "#/control-panel/parts.ts";

import { Dom } from "./dom/index.ts";
import { markup } from "./markup.ts";
import { SectionState } from "./sections.ts";

const insert = Effect.fn(function* insert(parts: PanelParts): Effect.fn.Return<PanelView> {
  const made = yield* markup();
  document.body.classList.add("bg-room");
  parts.canvas.after(made.camera, made.panel, made.show);
  const status = Dom.find(made.panel, "#status", HTMLElement);
  return {
    root: made.panel,
    camera: made.camera,
    status: (text): void => {
      status.textContent = text;
    },
  };
});

const sectionsOf = (parts: PanelParts, root: HTMLElement): SectionState => {
  const sections = new SectionState(root, parts.query.open);
  for (const section of Dom.all(root, ".sec", HTMLElement)) {
    sections.wire(section);
  }
  return sections;
};

/** @hime5 utsushimi.shell.shell */
export const Shell = { insert, sectionsOf };

import { String as Str } from "effect";
import { describe, expect, it } from "vite-plus/test";

import { viewTransitionTags } from "./view-transitions.ts";

/** @hime5 labs.view-transitions.test.stylesheet */
const STYLESHEET = new URL("./view-transition.css", import.meta.url).pathname;

describe("view transitions on lab pages", () => {
  it("opt in to view transitions between pages, so that a link from the portfolio to a lab page does not end in an uncaught InvalidStateError", () => {
    expect(viewTransitionTags).toStrictEqual([
      {
        tag: "script",
        attrs: { type: "module" },
        children: `import "${STYLESHEET}";`,
        injectTo: "head",
      },
    ]);
    expect(Str.endsWith("view-transition.css")(import.meta.resolve(STYLESHEET))).toBe(true);
  });
});

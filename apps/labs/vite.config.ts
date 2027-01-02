import { ownerSiteRun, servesPage } from "@r_masseater/cloudflare-site/run-tasks";
import { Array as Arr, Record as Rec, pipe } from "effect";
import { publishUpstream } from "utsushimi/vite";
import { viteStaticCopy } from "vite-plugin-static-copy";
import { defineConfig } from "vite-plus";

import { ASSETS_DIR, PAGES, ZONE } from "./src/config/index.ts";
import { labHeaders, viewTransitions } from "./src/vite/index.ts";

const [FIRST_PAGE] = PAGES;

/** @hime5 labs.vite.config.first-page-title */
const FIRST_PAGE_TITLE = "夕景カット撮影ラボ";

/** @hime5 labs.vite.config.hand-models */
const HAND_MODELS = decodeURIComponent(
  new URL(
    "./dist/profiles/generic-hand/*.glb",
    import.meta.resolve("@webxr-input-profiles/assets/package.json"),
  ).pathname,
);

const pagePath = (page: string): string =>
  decodeURIComponent(new URL(`pages/${page}/index.html`, import.meta.url).pathname);

export default defineConfig({
  run: ownerSiteRun([
    servesPage({ url: `https://${ZONE}/${FIRST_PAGE}/`, marker: FIRST_PAGE_TITLE }),
  ]),
  root: "pages",
  publicDir: "../public",
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    assetsDir: ASSETS_DIR,
    assetsInlineLimit: 0,
    rolldownOptions: {
      input: pipe(
        PAGES,
        Arr.map((page): readonly [string, string] => [page, pagePath(page)]),
        Rec.fromEntries,
      ),
    },
  },
  test: { pool: "threads", include: ["../src/**/*.test.ts"] },
  plugins: [
    viewTransitions(),
    labHeaders(),
    publishUpstream("utsushimi/upstream/"),
    viteStaticCopy({
      targets: [
        {
          src: HAND_MODELS,
          dest: "split-pad/webxr-input-profiles/dist/profiles/generic-hand",
          rename: { stripBase: true },
        },
      ],
    }),
  ],
});

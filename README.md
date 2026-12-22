# Labs

![Labs logo](.github/logo.svg)

Labs is a set of small experiment pages on [masseater.dev](https://masseater.dev) that run without React, such as [a seed-pod rattle synthesizer](https://masseater.dev/pod-rattle/) and [a character that follows your mouse, camera or voice](https://masseater.dev/utsushimi/). This repository holds the pages and the engine that moves the character.

## Usage

You need [Node.js](https://nodejs.org) 26.15.1 and [Vite+](https://viteplus.dev), which runs every task of this repository. The pages draw with [three.js](https://threejs.org) and are styled with [Tailwind CSS](https://tailwindcss.com). They are deployed to [Cloudflare Workers](https://developers.cloudflare.com/workers/) with [Alchemy](https://alchemy.run), and the character engine is written with [Effect](https://effect.website). Tests run in a headless browser through [Vitest browser mode](https://vitest.dev/guide/browser/) and [Playwright](https://playwright.dev), and a Linux machine without a GPU first needs the packages listed in `.github/linux-packages.txt`.

```sh
vp install
cd apps/*
vp dev
```

Vite serves every page and prints its address. `vp build` writes the pages to `dist/`, and `vp run verify` at the root of the repository runs every check except the tests.

## Adding a page

In the same directory, a page is a directory of `pages/` with an `index.html` in it, and `vp dev` serves it at once.

```sh
mkdir pages/hello
cat > pages/hello/index.html <<'EOF'
<!doctype html>
<meta charset="utf-8" />
<title>Hello</title>
<h1>Hello</h1>
EOF
```

Open `/hello/` on the address that `vp dev` printed. To publish the page, add `"hello"` to `PAGES` in `src/config/pages.ts`.

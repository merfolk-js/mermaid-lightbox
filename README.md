# mermaid-lightbox

An Enlarge button and a modal dialog for [Mermaid](https://mermaid.js.org/) diagrams. It works on any page that Mermaid draws SVGs into, whatever built the page.

- **No duplicate IDs.** Mermaid scopes each diagram's CSS and arrowheads to IDs, so a plain copy of the SVG breaks the page's ID uniqueness. The enlarged copy gets its own IDs, and every reference to them is rewritten.
- **A real dialog.** A native `<dialog>` opened with `showModal()`: focus stays inside, the page behind is inert, Escape closes it and focus returns to the button.
- **Readable sizes.** The copy is fitted to the dialog between 0.75× and 2× its natural size. A diagram that would need to be smaller scrolls instead, and on phones the dialog is full-screen.
- **The source, one click away.** A second button shows the Mermaid source under the diagram, for pages that teach as well as show.
- **Images and anything else, if you want them.** `enhanceImages()` gives photos and screenshots the same button and dialog, and `enhanceLightbox()` does it for any element you select, such as wide tables. Both are off unless you call them.
- **Small.** About 5.2 KB of JavaScript and 2.5 KB of CSS, gzipped, with everything; a bundler drops `enhanceImages()` and `enhanceLightbox()` if you don’t import them. No dependencies.

**[Try the demo](https://merfolk-mermaid-lightbox.jasonworden.com/)** or read [the post that introduces it](https://jasonworden.com/blog/introducing-mermaid-lightbox/).

[![npm](https://img.shields.io/npm/v/@merfolk-js/mermaid-lightbox)](https://www.npmjs.com/package/@merfolk-js/mermaid-lightbox)
[![ci](https://github.com/merfolk-js/mermaid-lightbox/actions/workflows/ci.yml/badge.svg)](https://github.com/merfolk-js/mermaid-lightbox/actions/workflows/ci.yml)

> **Status:** 0.x. The API may still change before 1.0.

## Install

```bash
npm install @merfolk-js/mermaid-lightbox
```

Up to 0.8.0 this package was published as `mermaid-lightbox`, which is now deprecated. To move, install the new name and change your imports; the API is the same.

## Use

With a bundler:

```js
import mermaid from "mermaid";
import { enhanceMermaid } from "@merfolk-js/mermaid-lightbox";
import "@merfolk-js/mermaid-lightbox/style.css";

enhanceMermaid({ selector: "pre.mermaid" });
await mermaid.run({ querySelector: "pre.mermaid" });
```

Without one, load the built files:

```html
<link rel="stylesheet" href="mermaid-lightbox/dist/style.css" />
<script src="mermaid/dist/mermaid.min.js"></script>
<script src="mermaid-lightbox/dist/mermaid-lightbox.iife.js"></script>
<script>
  MermaidLightbox.enhanceMermaid();
</script>
```

Call `enhanceMermaid()` once, before or after Mermaid runs. It watches the page, so diagrams that are drawn, redrawn or added later get a button too.

## Options

| Option               | Default      | What it does                                                                                                                  |
| -------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `selector`           | `'.mermaid'` | Selects the elements Mermaid draws diagrams into.                                                                             |
| `root`               | `document`   | Where to look for diagrams.                                                                                                   |
| `placement`          | `'wrap'`     | `'wrap'` puts the diagram and its button in a new `.mermaid-figure`. `'inside'` adds the button to the diagram's own element. |
| `closeOn`            | `[]`         | Names of events on `document` that close the dialog, such as your theme toggle's event.                                       |
| `openOnDiagramClick` | `true`       | Clicking the diagram opens the dialog too, except on a link inside it.                                                        |
| `observe`            | `true`       | Watch the page with a `MutationObserver`. With `false`, call `refresh()` yourself.                                            |
| `minScale`           | `0.75`       | Smallest scale a diagram is shown at. Below it the diagram scrolls.                                                           |
| `maxScale`           | `2`          | Largest scale a diagram is shown at.                                                                                          |
| `source`             | `true`       | Give each diagram a button that shows its Mermaid source. See [Source](#source).                                              |
| `labels`             | `{}`         | Extra diagram names, keyed by the SVG's `aria-roledescription`.                                                               |
| `text`               | English      | `enlarge(label)`, `enlarged(label)`, `close` and `source(label)`: the accessible names, for translation.                      |

`enhanceMermaid()` returns `{ dialog, refresh(), open(diagram), close(), destroy() }`. `destroy()` removes everything the call added.

The helpers are exported too: `cloneForLightbox(svg)`, `copyWithUniqueIds(el)`, `lightboxScale(natural, available, limits?)`, `naturalSize(svg)` and `diagramLabel(svg, custom?)`.

## How it works

```mermaid
flowchart TD
  start["enhanceMermaid()"] --> scan["Scan: give each drawn diagram an Enlarge button"]
  start --> observer["MutationObserver watches the page"]
  observer -->|"a diagram is drawn, added or re-rendered"| frame["Scan again on the next frame, or after 100 ms in a hidden tab"]
  frame --> scan
  scan --> trigger["Click Enlarge, or the diagram itself"]
  trigger --> clone["cloneForLightbox(svg): copy the SVG and rename every ID and reference to it"]
  clone --> modal["showModal(): the copy is fitted between minScale and maxScale"]
  modal -->|"Escape, Close or a closeOn event"| closed["Dialog closes and focus returns to the button"]
```

## Labels

The button is named after the diagram: "Enlarge flowchart", "Enlarge sequence diagram". The name comes from the `aria-roledescription` Mermaid sets on the SVG, with "diagram" as the fallback for a type the library doesn't know. Add or change names with `labels`.

## Source

Beside Enlarge, each diagram has a `</>` button that shows its Mermaid source under it, and hides it again. Turn it off at whichever level suits:

| Where       | How                                                                      |
| ----------- | ------------------------------------------------------------------------ |
| Everywhere  | `enhanceMermaid({ source: false })`                                      |
| One page    | `<body data-mermaid-source="off">`, or the same on any element around it |
| One diagram | `<pre class="mermaid" data-mermaid-source="off">`                        |

The nearest attribute wins, and `data-mermaid-source="on"` turns the button back on inside something that turned it off, or under `source: false`. The attribute is read when a diagram is drawn; after changing it later, call `refresh()`.

Mermaid replaces a diagram's source with the drawing and keeps no copy, so the library reads the text before Mermaid draws. That works when `enhanceMermaid()` runs before `mermaid.run()`, and for diagrams added later. Where it can't, because Mermaid ran first or the page draws with `mermaid.render()`, name the source yourself:

```html
<pre class="mermaid" data-mermaid-source-text="flowchart LR&#10;  A --> B">…</pre>
```

A diagram whose source isn't known gets no button.

### Your own source block

The block the library builds is plain text. To show the source with your site's highlighting, put a `.mermaid-source` element in the diagram's figure, or right after the diagram, and the button shows and hides that instead:

```html
<div class="mermaid-figure">
  <pre class="mermaid">flowchart LR …</pre>
  <div class="mermaid-source" hidden>
    <!-- the code block your site generator renders for the same source -->
  </div>
</div>
```

The library leaves the block's contents and styling alone, and `destroy()` leaves it on the page. Give it `hidden` so it starts closed. In a Markdown pipeline, the plugin that turns a `mermaid` fence into a diagram can emit the fence a second time inside this wrapper, for the highlighter to render like any other code block.

## Images

The same dialog works for images, but only on a page that asks for it:

```js
import { enhanceImages } from "@merfolk-js/mermaid-lightbox";

enhanceImages({ selector: "article img" });
```

Each image gets an Enlarge button over its top-right corner, named from its `alt` text ("Enlarge image: A cat"), and clicking the image opens it too. The dialog shows the image no larger than its natural size, shrunk to fit the screen. For a responsive image, it asks for the widest candidate in the `srcset`. An image inside a link is left alone, since clicking it already goes somewhere, and so is any image inside a Mermaid diagram or either dialog: `enhanceImages()` and `enhanceMermaid()` can run on the same page with a broad selector, and each control opens only its own dialog.

Choose images at whichever level suits:

| Where                | How                                                                                    |
| -------------------- | -------------------------------------------------------------------------------------- |
| A part of every page | `enhanceImages({ selector: "article img" })`                                           |
| Leave one page out   | `<body data-mermaid-lightbox="off">`, or the same on any element around the images     |
| Leave one image out  | `<img data-mermaid-lightbox="off" …>`                                                  |
| Only images you mark | `enhanceImages({ selector: "img[data-mermaid-lightbox='on']" })`, then mark each image |

The nearest attribute wins, so `data-mermaid-lightbox="on"` turns an image back on inside something that turned it off. After changing the attribute, call `refresh()`.

Each image, or the `<picture>` around it, goes in a new `<span class="mermaid-lightbox-image">`. The wrapper is a block as wide as the image; style it to centre an image or add space around it.

| Option             | Default    | What it does                                                                         |
| ------------------ | ---------- | ------------------------------------------------------------------------------------ |
| `selector`         | `'img'`    | Selects the images to enlarge.                                                       |
| `root`             | `document` | Where to look for images.                                                            |
| `closeOn`          | `[]`       | Names of events on `document` that close the dialog.                                 |
| `openOnImageClick` | `true`     | Clicking the image opens the dialog too.                                             |
| `observe`          | `true`     | Watch for images added later. With `false`, call `refresh()` yourself.               |
| `minScale`         | `0`        | Smallest scale an image is shown at. Below it the image scrolls; `0` always fits it. |
| `maxScale`         | `1`        | Largest scale an image is shown at. Above 1 it would blur.                           |
| `text`             | English    | `enlarge(alt)`, `enlarged(alt)` and `close`: the accessible names, for translation.  |

`enhanceImages()` returns `{ dialog, refresh(), open(img), close(), destroy() }`, like `enhanceMermaid()`.

## Anything else

`enhanceLightbox()` gives any element you select the same button and dialog, such as a table or code block too wide for the page:

```js
import { enhanceLightbox } from "@merfolk-js/mermaid-lightbox";

enhanceLightbox({ selector: "article table" });
```

The dialog shows a copy of the element at its own full size, including any part that scrolled on the page, and scrolls if that is bigger than the screen. The copy's IDs get a `-lightbox` suffix, and the references to them (`for`, `headers`, `aria-labelledby`, `url(#…)`, `href="#…"`) follow, so nothing on the page is duplicated. The copy lives in the dialog at the end of `<body>`, so style it through its own classes, or through `.mermaid-lightbox-inner`, rather than through a parent such as `article table`.

Each element goes in a new `<span class="mermaid-lightbox-item">` with its button, and the button is named from the element's `aria-label` or `title` ("Enlarge: Prices"). Clicking the element opens it too, except on a link or a form control inside it. Diagrams, and anything in either dialog, are skipped, and `data-mermaid-lightbox="off"` and `"on"` work as they do for [images](#images).

Hooks change what the dialog shows:

| Option        | Default                    | What it does                                                                                          |
| ------------- | -------------------------- | ----------------------------------------------------------------------------------------------------- |
| `selector`    | required                   | Selects the elements to enlarge.                                                                      |
| `copy(el)`    | a copy with renamed IDs    | Returns the new node the dialog shows, such as an `<img>` of a `<canvas>`. Never return `el`.         |
| `size(el)`    | the element's full size    | Returns `{ width, height }` at a scale of 1, or `null` to not open yet.                               |
| `label(el)`   | `aria-label`, then `title` | The name passed to `text`.                                                                            |
| `minScale`    | `1`                        | Smallest scale the copy is shown at. Below it the copy scrolls. Use `0` for pictures that can shrink. |
| `maxScale`    | `1`                        | Largest scale the copy is shown at.                                                                   |
| `openOnClick` | `true`                     | Clicking the element opens the dialog too.                                                            |
| `text`        | English                    | `enlarge(label)`, `enlarged(label)` and `close`: the accessible names, for translation.               |

`root`, `closeOn` and `observe` work as they do for images. It returns `{ dialog, refresh(), open(el), close(), destroy() }`. `enhanceImages()` is `enhanceLightbox()` with image settings: its `copy` asks for the widest `srcset` candidate and its `size` is the image's natural size. When two calls match the same element, the first one to wrap it keeps it.

`copyWithUniqueIds(el)`, the default `copy`, is exported for a hook that changes the copy afterwards.

## Markup you already have

If a diagram already sits in a `.mermaid-figure` with a `.mermaid-enlarge` button, the library uses them and adds nothing:

```html
<div class="mermaid-figure">
  <pre class="mermaid">flowchart LR …</pre>
  <button
    type="button"
    class="mermaid-enlarge"
    aria-haspopup="dialog"
    data-label="flowchart"
    aria-label="Enlarge flowchart"
  ></button>
</div>
```

The button's `data-label` names the diagram. The stylesheet hides the button until the diagram is drawn, so it never shows without JavaScript.

## Frameworks that re-render

The default, `placement: 'wrap'`, moves each diagram into a new wrapper element. That is fine for static HTML and for Markdown-based site generators. Where a framework owns the diagram's place in the page (React, Vue), use `placement: 'inside'`: the button goes inside the element Mermaid draws into, and nothing is moved. Either way, a button that a re-render removes is put back.

Wrapping also changes what the diagram's siblings are, which can affect CSS such as `pre + p`. `placement: 'inside'` avoids that too.

The [Vue demo](https://merfolk-mermaid-lightbox.jasonworden.com/vue.html) and its browser test cover this: Mermaid redrawing into the same element, Vue replacing and removing elements, and Vue rewriting a diagram's `class` attribute.

## Other packages

Three packages do something similar, each for one docs framework. As of December 2026:

| Package                                                                                                      | Enlarged copy                                                                    | Dialog                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| [vitepress-mermaid-zoom](https://www.npmjs.com/package/vitepress-mermaid-zoom) 1.0.2                         | None: the diagram itself moves into an overlay, so IDs stay unique.              | `role="dialog"`, Escape closes, focus returns. Focus isn't kept inside, and it opens only on a click: there's no button.   |
| [docsify-mermaid-zoom](https://www.npmjs.com/package/docsify-mermaid-zoom) 3.0.0                             | None: pan and zoom in place, with d3.                                            | None. Its two buttons are icons with no accessible name.                                                                   |
| [docusaurus-plugin-mermaid-pan-zoom](https://www.npmjs.com/package/docusaurus-plugin-mermaid-pan-zoom) 1.7.0 | A plain `cloneNode(true)`, so every ID in the diagram is duplicated in the page. | A `<div>` overlay with no dialog role; focus isn't moved into it or returned. Escape closes, and its buttons are labelled. |

They do offer what this library doesn't: pan and zoom, and in the Docusaurus plugin, copying the source to the clipboard.

## Styling

Set these custom properties on `:root` or any ancestor. The defaults are system colours, which follow the page's `color-scheme`.

| Property                        | Styles                                 |
| ------------------------------- | -------------------------------------- |
| `--mermaid-lightbox-bg`         | Panel and Enlarge button background    |
| `--mermaid-lightbox-text`       | Icon and text colour                   |
| `--mermaid-lightbox-border`     | Enlarge button border                  |
| `--mermaid-lightbox-hover`      | Close button background on hover       |
| `--mermaid-lightbox-backdrop`   | Colour behind the panel                |
| `--mermaid-lightbox-radius`     | Corner radius of the panel             |
| `--mermaid-lightbox-gutter`     | Space above and below each diagram     |
| `--mermaid-lightbox-source-gap` | Space between a diagram and its source |

They're plain CSS: set them in your own stylesheet, with no option to pass. For example:

```css
:root {
  --mermaid-lightbox-radius: 0.5rem;
  --mermaid-lightbox-source-gap: 2rem;
}

/* Only the diagrams in one part of the page */
.docs-content {
  --mermaid-lightbox-gutter: 1.5rem;
}
```

The buttons sit in the space above the diagram, 2.5rem by default, so they never cover it. With `--mermaid-lightbox-gutter: 0` they sit over its top-right corner instead.

The source opens 1.5rem below the diagram; `--mermaid-lightbox-source-gap` changes that. The block the library builds goes after the diagram's figure, not inside it, so set the property on `:root`, an element that holds both, or `.mermaid-source` itself; set on `.mermaid-figure` alone, it won't reach the source.

The copy in the dialog keeps the colours Mermaid drew it with. If your theme toggle redraws diagrams, pass its event in `closeOn`.

Two Mermaid settings that make enlarged flowcharts read better, as suggestions:

- `flowchart.subGraphTitleMargin` adds space under subgraph titles.
- Padding on `.edgeLabel p` keeps edge labels off their lines.

## Mermaid versions

Supports Mermaid 11, 12 and 13. Every browser test runs against the latest release of each, in Chromium, Firefox and WebKit, with one diagram of each of 26 types. The library never imports Mermaid, so it works with the copy your page already loads; `mermaid` is an optional peer dependency (`^11 || ^12 || ^13`) so a package manager warns about a version outside that range.

All three build their internal IDs from the SVG's ID, and the library renames that in one pass. IDs that don't contain the SVG's ID, as in older versions, are renamed one by one with their references, so the copy stays correct either way.

## Develop

Needs Node 26 and pnpm.

| Command             | What it does                                                                                                         |
| ------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `pnpm test`         | Unit tests in happy-dom                                                                                              |
| `pnpm build`        | Builds `dist/`: ES module, script-tag bundle, types and CSS                                                          |
| `pnpm test:size`    | Checks the built files against their size budgets                                                                    |
| `pnpm test:e2e`     | Browser tests against the built files in Chromium, Firefox and WebKit, each with Mermaid 11, 12 and 13               |
| `pnpm bench`        | Timings in Chromium, written to `bench/results.md`                                                                   |
| `pnpm demo`         | Serves the demo pages locally ([hosted copy](https://merfolk-mermaid-lightbox.jasonworden.com/), see [demo/](demo/)) |
| `pnpm lint:mermaid` | Checks the Mermaid diagrams in the Markdown files with [mermaid-lint](https://github.com/jasonworden/mermaid-lint)   |
| `pnpm verify`       | Formatting, lint, Mermaid lint, spelling, unused code, workflow lint, types, unit tests, build and size budget       |

The browser tests and benchmarks need Playwright's browsers once: `pnpm exec playwright install`. Each browser test project is named for its browser and Mermaid major, so `pnpm test:e2e --project=firefox-mermaid-11` runs one pair and `--project='*-mermaid-12'` one Mermaid version.

`pnpm verify` also needs typos, actionlint and zizmor, which `brew bundle` installs. See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. [AGENTS.md](AGENTS.md) has the project's conventions, including when a pull request bumps the version, and [RELEASING.md](RELEASING.md) how a release is published. Report security problems privately, as [SECURITY.md](SECURITY.md) describes.

## Maintainer

mermaid-lightbox is part of [merfolk-js](https://github.com/merfolk-js) and is created and maintained by [Jason Worden](https://github.com/jasonworden). Contributions are welcome; [CONTRIBUTING.md](CONTRIBUTING.md) explains how.

If it saves you time, you can sponsor the work on [GitHub Sponsors](https://github.com/sponsors/jasonworden) or [Ko-fi](https://ko-fi.com/jasonworden).

## Licence

MIT

// Fails if the built library outgrows its size budget. Run after `pnpm build`.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

/** Gzipped bytes. The ES build is left unminified for the bundler that imports it. */
const BUDGETS = {
  'mermaid-lightbox.js': 6000,
  'mermaid-lightbox.iife.js': 5500,
  'style.css': 2750,
  'zoom.js': 4400,
  'zoom.iife.js': 3950,
  'zoom.css': 3000,
};

/** Zoom is opt-in, so a page that doesn't ask for it must not download any of it, tooltips included. */
const CORE_FILES = ['mermaid-lightbox.js', 'mermaid-lightbox.iife.js', 'style.css'];

let failed = false;
for (const [file, budget] of Object.entries(BUDGETS)) {
  const source = readFileSync(new URL(`../dist/${file}`, import.meta.url));
  const gzipped = gzipSync(source).length;
  const ok = gzipped <= budget;
  failed ||= !ok;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${file}: ${source.length} B, ${gzipped} B gzipped (budget ${budget} B)`,
  );
  if (!CORE_FILES.includes(file)) continue;
  for (const name of ['mermaid-lightbox-zoom', 'mermaid-lightbox-tip']) {
    if (!source.includes(name)) continue;
    failed = true;
    console.log(`FAIL ${file}: contains ${name}`);
  }
}
if (failed) process.exit(1);

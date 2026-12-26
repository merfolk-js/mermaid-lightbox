// Fails if the built library outgrows its size budget. Run after `pnpm build`.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

/** Gzipped bytes. The ES build is left unminified for the bundler that imports it. */
const BUDGETS = {
  'mermaid-lightbox.js': 6200,
  'mermaid-lightbox.iife.js': 5750,
  'style.css': 4150,
  'zoom.js': 4400,
  'zoom.iife.js': 3950,
  'zoom.css': 2450,
};

/** Zoom is opt-in, so a page that doesn't ask for it must not download any of it. */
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
  if (source.includes('mermaid-lightbox-zoom')) {
    failed = true;
    console.log(`FAIL ${file}: contains mermaid-lightbox-zoom`);
  }
}
if (failed) process.exit(1);

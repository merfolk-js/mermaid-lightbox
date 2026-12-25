import { copyFileSync } from 'node:fs';

for (const file of ['style.css', 'zoom.css']) {
  copyFileSync(
    new URL(`../src/${file}`, import.meta.url),
    new URL(`../dist/${file}`, import.meta.url),
  );
}

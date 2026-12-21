# AGENTS.md

Orientation for AI agents and contributors. Keep changes consistent with what
CI runs, and follow the patterns in the file you're editing.

## What this is

`mermaid-lightbox` gives every rendered Mermaid diagram an Enlarge button that
opens it in an accessible `<dialog>`, with the copy's IDs renamed so they don't
clash with the original. It is one dependency-free package: the source is in
`src/`, unit tests (happy-dom) in `test/`, browser tests (Playwright, Mermaid 11,
12 and 13, Chromium, Firefox and WebKit) in `e2e/`, and benchmarks in `bench/`.

## Checks

- `pnpm verify` runs format, lint, Mermaid lint (`pnpm lint:mermaid`: the
  diagrams in the Markdown files, checked by `@mermaid-lint/cli`), spelling
  (`pnpm lint:spelling`, typos), unused code and dependencies
  (`pnpm lint:unused`, knip), workflow lint (`pnpm lint:workflows`, actionlint
  and zizmor), types, unit tests, the build and the size budgets in
  `scripts/check-size.mjs`. typos, actionlint and zizmor come from Homebrew
  (`brew bundle`). `pnpm verify:node` is the same without those three;
  publishing runs it. CI's `checks` job runs each check as its own step on
  every PR; [CONTRIBUTING.md](CONTRIBUTING.md#what-ci-checks) lists them and
  how to ignore a false positive.
- `pnpm test:e2e` runs the browser tests. Run it for any change that affects
  behaviour in the browser.
- `pnpm bench` measures copying, scanning, opening and size. For a performance
  change, put its before and after numbers in the PR description.

## Conventions

- **Commits:** Conventional Commits (`feat:`, `fix:`, `perf:`, `docs:`,
  `chore:`…). PRs are squash-merged, so the PR title is the commit; the
  `pr-title` workflow checks it.
- **CI:** actions are pinned to commit SHAs with a version comment; Dependabot
  updates them. Jobs get Node from `.nvmrc` and install through
  `.github/actions/setup` (`release.yml` sets up inline). Checkouts set
  `persist-credentials: false`, `release.yml`'s included. Keep the Playwright
  image tag in `ci.yml` at the `@playwright/test` version.
- **Versioning: a PR that changes what ships bumps the version itself.** That's
  `src/`, `src/style.css`, and the `exports`, `files` or dependency ranges in
  `package.json`. In the same PR:
  - bump `version` in `package.json`: minor for a feature or a change in
    behaviour, patch for a fix or a performance change. While the version is
    0.x, a breaking change is a minor bump too.
  - rename "Unreleased" in `CHANGELOG.md` to the new version and start a new,
    empty "Unreleased" section above it.
  - update the version placeholder in `.github/ISSUE_TEMPLATE/bug_report.yml`.

  `test/docs.test.ts` fails if these three disagree, or if the CHANGELOG
  doesn't open with "Unreleased" followed by the current version.

  Docs, CI, demo, benchmark and test-only PRs don't bump; their CHANGELOG
  lines, if any, wait under "Unreleased" for the next bump.
  `.github/workflows/release.yml` publishes to npm when the version in
  `package.json` changes on `main`, then creates the `vX.Y.Z` tag and the
  GitHub Release. A version can't be republished once it's on npm, so merging
  a bump is a release.

- **A stack of PRs that will merge together bumps the version once, on its top
  PR.** The lower PRs leave the version lines alone, so the stack is one
  release and its branches don't conflict on the same lines. Use the largest
  bump any PR in the stack needs. Give a lower PR its own bump only when it
  should ship on its own (a breaking change that deserves its own release, or
  a fix needed well before the rest); then merge bottom-up and let each
  release publish before merging the next.
- **Releases authenticate by npm trusted publishing (OIDC); there is no
  `NPM_TOKEN`.** Don't rename `release.yml` or move its publish step to
  another workflow, and never fix a failed release by adding a token. Only its
  `publish` job has `id-token: write`, and it runs in the `npm` environment,
  which only `main` can deploy to and the trusted publisher names; keep that
  job free of checkouts, installs, caches and build steps, which belong in
  `build`. See
  [RELEASING.md](RELEASING.md).
- **Keep the library dependency-free** and inside its size budgets.
- **The demo pages are the project's website.** `demo/` is published to
  <https://merfolk-mermaid-lightbox.jasonworden.com/> on every push to `main`
  ([demo/README.md](demo/README.md)). Each page keeps its search and
  link-preview tags: a title, a description, a canonical link, and `og:` tags
  with the share card (`demo/og-card.png`, drawn with merfolk-js/brand's card
  layout) and its size and alt text. A new page needs those tags, its address
  in `demo/sitemap.xml`, and its file in `scripts/build-demo.mjs`;
  `test/demo.test.ts` checks the tags, the icons and the sitemap. The favicon
  set is copied from merfolk-js/brand, as its BRAND.md says for this project.

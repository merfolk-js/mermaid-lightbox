# Contributing

Bug reports and pull requests are welcome. This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Reporting a bug

Use the bug report form when you open an issue. It asks for the smallest diagram that shows the problem, and for the Mermaid version, browser and framework. Report security problems privately, as [SECURITY.md](SECURITY.md) describes, not in an issue.

## Setting up

The project needs Node 26 (the version in `.nvmrc`) and pnpm 10, the version pinned in `packageManager` in `package.json`. The spelling and workflow checks use [typos](https://github.com/crate-ci/typos), [actionlint](https://github.com/rhysd/actionlint) and [zizmor](https://docs.zizmor.sh), which are not on npm; `brew bundle` installs them from the `Brewfile`.

```bash
pnpm install
brew bundle
```

## Making a change

1. Add or update a test. Unit tests are in `test/` and browser tests are in `e2e/`.
2. Run `pnpm verify`, then `pnpm test:e2e` if the change affects behaviour in the browser. If the format check fails, `pnpm format` fixes it.
3. Add a line to `CHANGELOG.md` under "Unreleased".
4. If the change affects what ships, bump the version in the same PR, as [AGENTS.md](AGENTS.md#conventions) describes.
5. Open a pull request and fill in the template. Its title must follow the convention below.

Keep the library dependency-free and inside the size budgets in `scripts/check-size.mjs`.

Merging to `main` republishes the [demo pages](demo/README.md) at <https://merfolk-mermaid-lightbox.jasonworden.com/>, so a change to them goes live on merge.

## Pull request titles

Pull requests are squash-merged, so the title becomes the commit message on `main`. It must use a [Conventional Commits](https://www.conventionalcommits.org/) type: `feat:`, `fix:`, `perf:`, `docs:`, `test:`, `refactor:`, `build:`, `ci:`, `chore:`, `style:` or `revert:`. A scope is allowed but not required, as in `fix(clone): …` or `chore(ci): …`. The `pr-title` workflow checks it and re-runs when the title is edited.

## What CI checks

`.github/workflows/ci.yml` runs on every pull request and on `main`. The `ci` job passes only when every job before it does, so it is the one check to look at.

| Job and step                  | What it checks                                                        | Run it locally                 |
| ----------------------------- | --------------------------------------------------------------------- | ------------------------------ |
| `checks`: Format              | Prettier formatting                                                   | `pnpm format:check`            |
| `checks`: Code                | ESLint                                                                | `pnpm lint`                    |
| `checks`: Mermaid diagrams    | The Mermaid diagrams in the Markdown files, with `@mermaid-lint/cli`  | `pnpm lint:mermaid`            |
| `checks`: Spelling            | typos, over the whole repository                                      | `pnpm lint:spelling`           |
| `checks`: Unused files…       | knip: unused files, dependencies and exports                          | `pnpm lint:unused`             |
| `checks`: Workflows           | actionlint (workflow correctness) and zizmor (workflow security)      | `pnpm lint:workflows`          |
| `checks`: Types               | `tsc --noEmit`                                                        | `pnpm typecheck`               |
| `checks`: Unit tests          | Vitest in happy-dom                                                   | `pnpm test`                    |
| `checks`: Build, Size budgets | The build, then gzipped sizes, and no add-on code in the core bundles | `pnpm build && pnpm test:size` |
| `browsers` (6 jobs)           | The browser tests, one job per browser and Mermaid major              | `pnpm test:e2e`                |
| `benchmarks`                  | Timings, in the job summary. Not a gate: it doesn't feed `ci`         | `pnpm bench`                   |

`pnpm verify` runs every `checks` step. `pnpm verify:node` runs the ones that need only Node and the npm packages, leaving out typos, actionlint and zizmor; publishing runs it (`prepublishOnly`). Each `checks` step runs even when an earlier one fails, so one run lists every failure.

Two more workflows run on pull requests: `pr-title` (above), and `codeql`, which scans the TypeScript and the workflows with CodeQL and also runs weekly.

### Ignoring a finding

Fix the finding when you can. When it's a false positive, ignore it as narrowly as possible and say why in a comment next to the ignore.

- **typos:** add the word to `[default.extend-words]` in a `_typos.toml` at the root (`word = "word"` accepts it), or a path to `[files] extend-exclude`. See [typos' configuration](https://github.com/crate-ci/typos/blob/master/docs/reference.md).
- **knip:** edit `knip.jsonc`: `ignoreDependencies` for a package used in a way knip can't see, `ignoreIssues` for one file's issues of one kind. Prefer removing an unused `export` to ignoring it. See [knip's configuration](https://knip.dev/reference/configuration).
- **zizmor:** add `# zizmor: ignore[rule]` on the line it reports, or ignore a rule for a whole file in `.github/zizmor.yml`. See [zizmor's ignores](https://docs.zizmor.sh/usage/).
- **actionlint:** fix it; it reports real errors.

## Keeping CI current

- **Actions are pinned to commit SHAs**, with the version in a comment (`uses: actions/checkout@<sha> # v7.0.1`), in the workflows and in the setup action, `.github/actions/setup`. Dependabot (`.github/dependabot.yml`) proposes updates for them and for the npm packages weekly, grouped, once a release is 7 days old.
- **typos, actionlint and zizmor are bumped by hand.** They are not on npm, so Dependabot doesn't see them. Their versions (and actionlint's SHA-256) are at the top of the `checks` job in `ci.yml`. Locally, `brew bundle` installs the latest; if a check passes locally and fails in CI, or the reverse, compare the versions.
- **The Playwright container image tag tracks `@playwright/test`.** The browser and benchmark jobs run in `mcr.microsoft.com/playwright:vX.Y.Z-noble`, whose browsers only work with that Playwright version. Dependabot can't update the image, so bump its tag in the same PR that bumps `@playwright/test`; `test/ci.test.ts` fails until they match.
- **Node comes from `.nvmrc`** in every job that uses it, `release.yml` included. Change the version there, not in the workflows.

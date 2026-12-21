# Releasing

`mermaid-lightbox` is published to npm by [`.github/workflows/release.yml`](.github/workflows/release.yml). There is no npm token: the workflow uses npm trusted publishing (GitHub Actions OIDC), which also attaches a provenance attestation.

## Cut a release

A PR that changes what ships carries its own version bump, so merging it is the release. [AGENTS.md](AGENTS.md#conventions) says which changes count, how big a bump each needs, and how a stack of PRs bumps once. In that PR:

1. Bump `version` in `package.json`: minor for a feature or a change in behaviour, patch for a fix or a performance change.
2. In `CHANGELOG.md`, rename "Unreleased" to the new version and start a new empty "Unreleased" section.
3. Update the version placeholder in `.github/ISSUE_TEMPLATE/bug_report.yml`.

To release changes that are already on `main` under "Unreleased", open a PR with only those three steps.

The workflow runs when `package.json` changes on `main`. It has three jobs:

1. **`build`** reads the version and checks whether it is already on npm, tagged and released. If it isn't on npm yet, it installs, runs `pnpm verify:node` (every check in `pnpm verify` except typos, actionlint and zizmor, which aren't installed there), packs the package with `pnpm pack`, checks the tarball (`scripts/check-package.mjs`) and uploads it. Its token can only read.
2. **`publish`** runs only if the version isn't on npm. It downloads the tarball and runs `npm publish` on it with scripts off. It is the only job that can mint an npm credential, so it checks out nothing, installs nothing and restores no cache.
3. **`github-release`** creates the `vX.Y.Z` tag and a GitHub Release with generated notes, if they're missing. It runs after a publish, and also when the version was already on npm.

The split is the point. Any dev dependency or install script that ran next to `id-token: write` could mint a publish credential of its own. Now that code runs in `build`, which has no `id-token`.

```mermaid
flowchart TD
  merge["PR with a version bump merges to main"] --> build["build: is this version on npm?"]
  build -->|No| pack["build: install, pnpm verify:node, pnpm pack, upload the tarball"]
  pack --> publish["publish: npm publish the tarball with trusted publishing (OIDC) and provenance"]
  publish --> tag["github-release: create the vX.Y.Z tag and GitHub Release"]
  build -->|Yes| tag
```

Check the result:

```bash
npm view @merfolk-js/mermaid-lightbox version --registry=https://registry.npmjs.org/
```

If the publish succeeded but the tag or GitHub Release failed, rerun `release.yml` from the Actions tab. It sees the version on npm, skips the publish and adds what is missing.

If the publish failed, fix the cause and rerun the failed jobs. The tarball is kept for one day; after that, rerun all jobs so `build` packs it again.

## How the workflow authenticates

Three things have to hold, and npm checks none of them until a publish is attempted:

1. **The package has a trusted publisher on npmjs.com,** under _Package → Settings → Trusted publishing → GitHub Actions_:

   | Field                | Value                   |
   | -------------------- | ----------------------- |
   | Organization or user | `merfolk-js`            |
   | Repository           | `mermaid-lightbox`      |
   | Workflow filename    | `release.yml`           |
   | Environment name     | `npm`                   |
   | Allowed actions      | allow **`npm publish`** |

   Every field is case-sensitive, and the filename is the bare name, not a path. The environment is what limits publishing to `main`: `npm` is a GitHub environment (_Settings → Environments_) that only `main` can deploy to, and the `publish` job runs in it. Without it, a copy of the workflow pushed to any branch could publish. A trusted publisher can't be edited, so to change one, add the new one, publish through it, then delete the old one. With npm 11.15 or newer the same can be done from a terminal (it asks for 2FA):

   ```bash
   npm trust github @merfolk-js/mermaid-lightbox --file release.yml --repo merfolk-js/mermaid-lightbox --env npm --allow-publish
   ```

2. **`package.json` has a `repository.url` naming this repository.** npm compares it with the repository in the OIDC token.
3. **The `publish` job keeps `id-token: write`, the workflow keeps its filename, and it runs on a GitHub-hosted runner.** A trusted publisher cannot be edited, only deleted and recreated, so don't rename `release.yml` or move the publish step to another workflow.

**A new trusted publisher expires after 2 days unless a publish uses it.** npm then marks it Expired, and it can't be renewed. Delete it and add it again, then publish within 2 days.

When authentication fails, npm does not say so. The publish goes out unauthenticated and ends in `E404 … could not be found or you do not have permission to access it` or `ENEEDAUTH`. Check the three points above and whether the publisher is Expired. The publish step logs at verbose level, so its `npm verbose oidc` lines give the reason the exchange failed. They show URLs and npm's messages, not tokens.

## The first release

A trusted publisher can only be attached to a package that already exists on npm, so the first version is published by hand, once, from a clean checkout of the commit being released:

```bash
npm login
```

```bash
pnpm install --frozen-lockfile && pnpm publish --access public
```

`pnpm publish` runs `pnpm verify:node` first (the `prepublishOnly` script) and asks for 2FA. Use `pnpm publish`, not `npm publish` on the folder: only pnpm applies `publishConfig.exports`, which points the package at `dist/`. To approve the 2FA later instead, stage the packed tarball and approve it:

```bash
pnpm install --frozen-lockfile && pnpm verify:node && pnpm pack
```

```bash
npm stage publish ./merfolk-js-mermaid-lightbox-X.Y.Z.tgz --access public
```

```bash
npm stage list @merfolk-js/mermaid-lightbox && npm stage approve <stage-id>
```

Then run `release.yml` from the Actions tab. It finds the version on npm and only creates the tag and GitHub Release.

Don't add the trusted publisher yet. Add it when the PR with the next version bump is about to merge, so that release uses it within 2 days. A publisher added right after the first release sits unused and expires. Every later release goes through the workflow.

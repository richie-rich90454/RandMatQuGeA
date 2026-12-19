# CI and Release Workflows

This directory holds the GitHub Actions definitions for
[richie-rich90454/RandMatQuGeA](https://github.com/richie-rich90454/RandMatQuGeA).

## Continuous integration: `ci.yml`

Runs on every push to `main`, every pull request, and as a reusable workflow
called by the release build. Jobs:

| Job | What it proves |
|---|---|
| `typecheck` | `tsc --noEmit` for `src/`, plus `tsc -p tsconfig.e2e.json --noEmit` for the e2e suite |
| `unit` | `pnpm run test:unit` |
| `oracle` | `pnpm run test:oracle` (generator correctness) |
| `coverage` | `pnpm run test:coverage` against the thresholds in `vite.config.ts` |
| `build` | `pnpm run build` and `pnpm run bundle:check` |
| `e2e` | Playwright, sharded matrix: two desktop, two mobile-chrome and four mobile-safari light shards; each installs only the browser it drives. Safari's category sweeps run in `e2e-topics` and `e2e-console` instead because they are long and would otherwise all land in one shard. |
| `e2e-topics` | One mobile-safari job per `all-topics-*` category, running that category's three difficulty sweeps in parallel. The job asserts the category count so a new sweep cannot be left unscheduled. |
| `e2e-console` | Four mobile-safari shards for the console-error category chunks, selected by title so the file's five non-sweep tests stay with the light suite. |
| `rust` | `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test` |
| `desktop` | Windows fixed-runtime installer, plus macOS and Linux desktop builds |
| `docs` | `pnpm install --frozen-lockfile` and `pnpm run build` in `docs/`, then a dependency audit |
| `security` | npm audits, `cargo audit`, `cargo deny` when a `deny.toml` exists, and actionlint |

All jobs use read-only `contents` permission and cancel a superseded run on the
same ref.

## Release build: `release.yml`

Triggered by creating a GitHub Release, or manually with `workflow_dispatch`.
A manual run takes a version tag and a `publish` flag. With `publish=false` it
runs the same four-platform signed build and signature/SHA256 verification but
skips the GitHub release upload. The workflow:

1. Runs the full CI workflow as a required `verify` job.
2. Builds signed desktop bundles for Windows x64, macOS Intel, macOS Apple
   Silicon and Linux x64. The tag's version (with a leading `v` stripped) is
   written to `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`,
   `Cargo.lock` and `src-tauri/tauri.conf.json` before building.
3. Verifies that every updater signature has a payload and writes `SHA256SUMS`.
   On a release event, or a manual run with `publish=true`, it then attaches the
   installers, updater archives and signatures to the release.

The signing key is read from the `TAURI_PRIVATE_KEY` and `TAURI_KEY_PASSWORD`
repository secrets and is exposed only to the build step that needs it.

## Running the checks locally

```sh
pnpm install --frozen-lockfile
pnpm run check          # type-check, tests, web build, bundle budget
pnpm run test:coverage
pnpm run test:e2e       # requires pnpm exec playwright install
cd docs && pnpm install --frozen-lockfile && pnpm run build
```

See [CONTRIBUTING.md](../../CONTRIBUTING.md) for the development workflow and
[CODE_STYLE.md](../../CODE_STYLE.md) for the rules CI enforces.

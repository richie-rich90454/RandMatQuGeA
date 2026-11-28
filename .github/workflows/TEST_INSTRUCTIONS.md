# CI and Release Workflows

This directory holds the GitHub Actions definitions for
[richie-rich90454/RandMatQuGeA](https://github.com/richie-rich90454/RandMatQuGeA).

## Continuous integration: `ci.yml`

Runs on every push to `main`, every pull request, and as a reusable workflow
called by the release build. Jobs:

| Job | What it proves |
|---|---|
| `typecheck` | `tsc --noEmit` for `src/`, plus `tsc -p tsconfig.e2e.json --noEmit` for the e2e suite |
| `unit` | `npm run test:unit` |
| `oracle` | `npm run test:oracle` (generator correctness) |
| `coverage` | `npm run test:coverage` against the thresholds in `vite.config.ts` |
| `build` | `npm run build` and `npm run bundle:check` |
| `e2e` | Playwright across the `desktop`, `mobile-chrome` and `mobile-safari` projects |
| `rust` | `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test`; Rust coverage is advisory |
| `desktop` | Windows fixed-runtime installer, plus macOS and Linux desktop builds |
| `docs` | `npm ci` and `npm run build` in `docs/`, then a dependency audit |
| `security` | npm audits, `cargo audit`, `cargo deny` when a `deny.toml` exists, and actionlint |

All jobs use read-only `contents` permission and cancel a superseded run on the
same ref.

## Release build: `release.yml`

Triggered by creating a GitHub Release. There is no manual `workflow_dispatch`
trigger. The workflow:

1. Runs the full CI workflow as a required `verify` job.
2. Builds signed desktop bundles for Windows x64, macOS Intel, macOS Apple
   Silicon and Linux x64. The tag's version (with a leading `v` stripped) is
   written to `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`,
   `Cargo.lock` and `src-tauri/tauri.conf.json` before building.
3. Verifies that every updater signature has a payload, writes `SHA256SUMS`, and
   attaches installers, updater archives and signatures to the release.

The signing key is read from the `TAURI_PRIVATE_KEY` and `TAURI_KEY_PASSWORD`
repository secrets and is exposed only to the build step that needs it.

## Running the checks locally

```sh
npm ci
npm run check          # type-check, tests, web build, bundle budget
npm run test:coverage
npm run test:e2e       # requires npx playwright install
cd docs && npm ci && npm run build
```

See [CONTRIBUTING.md](../../CONTRIBUTING.md) for the development workflow and
[CODE_STYLE.md](../../CODE_STYLE.md) for the rules CI enforces.

# Deployment

RandMatQuGeA ships through three GitHub-native channels:

| Channel | Destination | Workflow |
|---|---|---|
| Web app + documentation | [richie-rich90454.github.io/RandMatQuGeA/](https://richie-rich90454.github.io/RandMatQuGeA/) and [/docs/](https://richie-rich90454.github.io/RandMatQuGeA/docs/) | `.github/workflows/pages.yml` |
| Desktop releases | [GitHub Releases](https://github.com/richie-rich90454/RandMatQuGeA/releases) | `.github/workflows/release.yml` |
| Continuous integration | Actions checks, tests, coverage, audits, desktop builds | `.github/workflows/ci.yml` |

## GitHub Pages

### Artifact layout

One Pages artifact serves both products:

```text
_site/
├── index.html              # App shell (Vite root output copied here)
├── index-<hash>.js
├── index-<hash>.css
├── manifest.webmanifest
├── sw.js
├── katex.min.css
├── mathjax/
├── fonts/
├── 404.html                # Docs 404 fallback, uses /RandMatQuGeA/docs/ assets
├── .nojekyll
└── docs/
    ├── index.html          # VitePress home page
    ├── assets/
    ├── guide/
    ├── api/
    └── ...
```

GitHub Pages publishes the artifact under the project base `/RandMatQuGeA/`. The app is mounted at `/RandMatQuGeA/` and the docs at `/RandMatQuGeA/docs/`.

### Why the config bases do not change

The checked-in config bases stay as they are:

- `vite.config.ts` keeps `base: "./"`, which is what the Tauri bundle and local development expect.
- `docs/.vitepress/config.js` keeps `base: "/"`, which is what local VitePress development expects.

Both deployment bases are supplied on the command line by the workflow:

```bash
pnpm exec vite build --base=/RandMatQuGeA/
pnpm --dir docs exec vitepress build --base /RandMatQuGeA/docs/
```

That only works because runtime asset paths follow the build base:

- `src/main/core/QuestionRenderer.ts` loads `import.meta.env.BASE_URL + "mathjax/tex-chtml.js"`.
- `src/script.ts` registers `import.meta.env.BASE_URL + "sw.js"` in production web builds.
- `src/style.css` declares font URLs relative to the stylesheet (`url("NotoSans-VariableFont_wdth_wght.ttf")` and so on).
- `public/sw.js` resolves every precache URL against `self.registration.scope`.
- `public/manifest.webmanifest` uses relative `start_url`, `scope`, icon `src`, and shortcut URL values, so it resolves under `/RandMatQuGeA/`.
- Vite transforms absolute `/...` links in `src/index.html` (manifest, icons, KaTeX, MathJax config) to the Pages base during the build.
- VitePress prefixes its generated asset, navigation, sidebar, search, and theme logo URLs with the `--base` argument.

Do not add a hardcoded `/RandMatQuGeA/` or `/` path in application code or docs theme components. Use `import.meta.env.BASE_URL` in app code and `withBase()` or relative URLs in VitePress components. Links between the docs and the live app use the full public URLs.

### Workflow (`pages.yml`)

Triggers:

- Every push to `main`.
- Manual `workflow_dispatch` from the Actions tab or `gh workflow run pages.yml --ref main`.

Permissions and concurrency:

- `contents: read`, `pages: write`, `id-token: write`.
- A `pages` concurrency group with `cancel-in-progress: false` so a deploy in progress is not cancelled mid-publish.

Build job:

1. Checkout, pnpm setup, Node 24 with pnpm dependency caching for `pnpm-lock.yaml` and `docs/pnpm-lock.yaml`.
2. Install root dependencies with `pnpm install --frozen-lockfile`.
3. Run `pnpm run build` (TypeScript check plus default web build) and `pnpm run bundle:check` to prove the normal build and bundle budget before applying the Pages base.
4. Rebuild the app at the Pages base with `pnpm exec vite build --base="$APP_BASE"`.
5. Install docs dependencies with `pnpm --dir docs install --frozen-lockfile`.
6. Build the docs at the Pages base with `pnpm --dir docs exec vitepress build --base "$DOCS_BASE"`.
7. Assemble `_site`: copy `dist/` to `_site/`, copy `docs/.vitepress/dist/` to `_site/docs/`, copy the docs `404.html` to `_site/404.html`, and create `_site/.nojekyll`.
8. Run `node scripts/check-pages-site.mjs _site "$APP_BASE" "$DOCS_BASE"`.
9. Run `actions/configure-pages@v6.0.0`, `actions/upload-pages-artifact@v5.0.1` (including hidden files so `.nojekyll` travels), and deploy with `actions/deploy-pages@v5.0.1` in the `github-pages` environment.

All third-party actions are pinned to commit SHAs with version comments.

### Pages site validation

`scripts/check-pages-site.mjs` is the deployment gate. It:

- Requires `index.html`, `404.html`, `docs/index.html`, and `.nojekyll`.
- Confirms the app `index.html` references assets under the app base and the docs home references assets under the docs base.
- Walks every generated `.html` and `.css` file.
- For every local `href`, `src`, and CSS `url()`:
  - Ignores external URLs, `mailto:`, `tel:`, `data:`, `blob:`, `javascript:`, and fragment-only links.
  - Rejects any root-absolute URL that does not start with `/RandMatQuGeA/`.
  - Verifies the referenced file exists in the artifact (trying `.html` and directory `index.html` fallbacks for clean routes).
  - Rejects references that escape the artifact directory.

Run it against the built site before deploying:

```bash
node scripts/check-pages-site.mjs _site /RandMatQuGeA/ /RandMatQuGeA/docs/
```

### Enabling Pages once

The workflow requires the repository's Pages source to be **GitHub Actions**:

1. Open **Settings → Pages** for `richie-rich90454/RandMatQuGeA`.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Push to `main` or run the workflow manually.

With the GitHub CLI and repository admin access, the same setting is:

```bash
gh api --method POST repos/richie-rich90454/RandMatQuGeA/pages -f build_type=workflow
```

`actions/configure-pages@v6` with the default `GITHUB_TOKEN` cannot enable Pages by itself; the source must already be enabled by a repository administrator. The workflow intentionally does not pass `enablement: true` because that option requires a token other than `GITHUB_TOKEN`.

### Reproducing the Pages build locally

From the repository root:

```bash
# App: default build and budget check
pnpm install --frozen-lockfile
pnpm run build
pnpm run bundle:check

# App: Pages base build
pnpm exec vite build --base=/RandMatQuGeA/

# Docs: Pages base build
pnpm --dir docs install --frozen-lockfile
pnpm --dir docs exec vitepress build --base /RandMatQuGeA/docs/

# Assemble the artifact
rm -rf _site
mkdir -p _site/docs
cp -R dist/. _site/
cp -R docs/.vitepress/dist/. _site/docs/
cp docs/.vitepress/dist/404.html _site/404.html
touch _site/.nojekyll

# Validate
node scripts/check-pages-site.mjs _site /RandMatQuGeA/ /RandMatQuGeA/docs/
```

A local preview must serve `_site` at the `/RandMatQuGeA/` prefix; opening `_site/index.html` directly or serving `_site` at `/` produces URLs that do not match the built asset paths.

### Verifying a deployment

```bash
gh run list --workflow pages.yml --limit 3
gh run watch <run-id>
```

Then check the live sites:

```text
https://richie-rich90454.github.io/RandMatQuGeA/
https://richie-rich90454.github.io/RandMatQuGeA/docs/
```

Expected behavior:

- The app loads with styles, local fonts, MathJax, KaTeX, the manifest, and the service worker all returning 200 under `/RandMatQuGeA/`.
- The docs load with `/RandMatQuGeA/docs/` assets, local search, and working sidebar links.
- Unknown paths render the 404 page.
- Opening the app once and going offline reloads the shell from the service worker cache.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Workflow fails at `configure-pages` | Pages source is not set to GitHub Actions | Set **Settings → Pages → Source** to GitHub Actions |
| App unstyled or blank on Pages | Root-absolute runtime reference missing the base | Use `import.meta.env.BASE_URL` or a relative URL; run the validation script |
| Docs links lead to `/guide/...` instead of `/RandMatQuGeA/docs/guide/...` | Docs built without the VitePress `--base` argument | Build through the workflow or pass `--base /RandMatQuGeA/docs/` |
| Double path like `/RandMatQuGeA/RandMatQuGeA/docs/` | A hardcoded deployment prefix combined with VitePress `withBase()` | Use `withBase()` for VitePress theme assets and keep public URLs out of internal links |
| Old assets after deploy | Service worker cached an earlier shell | The new shell is network-first; cache names include the version and a per-build asset hash (`precache-<version>-<buildHash>`); hard reload or clear site data if a previous broken build cached a wrong content type |
| Missing fonts or MathJax in app | CSS or script path uses a root-absolute `/` | Use relative CSS URLs or `import.meta.env.BASE_URL` |
| Validation script rejects a link | Link does not resolve in `_site` or escapes `/RandMatQuGeA/` | Fix the link or generate the target page during the docs build |

## Release pipeline (`.github/workflows/release.yml`)

The release workflow handles signed desktop builds and the updater manifest:

- Triggers on `release: [created]` and manual `workflow_dispatch` with `version` (default `v3.1.0`) and `publish` inputs.
- Runs `ci.yml` as the `verify` job at the release tag/ref (`ref` input) before building, so dispatch releases verify the tagged revision instead of `main`.
- Builds four targets: Windows x64 (NSIS), macOS Intel, macOS Apple Silicon, and Linux x64 (AppImage and deb).
- Syncs the version from the release tag into `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and `Cargo.lock`, then verifies the four agree.
- Produces signed updater bundles: Windows `.exe` + `.sig`, Linux `.AppImage`/`.deb` + `.sig`, and macOS `.app.tar.gz` + `.sig`.
- Verifies signatures and that exactly two macOS `.app.tar.gz` archives were produced.
- Removes packaging helpers (`linuxdeploy*`, `control.tar.gz`, `data.tar.gz`) before uploads.
- Generates `latest.json` with `scripts/update-manifest.js`, including release notes (read from the Release body, or fetched with `gh release view` during `workflow_dispatch`; missing notes fail the release), and generates `SHA256SUMS` from the published asset basenames.
- Publishes the desktop installers, updater archives, signatures, `latest.json`, and `SHA256SUMS` to the GitHub Release with the release notes preserved.

The current `latest.json` is served from:

```text
https://github.com/richie-rich90454/RandMatQuGeA/releases/latest/download/latest.json
```

To cut a release:

```bash
# Ensure main has the version bump and green CI
gh workflow run release.yml --ref main -f version=v3.1.0 -f publish=true
```

or publish a GitHub Release for the tag. The desktop app's updater endpoint resolves the latest release's `latest.json` automatically.

## CI gates (`.github/workflows/ci.yml`)

| Job | Verifies |
|---|---|
| `typecheck` | App TypeScript and E2E TypeScript |
| `unit` | Vitest unit project (259 files, 12,285 tests) |
| `oracle` | Generator invariants across all 245 topics (111 tests) |
| `coverage` | Full Vitest run with 100% per-file thresholds |
| `build` | Web build, bundle budget (41 / 10 / 64 kB), referential integrity |
| `e2e` | Playwright desktop, mobile Chrome, mobile Safari, 11 topic sweeps, console sweeps |
| `rust` | `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test` |
| `docs` | VitePress build and `pnpm audit` |
| `security` | `pnpm audit`, `cargo audit`, optional `cargo deny`, `actionlint` |
| `desktop` | Windows fixed-runtime installer, macOS and Linux compile checks |

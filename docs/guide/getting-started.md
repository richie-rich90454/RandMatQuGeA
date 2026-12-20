# Getting Started

## Try it now

| Destination | URL |
|---|---|
| Web app (GitHub Pages) | [richie-rich90454.github.io/RandMatQuGeA/](https://richie-rich90454.github.io/RandMatQuGeA/) |
| Documentation (GitHub Pages) | [richie-rich90454.github.io/RandMatQuGeA/docs/](https://richie-rich90454.github.io/RandMatQuGeA/docs/) |
| Desktop installers | [GitHub Releases](https://github.com/richie-rich90454/RandMatQuGeA/releases) |
| Source repository | [github.com/richie-rich90454/RandMatQuGeA](https://github.com/richie-rich90454/RandMatQuGeA) |

The browser build is the full application: topic browser, all practice modes, worksheets, hints, and the offline service worker. The desktop build adds SQLite persistence, the native PDF engine, system tray and global shortcuts, and signed in-app updates.

## Prerequisites

- **Node.js** 20.19 or newer. CI and the deployment workflows use Node 24.
- **pnpm** 12.14.0. The version is declared in `packageManager` in both `package.json` and `docs/package.json`.
- **Rust** and the [Tauri v2 system prerequisites](https://tauri.app/start/prerequisites/) for desktop builds only. CI pins Rust 1.99.1.
- **Git** for cloning the repository.

The web build and the docs site do not need Rust.

## Quick start

```bash
git clone https://github.com/richie-rich90454/RandMatQuGeA.git
cd RandMatQuGeA

# Install root dependencies
pnpm install

# Start the Vite dev server on port 1331
pnpm run dev

# Type-check
pnpm run typecheck

# Unit tests
pnpm run test:unit

# Generator oracle across all 245 topics
pnpm run test:oracle

# Full check: type-check, unit + oracle, web build, bundle budget
pnpm run check
```

Open `http://localhost:1331` in a browser. The app is fully functional as a web app without Tauri.

## GitHub Pages deployment

The app and docs are published together by `.github/workflows/pages.yml`. The workflow runs on every push to `main` and on manual `workflow_dispatch`. It builds the app with `--base=/RandMatQuGeA/`, builds the docs with `--base /RandMatQuGeA/docs/`, assembles one artifact, validates every local reference with `scripts/check-pages-site.mjs`, and deploys through GitHub's official Pages actions.

Neither checked-in config changes its base for deployment:

- `vite.config.ts` keeps `base: "./"`.
- `docs/.vitepress/config.js` keeps `base: "/"`.

The deployment base is supplied only on the build command line in the workflow. See the [Deployment guide](./deployment) for the full artifact layout, validation, and release pipeline.

## Build the docs locally

```bash
pnpm --dir docs install
pnpm --dir docs run dev       # VitePress dev server
pnpm --dir docs run build     # production docs build
pnpm --dir docs run preview   # preview the production docs build
```

The docs site has its own `pnpm-lock.yaml`, `pnpm-workspace.yaml`, and Vite 7.3.8 override so VitePress 1.x builds with a supported Vite version.

## Tauri desktop build

The Tauri CLI is a project dev dependency; there is no global install step.

```bash
# Development window
pnpm run tauri dev

# Production build for the current platform
pnpm run tauri build
```

On Windows, use the fixed-runtime configuration to avoid downloading the WebView2 bootstrapper at install time:

```bash
pnpm run tauri:dev:fixed
pnpm run tauri:fixed
```

The Rust backend supplies SQLite persistence, adaptive scheduling, the PDF worksheet engine, and the updater integration. Without it, the app degrades to the web build: settings and progress go through `Storage.ts` (IndexedDB in Remember me mode, an in-memory map in a private session), worksheets fall back to the browser print dialog, and question generation still works.

## Tech stack

| Layer | Version |
|---|---|
| Desktop shell | Tauri 2.13.1 (CLI 2.13.1, API 2.13.0) |
| Tauri plugins | updater 2.14.1, dialog 2.9.0, process 2.4.0, global shortcut 2.4.1 |
| Frontend language | TypeScript 7.1.2, strict mode, vanilla DOM |
| Build tool | Vite 8.4.4 |
| Package manager | pnpm 12.14.0 |
| Unit and oracle tests | Vitest 5.1.2, jsdom 31.3.0 |
| End-to-end tests | Playwright 1.66.1 |
| Math rendering | MathJax 3.2.2 (vendored), KaTeX 0.19.1, local MathJax and KaTeX assets |
| Math evaluation | Math.js 15.3.0, fraction.js 5.3.4 |
| 3D and graphs | Three.js 0.187.0, canvas and SVG visualizers |
| Desktop backend | Rust 2021 edition, SQLite via sqlx 0.9, printpdf 0.13, RaTeX 0.1 |
| Docs site | VitePress 1.6.4 with a local search index |

## Project structure

```text
RandMatQuGeA/
├── src/
│   ├── index.html              # Single-page app shell and modals
│   ├── script.ts               # Boot sequence
│   ├── style.css               # App theme and component styles
│   ├── utils/envUtils.ts       # Runtime detection and adaptive availability
│   ├── main/
│   │   ├── core/               # StateStore, DomRegistry, QuestionRenderer, Favorites
│   │   ├── services/           # Storage, Scheduler, ReviewStore, Backend, DailyMode,
│   │   │                       # Help, BrowserStats, Mistakes, InstallPrompt, ...
│   │   ├── mental/             # Strategies, FactFamilies, Estimation, NumberTalks,
│   │   │                       # CompetitionPresets
│   │   ├── statistics/         # Distributions
│   │   ├── Settings.ts         # Settings, persistence, display preferences
│   │   ├── Topics.ts           # Topic grid, search, scopes, stars
│   │   ├── Generation.ts       # Question orchestration
│   │   ├── Answer.ts           # Answer grading pipeline
│   │   ├── Session.ts          # Mental sessions and competition scoring
│   │   ├── Mcq.ts              # Option-set contract
│   │   ├── PrintWorksheet.ts   # Worksheet authoring and presentation
│   │   ├── Dashboard.ts        # Progress dashboard
│   │   ├── Mistakes.ts         # Mistakes notebook integration
│   │   ├── CustomPractice.ts   # Saved custom topic sets
│   │   ├── CommandPalette.ts   # Ctrl+K launcher
│   │   └── Soroban.ts          # Soroban and anzan trainer
│   ├── modules/                # 245 generators across 11 subjects and shared/
│   ├── __tests__/              # Vitest unit and oracle suites
│   └── types/                  # Global TypeScript definitions
├── src-tauri/                  # Rust backend: lib.rs, adaptive.rs, record.rs, pdf.rs
├── public/                     # Fonts, MathJax, KaTeX, manifest, service worker
├── e2e/                        # Playwright specifications
├── docs/                       # This VitePress site and Pages deployment docs
├── scripts/                    # Bundle budget, Pages site check, updater manifest
├── .github/workflows/          # CI, release, and GitHub Pages workflows
├── vite.config.ts              # App build, Vitest projects, coverage gate
└── playwright.config.ts        # E2E projects and dev server
```

## Next steps

- Read [What's New in 3.1.1](./whats-new)
- Learn the interface in [Usage](./usage)
- Understand the design in [Architecture](./architecture)
- Review [Deployment](./deployment)
- Browse the [API Reference](../api/)

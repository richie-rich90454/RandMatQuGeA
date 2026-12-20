# Getting Started

## Prerequisites

- **Node.js** ≥ 20.19 (Vite 8 requires 20.19+ or 22.12+)
- **pnpm**
- **Rust toolchain** and the platform dependencies for [Tauri v2 prerequisites](https://tauri.app/start/prerequisites/) (desktop builds only; the web build does not need Rust)

## Quick Start

```bash
# Clone
git clone https://github.com/richie-rich90454/random-math-question-generator-app.git
cd random-math-question-generator-app

# Install dependencies
pnpm install

# Dev server (web mode)
pnpm run dev

# Type-check
pnpm run typecheck

# Unit tests (Vitest)
pnpm run test:unit

# Generator oracle (all 243 topics)
pnpm run test:oracle

# End-to-end tests (Playwright, bundled Chromium + WebKit)
pnpm run test:e2e
```

Open `http://localhost:1331` in a browser. The app is fully functional as a web app without Tauri.

## Tauri Desktop Build

The Tauri CLI is a project dev dependency; there is no global install step.

```bash
# Development window
pnpm run tauri dev

# Production build
pnpm run tauri build
```

On Windows, `pnpm run tauri:dev:fixed` and `pnpm run tauri:fixed` use the fixed-runtime configuration. The Rust backend supplies SQLite persistence, adaptive learning, and PDF export. Without it the app degrades to the web build: settings and progress go through the Storage module (IndexedDB, or an in-memory map in a private session), and question generation still works.

## Tech Stack

| Layer | Version |
|---|---|
| Desktop shell | Tauri 2.13.1 |
| Build tool | Vite 8.4.4 |
| Unit and oracle tests | Vitest 5.1.2 |
| End-to-end tests | Playwright 1.66.1 |
| Math rendering | MathJax 3.2.2 with a KaTeX preview |
| Desktop backend | Rust, SQLite via sqlx, printpdf + RaTeX |

## Project Structure

```
RandMatQuGeA/
├── src/
│   ├── index.html          # SPA entry point
│   ├── script.ts           # App bootstrap
│   ├── style.css           # App theme and component styles
│   ├── vitest.setup.ts     # Vitest global mocks
│   ├── main/               # Core modules
│   │   ├── core/           # StateStore, DomRegistry, QuestionRenderer, Rng
│   │   ├── services/       # Storage, Scheduler, ReviewStore, TopicRegistry,
│   │   │                   # DailyChallenge, DailyMode, Help, Backend
│   │   ├── ui/             # Skeleton, OfflineIndicator
│   │   ├── Settings.ts     # Settings and persistence
│   │   ├── Generation.ts   # Question orchestration + adaptive selection
│   │   ├── Answer.ts       # Answer checking pipeline
│   │   ├── Session.ts      # Mental math session manager
│   │   ├── Mcq.ts          # MCQ option construction and validation
│   │   ├── PrintWorksheet.ts
│   │   └── ...
│   ├── modules/            # Question generators by subject
│   │   ├── Arithmetic/
│   │   ├── Algebra/
│   │   ├── Calculus/
│   │   ├── DiscreteMathematics/
│   │   ├── Geometry/
│   │   ├── LinearAlgebra/
│   │   ├── Trigonometry/
│   │   └── shared/
│   └── __tests__/          # Vitest unit and oracle suites
├── e2e/                    # Playwright end-to-end tests
├── src-tauri/              # Rust backend (SQLite, adaptive scheduling, PDF)
├── public/                 # Static assets (fonts, MathJax, KaTeX, service worker)
├── scripts/                # Bundle budget and wrapper-pin checks
├── docs/                   # This VitePress site
├── playwright.config.ts    # E2E config (Chromium + WebKit, dev server on :1331)
└── vite.config.ts          # Vite build config
```

## Next Steps

- Learn the [architecture](./architecture)
- Explore [usage patterns](./usage)
- Browse the [API reference](../api/)

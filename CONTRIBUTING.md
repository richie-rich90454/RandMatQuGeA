# Contributing to RandMatQuGeA

Thank you for contributing to RandMatQuGeA. This guide covers setup, project structure, conventions, testing, documentation, and the pull request process. For the authoritative formatting and architecture rules, read [CODE_STYLE.md](CODE_STYLE.md); where this file disagrees, CODE_STYLE.md wins.

## Code of Conduct

This project follows the [Contributor Covenant Code of Conduct](https://www.contributor-covenant.org/version/2/1/code_of_conduct/). Report unacceptable behavior to [rjiang880@gmail.com](mailto:rjiang880@gmail.com).

## Getting started

### Prerequisites

- **Node.js** 20.19 or newer. CI and deployment workflows use Node 24.
- **pnpm** 12.14.0. The version is declared in `packageManager` in both `package.json` and `docs/package.json`.
- **Rust** stable toolchain (CI pins 1.99.1) for desktop builds and Rust tests.
- **Tauri v2 system prerequisites** from the [Tauri prerequisites guide](https://tauri.app/start/prerequisites/):
  - Windows: Microsoft Visual C++ build tools and WebView2 (NSIS is installed in CI).
  - macOS: Xcode Command Line Tools.
  - Linux: WebKitGTK, GTK, glib, OpenSSL, librsvg, and related packages listed in `.github/workflows/ci.yml`.

### Setup

```bash
git clone https://github.com/richie-rich90454/RandMatQuGeA.git
cd RandMatQuGeA
pnpm install
pnpm run dev          # Vite dev server on http://localhost:1331
```

Optional desktop development:

```bash
pnpm run tauri dev
pnpm run tauri:dev:fixed   # Windows fixed WebView2 runtime
```

## Project structure

```text
RandMatQuGeA/
├── src/
│   ├── index.html                 # SPA shell and modals
│   ├── script.ts                  # Boot sequence
│   ├── style.css                  # Theme and component styles
│   ├── utils/envUtils.ts          # isTauri and adaptiveAvailable
│   ├── main/
│   │   ├── core/                  # StateStore, DomRegistry, QuestionRenderer, ErrorHandler,
│   │   │                          # QuestionState, Rng, Favorites, GatedSurfaces, DomVisibility
│   │   ├── services/              # Storage, Scheduler, ReviewStore, Backend, BrowserStats,
│   │   │                          # DailyChallenge, DailyMode, Help, Mistakes, InstallPrompt,
│   │   │                          # GlobalShortcuts, Viewport
│   │   ├── mental/                # Strategies, FactFamilies, Estimation, NumberTalks, CompetitionPresets
│   │   ├── statistics/            # Distributions
│   │   ├── ui/                    # Skeleton, OfflineIndicator
│   │   ├── Settings.ts, Topics.ts, Generation.ts, QuestionGenerator.ts, Answer.ts,
│   │   ├── AnswerFormat.ts, Session.ts, Mcq.ts, PrintWorksheet.ts, DataManagement.ts,
│   │   ├── Dashboard.ts, CustomPractice.ts, CommandPalette.ts, Soroban.ts,
│   │   └── ...
│   ├── modules/                   # 245 generators across 11 subjects plus shared/
│   │   ├── Arithmetic/            (12)
│   │   ├── Algebra/               (61)
│   │   ├── Calculus/              (22)
│   │   ├── DifferentialEquations/ (8)
│   │   ├── DiscreteMathematics/   (29)
│   │   ├── Geometry/              (24)
│   │   ├── LinearAlgebra/         (22)
│   │   ├── MentalMathematics/     (8)
│   │   ├── MultivariableCalculus/ (11)
│   │   ├── Statistics/            (11)
│   │   ├── Trigonometry/          (37)
│   │   └── shared/                # Hints, SubSkills, Options, Random, ...
│   ├── __tests__/                 # Vitest unit and oracle suites
│   └── types/                     # Global TypeScript definitions
├── src-tauri/
│   ├── src/                       # lib.rs, adaptive.rs, models.rs, record.rs, pdf.rs, main.rs
│   ├── migrations/                # SQLite migrations
│   ├── capabilities/              # Tauri capability files
│   ├── Cargo.toml                 # Rust dependencies; Tauri crates use `=` pins
│   └── tauri.conf.json            # Window, CSP, bundle, updater configuration
├── public/                        # Fonts, MathJax, KaTeX, manifest, service worker, icons
├── e2e/                           # Playwright specs (21 files, 435 tests in CI)
├── docs/                          # VitePress documentation site
├── scripts/                       # bundle-check.js, check-pages-site.mjs, update-manifest.js, ...
├── .github/workflows/             # ci.yml, pages.yml, release.yml
├── playwright.config.ts
├── vite.config.ts
└── package.json
```

## Development workflow

### Branching and commits

- `main` is the primary branch; open pull requests against it.
- Use Conventional Commits: `feat:`, `fix:`, `docs:`, `style:`, `refactor:`, `test:`, `chore:`. Example: `feat(algebra): add polynomial long division`.
- Keep commits focused, one logical change per commit.
- Do not force-push shared branches or rewrite history on `main` without explicit maintainer approval.

### Scripts

```bash
pnpm run dev              # Vite dev server on :1331
pnpm run build            # typecheck + production web build
pnpm run build:typescript # tsc --noEmit
pnpm run typecheck        # tsc --noEmit
pnpm run preview          # Vite preview on :1331
pnpm run check            # typecheck + unit + oracle + build + bundle check
pnpm run test:unit        # Vitest unit project
pnpm run test:oracle      # Vitest oracle project
pnpm run test:run         # all Vitest projects
pnpm run test:coverage    # full Vitest run with coverage gate
pnpm run test:e2e         # Playwright
pnpm run bundle:check     # bundle budget and build graph integrity
pnpm run tauri dev        # Tauri development window
pnpm run tauri build      # Tauri production bundles
pnpm run tauri:fixed      # Windows fixed-runtime installer
```

### Bundle budget

`scripts/bundle-check.js` enforces gzipped budgets and verifies that every asset referenced by the built app exists:

- Initial JS entry chunk: 39.5 kB gzipped
- Initial CSS chunk: 10 kB gzipped
- Total initial load (HTML + JS + CSS): 63 kB gzipped

Current measured sizes are JS 38.94 kB, CSS 9.78 kB, total 61.64 kB. Budgets are documented with their measured rationale in `scripts/bundle-check.js`; do not raise them for a regression that can be fixed. Override locally with environment variables such as `BUNDLE_JS_BUDGET_KB=40 pnpm run bundle:check` when testing.

## Code style and conventions

**Read [CODE_STYLE.md](CODE_STYLE.md) before writing code.** It is the single authority for formatting, naming, architecture, the complexity budget, generator correctness, and documentation obligations. Summary:

- **4-space indentation**, no tabs, no trailing whitespace.
- **Dense style**: no blank lines inside function bodies, between imports, or between consecutive declarations; `let` for all bindings; semicolons on every statement; no spaces around operators; no space between a keyword or function name and its opening parenthesis.
- **Named exports only** in app code; `import type` for type-only imports.
- **No framework.** Vanilla DOM with module-level singletons. Do not add React, Vue, or Svelte to the app; the docs site alone uses VitePress/Vue.
- **DOM through `DomRegistry`**, state through `AppState`, platform features through `Backend.ts`.
- **JSDoc on exported functions** and non-obvious logic with `@param` and `@returns`.
- **Rust**: `cargo fmt`, `cargo clippy -- -D warnings`, `///` docs on public functions, migrations in `src-tauri/migrations/` never edited once shipped, typed command results instead of raw JSON where practical.

### The two non-negotiable invariants

1. **A generator's printed question and its claimed answer must be the same problem.** Round once at the draw and use the rounded value in the prompt, key, choices, and solution. Bound rejection loops with a deterministic fallback.
2. **A Multiple Choice question must have exactly one correct option, at least two options, and no more than the configured count (2 to 6, default 4).** Numeric and structured questions reach the configured count; word questions offer every honest alternative and are never padded.

Both are enforced by tests in CI. For help text, bare dollar signs are not math delimiters; use `\(...\)` inline and `\[...\]` display.

### Architecture guardrails

- Persisted state goes through `src/main/services/Storage.ts`.
- Scheduling and intervals go through `src/main/services/Scheduler.ts`.
- MCQ option construction and repair go through `src/main/Mcq.ts`.
- Grading goes through `Answer.ts` (`gradeAnswer`, `Settings.isAnswerCorrect`); both practice modes use it.
- Platform capability checks go through `src/utils/envUtils.ts` and `Backend.ts`.
- Gated UI surfaces are listed in `src/main/core/GatedSurfaces.ts` and applied centrally.
- Generators are pure functions of `(difficulty, rng)` with no DOM side effects and no `Math.random`.
- **Deployment base rule**: do not change `base` in `vite.config.ts` (stays `"./"`) or `docs/.vitepress/config.js` (stays `"/"`). The Pages workflow passes `--base=/RandMatQuGeA/` and `--base /RandMatQuGeA/docs/` on the command line. Use `import.meta.env.BASE_URL` or relative URLs for runtime assets; use `withBase()` or external URLs in docs theme components.
- Tauri crates and npm packages must stay on matching major/minor versions, with `=` pins on Rust Tauri crates. Refresh the root `Cargo.lock` after dependency changes.

## Adding a topic generator

1. Create the generator file under `src/modules/<Subject>/` with signature `(difficulty?: string, rng?: RngFn) => QuestionDto`.
2. Register it in that subject's `RegisterTopics.ts` using the subject's registry scope.
3. Export it from the subject's `index.ts` and add the loader case in `QuestionGenerator.ts` if you created a new subject.
4. Add the topic to `src/main/TopicData.ts` (`topics` and relevant `scopeTopics`). Do not move tables into `Constants.ts`.
5. Declare its sub-skills in `src/modules/shared/SubSkills.ts` and return the chosen `subskill` from the generator.
6. Add unit tests under `src/__tests__/modules/<Subject>/`; run `pnpm run test:unit` and `pnpm run test:oracle`.
7. Update the curriculum counts and tables in `README.md`, `docs/guide/architecture.md`, `docs/guide/whats-new.md`, and `docs/api/index.md`.

## Testing

| Layer | Command | Current scope |
|---|---|---|
| Unit | `pnpm run test:unit` | 259 files, 12,226 tests |
| Oracle | `pnpm run test:oracle` | 111 tests across 245 topics |
| Coverage | `pnpm run test:coverage` | 100% statements, branches, functions, lines per file |
| E2E | `pnpm run test:e2e` | 435 tests in 21 files, desktop / Pixel 7 / iPhone 14 projects |
| Rust | `cd src-tauri && cargo test` | 299 tests |
| Bundle | `pnpm run bundle:check` | 39.5 / 10 / 63 kB budgets and build graph integrity |

Write tests for new features and bug fixes when applicable. Keep coverage at 100% per file; `v8 ignore` comments require a nearby justification and are not replaced with blanket directory ignores. For a `fix`, add a regression test that fails before the fix when feasible.

## Documentation

The VitePress site lives in `docs/` and is deployed with the app to GitHub Pages. Update docs in the same commit as behavior changes:

- Feature or mode: `docs/guide/usage.md`, `docs/guide/whats-new.md`, home features in `docs/index.md`.
- Architecture or module: `docs/guide/architecture.md`, `docs/api/index.md`.
- Deployment or workflow: `docs/guide/deployment.md`, `docs/guide/getting-started.md`.
- Version bump or test counts: `README.md`, `docs/guide/whats-new.md`, `docs/guide/getting-started.md`, `docs/guide/architecture.md`, `docs/contributing.md`.

Build the docs locally:

```bash
pnpm --dir docs install
pnpm --dir docs run build
```

The CI `docs` job runs the production build and `pnpm audit`. The Pages workflow assembles the app and docs and runs `node scripts/check-pages-site.mjs _site /RandMatQuGeA/ /RandMatQuGeA/docs/`.

Use American English in documentation and UI strings.

## Submitting changes

### Pull request process

1. Create a feature branch from `main`.
2. Make focused changes and add tests.
3. Update documentation and comments for behavior changes.
4. Run `pnpm run check` and the relevant E2E tests; ensure the bundle budget passes.
5. Commit using Conventional Commits and push the branch.
6. Open a pull request against `main` with a clear description, linked issue, and test notes. For significant features or breaking changes, open an issue first.
7. Address review feedback and keep CI, coverage, and Pages builds green.

Maintainers review for code quality, test coverage, adherence to CODE_STYLE.md, documentation completeness, and no unintended breaking changes.

## Additional resources

- [Documentation site](https://richie-rich90454.github.io/RandMatQuGeA/docs/)
- [Tauri documentation](https://tauri.app/)
- [Rust Book](https://doc.rust-lang.org/book/)
- [Vitest documentation](https://vitest.dev/)
- [Conventional Commits](https://www.conventionalcommits.org/)

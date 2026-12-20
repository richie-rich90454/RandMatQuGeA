# Architecture

## Overview

RandMatQuGeA is a [Tauri 2](https://tauri.app/) application with a TypeScript frontend and a Rust backend. The frontend also builds and runs as a standalone web app, including an installable PWA deployed to GitHub Pages. Every platform-specific action passes through one capability-checked seam, `src/main/services/Backend.ts`.

```text
┌──────────────────────────────────────────────────────────┐
│                     Tauri 2 shell                        │
│  ┌────────────────────────────────────────────────────┐  │
│  │          Vite 8 + TypeScript 7 (strict)            │  │
│  │  ┌──────────┐ ┌──────────────┐ ┌───────────────┐   │  │
│  │  │StateStore│ │ Generation   │ │ Answer / MCQ  │   │  │
│  │  │DomReg.  │ │ TopicRegistry│ │ Mcq.ts        │   │  │
│  │  └──────────┘ └──────────────┘ └───────────────┘   │  │
│  │  ┌──────────┐ ┌──────────────┐ ┌───────────────┐   │  │
│  │  │Session   │ │ Settings /   │ │ PrintWorksheet│   │  │
│  │  │Soroban   │ │ Storage      │ │ Dashboard etc.│   │  │
│  │  └──────────┘ └──────────────┘ └───────────────┘   │  │
│  └────────────────────────────────────────────────────┘  │
│  ┌────────────────────────────────────────────────────┐  │
│  │ Rust backend: SQLite, adaptive stats, learning    │  │
│  │ record import/export, printpdf + RaTeX PDF engine │  │
│  └────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────┘
```

The current stack is Tauri 2.13.1, Vite 8.4.4, TypeScript 7.1.2, Vitest 5.1.2, Playwright 1.66.1, and pnpm 12.14.0. MathJax 3.2.2 renders questions locally, KaTeX 0.19.1 powers the live answer preview, and Math.js 15.3.0 evaluates and compares answers.

## Runtime environments

The app runs in three environments, and a feature either works in all of them or is hidden where it cannot work:

| Environment | Persistence | Adaptive learning | Updater | Worksheets |
|---|---|---|---|---|
| Tauri desktop | SQLite on disk | Available | Signed GitHub Releases manifest | Rust PDF engine |
| Browser, Remember me | IndexedDB | Available | Hidden | Browser print fallback |
| Browser, private session | Memory only for the tab | Hidden | Hidden | Browser print fallback / PNG |

`src/utils/envUtils.ts` is the one place that detects Tauri (`isTauri()`) and decides whether adaptive features can run (`adaptiveAvailable(persistence)` returns `persistence !== "zdr"`). `src/main/core/GatedSurfaces.ts` owns the list of gated element ids and applies all three gates (`adaptive`, `record`, `tauri`) from `Settings.applyAdaptiveVisibility()`.

## Frontend architecture

### Boot sequence (`src/script.ts`)

`initApp()` runs each step through `attempt()`, so a failure in one independent service is logged without cancelling the rest, and always sets `data-app-ready="true"` in `finally`. The order is deliberate:

1. `InstallPrompt.initInstallPrompt()` captures the browser's `beforeinstallprompt` event early.
2. `settings.loadSettings()` reads stored settings, including the persistence mode.
3. Dynamically import `Storage`.
4. Dynamically import `TopicData` through `Topics.ensureTopicData()` before rendering the grid.
5. `applyPersistence()` applies the chosen mode, writes the mode preference marker, migrates legacy `localStorage` keys, and refreshes retained-history state.
6. `applyPersistenceVisibility()` and `applyAdaptiveVisibility()` settle gated surfaces before first paint.
7. If Remember me mode was requested but the browser cannot commit a transaction, fall back to a private session.
8. In durable modes, load the review record and completed daily dates.
9. Sync settings to state, apply the default mode, wire events, and initialize the mistakes notebook, dashboard, custom practice sets, command palette, Soroban trainer, and global shortcuts.
10. Initialize the theme, watch the visual viewport, update UI, restore an interrupted mental session, update the leaderboard, show onboarding, and start the offline indicator.
11. In production web builds, register the service worker with `import.meta.env.BASE_URL + "sw.js"`; in Tauri, unregister any web service workers left by an older web build.
12. Set `document.documentElement.dataset.appReady = "true"` in `finally`.

### Core state machine

- **`AppState`** (`src/main/core/StateStore.ts`) holds the selected topic, current mode, session active/paused/score, difficulty, timer, max questions, scope, shuffle, MCQ state, weak-topic queue, and current question start time. Getters derive display text, score ratio, and mode state.
- **`QuestionState`** (`src/main/core/QuestionState.ts`) tracks the current question's correct answer, alternate, display, expected format, sub-skill, and the learner's confidence answer.
- **`DomRegistry`** (`src/main/core/DomRegistry.ts`) caches DOM elements by id and grouped accessors (`buttons`, `inputs`, `displays`, `settings`, `modals`). Interaction paths do not call `querySelectorAll` or re-query elements; a missing id is skipped rather than throwing.
- **`DomVisibility`** (`src/main/core/DomVisibility.ts`) centralizes hidden toggling.
- **`Favorites`** (`src/main/core/Favorites.ts`) keeps the in-memory set of starred topic ids synced from settings.

### Question pipeline

1. A click, auto-continue timer, shortcut, command palette action, or test calls `Generation.generateQuestion()` (or `debounceGenerate()`, 150 ms).
2. `Generation` chooses the topic: explicit topic, active custom practice set, shuffled random topic from the scope, or adaptive recommendation. It applies scope and difficulty.
3. `QuestionGenerator.generateQuestionDto(topicId, difficulty, rng)` looks up the topic in `TopicRegistry`, dynamically imports the subject module, and calls the registered generator function. Generators are pure functions returning `QuestionDto`.
4. `Generation` records the question's sub-skill and renders it through `QuestionRenderer.applyQuestionDto()`, which populates the problem area, display expression, format hint, choices, and help controls.
5. `Help.prepare(dto)` derives or loads the hint ladder and solution. `GeometryVisualization` renders 2D, SVG, or Three.js figures requested by `dto.visualization`.

`QuestionDto` is the contract between generators and the rest of the app:

```typescript
interface QuestionDto {
    latex: string;           // Question HTML with \(...\) or \[...\] LaTeX delimiters
    correct: string;         // Canonical answer
    alternate?: string;      // Accepted alternate form
    display?: string;        // KaTeX/HTML display form
    choices?: string[];      // MCQ options supplied by the generator
    expectedFormat?: string; // Format hint
    hint?: string;           // Single hint text
    subskill?: string;       // Procedure within the topic, used for scheduling
    solution?: string[];     // Worked solution steps
    misconception?: string;  // The wrong turn this question guards against
    hints?: HintLadder;      // Branch-specific hint ladder
    skippable?: boolean;     // Whether the learner may skip
    visualization?: { shape: string; params?: Record<string, unknown> };
}
```

### Answer checking

Both Single and Mental modes reach `gradeAnswer()` in `src/main/Answer.ts`, so one question cannot be graded two different ways.

1. Preprocessing converts LaTeX to math.js syntax (`\frac{}{}` to `(num)/(den)`, `\sqrt{}` to `sqrt()`).
2. Sanitization lowercases, normalizes Unicode, normalizes whitespace, and applies implicit multiplication rules.
3. Constant removal strips `+C` for indefinite integrals where appropriate.
4. Comparison checks direct equality, then symbolic equivalence through math.js, numeric evaluation within the configured decimal tolerance, and `=`-splitting or equation isolation as needed.
5. Both the key and the optional `alternate` are tried; `Settings.isAnswerCorrect()` is the shared entry point.
6. `Answer.ts` records the attempt, updates the score/analytics, queues adaptive review only when adaptive is available, records mistakes for incorrect answers, and arms the next question. Wrong answers use `Math.max(3000, autoCheckDelay)` before auto-continue; correct answers use the configured auto-check delay.

The Rust `check_math` command remains registered for callers, but grading does not call it: a second implementation could disagree with the JavaScript grader.

### Topic registry and two kinds of scope

Every subject has a `RegisterTopics.ts` that calls `registerTopic(id, registryScope, fnName)`. `QuestionGenerator` maps registry scopes to module loaders.

| Registry scope | Module directory | Topics |
|---|---|---:|
| `arithmetic` | `Arithmetic/` | 12 |
| `algebra` | `Algebra/` | 61 |
| `calculus` | `Calculus/` | 22 |
| `diffeq` | `DifferentialEquations/` | 8 |
| `discrete` | `DiscreteMathematics/` | 29 |
| `geometry` | `Geometry/` | 24 |
| `linearAlgebra` | `LinearAlgebra/` | 22 |
| `mental` | `MentalMathematics/` | 8 |
| `multivariable` | `MultivariableCalculus/` | 11 |
| `statistics` | `Statistics/` | 11 |
| `trigonometry` | `Trigonometry/` | 37 |
| | **Total** | **245** |

The **UI scope** is a separate curriculum ladder defined in `src/main/TopicData.ts` and ordered by `scopeLadder` in `src/main/Constants.ts`:

| UI scope | Meaning |
|---|---|
| `simple` | Arithmetic topics plus the mental mathematics set |
| `algebra` | Algebra curriculum plus arithmetic and selected precalculus topics it assumes |
| `precalc` | Precalculus curriculum including algebra, trigonometry, discrete mathematics, and selected linear algebra and statistics |
| `calc` | Calculus curriculum including algebra and precalculus prerequisites, AP Calculus BC topics, multivariable calculus, and differential equations |
| `all` | All 245 topics |

`Constants.ts` holds only `scopeLadder` and `SESSION_STORAGE_KEY`. The topic tables live in `TopicData.ts` and arrive through a dynamic import that boot awaits, keeping them out of the initial entry chunk.

### Subject modules

All generators share the signature `(difficulty?: string, rng?: RngFn) => QuestionDto`. A generator is pure: all randomness comes from the injected RNG, and the question does not touch the DOM.

- **Arithmetic** (12): place value, the four operations, negatives, long division, powers of ten, rounding and estimation, prime factorization, LCM, money.
- **Algebra** (61): fractions, percentages, ratios, unit conversion, expressions, properties, radicals, rational exponents, exponent rules, scientific notation, complex numbers, variation, linear and quadratic equations and inequalities, systems, polynomials, factoring, functions, transformations, logarithms, exponentials, finance, sequences and series, and modeling.
- **Calculus** (22): limits and continuity, derivatives, applications of differentiation, integration, graphical calculus, parametric and polar calculus, sequences and series, and the AP Calculus BC additions `trapezoidal_rule`, `power_series_operations`, and `vector_motion`. `ApBcCoverage.ts` maps every AP Calculus BC unit to topics and reports remaining gaps; `isGap()` and `summarizeGaps()` expose the coverage check.
- **Differential Equations** (8): `de_separable`, `de_linear_first`, `de_second_homogeneous`, `de_undetermined`, `de_laplace`, `de_system`, `de_euler_method`, and `de_logistic`.
- **Discrete Mathematics** (29): counting, probability, statistics foundations, divisibility, GCD and LCM, modular arithmetic, data analysis, logic, sets, inclusion-exclusion, pigeonhole, graph theory, Boolean algebra, recurrences, relations, and advanced counting.
- **Geometry** (24): area, perimeter, surface area, volume, similarity, rigid transformations, circle geometry, congruence, triangles, quadrilaterals, polygons, and visual ten frames and number bonds through `GeometryVisualization.ts`.
- **Linear Algebra** (22): matrix operations, row echelon form, systems, partial fractions, linear programming, 3D vectors, lines and planes, eigenvalues, orthogonality, determinants, Cramer's rule, rank, null space, LU decomposition, transformations, bases, independence, least squares, symmetric matrices.
- **Mental Mathematics** (8): `mental_facts`, `mental_strategies`, `mental_estimation`, `mental_number_talk`, `mental_percent`, `mental_squares`, `mental_ten_frames`, `mental_number_bonds`.
- **Multivariable Calculus** (11): `mvc_partial`, `mvc_gradient`, `mvc_lagrange`, `mvc_double_integral`, `mvc_polar_integral`, `mvc_triple_integral`, `mvc_jacobian`, `mvc_line_integral`, `mvc_green`, `mvc_surface_integral`, `mvc_stokes_divergence`.
- **Statistics** (11): `stat_describe`, `stat_bivariate`, `stat_sampling`, `stat_prob`, `stat_random_vars`, `stat_sampling_dist`, `stat_normal`, `stat_confidence`, `stat_hypothesis`, `stat_chisquare`, `stat_regression_inference`.
- **Trigonometry** (37): the six ratios and inverses, equations, graphs, degrees and radians, arc length, angular and linear speed, right-triangle definitions, special triangles, elevation and depression, reference angles, ASTC signs, sum/difference, double-angle, half-angle, polar conversion, parametric motion, complex polar form and De Moivre, exact values, identities, general solutions, laws of sines and cosines, ambiguous case.

`src/modules/shared/SubSkills.ts` declares the procedures inside each topic. The oracle test asserts that every registered topic has a sub-skill row and every row belongs to a registered topic, so the table cannot drift in either direction. Generators return the chosen sub-skill in `QuestionDto.subskill`, letting the scheduler record the actual procedure practiced.

### Visualizations and interactive tools

`GeometryVisualization.ts` renders:

- SVG/canvas 2D figures including circles, triangles, graphs, conics, polar conics, ten frames (`tenFrame`), and number bonds (`numberBond`).
- Three.js 3D figures (sphere, cube, cylinder, cone, pyramid, torus, 3D points, lines, and planes) with WebGL capability checks and cleanup.
- A ten-frame question paints exactly the filled containers its printed prompt asks about; a number-bond question paints the whole and parts whose arithmetic matches the graded answer.

`src/main/Soroban.ts` converts a number to rod digits (`sorobanDigits`), computes bead positions (`beadPositions`), builds the SVG board (`sorobanSvg`), and runs the interactive trainer (`initSoroban`). The trainer supports anzan addition/subtraction and reading the beads, with score tracking.

`src/main/statistics/Distributions.ts` provides pure probability functions used by statistics generators and tests: normal, Student t, chi-square, binomial, and geometric PDFs, CDFs, and quantiles, backed by regularized incomplete beta and gamma functions.

### Theme and display system

Three theme modes (`system`, `light`, `dark`) are driven by CSS custom properties. Light uses `#2B579A` primary on `#F8FAFC`; dark uses `#4F9BFF` on `#1A1F2E`. A `.dark` class on `<html>` switches tokens, and a `prefers-color-scheme` block handles system mode before scripts run.

Display preferences are applied through `Settings.applyDisplayPreferences()` and `applyFont()`:

- `normal`, `large`, or `xlarge` text scale.
- High contrast mode.
- Default or OpenDyslexic font, with local webfonts declared in `src/style.css` using relative URLs so they resolve under any deployment base.
- Theme icon labels and ARIA states stay synchronized.

Performance settings (`perfMaster`, `perfWave`, `perfBlur`, `perfPreview`, `perfAnimations`, `fpsCap`) are applied in `Settings.ts`, and the reduced-motion media query is respected in CSS.

## Data and privacy (`Storage.ts`)

`src/main/services/Storage.ts` is the single seam for persisted state. Every write goes to an in-memory map first; only a durable mode writes through to IndexedDB. `localStorage` is touched only to migrate legacy keys away into the chosen store.

| Mode | Where data lives | Notes |
|---|---|---|
| `desktop` | Tauri commands backed by SQLite | Selected automatically in the Tauri runtime; the selector is disabled |
| `indexed` | IndexedDB database `randmatqugea`, store `state` | Chosen by browser "Remember me" |
| `zdr` | In-memory map for the tab | Browser default; no new durable writes |

Important details:

- `isPersistenceAvailable()` and `isPersistenceUsableHere()` probe IndexedDB with a real read/write transaction, because a private browsing context can expose the API and reject every write. If the probe fails, boot falls back to `zdr`.
- `writeModePreference()` stores a tiny mode marker so a reload cannot silently re-enter the previous indexed session after choosing Private.
- `readPersisted()` reads that marker and the settings document before the mode is applied; no other caller uses it to bypass privacy.
- `hasPersisted()` lets a private session report retained history without loading it.
- `clear()` and `remove()` erase in every mode because erasure is not a write.

Settings, favorites, custom sets, mistakes notebook, daily completion dates, review records, and the mental session snapshot all pass through `Storage` or through backend commands that expose the same document shape.

## Adaptive learning

### Review schedule (`Scheduler.ts`)

`src/main/services/Scheduler.ts` combines spaced repetition with confidence calibration through pure functions:

- `applyReview(state, outcome)` updates stability, difficulty, reviews, correct reviews, and the running average of confidence minus outcome (`aoa`).
- `retrievability(stabilityDays, elapsedDays)` uses an exponential forgetting curve; `intervalFor(stabilityDays, target)` inverts it and clamps to 1 through 365 days.
- `correctedTarget(state)` turns `aoa` into a bounded correction on the target retrievability (`MIN_AOA_CORRECTION` to `MAX_AOA_CORRECTION`). A consistently overconfident learner gets the skill back sooner; a consistently underconfident learner gets more credit.
- `decide(state, topicId, subSkill, now)` produces `due`, `priority`, `intervalDays`, and a plain-language `reason` that the interface shows next to the question.
- `selectNext(decisions, count)` orders by priority, then due date, then index, keeping ordering deterministic.

### Review store (`ReviewStore.ts`)

`ReviewStore.ts` owns memory and persistence:

- In the desktop runtime, records load from the SQLite skill schedule, and each review writes the attempt and schedule row through `Backend`. The aggregate write stays in `Answer.ts` so a single answer is not counted twice.
- In a browser, records are stored as a versioned `RecordDocument` (`version: 2`) in `Storage` and read back on boot in durable modes.
- Keys are `topicId` or `topicId/subskill`. `stateFor()` falls back to the most reviewed sub-skill and `planFor()` returns decisions for each remembered procedure plus unseen candidate topics.
- `forgetEverything()` clears memory, storage, and the desktop schedule so erasing leaves nothing behind.

### Adaptive surfaces

`src/main/services/Help.ts` asks for confidence only on informative answers and only when adaptive is available. `queueReview()` waits until the confidence question is answered, dismissed, or times out, then flushes the outcome through `ReviewStore`. `Backend.getNextQuestionRecommendation()`, `getWeakTopics()`, and `getPerformanceStats()` call Tauri commands on desktop and derive the same answers from the review schedule through `BrowserStats.ts` on the web. The browser recommendation helper reduces topic/sub-skill entries to one row per topic, excludes unreviewed topics, and orders by accuracy, then attempts, then id.

`GatedSurfaces` hides adaptive controls in a private session and turns off the stored adaptive preference. Confidence answers are not collected when the scheduler cannot act on them.

## Daily Challenge (`DailyChallenge.ts` and `DailyMode.ts`)

`DailyChallenge.ts` builds ten slots from the local calendar date:

- `seedForDate()` hashes year, month, and day into a 32-bit seed; `localDate()` keeps the boundary at local midnight.
- `buildDaily()` sorts the unique topic ids before shuffling so the result does not depend on registration order or map iteration.
- The difficulty mix is fixed: three easy, four medium, three hard.
- Each slot gets its own seed from `seedForSlot(seed, index)`, so refreshing or another device reproduces the same question for that slot.
- `dailyProgress()` derives completion from answered slots.
- `streakAfter()` derives the streak from completed date strings, counting consecutive local days backward from today.

`DailyMode.ts` runs the set as a mode without disturbing Single or Mental settings. `enterDate(date)` opens an earlier or current date (`isPastOrTodayDate()`), keeps completed past dates separate from today's progress and streak, and resumes where the learner left off. `completeCurrent()` marks the current slot and advances; `loadCompleted()` restores completed dates from `Storage`.

## Help

`src/modules/shared/Hints.ts` derives a hint ladder from what the question already declares: expected format, answer shape, misconception, and next-step guidance. A generator-supplied `hints` ladder or `solution` wins, because a specific ladder is better than the general one. `Help.reveal()` reveals one rung at a time; when the rungs are spent, the control becomes **Show the answer**, which concedes the answer and asks the learner to work backward. `Help.revealSolution()` is separate so a learner can attempt the question before seeing the full derivation.

## Worksheet authoring and PDF engine

### Frontend (`PrintWorksheet.ts`)

`PrintWorksheet.ts` owns the worksheet modal, options, preview, form generation, custom questions, presentation mode, and PNG export.

- `readOptions()` validates every control: title, name, date, period, question count, scope, topic, difficulty, answer key mode, seed, directions, form label, paper size, orientation, columns, work spacing, margins, multiple choice, question numbers, metadata, solutions page, form mode, graph paper, and custom questions.
- `generateWorksheet()` resolves the seed (entered or random via `generateWorksheetSeed()` on desktop, crypto/server fallback in browser), generates Form A with `seededRng(seed)`, and for two-form modes creates Form B either by deterministic shuffle of Form A or with new questions from `seed + 1`.
- `buildWorksheetHtml()` renders the preview with KaTeX and CSS variables for columns, work spacing, and margins. `updatePreview()` copies the rendered HTML into the preview pane.
- `exportToPdf()` calls `Backend.exportWorksheetPdf()` in Tauri for each form, saving Form B beside Form A with `_Form_B.pdf`. If not in Tauri or the command fails, it populates `#ws-print-container`, typesets with KaTeX, and calls `window.print()`.
- `exportQuestionsAsImages()` draws each Form A question's plain-text lines to a canvas and downloads `question-N.png`.
- `openPresentation()` and step/zoom/reveal helpers drive the Presentation Mode modal from `lastWorksheetQuestions`.
- Custom questions (`prompt`, `answer`, optional `distractors`) are appended to generated questions and included in the DTO list.

### Rust PDF engine (`src-tauri/src/pdf.rs` and `lib.rs`)

`export_worksheet_pdf` accepts `QuestionDtoRust[]`, `WorksheetOptsRust`, and a destination path. Options mirror the UI: title, student name, date, period, metadata visibility, answer key mode (`None`, `Append`, `Separate`, `Only`, `OddsOnly`, `InContext`), page numbers, topic/scope/difficulty labels, directions, paper size (`letter` or `a4`), orientation (`portrait` or `landscape`), margins in inches, work spacing, columns (1 to 3), multiple choice, question numbers, form label, worked solutions page, and graph paper (`quarter`, `half`, `one`).

The engine embeds Libertinus Math at compile time for Unicode math symbols and renders each LaTeX expression as a PNG through RaTeX (`ratex_parser`, `ratex_layout`, `ratex_render`) at natural size on the text baseline. `printpdf` lays out the header, columns, answer key blocks, page numbers, solutions page, and graph-paper pages. Text lines are word-wrapped to the column width, and the final page is rebalanced so columns do not leave a lone question stranded. PDF exports are written through a validated file-target helper and `spawn_blocking`.

## Backend and learning record

`src/main/services/Backend.ts` is the only module that imports Tauri commands or plugins. Every function checks `isTauri()` and either invokes a command or returns the browser behavior (review-schedule-derived stats, in-memory session, print fallback).

The Rust backend (`src-tauri/src/lib.rs`, `adaptive.rs`, `models.rs`, `record.rs`, `pdf.rs`) runs a SQLite pool via sqlx with migrations in `src-tauri/migrations/`:

- `save_score`, `load_scores`, `delete_score` manage saved mental session scores.
- `save_performance`, `get_performance_stats`, `delete_performance_record`, `delete_all_performance_records`, `get_next_question_recommendation`, and `get_weak_topics` back the aggregate statistics and recommendations. Weak topics require at least three attempts and accuracy below 70%.
- `save_attempt`, `load_attempts`, `save_skill_schedule`, `load_skill_schedule`, and `clear_performance` back attempts and per-skill scheduling.
- `export_learning_record` and `import_learning_record` move the whole record as a versioned JSON document. Import validates and applies the document in one transaction, either merging or replacing, so a partly applied file is impossible.
- `delete_performance_record`, `clear_performance`, and `reset_all_data` erase related rows in transactions, never leaving schedule or attempt rows behind an erased aggregate.
- `generate_worksheet_seed` returns a random seed; `export_worksheet_pdf` renders the PDF.
- `check_math` is registered but not used for grading.

The Tauri configuration sets a Content Security Policy that restricts scripts, styles, fonts, and images to local resources (with inline styles and data/blob images allowed for KaTeX and canvas), enables the updater with `requireSignedVersion`, and configures tray, dialog, process, and global-shortcut capabilities.

## Updater

`src-tauri/tauri.conf.json` points the Tauri updater plugin at:

```text
https://github.com/richie-rich90454/RandMatQuGeA/releases/latest/download/latest.json
```

`scripts/update-manifest.js` builds that manifest from release assets:

- `*_x64-setup.exe` maps to `windows-x86_64-nsis` and `windows-x86_64`.
- `*_amd64.AppImage` maps to `linux-x86_64-appimage` and `linux-x86_64`.
- `*_amd64.deb` maps to `linux-x86_64-deb`.
- `*-macos-intel.app.tar.gz` maps to `darwin-x86_64-app` and `darwin-x86_64`.
- `*-macos-arm.app.tar.gz` maps to `darwin-aarch64-app` and `darwin-aarch64`.

The generator refuses an unknown artifact, a missing signature, an empty signature, or a platform entry pointing at an asset outside the release. `pub_date` is included only when it parses as a timestamp; an invalid date is omitted rather than producing a manifest Tauri rejects.

The release workflow (`release.yml`) builds signed desktop bundles on Windows, macOS Intel, macOS Apple Silicon, and Linux, verifies signatures, excludes packaging helper files from the artifact set, generates `latest.json` and `SHA256SUMS`, and uploads the release assets. Its `verify` job calls `ci.yml` with the release tag as `ref`, so a manual `workflow_dispatch` release is checked at that revision rather than at the branch tip. The version sync writes the tag version into `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and `Cargo.lock`, then asserts all four agree. When triggered by `workflow_dispatch`, which carries no release event body, it reads the release notes through `gh release view` and fails if the release or notes are missing, so `latest.json` cannot be published without notes. `SHA256SUMS` hashes the published asset basenames, and the release body is written with `body_path` so the notes are preserved. The client (`Events.ts`) checks the updater, asks before installing, closes the `Update` resource on decline or no update, and reports the failure reason if installation fails.

## Offline shell and PWA

`public/sw.js` is a hand-written service worker registered only in production web builds:

- Cache names are `precache-${version}-${buildHash}` and `runtime-${version}-${buildHash}`, where the build hash changes whenever the emitted JS/CSS asset set changes.
- Install precaches the app shell, `index.html`, manifest, KaTeX CSS/script, MathJax loader and extensions, bundled fonts, KaTeX fonts, and every emitted hashed JS/CSS asset. URLs are resolved against `self.registration.scope`, so the shell works under the Pages base path.
- Navigation requests are network-first with runtime caching and a cached `index.html` fallback for offline use.
- Other same-origin GET requests are cache-first with background refresh: a usable cached response is returned immediately while a fresh network response replaces it. Responses are stored only when `isUsableAsset()` confirms the content type matches the requested script, stylesheet, or JSON/manifest, both when serving a cached entry and before caching a network response, preventing an HTML fallback page from poisoning a chunk URL. A missing asset returns a 404 plain-text response rather than the app shell when offline.
- Activate deletes stale cache names and claims clients. `skipWaiting()` runs after install.
- In Tauri, old service worker registrations are unregistered so a previous web build cannot serve stale chunks after an update.

`public/manifest.webmanifest` declares standalone display, theme colors, app icons, and a Daily Challenge shortcut (`./?mode=daily`). `InstallPrompt.ts` listens for `beforeinstallprompt`, keeps the deferred prompt, shows the Settings install button when available, and calls `prompt()` then hides the button after the choice. Because all manifest URLs are relative to the manifest, the PWA works under the Pages base path.

## Build, test, and deployment architecture

### Vite build

`vite.config.ts` sets `base: "./"` so the default web build and Tauri bundle use relative asset URLs. Build details:

- `root: "src"`, `publicDir: "../public"`, `outDir: "../dist"`, `assetsDir: ""`.
- `minify: "oxc"`, `cssMinify: true`, `cssCodeSplit: true`, `modulePreload: false`.
- `__APP_VERSION__` is injected from `package.json` at build time.
- `rollup-plugin-visualizer` writes `stats.html` for bundle inspection.
- The custom `inject-version` plugin replaces `__APP_VERSION__` in `index.html`.
- The `precache-build-assets` plugin rewrites `dist/sw.js` after the bundle closes: it injects the sorted list of emitted `.js`/`.css` filenames into the precache list and stamps `CACHE_VERSION` with the package version plus a short SHA-256 of that asset list, so every build gets a fresh cache key.
- Vitest projects: `unit` (all `**/*.test.ts`, excluding oracle) and `oracle` (`__tests__/oracle/**`).
- Coverage thresholds are 100% per file for statements, branches, functions, and lines.

### GitHub Pages deployment

`.github/workflows/pages.yml` deploys one combined Pages artifact:

```text
https://richie-rich90454.github.io/RandMatQuGeA/        -> app (dist/ at root)
https://richie-rich90454.github.io/RandMatQuGeA/docs/   -> docs (docs/.vitepress/dist/)
```

Key design points:

- **No config base edits**: the workflow passes `--base=/RandMatQuGeA/` to Vite and `--base /RandMatQuGeA/docs/` to VitePress on the command line. `vite.config.ts` keeps `base: "./"` and `docs/.vitepress/config.js` keeps `base: "/"`.
- **Runtime base awareness**: `QuestionRenderer.ts` loads MathJax from `import.meta.env.BASE_URL + "mathjax/tex-chtml.js"`; `script.ts` registers `import.meta.env.BASE_URL + "sw.js"`; CSS font URLs are relative. These work under both `./` and `/RandMatQuGeA/`.
- **VitePress base**: the CLI flag prefixes every docs asset, page link, search index, and theme logo URL with `/RandMatQuGeA/docs/`.
- **Assembly**: `dist/` is copied to `_site/`, docs build to `_site/docs/`, the docs `404.html` becomes the site 404 fallback, and `.nojekyll` is created.
- **Validation**: `scripts/check-pages-site.mjs` verifies required files, ensures root-absolute references start with `/RandMatQuGeA/`, and checks every HTML `href`/`src` and CSS `url()` resolves to a file in `_site`.
- **Publication**: `actions/configure-pages@v6.0.0`, `actions/upload-pages-artifact@v5.0.1`, and `actions/deploy-pages@v5.0.1`, pinned by commit SHA, publish `_site` to the `github-pages` environment. The repository's Pages source must be set to GitHub Actions once.

### CI and release workflows

`.github/workflows/ci.yml` runs:

1. `typecheck`: app type-check plus E2E type-check (`tsc -p tsconfig.e2e.json --noEmit`).
2. `unit`: Vitest unit project.
3. `oracle`: generator oracle.
4. `coverage`: full Vitest suite with the per-file 100% gate.
5. `build`: web build, bundle budget, and bundle graph check, with `stats.html` uploaded.
6. `e2e`: Playwright desktop, mobile Chrome, and mobile Safari shards, plus per-category topic sweeps and console-error sweeps. The category list has 11 entries, matching the 11 `all-topics-*.spec.ts` files.
7. `rust`: `cargo fmt --check`, `cargo clippy -- -D warnings`, and `cargo test`.
8. `docs`: VitePress production build and `pnpm audit`.
9. `security`: dependency audits, `cargo audit`, optional `cargo deny`, and `actionlint`.
10. `desktop`: Windows fixed-runtime installer build, macOS and Linux `tauri build --no-bundle`.

`.github/workflows/release.yml` calls `ci.yml` as `verify`, then builds signed desktop artifacts, validates signatures and archives, generates `latest.json` and `SHA256SUMS`, and publishes the 14 release assets. The current release is [v3.1.1](https://github.com/richie-rich90454/RandMatQuGeA/releases/tag/v3.1.1).

## Testing

| Layer | Command | Count |
|---|---|---|
| Unit tests (Vitest + jsdom) | `pnpm run test:unit` | 259 files, 12,285 passed |
| Generator oracle | `pnpm run test:oracle` | 111 tests across 245 topics |
| End-to-end (Playwright) | `pnpm run test:e2e` | 435 tests in 21 files across 3 browser projects |
| Rust tests | `cargo test` in the workspace | 299 passed |
| Coverage | `pnpm run test:coverage` | 100% per file statements, branches, functions, lines |
| Bundle budget | `pnpm run bundle:check` | JS 40.20 / 41 kB, CSS 9.78 / 10 kB, total 62.90 / 64 kB gzipped |

The oracle invariants are the two non-negotiable correctness rules:

1. **A generator's printed question and its claimed answer must be the same problem.** Values are rounded once at the draw and reused in the prompt, key, options, and solution; rejection loops are bounded.
2. **A multiple-choice question must have exactly one correct option, at least two options, and no more than the configured count (2 to 6, default 4).** Numeric and structured questions reach the configured count; word questions offer every honest alternative and are never padded.

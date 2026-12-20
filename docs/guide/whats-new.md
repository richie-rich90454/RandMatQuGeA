# What's New in 3.1.1

Version 3.1.1 is a correctness and reliability patch release. It keeps the 245-topic curriculum and all 3.1.0 features unchanged while fixing mismatches between printed questions and graded answers, tightening grading and session behavior, hardening privacy and offline caching, and correcting desktop PDF and export handling found during a systematic audit.

## Correctness fixes

- **Generator answers and prompts**: fixed roots, signs, rounding, formatting, distractor options, and solution steps across Algebra, Arithmetic, Mental Mathematics, Calculus, Discrete Mathematics, Statistics, Differential Equations, Geometry, Trigonometry, and Linear Algebra so each printed prompt and its key describe the same problem.
- **Grading**: assignment-form answers and percent questions accept equivalent spellings, and a retry after a wrong verdict updates the feedback card without recording a duplicate attempt.
- **Sessions and settings**: stale generation, help preparation, settings previews, and session restores can no longer overwrite newer state; wrong-answer auto-continue keeps its three-second floor; reset and cancel restore the visible state.
- **Storage and PWA**: clearing a private session drops cached learning records, settings saves respect dialog snapshots, and the service worker precaches the emitted hashed JS and CSS assets with a per-build cache version and safe content-type checks.
- **Desktop backend and PDF**: corrected signed rational grading, record cleanup, HTML tag handling, superscript degree rendering, nested LaTeX text conversion, ellipsis and matrix rendering, answer-key precedence, and worksheet layout options.
- **Release tooling**: CI now verifies the requested ref for reusable workflows, release version sync covers all four version files, empty manifests and missing release notes fail the release, and SHA256SUMS uses the published asset basenames.

## Verification

| Gate | Result |
|---|---|
| Type check | Clean for the app and the E2E suite |
| Unit tests | 259 files, 12,285 passed |
| Generator oracle | 111 passed across all 245 topics |
| End-to-end | 435 Playwright tests across 21 files and all browser projects in CI |
| Rust tests | 299 passed |
| Coverage | 100% statements, branches, functions, and lines per file |
| Bundle budget | JS 40.20 kB / 41 kB, CSS 9.78 kB / 10 kB, total 62.90 kB / 64 kB gzipped |

The tagged release is available at [github.com/richie-rich90454/RandMatQuGeA/releases/tag/v3.1.1](https://github.com/richie-rich90454/RandMatQuGeA/releases/tag/v3.1.1).

## Version 3.1.0

Version 3.1.0 is the largest curriculum and authoring release so far. It expands the topic catalog to **245 topics across 11 subjects**, finishes the worksheet authoring suite, adds a full mental mathematics toolkit, brings adaptive learning to durable browser sessions, and moves the updater and documentation to GitHub-native delivery.

### Curriculum expansion

The catalog now covers **245 topics**:

| Subject | Topics | Highlights added in 3.1.0 |
|---|---:|---|
| Arithmetic | 12 | Four operations, place value, negatives, long division, rounding, primes, LCM, money |
| Algebra | 61 | Linear, quadratic, rational, and absolute-value work through factoring, systems, and modeling |
| Calculus | 22 | Full AP Calculus BC scope, including `trapezoidal_rule`, `power_series_operations`, and `vector_motion` |
| Differential Equations | 8 | Separable, first-order linear, second-order homogeneous, undetermined coefficients, Laplace transforms, systems, Euler's method, logistic equation |
| Discrete Mathematics | 29 | Logic, counting, probability rules, graph theory, modular arithmetic, recurrences, data analysis |
| Geometry | 24 | Area, volume, similarity, rigid transformations, circle geometry, 3D figures, and visual ten frames and number bonds |
| Linear Algebra | 22 | Matrix operations, determinants, eigenvalues, orthogonality, 3D vectors, least squares |
| Mental Mathematics | 8 | Fact-family drills, strategy computation, four estimation modes, number talks, percent anchors, near-base squares, ten frames, number bonds |
| Multivariable Calculus | 11 | Partial derivatives, gradients, Lagrange multipliers, double, polar, and triple integrals, Jacobians, line and surface integrals, Green, Stokes, and divergence theorems |
| Statistics | 11 | Describing data, bivariate data, sampling, probability rules, random variables, sampling distributions, normal calculations, confidence intervals, hypothesis tests, chi-square, regression inference |
| Trigonometry | 37 | Six ratio families, identities, equations, graphs, polar conversion, complex polar form, laws of sines and cosines |

The AP Calculus BC coverage table in `src/modules/Calculus/ApBcCoverage.ts` tracks every unit against the registered calculus topics. It identifies the three gaps that were previously uncovered and maps them to the new topics that close them. The statistics subject includes its own pure TypeScript distribution helpers in `src/main/statistics/Distributions.ts`: normal, Student t, chi-square, binomial, and geometric probability functions.

### Advanced worksheet authoring

The Print Worksheet dialog is now a full authoring surface rather than a fixed two-column handout. It supports:

- **Forms**: a single worksheet, Form A/B with the same questions scrambled into a different order, or Form A/B with freshly generated questions for Form B.
- **Custom questions**: type a prompt or LaTeX expression, an answer, and optional comma-separated wrong choices for multiple-choice items.
- **Presentation mode**: step through the generated questions, zoom in and out, and reveal the answer for the current question.
- **PNG export**: export the current questions as PNG images from the browser.
- **Worked solutions page**: append a full solution page generated from each question's solution steps.
- **Graph paper page**: add a 1/4-inch, 1/2-inch, or 1-inch grid page.
- **Layout control**: Letter or A4, portrait or landscape, 1 to 3 columns, work spacing from 0.5 to 3, margins from 0.25 to 1.5 inches, optional question numbers, optional metadata, optional page numbers, custom directions, and a form label.
- **Scopes**: the five curriculum scopes plus starred topics and weak topics, with optional multiple choice and a mixed-difficulty mode.
- **Answer keys**: none, appended after the questions, separate page, answer-key-only, odd answers only, or in context next to each question.

The Rust PDF engine in `src-tauri/src/pdf.rs` renders these options through `printpdf` and RaTeX, including math typeset at natural size. The browser build offers the same preview and falls back to the browser print dialog when no Tauri backend is present.

### Mental mathematics and competition training

Mental mode now offers four session types:

| Session type | Behavior |
|---|---|
| Focus | Untimed practice on one question at a time |
| Sprint | Timed session with a per-question timer, question limit, and optional unlimited mode |
| Timed Quiz | Total-session countdown with an end-of-session review of every question |
| Competition | Preset-driven scoring and total countdown |

Competition presets are defined once in `src/main/mental/CompetitionPresets.ts`:

| Preset | Questions | Time | Scoring |
|---|---:|---:|---|
| UIL Number Sense | 80 | 10 minutes | +5 correct, -4 incorrect |
| MATHCOUNTS Sprint | 30 | 40 minutes | +1 correct, 0 incorrect |
| MATHCOUNTS Target | 8 | 24 minutes | +1 correct, 0 incorrect |
| MATHCOUNTS Countdown | 1 | 45 seconds | +1 correct, 0 incorrect |

Skipped and timed-out questions count as unanswered in a competition: they never award points and never subtract a penalty. The same release adds ten-frame and number-bond visual question renderers, plus an interactive soroban and anzan trainer from the toolbar.

### Learning toolkit

- **Browser adaptive learning**: adaptive difficulty, weak-topic recommendations, and per-skill scheduling now run in the browser when the learner chooses **Remember me** mode, using the review schedule as the source of truth. They remain hidden in a private session.
- **Progress dashboard**: topic accuracy and progress from the learning record, or from the current private session only.
- **Mistakes notebook**: recent incorrect answers collected from your record with one-tap retry.
- **Custom practice sets**: save named mixed sets of topics and start practicing them directly.
- **Starred topics and skill-aware search**: star topics to filter the grid or scope worksheets, and search by topic name, category, or sub-skill.
- **Command palette**: press `Ctrl+K` to jump to a topic, switch modes, or open settings, worksheets, dashboard, mistakes, and custom sets.
- **Past daily challenges**: enter any earlier date to practice that day's seeded ten-question set without changing today's progress or streak.
- **Display and accessibility controls**: text size (normal, large, extra large), high contrast mode, OpenDyslexic font, and theme selection, all stored through the same privacy-respecting settings path.
- **Install prompt**: an Install app button appears in Settings whenever the browser offers installation and stays hidden where installation is unavailable.

### Delivery, tooling, and fixes

- **GitHub Releases updater**: the desktop updater reads a static signed `latest.json` manifest published with each GitHub Release. The release workflow generates the manifest after signature verification, carries the release notes into it, and excludes bundler helper files from the asset list. The client closes the `Update` resource when there is no update or the learner declines, and reports a failed update instead of silently stopping.
- **pnpm everywhere**: the root project and docs site use pnpm 12.14.0 with committed lockfiles, and CI, release workflows, scripts, and docs commands use pnpm.
- **Dependencies refreshed**: Tauri `2.13.1` with the matching `@tauri-apps/api` and CLI, `@tauri-apps/plugin-updater` 2.14.1, tokio 1.54.2, serde_json 1.0.157, Vite 8.4.4, TypeScript 7.1.2, Vitest 5.1.2, Playwright 1.66.1, Math.js 15.3.0, and KaTeX 0.19.1.
- **GitHub Pages**: the app and docs deploy together as one Pages artifact. The app is served at `/RandMatQuGeA/` and the docs at `/RandMatQuGeA/docs/`. Deployment passes the base paths on the command line, leaving `base: "./"` in `vite.config.ts` and `base: "/"` in the VitePress config untouched. Runtime asset paths use `import.meta.env.BASE_URL` and relative CSS URLs so both builds work under the project subpath.
- **Bug fixes**: worksheet answer keys use the graded answer; single-mode wrong-answer auto-continue enforces a 3-second floor; stale TODO and Android `npm run dev` references removed; release workflow default version aligned to v3.1.0; Playwright cache keys hash `pnpm-lock.yaml`; E2E footer assertion updated to 3.1.0; coverage gaps in `QuestionGenerator`, `Topics`, `WeakTopics`, `Backend`, `BrowserStats`, and `ApBcCoverage` closed.

### Verification

| Gate | Result |
|---|---|
| Type check | Clean for the app and the E2E suite |
| Unit tests | 259 files, 12,285 passed |
| Generator oracle | 111 passed across all 245 topics |
| End-to-end | 435 Playwright tests across 21 files and all browser projects in CI |
| Rust tests | 299 passed |
| Coverage | 100% statements, branches, functions, and lines per file |
| Bundle budget | JS 40.20 kB / 41 kB, CSS 9.78 kB / 10 kB, total 62.90 kB / 64 kB gzipped |

The tagged release is available at [github.com/richie-rich90454/RandMatQuGeA/releases/tag/v3.1.0](https://github.com/richie-rich90454/RandMatQuGeA/releases/tag/v3.1.0).

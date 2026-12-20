# Architecture

## Overview

RandMatQuGeA is a [Tauri 2](https://tauri.app/) application with a TypeScript frontend and a Rust backend. The frontend works as a standalone web app when the Tauri shell is unavailable.

```
┌──────────────────────────────────────────┐
│            Tauri 2 Shell                 │
│  ┌────────────────────────────────────┐  │
│  │        Vite 8 (TypeScript)         │  │
│  │  ┌──────┐ ┌────────┐ ┌─────────┐  │  │
│  │  │State │ │Question│ │  Answer │  │  │
│  │  │Store │ │Generator│ │ Checker │  │  │
│  │  └──────┘ └────────┘ └─────────┘  │  │
│  │  ┌──────┐ ┌────────┐ ┌─────────┐  │  │
│  │  │Theme │ │ Session│ │  Topic  │  │  │
│  │  │Manager│ │Manager │ │ Registry│  │  │
│  │  └──────┘ └────────┘ └─────────┘  │  │
│  └────────────────────────────────────┘  │
│  ┌────────────────────────────────────┐  │
│  │    Rust Backend (tauri commands)   │  │
│  │  SQLite · PDF · Adaptive Learning  │  │
│  └────────────────────────────────────┘  │
└──────────────────────────────────────────┘
```

The current stack is Tauri 2.13.1, Vite 8.4.4, Vitest 5.1.2, and Playwright 1.66.1. MathJax 3.2.2 renders questions locally; KaTeX powers the live answer preview.

## Frontend Architecture

### Entry Point (`script.ts`)

`initApp()` orchestrates bootstrap in a deliberate order: load settings → load the curriculum tables → apply the persistence choice → apply the environment gates → restore the review records and daily progress → sync settings to state → wire events → initialize the theme → restore an interrupted session → load the leaderboard → show onboarding. The order matters: settings are read before the persistence mode is applied, because the mode is one of the settings, and the privacy decision is settled before anything is written.

### Core State Machine

**`AppState`** (`StateStore.ts`) — centralized state with getters/setters for:
- Mode (`single` / `mental`)
- Session state (active, paused, score, timer)
- Topic selection, difficulty, scope, shuffle
- MCQ, adaptive learning, weak topic queue

**`QuestionState`** (`QuestionState.ts`) — tracks the current question's correct answer and expected format, synced to `window` globals for MathJax access.

**`DomRegistry`** (`DomRegistry.ts`) — cached DOM element access via getter properties. All DOM lookups route through this to avoid repeated `querySelector` calls.

### Question Pipeline

1. **Trigger**: the user clicks "Generate", a mode auto-continues, or a keyboard shortcut fires
2. **`Generation.generateQuestion()`** — picks the topic (shuffle/adaptive/explicit), applies scope and difficulty
3. **`QuestionGenerator.generateQuestion()`** — looks up the topic in `TopicRegistry`, dynamically imports the subject module, and calls the registered generator function
4. **Generator function** — each returns `QuestionDto`:
    ```typescript
    interface QuestionDto {
        latex: string;           // Question HTML with MathJax
        correct: string;         // Canonical answer
        alternate?: string;      // Accepted alternate answer
        display?: string;        // KaTeX-rendered display
        choices?: string[];      // MCQ options
        expectedFormat?: string; // Format hint
        hint?: string;           // Optional hint text
        subskill?: string;       // Procedure within the topic, for scheduling
        solution?: string[];     // Worked solution steps
        misconception?: string;  // The wrong turn this question guards against
        hints?: HintLadder;      // Branch-specific hint ladder
        skippable?: boolean;     // Whether the learner may skip
        visualization?: { shape: string; params?: Record<string, unknown> };  // 3D figure parameters, when there is one
    }
    ```
5. **`QuestionRenderer.applyQuestionDto()`** — renders the DTO to the DOM and triggers MathJax typesetting

### Answer Checking Pipeline (`Answer.ts`)

Multi-stage equivalence detection:

1. **Preprocessing** — LaTeX → math.js syntax (`\frac{}{}` → `(num)/(den)`, `\sqrt{}` → `sqrt()`)
2. **Sanitization** — lowercase, whitespace removal, Unicode normalization, implicit multiplication
3. **Constant removal** — strips +C for indefinite integrals
4. **Comparison stages** (short-circuits on match):
    - Direct string equality
    - Term-by-term comparison via math.js `symbolicSimplify`
    - Numeric evaluation with tolerance
    - Equation splitting (`x=5` → isolate RHS)

Both Single and Mental modes reach the same `gradeAnswer` pipeline, so the same question cannot be graded two ways.

### Topic Registry Pattern

Each subject module has a `RegisterTopics.ts` that imports all generators and registers them:

```typescript
// RegisterTopics.ts
import { registerTopic } from "../../main/services/TopicRegistry";
registerTopic("add", "arithmetic", "generateAddition");
registerTopic("subtrt", "arithmetic", "generateSubtraction");
```

Generators are lazily loaded via dynamic `import()` in `QuestionGenerator.ts`, keyed by the **registry scope**. The registry scope is the module that owns the generator, not the curriculum scope shown in the UI.

### Two Kinds of Scope

These are different concepts and should not be conflated:

| Registry scope | Module | Topics |
|---|---|---:|
| `arithmetic` | `Arithmetic/` | 12 |
| `algebra` | `Algebra/` | 61 |
| `calculus` | `Calculus/` | 19 |
| `discrete` | `DiscreteMathematics/` | 29 |
| `geometry` | `Geometry/` | 24 |
| `linearAlgebra` | `LinearAlgebra/` | 22 |
| `trigonometry` | `Trigonometry/` | 37 |
| | **Total** | **204** |

The **UI scope** is a curriculum ladder assembled in `TopicData.ts`:

| UI scope | Meaning |
|---|---|
| `simple` | The arithmetic set: the four operations plus place value, negatives, long division, powers of ten, rounding, prime factorization, LCM, and money |
| `algebra` | The algebra curriculum, including the arithmetic and selected precalculus topics that course assumes |
| `precalc` | The precalculus curriculum, including algebra, trigonometry, discrete, and selected linear algebra |
| `calc` | The calculus curriculum, including its algebra and precalculus prerequisites |
| `all` | All 243 topics |

`Constants.ts` holds only `scopeLadder` (the order scopes widen in) and `SESSION_STORAGE_KEY`; the topic lists live in `TopicData.ts` and arrive in a separate chunk behind a dynamic import.

### Theme System

Three modes: `system` (follows the OS), `light`, and `dark`. CSS custom properties drive a blue/aurora palette: primary `#2B579A` in light, `#4F9BFF` in dark, on `#F8FAFC` / `#1A1F2E` backgrounds. The `.dark` / `.light` class on `<html>` switches the tokens, and a `@media (prefers-color-scheme: dark)` block handles system-follow without JavaScript. Translucent surfaces, the wave background, and the app's 4/8/12/16px radii are all expressed as tokens.

## Data and Privacy

Where a learner's data goes is decided in exactly one place,
`src/main/services/Storage.ts`, so the promise can be stated once and audited
rather than being re-decided at each call site.

| Mode | Where data lives | Survives a reload |
|---|---|---|
| `desktop` | The local SQLite database in the Tauri build | Yes |
| `indexed` | IndexedDB in the browser build | Yes |
| `zdr` | A map that exists for the lifetime of the tab | No |

The in-memory map is the source of truth in all three modes, so the session
behaves identically and a value read back after being written is always correct.
Only the durable write is conditional.

A private session (`zdr`) writes no new progress, answers, schedule rows, or
preferences to durable storage. Existing history is not destroyed when the mode
is chosen: it stays where it is, unused, and the app says so. The learner can
then delete it from the Data dialog. Erasing is not a write, so the delete works
in a private session too.

Settings are persisted through the same module, because a promise about the
learner's history that did not cover their own preferences would be false in
detail.

## The Review Schedule

`src/main/services/Scheduler.ts` combines two models, because each covers the
other's blind spot.

**Spaced repetition** schedules by memory. A card recalled well gains stability
and comes back later; one forgotten loses it and comes back soon. It knows nothing
about the learner.

**Adaptive overconfidence adjustment** supplies what the memory model lacks. Every
answer is recorded with the confidence the learner reported, and the gap between
that confidence and the outcome shifts the retrievability the schedule aims for.
A consistently overconfident learner is pulled back sooner, a consistently
underconfident one gets the credit they are due, and the correction is bounded so
a run of luck cannot freeze a skill.

The result is one number per skill — a due date and a priority — plus a sentence
explaining it, because a schedule that looks arbitrary is one a learner will not
trust. `src/main/services/ReviewStore.ts` owns where those numbers are kept.

## The Daily Challenge

`src/main/services/DailyChallenge.ts` builds the same ten questions for everyone on
the same day, derived only from the local date, so two people can compare and a
streak has something to be a streak about. The date comes from the local calendar
rather than UTC, because a set that turns over at four in the afternoon is not a
daily set, and the topic draw sorts by id rather than iterating a map so the
result depends on the set of topics and not on the order they were recorded in.

The set is global, not per-learner: the same date produces the same seed, the same
ten slots, and the same questions for every device and every build. It is drawn
from every registered topic rather than from the learner's selected scope or review
history, because those decide what adaptive practice asks and the daily set exists
precisely not to be that. The difficulty mix is fixed at three easy, four medium,
and three hard questions, and each slot gets its own seed, so a refresh reproduces
the same set rather than reshuffling it.

`src/main/services/DailyMode.ts` runs it as a mode. Progress and streak are
derived from the set itself rather than kept as counters beside it, so a streak
cannot disagree with the answers that earned it.

## Help

`src/modules/shared/Hints.ts` derives a hint ladder from what a question already
knows about itself, so every topic has help rather than only those whose
author had time to write some. A generator that supplies its own ladder or
solution wins, because a specific ladder beats a general one.

A ladder is revealed one rung at a time: a list of hints shown at once is a list
a learner reads in order and then uses the last one. The concession that gives the
answer is a separate state the button reaches, not something that happens by
running out of rungs.

## Rust Backend

Built with Tauri 2, the backend provides:

| Command | Purpose |
|---|---|
| `check_math` | Registered and callable, but nothing grades through it: `isAnswerCorrect` in `src/main/Settings.ts`, reached through `src/main/Answer.ts`, is the one answer checker |
| `save_score` / `load_scores` / `delete_score` | Score CRUD |
| `save_performance` | Per-topic/difficulty performance tracking |
| `save_attempt` / `load_attempts` | Every answer, kept in full with its confidence and error type |
| `save_skill_schedule` / `load_skill_schedule` | Memory stability, difficulty and due date per topic and sub-skill |
| `clear_performance` | Erases the schedule, the answers and the aggregate together |
| `delete_performance_record` | Erases one aggregate row |
| `delete_all_performance_records` | Erases every aggregate row |
| `export_learning_record` | Writes the whole record — schedule, answers, aggregate — to a versioned JSON file |
| `import_learning_record` | Applies such a file, merging or replacing, in one transaction |
| `get_performance_stats` | Aggregate performance queries |
| `get_next_question_recommendation` | Adaptive difficulty + weak topic detection |
| `get_weak_topics` | Weak topic analysis (< 70% accuracy, ≥ 3 attempts) |
| `generate_worksheet_seed` | Reproducible random seeds |
| `export_worksheet_pdf` | PDF generation via printpdf + RaTeX |
| `reset_all_data` | Complete data wipe |

## Module Structure

### Number theory

`DiscreteMathematics/` holds four topics that were absent from the curriculum and
that a learner can check their own work on, which is what makes them the natural
place to learn divisibility:

| Topic | Covers |
|---|---|
| `divisibility` | Divisibility rules as recognition, counting multiples in a range, divisor counts from the prime factorization, remainders |
| `gcd_lcm` | The Euclidean algorithm, the identity `gcd(a,b) · lcm(a,b) = ab`, recovering one value from the other |
| `modular` | Residues, solving a linear congruence, last digits of powers, congruence classes, divisibility as a congruence |
| `data_analysis` | z-scores, percentile ranks, least-squares slope and prediction, sample standard deviation, quartiles |

Two rules are enforced by construction in these files rather than by convention:

- Every drawn value is rounded **when it is drawn**, and everything downstream
  uses that rounded value. A slope computed from unrounded coordinates and then
  printed rounded is an answer the learner cannot reproduce.
- Divisor sums accumulate by repeated addition. The closed form divides, and a
  power of three over two is not an integer.

### Counting, similarity and linear algebra

Eight further generators were added for the same reason, and each is a procedure
whose answer the learner can reproduce from the printed numbers:

| Topic | Covers |
|---|---|
| `counting_principles` | Multiplication and addition rules, permutations and combinations under restriction, arrangements with repeats |
| `probability_rules` | Conditional probability from a table, the law of total probability, Bayes, independence statements, expected value |
| `similarity` | Proportional sides, scale factors, area and perimeter ratios, recovering a scale from an area, the converse |
| `rigid_transformations` | Translating, rotating, reflecting and dilating a point, and composing two of them |
| `circle_geometry` | Inscribed against central angles, arcs and sectors, the right angle a tangent makes with a radius, chord length, intersecting chords, secants from outside |
| `eigenvalues` | Eigenvalues of 2×2 and 3×3 matrices, eigenvectors, the characteristic polynomial, diagonalisation, defective matrices |
| `orthogonality` | Dot products, norms, projection, Gram-Schmidt, orthogonal complements |
| `vectors_3d` | Cross and scalar triple products, angles between 3D vectors, point-to-line and point-to-plane distances |

`rigid_transformations` is a distinct topic from the Algebra topic
`transformations`, and the id says so on purpose: one moves a point in the plane
and preserves every distance, the other moves the graph of a function and does
not. Two topics with one label would make a learner's review record ambiguous.

```
src/modules/
├── Arithmetic/            (four operations, place value, negatives, ...)
├── Algebra/               (linear eq, quadratic, rational, systems, functions, ...)
├── Calculus/              (limits, derivatives, integrals, series, ...)
├── DiscreteMathematics/   (logic, combinatorics, sequences, modular arithmetic, ...)
├── Geometry/              (area, volume, distance, angles, Pythagoras, ...)
├── LinearAlgebra/         (matrix ops, determinants, inverses, eigenvalues, ...)
├── Trigonometry/          (sin/cos/tan, identities, equations, unit circle, ...)
└── shared/                (hint ladders and cross-subject helpers)
```

All generators follow the same signature: `(difficulty: string, rng?: RngFn) => QuestionDto`.

There are **243 topics** across 11 subject modules. The count is asserted rather than written down: the oracle test compares the registered topic ids against the sub-skill table in both directions, so a topic that is registered without a row, or a row whose key is not a registered topic, is a build failure rather than a note. The tables themselves travel in their own chunk behind a dynamic import boot awaits, so they cost nothing in the initial payload; only the scope order and the storage key load with the entry chunk.

## Offline Shell

`public/sw.js` is a hand-written service worker registered in production builds. On install it precaches a fixed list: the app shell, `manifest.webmanifest`, the KaTeX stylesheet and script, the local MathJax loader and fonts, and the bundled fonts. It does not precache every generated asset. Navigation requests are network-first with a cached `index.html` fallback; other same-origin requests are cache-first with a runtime cache behind them. A response is only cached if it is a usable asset of the expected type, so a server that answers a missing chunk with HTML cannot poison the cache.

## Testing

The project uses four independent test layers:

1. **Unit tests (Vitest + jsdom)** — `pnpm run test:unit`. `src/__tests__/` mirrors the `src/` structure: 255 files and 12,128 cases cover generator integrity, math regression values, answer-checking edge cases, settings persistence, and session logic. `src/vitest.setup.ts` mocks the Tauri API, three.js, and canvas. These run in the `unit` Vitest project.
2. **The generator oracle** — `pnpm run test:oracle`. A separate Vitest project, because a red correctness gate should not take the unit suite down with it and because it is slow enough to deserve its own timeout. It samples every registered topic across difficulties and seeds and asserts four invariants: every topic produces a well-formed question, every prompt renders as valid LaTeX, every multiple-choice question presents a usable option set with exactly one correct answer, and no distractor is also correct. `src/__tests__/oracle/vectorPrompts.test.ts` additionally proves a question is answerable from the numbers it prints, and `topicTable.test.ts` asserts that the topic table and the generator registry agree in both directions and that every UI scope names a real topic. The printer reports 111 tests.
3. **End-to-end tests (Playwright)** — `pnpm run test:e2e`. `e2e/` drives the real app against the Vite dev server on `:1331` in three projects: desktop Chromium, mobile Chrome (Pixel 7), and mobile Safari (iPhone 14 on WebKit). The `all-topics-*.spec.ts` files run every topic × easy/medium/hard and assert each generator accepts its own correct answer; other specs cover Single/Mental/Daily modes, MCQ, settings, print worksheets, keyboard shortcuts, and desktop-only fallbacks. A console-error sweep asserts zero runtime errors. The suite is 423 tests in 17 files.
4. **Rust tests (`cargo test`)** — run from `src-tauri/`. 290 tests cover the score, performance, and adaptive SQL logic, `check_math`, models, and PDF export.

`pnpm run check` runs the TypeScript type-check, the full Vitest run (unit + oracle), the web build, and the bundle budget check.

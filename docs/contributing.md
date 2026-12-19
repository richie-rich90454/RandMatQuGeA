---
editLink: true
---

# Contributing

## Development Setup

```bash
pnpm install
pnpm run dev          # Web dev server on :1331
pnpm run typecheck    # TypeScript check
pnpm run test:unit    # Unit tests (Vitest)
pnpm run test:oracle  # Generator oracle across all 204 topics
pnpm run test:e2e     # End-to-end tests (Playwright)
```

The app is built with Tauri 2.12.7, Vite 8.4.0, Vitest 5.1.2, and Playwright 1.65.1. Rust is only required for the desktop build and the Rust test suite.

## Project Conventions

### Code Style

The full house style lives in [CODE_STYLE.md](https://github.com/richie-rich90454/random-math-question-generator-app/blob/main/CODE_STYLE.md) at the repository root and is the single authority. The short version:

- TypeScript with strict mode enabled
- Semicolons at the end of statements
- 4-space indentation, no trailing whitespace
- `let` for all bindings
- No blank lines between statements
- Brace on same line (`if (x) {`), `else if` / `else` on their own lines
- No space after function name before `(`
- No spaces around operators (`a+b`, `let x=1;`)
- Named exports only, no framework

### Adding a New Topic Generator

1. Create a generator file in the appropriate `src/modules/<Subject>/` directory. The discrete subject's folder is `DiscreteMathematics/`; its registry scope is `discrete`.
2. Export a function matching: `(difficulty?: string, rng?: RngFn) => QuestionDto`
3. Add a `registerTopic(id, scope, fnName)` call in the subject's `RegisterTopics.ts`, using that subject's registry scope
4. Export the function from the subject's `index.ts`
5. Add the topic definition to `src/main/TopicData.ts` (`topics` array + the UI `scopeTopics` map; `Constants.ts` holds only `scopeLadder` + `SESSION_STORAGE_KEY`)
6. Declare its sub-skills in the sub-skill table, so it can be scheduled independently
7. Write tests in `src/__tests__/modules/<Subject>/`

A generator is not finished until the correctness suite covers it. The gate rejects a
topic whose printed question and graded answer disagree, whose multiple-choice options
are not a usable set with exactly one correct answer, whose LaTeX does not render, or
whose easy/medium/hard output is indistinguishable.

The oracle asserts that every registered topic has a sub-skill row **and** that every
row is keyed by a registered topic, so a missing row and an unreachable row are both
build failures. It also proves, for the generators where it can be recomputed, that the
answer follows from the numbers the prompt actually prints.

Two rules that are easier to follow than to rediscover:

- **Round once, at the draw.** Round the value where it is generated, and use that
  rounded value for the prompt, the key, the distractors and the solution. Rounding
  only the print leaves the learner with a question whose answer is not derivable from
  what they were shown.
- **Bound every rejection loop.** If you redraw until a condition holds, count the
  attempts and give a deterministic fallback. A seeded source can return the same value
  forever, and an unbounded loop takes the worker out with an out-of-memory kill rather
  than a test failure.

### Generator Contract

Every generator must return a valid `QuestionDto`:

```typescript
{
    latex: string,            // Question HTML with \[...\] or \(...\) delimiters
    correct: string,          // Canonical correct answer, exact unless the prompt says to round
    alternate?: string,       // Second accepted form, when one exists
    display?: string,         // KaTeX-rendered display form
    choices?: string[],       // Options containing the key exactly once; no distractor also correct
    expectedFormat?: string,  // Input format hint, matching the actual answer shape
    subskill?: string,        // Sub-skill within the topic, used for per-skill scheduling
    misconception?: string,   // The wrong turn this question is designed to catch
    hints?: HintLadder,       // Overrides the derived ladder when you can do better
    solution?: string[],      // Worked steps; the derived scaffold is used when absent
    hint?: string,            // Single hint text, when one rung is enough
    skippable?: boolean,      // Whether the learner may skip
    visualization?: { shape: string, params?: Record<string, unknown> }
}
```

Bare dollar signs are not a math delimiter in either renderer. Use `\(...\)` for inline
and `\[...\]` for display, and put nothing but mathematics inside them — a currency
symbol, a degree sign or a unit in a math group is a hard parse error that falls back
to showing raw markup.

The help fields are optional because a ladder is derived from what the question already
declares. A generator that can supply a better one should, and a supplied ladder is
always used in preference to the derived one.

Two invariants are enforced in CI and are never traded away:

1. **The printed question and the claimed answer must be the same problem.** Round once,
   then use the rounded value in both the prompt and the key. Never interpolate a
   computed value into the question text.
2. **A Multiple Choice question must have exactly one correct option, at least two options, and no more than the configured count (2–6, default 4).** The option count
   is configurable from 2 to 6 with a default of 4. A generator that supplies a
   duplicate, an unusable option, or a second correct answer fails the oracle; the
   runtime builder repairs collisions where it can, but the generator contract is what
   keeps the repair from being needed.

### Testing

- **Unit tests**: `pnpm run test:unit` — Vitest with jsdom. 200 files and 11,288 cases mirror the `src/` structure under `src/__tests__/`. Use `pnpm run test:coverage` for the full suite with the per-file 100% statements, branches, functions and lines gate.
- **Generator oracle**: `pnpm run test:oracle` — 111 tests across all 204 topics. It asserts prompt/answer agreement, LaTeX validity, option-set correctness, and that the topic table and registry agree in both directions.
- **E2E tests**: `pnpm run test:e2e` — Playwright in `e2e/` with Chromium + WebKit (desktop, Pixel 7, iPhone 14 projects). It auto-starts the Vite dev server on port 1331. The full-matrix specs cover every topic × difficulty.
- **Rust tests**: `cd src-tauri && cargo test` — 266 cases.

## Pull Request Process

1. Fork the repo and create a feature branch
2. Ensure `pnpm run check` passes (typecheck + full Vitest run + web build + bundle check) and `pnpm run test:e2e` is green for UI changes
3. Open a PR against `main` with a clear description
4. Keep changes focused — one feature per PR
5. Include tests for new functionality

## Documentation

The VitePress site lives in `docs/`. Build it locally with:

```bash
cd docs
pnpm install
pnpm run build
```

## Architecture Notes

- The app is a **Tauri 2** app but works as a standalone web app — keep the web fallback path working
- The app runs in three environments: Tauri desktop, a browser with persistence, and a browser in private mode. A feature either works in all three or is hidden where it cannot; one that is visible but silently does nothing is a bug
- Rust backend is optional — all platform calls route through the `Backend` service, never called directly from a UI module
- All DOM access goes through `DomRegistry` — no direct `document.getElementById()` outside it
- State mutations flow through `AppState` getters/setters — avoid direct property access
- Question generators are pure functions — no DOM side effects, no `Math.random`, all randomness from the injected `rng` (return `QuestionDto` only)
- Answer checking lives in `Answer.ts` and is shared by both practice modes
- Persistence goes through `Storage.ts`; do not write `localStorage` or IndexedDB anywhere else
- Scheduling goes through `Scheduler.ts`; do not hand-roll a due date or priority
- MCQ option construction goes through `Mcq.ts`; do not build and render an option set in a generator
- Sheet layout, the offline shell and the installability surface are documented in [Usage](/guide/usage)

## License

Apache 2.0 — see [LICENSE](https://github.com/richie-rich90454/random-math-question-generator-app/blob/main/LICENSE).

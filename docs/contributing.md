---
editLink: true
---

# Contributing

## Development setup

```bash
pnpm install
pnpm run dev          # web dev server on :1331
pnpm run typecheck    # TypeScript check
pnpm run test:unit    # Vitest unit suite
pnpm run test:oracle  # generator oracle across all 245 topics
pnpm run test:e2e     # Playwright end-to-end suite
pnpm run check        # typecheck + unit + oracle + web build + bundle check
```

The app is built with Tauri 2.13.1, Vite 8.4.4, TypeScript 7.1.2, Vitest 5.1.2, and Playwright 1.66.1. The repository uses pnpm 12.14.0. Rust and the Tauri prerequisites are only needed for the desktop build and the Rust tests.

## Documentation site

The VitePress site lives in `docs/` and shares the same pnpm toolchain rules:

```bash
pnpm --dir docs install
pnpm --dir docs run dev
pnpm --dir docs run build
pnpm --dir docs run preview
```

When behavior changes, update the matching docs in the same commit:

| Change | Update |
|---|---|
| New feature or mode | `docs/guide/usage.md`, `docs/guide/whats-new.md`, home features |
| New module or subsystem | `docs/guide/architecture.md` and `docs/api/index.md` |
| New generator topic | `docs/guide/architecture.md` counts, `docs/api/index.md` generator table, tests |
| Deployment or workflow change | `docs/guide/deployment.md`, `docs/guide/getting-started.md` |
| Version bump | `README.md`, `docs/guide/whats-new.md`, `docs/guide/getting-started.md`, architecture testing table |

### Deployment base rules

Do not change the base values in the checked-in configs:

- `vite.config.ts` keeps `base: "./"`.
- `docs/.vitepress/config.js` keeps `base: "/"`.

GitHub Pages supplies the deployment base on the command line in `.github/workflows/pages.yml`:

```bash
pnpm exec vite build --base=/RandMatQuGeA/
pnpm --dir docs exec vitepress build --base /RandMatQuGeA/docs/
```

In app code, load runtime assets with `import.meta.env.BASE_URL` or relative paths. In VitePress theme components, use `withBase()` or external absolute URLs. Do not hardcode `/RandMatQuGeA/` inside application or docs source. Run `node scripts/check-pages-site.mjs` against the assembled `_site` artifact to confirm every local reference resolves under the deployment base.

## Project conventions

### Code style

The full house style lives in [CODE_STYLE.md](https://github.com/richie-rich90454/RandMatQuGeA/blob/main/CODE_STYLE.md) at the repository root and is the single authority. The short version:

- TypeScript with strict mode enabled, vanilla DOM, no framework.
- Semicolons at the end of statements.
- 4-space indentation, no trailing whitespace.
- `let` for all bindings, one per line.
- No blank lines between statements inside a function body.
- Brace on the same line (`if (x) {`); `else if` and `else` on their own lines.
- No space between a function name and `(`, and no spaces around operators (`a+b`, `let x=1;`).
- Named exports only, no default exports in app code; `import type` for type-only imports.
- JSDoc on exported functions and non-obvious logic with `@param` and `@returns`.

### Architecture invariants

- **Frontend only touches Tauri through `src/main/services/Backend.ts`.** Platform features are hidden where they cannot work; do not offer a control that silently does nothing.
- **Persistence goes through `src/main/services/Storage.ts`.** Do not write `localStorage` or IndexedDB anywhere else. Durable writes happen only in `desktop` or `indexed` mode.
- **Scheduling goes through `src/main/services/Scheduler.ts`.** Do not hand-roll a due date, interval, or priority.
- **MCQ option sets go through `src/main/Mcq.ts`.** Do not build and render an option set in a generator; validate it through the shared builder.
- **Answer checking lives in `Answer.ts`.** Both Single and Mental modes use `gradeAnswer()`, and `Settings.isAnswerCorrect()` is the shared predicate.
- **Generators are pure.** No DOM side effects, no `Math.random`; all randomness comes from the injected `rng`. Return a complete `QuestionDto`.
- **Gated surfaces are central.** Add an element id to `GatedSurfaces.ts` instead of deciding visibility at each call site.
- **Runtime environment checks live in `src/utils/envUtils.ts`.** `isTauri()` and `adaptiveAvailable(persistence)` are the shared answers.
- **Base-path safety.** Deployment prepends `/RandMatQuGeA/` at build time; use `import.meta.env.BASE_URL` or relative URLs for runtime assets.

### Adding a new topic generator

1. Create a generator file in the appropriate `src/modules/<Subject>/` directory. Subject folder names: `Arithmetic`, `Algebra`, `Calculus`, `DifferentialEquations`, `DiscreteMathematics`, `Geometry`, `LinearAlgebra`, `MentalMathematics`, `MultivariableCalculus`, `Statistics`, `Trigonometry`.
2. Export a function matching `(difficulty?: string, rng?: RngFn) => QuestionDto`.
3. Register it in the subject's `RegisterTopics.ts` with `registerTopic(id, registryScope, fnName)` using that subject's registry scope (`arithmetic`, `algebra`, `calculus`, `diffeq`, `discrete`, `geometry`, `linearAlgebra`, `mental`, `multivariable`, `statistics`, `trigonometry`).
4. Export the function from the subject's `index.ts` and add the dynamic import branch in `QuestionGenerator.ts` if the subject is new.
5. Add the topic definition to `src/main/TopicData.ts` (`topics` and the relevant `scopeTopics` lists). Keep `Constants.ts` limited to `scopeLadder` and `SESSION_STORAGE_KEY`.
6. Declare its sub-skills in `src/modules/shared/SubSkills.ts`, and return the chosen sub-skill from the generator.
7. Add unit tests in `src/__tests__/modules/<Subject>/` and ensure the oracle still passes.

A generator is not finished until the correctness suite covers it. The gate rejects a topic whose printed question and graded answer disagree, whose multiple-choice options are not a usable set with exactly one correct answer, whose LaTeX does not render, or whose easy, medium, and hard output is indistinguishable.

### Generator contract

Every generator returns a valid `QuestionDto`:

```typescript
{
    latex: string,            // Question HTML with \[...\] or \(...\) delimiters
    correct: string,          // Canonical answer
    alternate?: string,       // Second accepted form when one exists
    display?: string,         // Display form
    choices?: string[],       // Options containing the key once; no distractor also correct
    expectedFormat?: string,  // Input format hint matching the answer shape
    subskill?: string,        // Procedure within the topic, used for scheduling
    misconception?: string,   // The wrong turn the question is designed to catch
    hints?: HintLadder,       // Overrides the derived ladder when better
    solution?: string[],      // Worked steps; a derived scaffold is used when absent
    hint?: string,            // Single hint text
    skippable?: boolean,      // Whether the learner may skip
    visualization?: { shape: string, params?: Record<string, unknown> }
}
```

Bare dollar signs are not a math delimiter in either renderer. Use `\(...\)` for inline math and `\[...\]` for display math, and put only mathematics inside them. A currency symbol, degree sign, or unit inside a math group is a hard parse error that falls back to raw markup.

Two invariants are enforced in CI and are never traded away:

1. **The printed question and the claimed answer must be the same problem.** Round once at the draw, use the rounded value in the prompt, key, distractors, and solution, and never interpolate a computed value into question text. Bound every rejection loop with a deterministic fallback.
2. **A multiple-choice question must have exactly one correct option, at least two options, and no more than the configured count (2 to 6, default 4).** Numeric and structured questions reach the configured count. Word questions offer every honest alternative and are never padded with filler.

### Testing

| Layer | Command | What it covers |
|---|---|---|
| Unit tests | `pnpm run test:unit` | 259 files and 12,226 cases across generators, grading, settings, storage, scheduler, sessions, worksheet, UI |
| Generator oracle | `pnpm run test:oracle` | 111 tests across 245 topics: prompt/answer agreement, LaTeX validity, option-set contract, table and registry agreement |
| Coverage | `pnpm run test:coverage` | Full suite with 100% per-file statements, branches, functions, and lines gate |
| End-to-end | `pnpm run test:e2e` | 435 Playwright tests in 21 files across desktop, mobile Chrome, and mobile Safari projects |
| Rust tests | `cd src-tauri && cargo test` | 299 tests for scores, performance, adaptive logic, record import/export, and PDF export |
| Bundle budget | `pnpm run bundle:check` | JS 39.5 kB, CSS 10 kB, total 63 kB gzipped budgets plus build graph integrity |

Run `pnpm run check` before opening a pull request. It runs the TypeScript check, both Vitest projects, the web build, and the bundle check. For UI or workflow changes, also run the Playwright suite or verify the corresponding GitHub Actions jobs. Use `pnpm run test:e2e` only when a browser-capable environment is available; CI runs the full matrix and topic sweeps.

When adding tests, mirror the source layout under `src/__tests__/` and keep coverage at 100% per file. Features should work in every runtime they appear in, or be hidden through `GatedSurfaces`.

### Rust

- Run `cargo fmt` before committing. `rustfmt.toml` sets 4-space indentation.
- `cargo clippy` warnings are errors.
- Document public functions with `///` comments.
- Commands return `Result<T, String>` with sentence-case messages. Define typed structs instead of returning `serde_json::Value` where practical.
- Database changes go in `src-tauri/migrations/`. Never edit a shipped migration.
- Keep Tauri crate versions on `=` pins and in parity with the npm packages. Update the root `Cargo.lock` with `cargo fetch` when a pin changes.

### Documentation style

Use American English. Match the codebase's plain, specific tone, and describe behavior that is actually implemented. The docs site is deployed with the app; check internal links with a VitePress build and let the Pages workflow validate the assembled artifact.

## Pull request process

1. Branch from `main` with a descriptive name, for example `feature/your-feature-name`.
2. Keep changes focused and commit with Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`). Example: `feat(algebra): add polynomial long division`.
3. Update tests, docs, and the bundle budget if needed.
4. Ensure `pnpm run check` passes. If the change touches the workbook/UI or the Pages build, verify the relevant E2E or Pages workflow jobs.
5. Open a pull request against `main` with a clear description and link related issues.
6. Address review feedback and keep CI green. For significant changes or breaking changes, open an issue first to discuss the approach.

## License

Apache License 2.0. See [LICENSE](https://github.com/richie-rich90454/RandMatQuGeA/blob/main/LICENSE).

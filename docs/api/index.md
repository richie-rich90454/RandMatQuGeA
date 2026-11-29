# API Reference

## Types

### `QuestionDto`

Returned by every generator function.

```typescript
interface QuestionDto {
    latex: string;           // HTML with MathJax-delimited LaTeX
    correct: string;         // Canonical correct answer
    alternate?: string;      // Accepted alternate form
    display?: string;        // KaTeX HTML for display
    choices?: string[];      // MCQ distractor options
    expectedFormat?: string; // Format hint (e.g. "fraction")
    hint?: string;           // Optional hint text
    subskill?: string;       // Procedure within the topic, for scheduling
    solution?: string[];    // Worked solution steps
    misconception?: string;  // The wrong turn this question guards against
    hints?: HintLadder;      // Branch-specific hint ladder
    skippable?: boolean;     // Whether the learner may skip
    visualization?: { shape: string; params?: Record<string, unknown> };  // 3D figure parameters, when there is one
}
```

### `CorrectAnswer`

```typescript
interface CorrectAnswer {
    correct: string;
    alternate?: string;
    display?: string;
    choices?: string[];
}
```

### `Topic`

```typescript
interface Topic {
    id: string;
    name: string;
    icon: string;
    category: string;
}
```

### `RngFn`

```typescript
type RngFn = () => number;  // Returns [0, 1)
```

## Core

### `AppState`

Central state store (`src/main/core/StateStore.ts`). Singleton exported as `appState`.

```typescript
class AppState {
    // State properties
    selectedTopic: string | null;
    currentMode: "single" | "mental";
    sessionActive: boolean;
    sessionPaused: boolean;
    sessionScore: { correct: number; total: number };
    currentDifficulty: string;
    timeLeft: number;
    maxQuestions: number;
    scope: string;
    shuffle: boolean;
    unlimitedMode: boolean;
    mcqMode: boolean;
    mcqChoices: string[];
    isGenerating: boolean;
    answering: boolean;
    weakTopicQueue: string[];

    // Computed getters
    hasSelectedTopic: boolean;
    isMentalMode: boolean;
    isSingleMode: boolean;
    isSessionActive: boolean;
    sessionScoreRatio: number;
    scoreDisplayText: string;
    hasWeakTopics: boolean;

    // Methods
    incrementSessionScore(correct: boolean): void;
    incrementAnsweredCount(): void;
    addWeakTopic(topicId: string): void;
    dequeueWeakTopic(): string | undefined;
    getScorePercentage(): number;
    getModeDisplayText(): string;
    getTimeDisplayText(): string;
    reset(): void;
}

export let appState: AppState;
```

### `DomRegistry`

Cached DOM element access (`src/main/core/DomRegistry.ts`). Singleton exported as `dom`.

```typescript
class DomRegistry {
    getElement<T>(id: string): T | null;
    queryElement<T>(selector: string): T | null;
    queryElementAll<T>(selector: string): T[];
    invalidate(id: string): void;
    invalidateAll(): void;
    isElementVisible(id: string): boolean;
    createElement<K>(tag: K): HTMLElementTagNameMap[K];

    // Grouped accessors
    buttons: { ... };
    inputs: { ... };
    displays: { ... };
    settings: { ... };
    modals: { ... };
}
```

### `QuestionRenderer`

Renders questions to the DOM with MathJax typesetting (`src/main/core/QuestionRenderer.ts`). Singleton exported as `renderer`.

```typescript
class QuestionRenderer {
    render(html: string): void;
    renderWithCleanup(html: string): void;
    applyQuestionDto(dto: QuestionDto): void;
    clear(): void;
    typeset(): Promise<void>;
    refreshTypeset(): Promise<void>;
    hasContent(): boolean;
    getInnerHtml(): string;
    showErrorInQuestionArea(title: string, message: string): void;
}
```

### `ErrorHandler`

Wraps operations with error recovery (`src/main/core/ErrorHandler.ts`). Singleton exported as `errorHandler`.

```typescript
class ErrorHandler {
    wrap<T>(fn: () => T): T | undefined;
    wrapAsync<T>(fn: () => Promise<T>): Promise<T | undefined>;
    wrapWithRetry<T>(fn: () => T, retries: number): T | undefined;
    wrapAsyncWithTimeout<T>(fn: () => Promise<T>, timeoutMs: number): Promise<T | undefined>;
    wrapWithFallback<T>(fn: () => T, fallback: T): T;
    handleError(err: unknown): void;
    showError(message: string, retryFn: (() => void) | null): void;
    showErrorWithTitle(title: string, message: string, retryFn: (() => void) | null): void;
    clearError(): void;
    retry(): void;
    getError(): string | null;
    getErrorCount(): number;
}
```

### `QuestionState`

Tracks current question's correct answer (`src/main/core/QuestionState.ts`). Singleton exported as `questionState`.

```typescript
class QuestionState {
    correctAnswer: CorrectAnswer;
    expectedFormat: string;
    hasQuestion: boolean;
}
```

## Services

### `TopicRegistry`

Topic registration and lookup (`src/main/services/TopicRegistry.ts`). Singleton exported as `topicRegistry`.

```typescript
class TopicRegistry {
    registerTopic(id: string, scope: string, fn: string): void;
    getTopic(id: string): TopicEntry | undefined;
    hasTopic(id: string): boolean;
    getAllTopics(): Map<string, TopicEntry>;
    getTopicIds(): string[];
    getTopicsByScope(scope: string): TopicEntry[];
    getTopicIdsByScope(scope: string): string[];
    getScopeCount(scope: string): number;
    clear(): void;
}
```

#### `registerTopic(id, scope, fn)`

```typescript
function registerTopic(id: string, scope: string, fn: string): void;
```

Registers a topic so the question generator can find it. `scope` is the **registry scope** — the subject module that owns the generator (`arithmetic`, `algebra`, `calculus`, `discrete`, `geometry`, `linearAlgebra`, `trigonometry`). It is not the UI curriculum scope (`simple`, `algebra`, `precalc`, `calc`, `all`), which is assembled in `TopicData.ts`. Called by each subject module's `RegisterTopics.ts`.

### `Storage`

The single seam for persisted state (`src/main/services/Storage.ts`). Every write goes to an in-memory map first; a durable write happens only in `desktop` or `indexed` mode.

```typescript
type PersistenceMode = "desktop" | "indexed" | "zdr";

function isPersistenceAvailable(): Promise<boolean>;
function setPersistenceMode(next: PersistenceMode): void;
function getPersistenceMode(): PersistenceMode;
function isPersistent(): boolean;
function read<T>(key: string): Promise<T | undefined>;
function readPersisted<T>(key: string): Promise<T | undefined>;
function write(key: string, value: unknown): Promise<void>;
function remove(key: string): Promise<void>;
function clear(): Promise<void>;
function hasPersisted(key: string): Promise<boolean>;
function writeModePreference(next: PersistenceMode): Promise<void>;
function readModePreference(): Promise<PersistenceMode | undefined>;
function isPersistenceUsable(): boolean;
function isPersistenceUsableHere(): Promise<boolean>;
function migrateFromLocalStorage(keys: string[]): Promise<number>;
```

`readPersisted` is the narrow exception used to recover the persistence choice itself; it does not make records readable during a private session. `hasPersisted` lets a private session report that an older record is still on the device without loading it. `clear` erases in every mode, because erasing is not a write.

### `Scheduler`

The review schedule (`src/main/services/Scheduler.ts`). Pure functions; `ReviewStore` owns storage.

```typescript
type Confidence = "low" | "medium" | "high";

interface ReviewOutcome {
    topicId: string;
    subSkill?: string;
    correct: boolean;
    responseMs?: number;
    confidence?: Confidence;
    difficulty?: string;
    errorType?: string | null;
    at?: number;
}

interface SkillState {
    stability: number;
    difficulty: number;
    lastReview?: number;
    due?: number;
    reviews: number;
    correctReviews: number;
    aoa: number;
}

interface ScheduleDecision {
    topicId: string;
    subSkill?: string;
    due: number;
    priority: number;
    intervalDays: number;
    reason: string;
}

function newSkillState(): SkillState;
function retrievability(stabilityDays: number, elapsedDays: number): number;
function intervalFor(stabilityDays: number, target?: number): number;
function applyReview(state: SkillState | undefined, outcome: ReviewOutcome): SkillState;
function correctedTarget(state: SkillState): number;
function decide(state: SkillState | undefined, topicId: string, subSkill: string | undefined, now?: number): ScheduleDecision;
function selectNext(decisions: ScheduleDecision[], count: number): ScheduleDecision[];
```

### `DailyChallenge`

The date-derived global set (`src/main/services/DailyChallenge.ts`). `DAILY_SIZE` is 10.

```typescript
const DAILY_SIZE = 10;

interface DailySlot {
    topicId: string;
    difficulty: "easy" | "medium" | "hard";
    seed: number;
}

interface DailyChallenge {
    date: string;
    slots: DailySlot[];
    seed: number;
}

function localDate(at?: number): string;
function seedForDate(date: string): number;
function buildDaily(date: string, topicIds: string[], size?: number): DailyChallenge;
function dailyProgress(challenge: DailyChallenge, answered: number): number;
function streakAfter(challenge: DailyChallenge, answered: number, completedDays: string[], at?: number): { streak: number; completedToday: boolean };
```

`buildDaily` draws only from the date seed and the sorted set of registered topic ids. It does not read the learner's scope or review history, which is what makes the set identical across devices.

### `DailyMode`

```typescript
function enter(): Promise<void>;
function leave(): void;
function isActive(): boolean;
function rememberMode(mode: "single" | "mental"): void;
function loadCompleted(): Promise<void>;
function next(): Promise<void>;
function completeCurrent(): Promise<void>;
function progress(): number;
```

### `ReviewStore`

```typescript
function stateFor(topicId: string, subSkill?: string): SkillState | undefined;
function planFor(topicIds: string[], now?: number): ScheduleDecision[];
```

### `Backend`

The only module that talks to Tauri (`src/main/services/Backend.ts`). A UI module calls these functions; it never invokes `__TAURI__` directly.

```typescript
function savePerformance(topicId: string, difficulty: string, correct: boolean, responseTimeMs: number, errorType: string | null): Promise<void>;
function getNextQuestionRecommendation(currentTopic: string | null, currentDifficulty: string): Promise<Recommendation>;
function getWeakTopics(limit: number): Promise<WeakTopic[]>;
function getPerformanceStats(difficulty: string | null, days: number | null): Promise<PerformanceStat[]>;
function deletePerformanceRecord(topicId: string, difficulty: string): Promise<void>;
function clearPerformance(): Promise<void>;
function resetAllData(): Promise<void>;
function saveScore(entry: NewScoreEntry): Promise<void>;
function loadScores(): Promise<ScoreEntry[]>;
function deleteScore(id: number): Promise<void>;
function exportLearningRecord(path: string | null): Promise<ExportDocument>;
function importLearningRecord(path: string, mode: ImportMode): Promise<ImportSummary>;
function loadSkillSchedule(): Promise<DesktopSkillRow[]>;
function saveAttempt(topicId: string, subSkill: string, difficulty: string, correct: boolean, responseMs: number, confidence: string | null, errorType: string | null, answeredAt: number): Promise<number>;
function saveSkillSchedule(skills: SkillScheduleInput[]): Promise<void>;
function generateWorksheetSeed(): Promise<number>;
function exportWorksheetPdf(questions: unknown, opts: unknown, filepath: string): Promise<void>;
function openFileDialog(options: OpenDialogOptions): Promise<string | string[] | null>;
function saveFileDialog(options: SaveDialogOptions): Promise<string | null>;
function checkForUpdate(): Promise<Update | null>;
function relaunchApp(): Promise<void>;
function getAppWindow(): Window | null;
```

## Question Generation

### `generateQuestion`

```typescript
async function generateQuestion(explicitTopicId?: string, rng?: RngFn): Promise<void>;
```

Orchestrates question generation: applies adaptive recommendations, selects topic (shuffle/adaptive/explicit), delegates to `QuestionGenerator`, and renders the result via `QuestionRenderer`. Called from the UI and mental math session.

### `generateQuestionDto`

```typescript
async function generateQuestionDto(
    topicId: string,
    difficulty: string,
    rng?: RngFn
): Promise<QuestionDto>;
```

Pure generation without DOM side effects. Useful for testing or programmatic use.

### `debounceGenerate`

```typescript
function debounceGenerate(): void;
```

Debounced wrapper (150ms) for `generateQuestion()`.

## Answer Checking

### `checkAnswer`

Exported from `Answer.ts`. Multi-stage equivalence checking pipeline:

1. LaTeX preprocessing → math.js syntax
2. Sanitization (lowercase, whitespace, Unicode normalization)
3. Constant removal (+C for integrals)
4. String equality → symbolic comparison → numeric evaluation → equation splitting

### `gradeAnswer`

Exported from `Answer.ts`. Both modes enter here, so both grade identically:

1. `=`-splitting, then the expression comparison below on each side
2. the expression comparison against the key, then against the `alternate`
3. `settings.isAnswerCorrect` in `Settings.ts`, the last step

The comparison itself — LaTeX preprocessing, sanitisation, symbolic comparison, numeric evaluation — is shared rather than duplicated per mode, because a mental-mode session that rejected `2y+x` for a key of `x+2y` while single mode accepted it was grading the same question two ways. The Rust `check_math` command is registered and callable but is not consulted: a second implementation could only ever disagree with this one about whether a correct answer was correct.

`settings.checkAnswerFast` used to sit between the two modes. It had no callers left once both reached `gradeAnswer`, so it was deleted rather than kept as a second way in.

## MCQ

### `buildChoiceSet`

```typescript
function buildChoiceSet(
    correct: string,
    supplied: string[] | undefined,
    rng: RngFn,
    count?: number
): string[];
```

Validates and repairs an option set. The result contains up to `count` options (default 4) with exactly one correct answer; numeric and structured answers reach the count, while a word answer stops at the honest alternatives it has rather than adding filler. Duplicate, unusable, and accidentally-correct distractors are dropped; generator-supplied options are preferred over mechanically generated ones.

### `generateDistractors`

```typescript
function generateDistractors(
    correctAnswer: string,
    count: number,
    rng?: RngFn
): string[];
```

Returns an option set of `count` entries **including** the correct answer. Uses generator-supplied options when available, then numeric perturbation, pattern variation, and structured text fallback.

### `generateChoicesForCurrentQuestion`

```typescript
async function generateChoicesForCurrentQuestion(rng?: RngFn): Promise<void>;
```

Builds the current question's option set from `settings.mcqChoicesCount` (2–6, default 4) and renders it. The configured count is a maximum; word answers never receive filler.

## Session

### Mental Math Session (`Session.ts`)

```typescript
function saveSessionSnapshot(): void;
function restoreSessionSnapshot(): Promise<void>;
function startMentalSession(): void;
function pauseMentalSession(): void;   // toggles pause/resume
function skipMentalQuestion(): void;
function handleMentalAnswer(answer?: string): Promise<void>;
function handleMcqChoice(choice: string): Promise<void>;
function stopMentalSession(): void;
function endMentalSession(): Promise<void>;
function generateNextMentalQuestion(): Promise<void>;
function promptSaveScore(): Promise<void>;
function updateLeaderboard(): Promise<void>;
```

Session snapshots auto-save every 5s with a 1-hour TTL for crash recovery.

## UI Helpers

### `Ui` module

```typescript
function showNotification(message: string, type?: "info" | "warning"): void;
function updateScoreDisplay(): void;
function updateTimerDisplay(): void;
function updateProgressBar(): void;
function updateUIState(): void;
function syncSettingsToState(): void;
function showOnboarding(): void;
function hideOnboarding(): void;
function showShortcutsModal(): void;
function hideShortcutsModal(): void;
function clearAllTimeouts(): void;
function disableTopicSelection(disabled: boolean): void;
function disableModeButtons(disabled: boolean): void;
function disableDifficulty(disabled: boolean): void;
function setSessionButton(active: boolean): void;
function updatePreview(): void;
function updatePreviewDebounced(): void;
function insertSymbol(symbol: string): void;
function copyCorrectAnswer(): void;
function clearAnswer(): void;
function renderMcqChoices(choices: string[]): void;
```

## UI Components

### `Skeleton`

```typescript
function showQuestionSkeleton(): void;
function hideQuestionSkeleton(): void;
function isSkeletonActive(): boolean;
function getLastSkeletonTime(): number;
```

### `OfflineIndicator`

```typescript
class OfflineIndicator {
    init(): void;
    destroy(): void;
}
```

## Settings

### `settings` object

```typescript
let settings = {
    theme: "system" | "light" | "dark",
    defaultMode: "single" | "mental",
    autoContinue: boolean,
    shuffle: boolean,
    mentalShuffle: boolean,
    scope: "simple" | "algebra" | "precalc" | "calc" | "all",
    mentalScope: "simple" | "algebra" | "precalc" | "calc" | "all",
    difficulty: "easy" | "medium" | "hard",
    timer: number,         // seconds (10-120)
    maxQuestions: number,  // 1-20
    font: "default" | "opendyslexic",
    perfMaster: boolean,   // master toggle
    perfWave: boolean,
    perfBlur: boolean,
    perfPreview: boolean,
    perfAnimations: boolean,
    fpsCap: number,        // 0 = unlimited
    notifications: boolean,
    autoCheckDelay: number, // ms
    decimalPlaces: number,
    sound: boolean,
    vibration: boolean,
    unlimitedMode: boolean,
    mcqMode: boolean,
    mcqChoicesCount: number, // 2-6
    adaptive: boolean,
    showWeakTopicsPopup: boolean,
    persistence: "zdr" | "indexed" | "desktop",
};
```

```typescript
function loadSettings(): void;
function saveSettings(): void;
```

## Tauri Commands (Rust)

Reached through `src/main/services/Backend.ts`, never invoked directly from a UI
module. The parameters below are written in the caller (camelCase) form the seam
passes; responses keep the backend's snake_case keys:

| Command | Parameters | Returns |
|---|---|---|
| `check_math` | `{ user_expr, correct_expr, alternate? }` | `bool` (not used to grade; see Answer Checking) |
| `save_score` | `{ entry: { topic, score, total, difficulty, date } }` | `void` |
| `load_scores` | — | `ScoreEntry[]` |
| `delete_score` | `{ id }` | `void` |
| `save_performance` | `{ topicId, difficulty, correct, responseTimeMs, errorType? }` | `void` |
| `get_performance_stats` | `{ difficulty?, days? }` | `{ topic_id, difficulty, attempts, correct, accuracy, avg_time_ms }[]` |
| `delete_performance_record` | `{ topicId, difficulty }` | `void` |
| `delete_all_performance_records` | — | `void` |
| `clear_performance` | — | `void` |
| `save_attempt` | `{ topicId, subSkill, difficulty, correct, responseMs, confidence?, errorType?, answeredAt }` | row id |
| `load_attempts` | `{ topicId?, limit? }` | `AttemptRow[]` |
| `save_skill_schedule` | `{ skills }` | `void` |
| `load_skill_schedule` | — | `SkillRow[]` |
| `get_next_question_recommendation` | `{ currentTopic, currentDifficulty }` | `{ difficulty, weak_topic? }` |
| `get_weak_topics` | `{ limit? }` | `{ topic_id, accuracy, attempts }[]` |
| `generate_worksheet_seed` | — | `number` |
| `export_worksheet_pdf` | `{ questions, opts, filepath }` | `void` |
| `export_learning_record` | `{ path?: string }` | `ExportDocument` — the whole record; writes it to `path` when one is given |
| `import_learning_record` | `{ path, mode: "merge"\|"replace" }` | `{ mode, attempts, skills, stats, records }` |
| `reset_all_data` | — | `void` |

## Generator Modules

All topic generators follow this signature:

```typescript
type GeneratorFn = (difficulty: string, rng?: RngFn) => QuestionDto;
```

### Arithmetic (`arithmetic`, 12 topics)

| ID | Function | Scope |
|---|---|---|
| `add` | `generateAddition` | arithmetic |
| `subtrt` | `generateSubtraction` | arithmetic |
| `mult` | `generateMultiplication` | arithmetic |
| `divid` | `generateDivision` | arithmetic |

The remaining arithmetic topics are `lcm_periods`, `long_division`, `money_change`, `negative_numbers`, `place_value`, `powers_of_ten`, `prime_factorisation`, and `rounding_est`.

### Algebra (`algebra`, 61 topics)

Topics include linear equations, quadratic equations, rational equations, systems of equations, factoring, logarithms, polynomials, sequences, matrices, complex numbers, functions, and modeling. Every generator is registered with the `algebra` registry scope.

### Calculus (`calculus`, 19 topics)

Topics include limits, continuity, differentiation, integration, definite integrals, related rates, optimization, L'Hôpital, Taylor series, the fundamental theorem, improper integrals, partial derivatives, divergence and curl, and parametric curves, all under the `calculus` registry scope.

### Geometry (`geometry`, 24 topics)

Topics include area, surface area, volume, distance, angles, Pythagoras, similarity, rigid transformations, circle geometry, triangle congruence, and coordinate geometry, all under the `geometry` registry scope.

### Linear Algebra (`linearAlgebra`, 22 topics)

Topics include matrix operations, row echelon form, determinants, inverses, eigenvalues and eigenvectors, orthogonality, 3D vectors, rank, null space, LU decomposition, and least squares, all under the `linearAlgebra` registry scope.

### Discrete Mathematics (`discrete`, 29 topics)

The folder is `src/modules/DiscreteMathematics/`, while the registry scope is `discrete`. Topics include logic, sets, combinatorics, probability, statistics, sequences, divisibility, modular arithmetic, graph theory, recurrence relations, and Boolean algebra.

### Trigonometry (`trigonometry`, 37 topics)

Topics include the six ratios and inverses, identities, equations, graphs, degrees and radians, arc length, angular speed, polar form, De Moivre, the law of sines, and the law of cosines, all under the `trigonometry` registry scope.

## Constants

### `topics`

```typescript
let topics: Topic[];  // All 204 topic definitions with id, name, icon, category
```

### `scopeTopics`

```typescript
let scopeTopics: Record<string, string[]>;  // Maps scope → topic ID array
```

### `SESSION_STORAGE_KEY`

```typescript
let SESSION_STORAGE_KEY: string = "mentalSessionSnapshot";
```

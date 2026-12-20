# API Reference

This reference covers the v3.1.1 TypeScript modules, the Rust commands behind `Backend.ts`, and the generator contract. Application code should import services rather than reaching into another layer directly.

## Types

### `QuestionDto`

Returned by every generator function.

```typescript
interface QuestionDto {
    latex: string;           // HTML with \(...\) or \[...\] LaTeX delimiters
    correct: string;         // Canonical correct answer
    alternate?: string;      // Accepted alternate form
    display?: string;        // KaTeX/HTML display form
    choices?: string[];      // Optional generator-supplied options
    expectedFormat?: string; // Format hint, e.g. "Enter a whole number"
    hint?: string;           // Single hint text
    subskill?: string;       // Procedure within the topic, for scheduling
    solution?: string[];     // Worked solution steps
    misconception?: string;  // The wrong turn the question guards against
    hints?: HintLadder;      // Branch-specific hint ladder
    skippable?: boolean;     // Whether the learner may skip
    visualization?: { shape: string; params?: Record<string, unknown> };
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
type RngFn = () => number;  // Returns a number in [0, 1)
```

## Core

### `AppState` (`src/main/core/StateStore.ts`)

Central application state. Exported singleton: `appState`.

```typescript
class AppState {
    selectedTopic: string | null;
    currentMode: "single" | "mental";
    sessionActive: boolean;
    sessionPaused: boolean;
    sessionScore: { correct: number; total: number };
    currentDifficulty: "easy" | "medium" | "hard";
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
    totalTimeSpent: number;
    answeredQuestionsCount: number;
    currentQuestionStartTime: number | null;
    sessionTimer: ReturnType<typeof setInterval> | null;
    mentalNextQuestionTimeout: ReturnType<typeof setTimeout> | null;
}
```

Derived getters include `hasSelectedTopic`, `isMentalMode`, `isSingleMode`, `isSessionActive`, `sessionScoreRatio`, `scoreDisplayText`, and `hasWeakTopics`. Methods include `incrementSessionScore(correct)`, `incrementAnsweredCount()`, `addWeakTopic(topicId)`, `dequeueWeakTopic()`, `getWeakTopicCount()`, `getScorePercentage()`, `getModeDisplayText()`, `getTimeDisplayText()`, and `reset()`.

### `DomRegistry` (`src/main/core/DomRegistry.ts`)

Cached DOM element access. Exported singleton: `dom`.

```typescript
class DomRegistry {
    getElement<T extends HTMLElement = HTMLElement>(id: string): T | null;
    queryElement<T extends Element = HTMLElement>(selector: string): T | null;
    queryElementAll<T extends Element = HTMLElement>(selector: string): T[];
    invalidate(id: string): void;
    invalidateAll(): void;
    isElementVisible(id: string): boolean;
    createElement<K extends keyof HTMLElementTagNameMap>(tag: K): HTMLElementTagNameMap[K];
    buttons: { [key: string]: HTMLButtonElement | null };
    inputs: { [key: string]: HTMLInputElement | HTMLSelectElement | null };
    displays: { [key: string]: HTMLElement | null };
    settings: { [key: string]: HTMLElement | null };
    modals: { [key: string]: HTMLElement | null };
}
```

### `QuestionRenderer` (`src/main/core/QuestionRenderer.ts`)

Renders questions with local MathJax. Exported singleton: `renderer`.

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

MathJax loads from `import.meta.env.BASE_URL + "mathjax/tex-chtml.js"`, so the loader resolves correctly at `/` for local and Tauri builds and at `/RandMatQuGeA/` on GitHub Pages.

### `ErrorHandler` (`src/main/core/ErrorHandler.ts`)

Wraps operations with recovery and user-facing error state. Exported singleton: `errorHandler`; factory: `getErrorHandler()`.

```typescript
class ErrorHandler {
    wrap<T>(fn: () => T): T | undefined;
    wrapSync<T>(fn: () => T): T | undefined;
    wrapAsync<T>(fn: () => Promise<T>): Promise<T | undefined>;
    wrapWithRetry<T>(fn: () => T, retries: number): T | undefined;
    wrapAsyncWithTimeout<T>(fn: () => Promise<T>, timeoutMs: number): Promise<T | undefined>;
    wrapWithFallback<T>(fn: () => T, fallback: T): T;
    handleError(err: unknown): void;
    showError(message: string, retryFn: (() => void) | null): void;
    showErrorWithTitle(title: string, message: string, retryFn: (() => void) | null): void;
    clearError(): void;
    resetCount(): void;
    retry(): void;
    getError(): string | null;
    hasError(): boolean;
    getLastError(): string | null;
    getRetryFunction(): (() => void) | null;
    getErrorCount(): number;
}
```

### `QuestionState` (`src/main/core/QuestionState.ts`)

Tracks the current question's answer and metadata. Exported singleton: `questionState`.

```typescript
class QuestionState {
    correctAnswer: CorrectAnswer;
    expectedFormat: string;
    hasQuestion: boolean;
    subSkill?: string;
    confidence?: "low" | "medium" | "high";
}
```

### `Rng` (`src/main/core/Rng.ts`)

Deterministic seeded RNG helpers used by generators and worksheets.

```typescript
function seededRng(seed: number): RngFn;
function randInt(rng: RngFn, min: number, max: number): number;
function pick<T>(rng: RngFn, arr: T[]): T;
function shuffle<T>(rng: RngFn, arr: T[]): T[];
```

### `Favorites` (`src/main/core/Favorites.ts`)

In-memory cache synchronized from settings and `Topics`.

```typescript
function setFavoriteIds(ids: string[]): void;
function isFavoriteId(topicId: string): boolean;
function favoriteIds(): string[];
```

### `GatedSurfaces` and `DomVisibility`

`GatedSurfaces.applyGates({ adaptive, record, tauri })` shows or hides every gated element in one place. `DomVisibility.setHidden(element, hidden)` is the shared hidden toggle. See `Settings.applyAdaptiveVisibility()` and `Settings.applyPersistenceVisibility()`.

## Services

### `TopicRegistry` (`src/main/services/TopicRegistry.ts`)

Topic registration and lookup. Exported singleton: `topicRegistry`; helper: `registerTopic(id, scope, fn)`.

```typescript
interface TopicEntry {
    id: string;
    scope: string;
    fn: string;
}

class TopicRegistry {
    registerTopic(id: string, scope: string, fn: string): void;
    getTopic(id: string): TopicEntry | undefined;
    hasTopic(id: string): boolean;
    getAllTopics(): Map<string, TopicEntry>;
    clear(): void;
    getScopeCount(scope: string): number;
    getTopicIds(): string[];
    getTopicsByScope(scope: string): TopicEntry[];
    getTopicIdsByScope(scope: string): string[];
}
```

`scope` is the registry scope (`arithmetic`, `algebra`, `calculus`, `diffeq`, `discrete`, `geometry`, `linearAlgebra`, `mental`, `multivariable`, `statistics`, `trigonometry`), not the UI scope. `TopicData.ts` assembles UI scopes separately.

### `Storage` (`src/main/services/Storage.ts`)

The single seam for persisted browser state.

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

`readPersisted` is reserved for recovering the persistence choice and stored settings during boot. `hasPersisted` lets a private session report retained history without loading it. `remove` and `clear` erase in every mode.

### `Scheduler` (`src/main/services/Scheduler.ts`)

Pure spaced-repetition and confidence-calibration functions.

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

Constants: `TARGET_RETRIEVABILITY = 0.9`, `OVERCONFIDENCE_WEIGHT = 0.2`, `MIN_AOA_CORRECTION = -0.05`, `MAX_AOA_CORRECTION = 0.15`, interval bounds 1 to 365 days, difficulty bounds 1 to 10.

### `ReviewStore` (`src/main/services/ReviewStore.ts`)

Owns the in-memory review map and its persistence through SQLite commands on desktop or `Storage` in the browser.

```typescript
const RECORD_VERSION = 2;

function readDocument(): Promise<RecordDocument | null>;
function writeDocument(document: RecordDocument): Promise<void>;
function loadRecords(): Promise<void>;
function allStates(): Array<{ key: string; state: SkillState }>;
function saveRecords(): Promise<void>;
function recordReview(outcome: ReviewOutcome): Promise<ScheduleDecision>;
function stateFor(topicId: string, subSkill?: string): SkillState | undefined;
function planFor(topicIds: string[], now?: number): ScheduleDecision[];
function forgetEverything(): Promise<void>;
```

Keys are `topicId` or `topicId/subSkill`. On desktop, `recordReview` also writes the attempt and skill schedule through `Backend`; in a browser it writes the versioned document through `Storage`.

### `BrowserStats` (`src/main/services/BrowserStats.ts`)

Derives adaptive answers from the browser review schedule.

```typescript
interface TopicAccuracy {
    topicId: string;
    attempts: number;
    correct: number;
    accuracy: number;
}

function topicAccuracies(entries: Array<{ key: string; state: SkillState }>): TopicAccuracy[];
function recommendDifficulty(accuracy: number): "easy" | "medium" | "hard";
function byWeakness(rows: TopicAccuracy[]): TopicAccuracy[];
function weakestTopic(rows: TopicAccuracy[]): string | null;
```

Unreviewed topics are excluded, and ties break deterministically by attempts then topic id.

### `DailyChallenge` (`src/main/services/DailyChallenge.ts`)

Date-derived global set. `DAILY_SIZE` is 10.

```typescript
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
function seedForSlot(seed: number, index: number): number;
function dailyProgress(challenge: DailyChallenge, answered: number): number;
function streakAfter(challenge: DailyChallenge, answered: number, completedDays: string[], at?: number): { streak: number; completedToday: boolean };
```

### `DailyMode` (`src/main/services/DailyMode.ts`)

Runs the Daily Challenge and past-date sessions.

```typescript
function isPastOrTodayDate(date: string, now?: number): boolean;
function enter(): Promise<void>;
function enterDate(date: string): Promise<void>;
function leave(): void;
function isActive(): boolean;
function rememberMode(mode: "single" | "mental"): void;
function loadCompleted(): Promise<void>;
function next(): Promise<void>;
function completeCurrent(): Promise<void>;
function progress(): number;
```

`enterDate` accepts an earlier or current local date and leaves today's progress and streak untouched. `rememberMode` stores which mode to restore when leaving daily mode.

### `Backend` (`src/main/services/Backend.ts`)

The only module that calls Tauri commands and plugins. Every function checks `isTauri()` and returns a browser fallback or safe no-op where appropriate.

```typescript
interface Recommendation { difficulty: string; weak_topic: string | null }
interface WeakTopic { topic_id: string; accuracy: number; attempts: number }
interface PerformanceStat { topic_id: string; difficulty: string; accuracy: number; attempts: number; avg_time_ms?: number }
interface ScoreEntry { id: number; topic: string; score: number; total: number; difficulty: string; date: string }
interface NewScoreEntry { topic: string; score: number; total: number; difficulty: string; date: string }
interface DesktopSkillRow { topic_id?: string; sub_skill?: string; stability?: number; difficulty?: number; last_review?: number | null; due?: number | null; reviews?: number; correct_reviews?: number; aoa?: number }
interface SkillScheduleInput { topicId: string; subSkill: string; stability: number; difficulty: number; lastReview: number | null; due: number | null; reviews: number; correctReviews: number; aoa: number }
interface ImportSummary { mode: ImportMode; attempts: number; skills: number; stats: number; records: number }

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

In the browser, `getNextQuestionRecommendation`, `getWeakTopics`, and `getPerformanceStats` derive results from `ReviewStore` and `BrowserStats`; score saving throws an explicit desktop-only error; `generateWorksheetSeed` returns a browser-safe seed.

### `Help` (`src/main/services/Help.ts`)

Hint ladder, confidence prompt, and review queue.

```typescript
function confidenceChoices(correct: boolean): Confidence[];
function prepare(dto: QuestionDto): void;
function reveal(): void;
function revealSolution(): void;
function ask(correct: boolean, responseMs: number, adaptive: boolean): void;
function hideConfidence(): void;
function recordConfidence(value: Confidence, adaptive: boolean): void;
function queueReview(outcome: ReviewOutcome, adaptive: boolean): void;
function flushPendingReview(): Promise<void>;
function discardPendingReview(): void;
```

`ask` is called after a graded answer and shows the confidence control only when adaptive is available and the answer is informative. `queueReview` holds the outcome until the confidence question resolves or times out, then writes through `ReviewStore`.

### `Mistakes` (`src/main/services/Mistakes.ts`)

```typescript
interface MistakeEntry {
    topicId: string;
    subskill?: string;
    latex: string;
    correct: string;
    chosen?: string;
}

function mistakeCount(): number;
function listMistakes(): MistakeEntry[];
function recordMistake(entry: MistakeEntry): Promise<void>;
function refreshMistakes(): Promise<void>;
function initMistakes(): void;
```

Up to 50 newest entries, stored under key `mistakes` through `Storage`. Missing topic, prompt, or answer is ignored; a repeat of the most recent prompt is skipped.

### `InstallPrompt` (`src/main/services/InstallPrompt.ts`)

Captures `beforeinstallprompt`, exposes the deferred prompt, wires the Settings install button, and hides the control when installation is unavailable or already completed.

```typescript
function initInstallPrompt(): void;
```

### `Viewport` (`src/main/services/Viewport.ts`)

`watchVisualViewport()` reacts to mobile visual viewport changes for layout and focus behavior.

### `GlobalShortcuts` (`src/main/services/GlobalShortcuts.ts`)

`initGlobalShortcuts(onGenerate)` registers the desktop system-wide shortcuts through `Backend`/Tauri global-shortcut plugin and passes a generate callback for `Ctrl+Shift+G`.

## Question generation

### `Generation` (`src/main/Generation.ts`)

```typescript
function debounceGenerate(): void; // 150 ms debounce
async function generateQuestion(explicitTopicId?: string, rng?: RngFn): Promise<void>;
```

Picks the topic, applies scope and difficulty, resolves custom practice topics, calls `QuestionGenerator`, renders the DTO, and prepares help.

### `QuestionGenerator` (`src/main/QuestionGenerator.ts`)

```typescript
async function generateQuestion(topicId: string, difficulty: string, rng?: RngFn): Promise<QuestionDto | void>;
async function generateQuestionDto(topicId: string, difficulty: string, rng?: RngFn): Promise<QuestionDto>;
```

Looks up the registry entry, dynamically imports the owning subject module, and invokes the named generator. `generateQuestionDto` is the DOM-free path used by the worksheet generator and tests.

### `Topics` (`src/main/Topics.ts`)

```typescript
async function ensureTopicData(): Promise<void>;
function topicName(topicId: string): string;
function scopeIds(scope: string, fallback?: string): string[];
function allTopics(): Topic[];
function setStarredOnly(enabled: boolean): void;
function isStarredOnly(): boolean;
function searchTopics(term: string): Array<{ id: string; name: string; category: string }>;
function setTopicFiltersDisabled(disabled: boolean): void;
function resetTopicGrid(): void;
function renderTopicGrid(): void;
function selectTopic(topicId: string): void;
function pickRandomTopic(): string | null;
function isTopicInScope(topicId: string): boolean;
function scopeTopicIds(scope: string): string[];
```

`ensureTopicData()` dynamically imports `TopicData.ts`. `searchTopics()` matches names, categories, and sub-skill labels from `SubSkills.ts`, widening the scope when a search term or category is outside the current scope.

## Answer checking

### `AnswerFormat` (`src/main/AnswerFormat.ts`)

Shared normalizer used by grading, preview, and display conversion: `canonicalNumeric`, `latexToPlain`, and related helpers convert LaTeX and Unicode math into evaluable or readable forms.

### `gradeAnswer` (`src/main/Answer.ts`)

```typescript
interface GradeOptions {
    expectedFormat?: string;
    strict?: boolean;
    allowAlternate?: boolean;
    [key: string]: unknown;
}

async function gradeAnswer(userInput: string, correct: string, alternate?: string, options?: GradeOptions): Promise<boolean>;
function checkAnswer(userInput?: string): Promise<void>;
function startQuestionTimer(): void;
function getResponseTime(): number;
function releaseCheckGuard(): void;
```

`gradeAnswer` is the single equivalence pipeline: LaTeX preprocessing, sanitization, symbolic comparison with Math.js, numeric comparison with configured tolerance, and equation splitting. Both Single and Mental modes call it.

## Multiple choice

### `Mcq` (`src/main/Mcq.ts`)

```typescript
function buildChoiceSet(correct: string, supplied: string[] | undefined, rng: RngFn, count?: number): string[];
function generateDistractors(correctAnswer: string, count: number, rng?: RngFn): string[];
async function generateChoicesForCurrentQuestion(rng?: RngFn): Promise<void>;
```

`buildChoiceSet` validates and repairs an option set: default count 4, configurable 2 to 6, exactly one correct option, generator-supplied options preferred, duplicate or unusable options dropped, and word answers never padded. `generateChoicesForCurrentQuestion` builds and renders the current question's options.

## Session

### `Session` (`src/main/Session.ts`)

```typescript
function saveSessionSnapshot(): void;
async function restoreSessionSnapshot(): Promise<void>;
function startTimer(): void;
async function generateNextMentalQuestion(): Promise<void>;
async function handleMentalAnswer(answer?: string): Promise<void>;
async function handleMcqChoice(choice: string): Promise<void>;
function startMentalSession(): void;
function pauseMentalSession(): void;   // toggles pause and resume
function skipMentalQuestion(): void;
function stopMentalSession(): void;
async function endMentalSession(): Promise<void>;
async function promptSaveScore(): Promise<void>;
async function updateLeaderboard(): Promise<void>;
```

Session variants are `"focus" | "sprint" | "quiz" | "competition"`. Timed Quiz and Competition record per-question review entries; UIL Number Sense computes points with `+5` per correct and `-4` per incorrect. Session snapshots save every five seconds and expire after one hour. In a competition, skipping increments the question total without awarding or subtracting points.

## Mental mathematics modules

### `CompetitionPresets` (`src/main/mental/CompetitionPresets.ts`)

```typescript
interface CompetitionPreset {
    id: string;
    label: string;
    questions: number;
    seconds: number;
    pointsCorrect: number;
    pointsWrong: number;
    description: string;
}

const COMPETITION_PRESETS: readonly CompetitionPreset[];
function competitionPreset(id?: string): CompetitionPreset;
function allCompetitionPresets(): CompetitionPreset[];
```

Presets: `uil` (80 questions, 600 s, +5/-4), `mathcounts-sprint` (30, 2400 s, +1/0), `mathcounts-target` (8, 1440 s, +1/0), `mathcounts-countdown` (1, 45 s, +1/0). Unknown ids fall back to `uil`.

### `Strategies` (`src/main/mental/Strategies.ts`)

```typescript
type StrategyPhase = "counting" | "deriving" | "mastery";
interface Strategy { /* id, label, family, phase, explanation, example, steps */ }
const phaseOrder: readonly StrategyPhase[];
function strategy(id: string): Strategy | undefined;
function strategiesForFamily(family: string): Strategy[];
function allStrategies(): Strategy[];
```

### `FactFamilies` (`src/main/mental/FactFamilies.ts`)

```typescript
type FactOperation = "addition" | "subtraction" | "multiplication" | "division";
interface FactFamily { /* id, label, operation, facts */ }
interface FactQuestion { /* prompt, answer, family, operation, ... */ }
function factFamilies(): FactFamily[];
function buildFactQuestion(family: FactFamily, rng: RngFn): FactQuestion;
```

### `Estimation` (`src/main/mental/Estimation.ts`)

```typescript
type EstimationMode = "closest" | "range" | "over_under" | "order_of_magnitude";
interface EstimationQuestion { /* prompt, answer, mode, ... */ }
function buildEstimation(mode: EstimationMode, rng: RngFn): EstimationQuestion;
```

### `NumberTalks` (`src/main/mental/NumberTalks.ts`)

```typescript
interface NumberTalkExpression { /* expression and value */ }
interface NumberTalk { /* title, prompt, expressions, ... */ }
function buildNumberTalk(rng: RngFn, size?: number): NumberTalk;
```

### `Soroban` (`src/main/Soroban.ts`)

```typescript
function sorobanDigits(value: number, rods: number): number[];
function beadPositions(digit: number): { heavenActive: boolean; earthActive: number };
function sorobanSvg(value: number, rods: number): SVGSVGElement;
function initSoroban(rng?: () => number): void;
```

Invalid values or rod counts return an empty digit array or board rather than throwing. `initSoroban` wires the toolbar button, mode selector, check, next, and score display once.

### `Distributions` (`src/main/statistics/Distributions.ts`)

```typescript
function regularizedIncompleteBeta(a: number, b: number, x: number): number;
function regularizedIncompleteGamma(a: number, x: number): number;
function standardNormalPdf(x: number): number;
function standardNormalCdf(x: number): number;
function normalPdf(mean: number, sd: number, x: number): number;
function normalCdf(mean: number, sd: number, x: number): number;
function normalBetween(mean: number, sd: number, a: number, b: number): number;
function inverseStandardNormal(p: number): number;
function inverseNormal(mean: number, sd: number, p: number): number;
function studentTPdf(df: number, t: number): number;
function studentTCdf(df: number, t: number): number;
function studentTQuantile(df: number, p: number): number;
function chiSquarePdf(df: number, x: number): number;
function chiSquareCdf(df: number, x: number): number;
function chiSquareQuantile(df: number, p: number): number;
function binomialPmf(n: number, p: number, k: number): number;
function binomialCdf(n: number, p: number, k: number): number;
function geometricPmf(p: number, k: number): number;
function geometricCdf(p: number, k: number): number;
```

## Learning toolkit modules

### `Dashboard` (`src/main/Dashboard.ts`)

```typescript
function recordSessionAttempt(topicId: string, correct: boolean): void;
async function openDashboard(): Promise<void>;
function closeDashboard(): void;
async function refreshDashboard(): Promise<void>;
function initDashboard(): void;
```

Reads the learning record through `Backend` when on desktop and from the review schedule in the browser. In a private session, records only session attempts.

### `CustomPractice` (`src/main/CustomPractice.ts`)

```typescript
interface CustomSet { name: string; topics: string[]; }
async function loadSets(): Promise<CustomSet[]>;
async function saveSet(name: string, topics: string[]): Promise<boolean>;
async function deleteSet(name: string): Promise<void>;
function getActiveCustomTopics(): string[];
function clearActiveCustomTopics(): void;
function initCustomPractice(): void;
```

Sets are stored under `customPracticeSets` through `Storage`; saved names are unique case-insensitively and topic ids are validated against the registry.

### `CommandPalette` (`src/main/CommandPalette.ts`)

```typescript
function openCommandPalette(): void;
function closeCommandPalette(): void;
function initCommandPalette(): void;
```

`Ctrl+K`/`Cmd+K` opens the palette. It filters fixed actions and `Topics.searchTopics()` results, supports arrow keys, Enter, and Escape, and closes on selection.

### `DataManagement` (`src/main/DataManagement.ts`)

```typescript
type ImportMode = "merge" | "replace";
interface ExportedAttempt { /* id, topic_id, sub_skill, difficulty, correct, response_ms, confidence, error_type, answered_at */ }
interface ExportedSkill { /* topic id/sub-skill, stability, difficulty, review timestamps, reviews, correct reviews, aoa */ }
interface ExportedStat { /* topic_id, difficulty, attempts, correct, total_response_time_ms, last_error_type, last_updated */ }
interface ExportedReviewDocument { version: number; records: { [key: string]: ExportedReviewRecord } }
interface ExportDocument { /* versioned attempts, skills, stats, review document, exported_at */ }
async function readRecord(): Promise<ExportDocument>;
async function exportRecord(): Promise<void>;
async function importRecord(mode: ImportMode): Promise<void>;
async function openDataModal(): Promise<void>;
function initDataModal(): void;
```

### `PrintWorksheet` (`src/main/PrintWorksheet.ts`)

```typescript
let customQuestions: CustomQuestion[];
function parseCustomDistractors(raw: string): string[];
function shuffleDeterministic<T>(items: T[], seedOrRng: number | RngFn): T[];
function wrapLatexIfNeeded(text: string): string;
function renderKatexInElement(el: HTMLElement): void;
function openPrintModal(): void;
function closePrintModal(): void;
function initPrintModal(): void;
```

The modal owns worksheet generation, Form A/B creation, preview, presentation mode, PNG export, and PDF export (Rust engine or browser print fallback).

## UI helpers

### `Ui` (`src/main/Ui.ts`)

```typescript
function clearAllTimeouts(): void;
function syncSettingsToState(): void;
function updateAriaPressed(): void;
function updateCheckboxAria(checkbox: HTMLInputElement | null): void;
function updateProgressBar(): void;
function updateTimerDisplay(): void;
function updateScoreDisplay(): void;
function disableTopicSelection(disabled: boolean): void;
function disableModeButtons(disabled: boolean): void;
function disableDifficulty(disabled: boolean): void;
function setSessionButton(isActive: boolean): void;
function updateUIState(): void;
function showNotification(message: string, type?: "info" | "warning"): void;
function updatePreview(): void;
function updatePreviewDebounced(): void;
function insertSymbol(symbol: string): void;
function copyCorrectAnswer(): void;
function clearAnswer(): void;
function showShortcutsModal(): void;
function hideShortcutsModal(): void;
function showOnboarding(): void;
function hideOnboarding(): void;
function updateStatistics(): void;
function toggleMcqMode(): void;
function renderMcqChoices(choices: string[]): void;
```

### `Skeleton` and `OfflineIndicator`

`Skeleton` shows and hides the loading placeholder around generation. `OfflineIndicator` shows the offline state and wires online/offline browser events through `init()` and `destroy()`.

## Settings (`src/main/Settings.ts`)

```typescript
let settings = {
    theme: "system" as "system" | "light" | "dark",
    defaultMode: "single" as "single" | "mental",
    autoContinue: boolean,
    shuffle: boolean,
    mentalShuffle: boolean,
    scope: "simple" | "algebra" | "precalc" | "calc" | "all",
    mentalScope: "simple" | "algebra" | "precalc" | "calc" | "all",
    difficulty: "easy" | "medium" | "hard",
    timer: number,                 // 10 to 120 seconds
    maxQuestions: number,          // 1 to 20
    font: "default" | "opendyslexic",
    perfMaster: boolean,
    perfWave: boolean,
    perfBlur: boolean,
    perfPreview: boolean,
    perfAnimations: boolean,
    fpsCap: number,                // 0, 30, 60, 90, 120
    notifications: boolean,
    autoCheckDelay: number,        // 100 to 5000 ms
    decimalPlaces: number,         // 0 to 10
    sound: boolean,
    vibration: boolean,
    unlimitedMode: boolean,
    mcqMode: boolean,
    mcqChoicesCount: number,       // 2 to 6
    adaptive: boolean,
    showWeakTopicsPopup: boolean,
    onboardingShown: boolean,
    favorites: string[],
    textScale: "normal" | "large" | "xlarge",
    highContrast: boolean,
    mentalVariant: "focus" | "sprint" | "quiz" | "competition",
    competitionPreset: "uil" | "mathcounts-sprint" | "mathcounts-target" | "mathcounts-countdown",
    persistence: "desktop" | "indexed" | "zdr",
};
```

```typescript
async function applyPersistence(chosen: PersistenceMode): Promise<void>;
async function refreshRetainedHistory(): Promise<void>;
function effectivePersistence(): PersistenceMode;
function applyPersistenceVisibility(): void;
function applyAdaptiveVisibility(): void;
async function loadSettings(): Promise<void>;
function saveSettings(): void;
async function previewSetting(field: string, value: any): Promise<void>;
async function applySettingsToApp(): Promise<void>;
function resetSettings(): void;
function openSettings(): void;
function closeSettings(): void;
function cancelSettings(): void;
function applyTheme(theme: "light" | "dark"): void;
function applyFont(font: string): void;
function applyDisplayPreferences(): void;
function isFavorite(topicId: string): boolean;
function toggleFavorite(topicId: string): boolean;
function applyWaveBackground(enabled: boolean): void;
function applyBlurEffects(enabled: boolean): void;
function applyLivePreview(enabled: boolean): void;
function applyAnimations(enabled: boolean): void;
function applyFPSCap(value: number): void;
function applyPerformanceMaster(enabled: boolean): void;
async function isAnswerCorrect(userInput: string, correct: string, alternate?: string, expectedFormat?: string): Promise<boolean>;
```

## Tauri commands (Rust)

Commands are reached through `Backend.ts`. Parameters are passed in the camelCase caller form shown; responses keep Rust's snake_case keys where the caller consumes raw JSON.

| Command | Parameters | Returns |
|---|---|---|
| `check_math` | `{ user_expr, correct_expr, alternate? }` | `bool` (registered, not used for grading) |
| `save_score` | `{ entry: { topic, score, total, difficulty, date } }` | `void` |
| `load_scores` | none | `ScoreEntry[]` |
| `delete_score` | `{ id }` | `void` |
| `save_performance` | `{ topicId, difficulty, correct, responseTimeMs, errorType? }` | `void` |
| `get_performance_stats` | `{ difficulty?, days? }` | `{ topic_id, difficulty, attempts, correct, accuracy, avg_time_ms }[]` |
| `delete_performance_record` | `{ topicId, difficulty }` | `void` |
| `delete_all_performance_records` | none | `void` |
| `clear_performance` | none | `void` |
| `save_attempt` | `{ topicId, subSkill, difficulty, correct, responseMs, confidence?, errorType?, answeredAt }` | row id |
| `load_attempts` | `{ topicId?, limit? }` | `AttemptRow[]` |
| `save_skill_schedule` | `{ skills }` | `void` |
| `load_skill_schedule` | none | `SkillRow[]` |
| `get_next_question_recommendation` | `{ currentTopic, currentDifficulty }` | `{ difficulty, weak_topic? }` |
| `get_weak_topics` | `{ limit? }` | `{ topic_id, accuracy, attempts }[]` |
| `generate_worksheet_seed` | none | `number` |
| `export_worksheet_pdf` | `{ questions, opts, filepath }` | `void` |
| `export_learning_record` | `{ path? }` | `ExportDocument` (writes to `path` when given) |
| `import_learning_record` | `{ path, mode: "merge"\|"replace" }` | `{ mode, attempts, skills, stats, records }` |
| `reset_all_data` | none | `void` |

Plugins are wrapped by `Backend.ts` as well: dialog open/save, process relaunch, updater check and install, and window access.

## Generator modules

All generators follow:

```typescript
type GeneratorFn = (difficulty?: string, rng?: RngFn) => QuestionDto;
```

| Registry scope | Directory | Topics | Representative topic ids |
|---|---|---:|---|
| `arithmetic` | `src/modules/Arithmetic/` | 12 | `add`, `subtrt`, `mult`, `divid`, `place_value`, `long_division`, `money_change` |
| `algebra` | `src/modules/Algebra/` | 61 | `fraction`, `linear_eq`, `quadratic_eq`, `system2x2`, `poly_ops`, `factoring`, `complex_basic`, `log`, `exp` |
| `calculus` | `src/modules/Calculus/` | 22 | `deri`, `inte`, `lim`, `relRates`, `ftc`, `taylor`, `trapezoidal_rule`, `power_series_operations`, `vector_motion` |
| `diffeq` | `src/modules/DifferentialEquations/` | 8 | `de_separable`, `de_linear_first`, `de_second_homogeneous`, `de_undetermined`, `de_laplace`, `de_system`, `de_euler_method`, `de_logistic` |
| `discrete` | `src/modules/DiscreteMathematics/` | 29 | `perm`, `comb`, `prob`, `divisibility`, `gcd_lcm`, `modular`, `data_analysis`, `propositional_logic`, `graph_basics` |
| `geometry` | `src/modules/Geometry/` | 24 | `area_circle`, `surface_area`, `volume_sphere`, `pythag`, `similarity`, `circle_geometry`, `rigid_transformations` |
| `linearAlgebra` | `src/modules/LinearAlgebra/` | 22 | `mtrx`, `vctr`, `determinants`, `cramers_rule`, `eigenvalues`, `orthogonality`, `vectors_3d`, `least_squares` |
| `mental` | `src/modules/MentalMathematics/` | 8 | `mental_facts`, `mental_strategies`, `mental_estimation`, `mental_number_talk`, `mental_percent`, `mental_squares`, `mental_ten_frames`, `mental_number_bonds` |
| `multivariable` | `src/modules/MultivariableCalculus/` | 11 | `mvc_partial`, `mvc_gradient`, `mvc_lagrange`, `mvc_double_integral`, `mvc_polar_integral`, `mvc_triple_integral`, `mvc_jacobian`, `mvc_line_integral`, `mvc_green`, `mvc_surface_integral`, `mvc_stokes_divergence` |
| `statistics` | `src/modules/Statistics/` | 11 | `stat_describe`, `stat_bivariate`, `stat_sampling`, `stat_prob`, `stat_random_vars`, `stat_sampling_dist`, `stat_normal`, `stat_confidence`, `stat_hypothesis`, `stat_chisquare`, `stat_regression_inference` |
| `trigonometry` | `src/modules/Trigonometry/` | 37 | `sin`, `cos`, `tan`, `trig_equations`, `general_solutions`, `law_of_sines`, `law_of_cosines`, `ambiguous_case`, `demoivre` |

Each subject's `RegisterTopics.ts` registers its generators, `index.ts` exports the functions, and `src/main/TopicData.ts` holds the 245 topic definitions and `scopeTopics` maps. `src/modules/shared/SubSkills.ts` declares the sub-skills for every topic.

## Curriculum constants and data

### `Constants` (`src/main/Constants.ts`)

```typescript
const scopeLadder = ["simple", "algebra", "precalc", "calc", "all"];
let SESSION_STORAGE_KEY = "mentalSessionSnapshot";
```

### `TopicData` (`src/main/TopicData.ts`)

Loaded on demand through `Topics.ensureTopicData()`:

```typescript
let topics: Topic[];                    // 245 definitions
let scopeTopics: Record<string, string[]>; // simple, algebra, precalc, calc, all
```

The oracle asserts that the topic table, registry table, and sub-skill table agree in both directions.

# Usage

## Open the app

Use the hosted web app at [richie-rich90454.github.io/RandMatQuGeA/](https://richie-rich90454.github.io/RandMatQuGeA/) or download a desktop installer from [GitHub Releases](https://github.com/richie-rich90454/RandMatQuGeA/releases). Both builds share the same generators, grader, hints, and worksheets.

## Modes

### Single Practice

Single mode is focused study on one topic at a time.

1. Pick a topic from the grid, use the search box, or press `Ctrl+K` to jump from the command palette.
2. Set a scope, choose a difficulty, and optionally enable **Shuffle** to draw topics across the scope.
3. Press **Generate** or `Ctrl+G`.
4. Type the answer and press `Shift+Enter`, `Ctrl+Enter`, or **Check**.

Enable **Auto (3s)** to advance automatically after a correct answer. A wrong answer keeps a three-second minimum delay even when the auto-check delay setting is lower, so the feedback is readable before the next question arrives.

### Mental Math

Mental mode runs timed or untimed sessions. Choose the session type from the Mental Mode settings, the toolbar selector, or the Start Session row:

| Session type | Behavior |
|---|---|
| **Focus** | Untimed practice with no countdown. It uses the question limit unless **Unlimited** is selected. |
| **Sprint** | Per-question timer. Answer within the timer or the question is marked unanswered and the next one starts. Supports a question limit or **Unlimited**. |
| **Timed Quiz** | A total countdown equal to the timer multiplied by the question limit. Hints and solutions are hidden during the quiz, and a results review lists every question, your answer, and the correct answer. |
| **Competition** | A preset controls the question count, total countdown, and scoring. Hints, solutions, unlimited mode, and the timer setting are replaced by the preset; skipped and timed-out questions count as unanswered with no penalty. |

Competition presets:

| Preset | Questions | Time | Scoring |
|---|---:|---:|---|
| UIL Number Sense | 80 | 10:00 | +5 correct, -4 incorrect |
| MATHCOUNTS Sprint | 30 | 40:00 | +1 correct, 0 incorrect |
| MATHCOUNTS Target | 8 | 24:00 | +1 correct, 0 incorrect |
| MATHCOUNTS Countdown | 1 | 0:45 | +1 correct, 0 incorrect |

Sessions support pause and resume, skip, a score display, accuracy and average-time statistics, and an automatic snapshot every five seconds. An interrupted session can be restored within one hour. On desktop, finished sessions can be saved as scores and shown in the leaderboard.

### Daily Challenge and past sets

The Daily Challenge is ten questions, the same ten for everyone on the same local calendar date. The set is seeded from the date alone and drawn from all 245 topics, not from your scope or review history. The difficulty mix is fixed at three easy, four medium, and three hard questions. Refreshing mid-set resumes rather than restarting.

Use the date picker in the daily summary and **Practice that day** to open an earlier daily set. Practicing a past date does not change today's daily progress or streak. The streak badge shows how many consecutive completed days you have; a day counts only when its set is completed.

## Mental mathematics curriculum and tools

Eight topics in the **Mental Math** subject cover the core mental arithmetic progression:

- `mental_facts`: fact-family drills organized into counting, deriving, and mastery phases.
- `mental_strategies`: strategy computation for mental shortcuts.
- `mental_estimation`: four modes, including closest, range, over/under, and order-of-magnitude estimation.
- `mental_number_talk`: number talks with multiple valid paths.
- `mental_percent`: percent anchor problems.
- `mental_squares`: near-base square shortcuts.
- `mental_ten_frames`: ten-frame visual questions, with rendered filled and empty counters.
- `mental_number_bonds`: number-bond visual questions for finding a whole, a part, or a missing addend.

The toolbar also includes a **Soroban and anzan trainer**. Choose **Anzan** for mental addition and subtraction exercises, or **Read the soroban beads** to identify the number shown on the board. The board is drawn as SVG from the actual digits, and the trainer tracks correct answers out of attempts.

## Multiple choice

Toggle **MCQ** in the toolbar or the number of choices in Settings. The choice count is 2 to 6, default 4, and the configured count is a maximum rather than a quota:

- Exactly one option is correct.
- Numeric and structured questions reach the configured count.
- Word questions offer every honest alternative they have and are never padded with filler.
- Duplicate options, unusable options, and distractors that are also correct are dropped or repaired before display.

## Hints and solutions

Every question has help. **Hint** reveals the ladder one rung at a time:

1. The shape of answer wanted, from the question's declared format.
2. What the answer looks like: a number, fraction, equation, or phrase.
3. The misconception the question is designed to catch, when one applies.
4. What to do next, without doing it.

After the last rung the button becomes **Show the answer**, which shows the answer and asks you to work backward to find the missed step. **Show solution** is separate and reveals the full worked derivation. Generators can supply their own ladder or solution steps, and those take precedence over the derived scaffold.

## Learning toolkit

### Topic browser and search

The topic grid shows the current scope. Category chips narrow the grid to one subject; if the selected scope does not include that subject, choosing the chip widens the scope to the narrowest one that does. Search works the same way and matches topic names, categories, and sub-skills such as the specific procedure a generator practices.

- **Star** a topic with the star button to mark it for quick access.
- **Starred only** filters the grid to starred topics.
- Starred topics and weak topics are available as worksheet scopes.

### Progress dashboard

The dashboard shows accuracy and attempt counts from the learning record. On desktop it reads SQLite aggregates; in the browser it derives topic accuracy from the review schedule. In a private session it shows only the current session's attempts.

### Mistakes notebook

Wrong answers are collected newest first, up to 50 entries, with the question, your answer, and the correct answer. Use the mistakes notebook from the toolbar to review them and retry a topic. Entries persist through `Storage.ts`, so they last in durable modes and stay memory-only in a private session.

### Custom practice sets

Open **Custom practice sets** from the toolbar, name a set, search for topics, select any combination, and save it. Saved sets can be started directly and mixed into generation; selecting a regular topic clears the active custom set.

### Command palette

Press `Ctrl+K` or `Cmd+K` to search commands and topics. The palette filters fixed actions (generate, print worksheet, settings, theme, modes, dashboard, mistakes, custom sets) and all 245 topics. Use `ArrowUp` and `ArrowDown` to move, `Enter` to run, and `Escape` to close.

### Display and accessibility

Settings include:

- **Theme**: system, light, or dark.
- **Font**: Default or OpenDyslexic.
- **Text size**: Normal, Large, or Extra large.
- **High contrast**: increases contrast tokens across the interface.

The app also provides a skip link, visible focus states, keyboard navigation and modal focus trapping, ARIA labels and live regions, and reduced-motion handling. The wave background, blur effects, animations, KaTeX live preview, and FPS cap can all be disabled individually or through Performance mode.

### Install as an app

When the browser offers installation, an **Install app** button appears in Settings under Appearance. It stays hidden where installation is not available. The installed PWA opens offline after the first load using the service worker precache.

## Settings reference

Open Settings with the gear button or `Ctrl+,`. Changes preview live; **Save & Close** commits them and closing without saving discards previews.

### Basic tab

| Section | Setting | Options / default |
|---|---|---|
| Updates | Check for updates | Desktop only; **Check Now** queries the signed GitHub Releases manifest |
| Appearance | Theme | System (default), Light, Dark |
| Appearance | Font | Default, OpenDyslexic |
| Appearance | Text size | Normal (default), Large, Extra large |
| Appearance | High contrast | Off by default |
| Appearance | Install app | Shown only when the browser offers an install prompt |
| General | Default mode | Single (default), Mental |
| General | Data on this device | Desktop: This computer. Browser: Private session (default) or Remember me |
| General | Erase my learning record | Shown when a record exists; removes review history and streak |
| General | Adaptive Learning | On by default where a durable record exists; hidden in a private session |
| General | Auto-continue (Single mode) | Off by default; wrong answers still keep a 3-second floor |
| General | Shuffle by default | Off by default |
| General | Default scope | Simple Math (default), Algebra, Precalculus, Calculus, All |
| General | Show notifications | On by default |
| Mental Mode | Session type | Focus, Sprint, Timed Quiz, Competition |
| Mental Mode | Competition preset | UIL Number Sense, MATHCOUNTS Sprint, MATHCOUNTS Target, MATHCOUNTS Countdown |
| Mental Mode | Difficulty | Easy, Medium (default), Hard |
| Mental Mode | Timer (seconds) | 10 to 120, default 30 |
| Mental Mode | Questions per session | 1 to 20, default 5 |

### Advanced tab

| Section | Setting | Options / default |
|---|---|---|
| Answer Options | Auto-check delay | 100 to 5000 ms, default 800 |
| Answer Options | Decimal places (tolerance) | 0 to 10, default 2 |
| Answer Options | Sound effects | Off by default |
| Answer Options | Vibration (mobile) | Off by default |
| Multiple Choice | Number of choices | 2 to 6, default 4 |
| Performance | Performance mode | Disables eye candy effects |
| Performance | Wave background | On by default |
| Performance | Blur effects | On by default |
| Performance | Live preview (KaTeX) | On by default |
| Performance | Animations | On by default |
| Performance | FPS cap | 30, 60, 90, 120, or Screen (no cap, default) |
| Data | Reset to defaults | Restores default settings |

## Keyboard shortcuts

### In-app shortcuts

| Key | Action |
|---|---|
| `Ctrl+G` | Generate a new question |
| `Shift+Enter` in the answer box | Check the answer |
| `Ctrl+Enter` | Check the answer |
| `Ctrl+1` | Switch to Single mode |
| `Ctrl+2` | Switch to Mental mode |
| `Ctrl+,` | Open Settings |
| `Ctrl+Shift+T` | Toggle theme |
| `Ctrl+K` / `Cmd+K` | Open the command palette |
| `^` in the answer box | Insert `^{}` |
| `_` in the answer box | Insert `_{}` |
| `Escape` | Close the open modal or dropdown |
| `Tab` / `Shift+Tab` | Cycle focus inside an open modal |

### Desktop global shortcuts

The desktop build registers system-wide shortcuts, so they work while another window has focus:

| Shortcut | Action |
|---|---|
| `Ctrl+Shift+M` | Show or hide the app window |
| `Ctrl+Shift+G` | Show the window and generate a new question |

Global shortcuts are a desktop feature. A browser tab cannot claim a system-wide shortcut, so the web build relies on the in-app shortcuts above.

## Privacy and data

Where data goes is decided in one module, `src/main/services/Storage.ts`. Nothing else writes to `localStorage` or IndexedDB, and nothing else decides whether a write is durable.

| Mode | Where new data lives | Survives reload | Adaptive learning |
|---|---|---|---|
| **Desktop** | Local SQLite database on this computer | Yes | Available |
| **Remember me** (browser) | IndexedDB in this browser only | Yes | Available |
| **Private session** (browser default) | In-memory map for the tab only | No | Hidden |

Choosing a private session does not destroy an existing record. It warns that existing history is retained but is not read or updated, and keeps the erase control reachable. Erasing is not a write, so it works in every mode. If the browser cannot commit a write, the app falls back to a private session instead of claiming the record is kept.

On the desktop build the persistence selector is fixed to **This computer**, because the desktop app has one durable SQLite store.

### Export and import

The **Manage performance data** dialog (`DataManagement.ts`) supports:

- **Export Data** writes a versioned JSON learning record: review history, recorded attempts, and the skill schedule.
- **Import Data** reads such a file and applies it atomically, either as **Merge** or **Replace**. A document this build cannot read is refused before anything changes.
- **Erase** controls remove the schedule, attempts, and aggregates together in one transaction on desktop.

Export and import work in both the desktop and browser builds for durable records.

## Adaptive learning

Adaptive learning needs a record that survives until tomorrow. It is available on desktop SQLite and in browser **Remember me** mode; the toggle, recommendation button, weak-topic dialog, and confidence question are hidden in a private session, and turning on a private session disables adaptive mode immediately.

When enabled:

- **Difficulty adjustment** moves between easy, medium, and hard from recent accuracy.
- **Weak topic detection** finds low-accuracy topics with at least three attempts on desktop; the browser derives the same ordering from the review schedule.
- **Spaced repetition** schedules each topic and each named sub-skill from memory stability, difficulty, and review history.
- **Confidence calibration** records how confident you were after an answer when the question is informative. A learner who is consistently more certain than their results warrant gets the skill back sooner; a consistently underconfident learner gets more credit. The correction is bounded so a lucky streak cannot freeze a skill.
- Each scheduled item carries the reason it is being asked, for example: "Correct 60% of the time, but often more certain than the result warrants, so this comes back sooner."

## Worksheet authoring and PDF export

Open **Print Worksheet** from the toolbar to build a worksheet. Configure the options below, choose **Generate Worksheet** to preview, then export.

### Content options

| Option | Values | Notes |
|---|---|---|
| Worksheet title | Text | Default "Math Worksheet" |
| Student name, Date, Period | Text / date | Printed in the worksheet header |
| Number of questions | 5, 10, 20, 30 | Default 10 |
| Topic scope | Simple Math, Algebra, Precalculus, Calculus, All, Starred topics, Weak topics | Starred and weak scopes use your record |
| Topic | All topics in scope or one topic | Populated from the selected scope |
| Difficulty | Easy, Medium, Hard, Mixed (random) | Default Medium |
| Answer key | None, Append after questions, Separate page, Answer key only, Odd answers only, Next to each question | Default Append |
| Directions | Optional text up to 180 characters | Printed under the title |
| Form label | Optional text up to 20 characters | Combined with Form A / Form B when forms are used |
| Seed | Optional integer | Leave empty for a random seed; copy the shown seed to reproduce the worksheet later |

### Layout and content toggles

| Option | Values / default |
|---|---|
| Forms | Single form; Form A/B (scramble questions); Form A/B (new questions) |
| Graph paper page | None; 1/4 inch grid; 1/2 inch grid; 1 inch grid |
| Paper size | Letter (default), A4 |
| Orientation | Portrait (default), Landscape |
| Columns | 1, 2 (default), 3 |
| Work spacing | 0.5 to 3, default 1 |
| Margins | 0.25 to 1.5 inches, default 0.75 |
| Multiple choice | Off by default; renders options for each question |
| Question numbers | On by default |
| Show topic/difficulty metadata | On by default |
| Page numbers | Off by default |
| Worked solutions page | Off by default; appends solutions from the questions |

### Custom questions

Enter a prompt or LaTeX in **Custom question**, an **Answer**, and optionally comma-separated **Wrong choices** for multiple choice, then click **Add custom question**. Custom questions are included with the generated questions and are listed above the preview so they can be removed.

### Forms, presentation mode, and exports

- **Form A/B (scramble questions)** builds Form B from the same generated questions in a deterministic shuffled order.
- **Form A/B (new questions)** builds Form B with fresh questions from the next seed.
- **Present** opens Presentation Mode for Form A: previous and next navigation, a question counter, zoom out and zoom in, and **Reveal answer** to toggle the answer for the current question.
- **Export images** downloads one PNG per Form A question (`question-1.png`, `question-2.png`, and so on) using the browser canvas. It works in both builds.
- **Export PDF** uses the desktop Rust engine when available. With two forms it saves Form A to the chosen path and Form B beside it with the `_Form_B.pdf` suffix. In the browser, or if the Rust command fails, the app falls back to the browser print dialog with the same worksheet layout, math typesetting, answer key options, solutions page, and graph paper page.

## Updates

Desktop builds check for updates through the Tauri updater plugin against:

```text
https://github.com/richie-rich90454/RandMatQuGeA/releases/latest/download/latest.json
```

Use Settings → Updates → **Check Now**. If an update is available, the app asks before downloading and installing it. Declining or having no update closes the update resource cleanly; an installation failure is reported with the version you remain on. The manifest and its artifact signatures are produced by the release workflow, so the update check fails closed if a signature is missing or mismatched.

## Offline use

`public/sw.js` precaches the app shell, manifest, KaTeX stylesheet and script, MathJax loader and fonts, KaTeX fonts, bundled fonts, and the build's emitted hashed JS/CSS assets. Cache names are stamped with the app version and a build hash at build time. Static navigation requests are network-first with a cached `index.html` fallback; other same-origin requests are cache-first with background refresh and a runtime cache. A response is only served from or stored in cache if it is OK and its content type is safe for the requested script, stylesheet, or JSON/manifest, so a fallback HTML page cannot poison the cache. The service worker is registered only in production web builds and removed in the Tauri runtime so an older web worker cannot serve stale chunks after a desktop update.

/**
 * @file Environment detection: the one place that decides which runtime the app
 * is in.
 * @description Two features depend on a runtime the browser is not. The scheduler
 * decides from performance records that are written over Tauri IPC, and the leaderboard
 * and the updater talk to commands that do not exist in a page. Each of those has to
 * answer the same question, and the rule in the style guide is that a feature either
 * works everywhere or is hidden where it cannot, so the answer is named once here
 * rather than decided again at each call site.
 */

/**
 * Reports whether the app is running inside the Tauri desktop shell.
 *
 * @returns True when the Tauri internals are present.
 */
export function isTauri(): boolean{
    return typeof window.__TAURI_INTERNALS__!=="undefined";
}

/**
 * Reports whether the adaptive features can run in this runtime at all.
 *
 * The one thing that has to be true is that the store will still have the
 * record tomorrow. A private session keeps nothing, so a schedule that is
 * discarded when the tab closes would be deciding from data that no longer
 * exists. Where the record is kept is not the question: the desktop app writes
 * SQLite and a browser in "Remember me" mode writes IndexedDB, and both feed the
 * same derived accuracy the scheduler reads.
 *
 * @param persistence - The store the learner has chosen.
 * @returns True when adaptive learning may run.
 */
export function adaptiveAvailable(persistence: string): boolean{
    return persistence!=="zdr";
}
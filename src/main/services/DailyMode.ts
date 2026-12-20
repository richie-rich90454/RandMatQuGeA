/**
 * @file The daily challenge as a mode.
 * @description The daily set is its own mode rather than a button, because it is
 * the only mode where the order of questions is fixed in advance. Single mode asks
 * for whatever the learner selects and the schedule suggests; daily mode walks a
 * set that was decided this morning and will not change if the learner refreshes.
 *
 * Progress and streak are derived from the set itself rather than kept as separate
 * counters, so a streak cannot disagree with the answers that earned it. The set
 * for a day is stored whole, which is what makes a refresh mid-set resume where it
 * left off rather than restarting, and it is stored through the privacy module, so
 * a private session genuinely forgets the streak when the tab closes.
 *
 * The set is derived from the date and needs no record, so it is offered in every
 * runtime. The streak is a record rather than a count, and the scheduler's reason
 * describes spacing decided from one, so both are removed where adaptive learning
 * cannot run rather than shown with a number they cannot stand behind. A past
 * day's set can be practiced in memory without touching today's progress or streak.
 */
import{setHidden}from"../core/DomVisibility";
import{dom}from"../core/DomRegistry";
import{appState}from"../core/StateStore";
import{seededRng}from"../core/Rng";
import * as ui from"../Ui";
import * as generation from"../Generation";
import * as topics from"../Topics";
import {buildDaily, localDate, dailyProgress, streakAfter}from"./DailyChallenge";
import type{DailyChallenge, DailySlot}from"./DailyChallenge";

/** Where today's set and its progress are kept. */
const PROGRESS_KEY="dailyProgress";

/** The set for today, rebuilt whenever the date changes. */
let today: DailyChallenge|null=null;

/** The date of the set on screen: today unless the learner chose a past day. */
let activeDate=localDate();

/** The slots already answered, by their position in the set. */
let answered=new Set<number>();

/** The slot being asked now. */
let current=-1;

/** Whether the daily mode is active. */
let active=false;

/** What mode to return to when the learner leaves daily. */
let previousMode:"single"|"mental"="single";

/**
 * The storage module, loaded on demand. The daily set is drawn on the interaction
 * path, and keeping the storage module out of the initial chunk is what leaves
 * room for the first paint. `load` awaits it before any summary is drawn, so the
 * cached handle is present by the time `renderSummary` asks about the mode.
 */
let storageModule: typeof import("./Storage")|null=null;
async function useStorage(): Promise<typeof import("./Storage")>{
    if (!storageModule) storageModule=await import("./Storage");
    return storageModule;
}

/**
 * Builds the set for a date from every registered topic and, for today, restores
 * however much of it has already been answered. The learner's scope and review
 * history are not read: the daily set is the same set for everyone. A past date
 * starts empty and is never read from or written to storage.
 *
 * @param date - The date to build for.
 * @returns A promise resolving to the set.
 */
async function load(date: string): Promise<DailyChallenge>{
    let isToday=date===localDate();
    if (isToday&&today&&today.date===date){
        return today;
    }
    today=buildDaily(date, topics.allTopics().map(topic=>topic.id));
    current=-1;
    answered=new Set();
    if (!isToday){
        current=0;
        return today;
    }
    let storage=await useStorage();
    let stored=await storage.read<{ date: string; answered: number[] }>(PROGRESS_KEY);
    if (stored&&stored.date===date&&Array.isArray(stored.answered)){
        answered=new Set(stored.answered);
        current=maxAnswered(answered)+1;
    }
    await persist();
    return today;
}

/**
 * The highest answered slot, so a set with a gap resumes at the slot after the
 * furthest one answered rather than at the number of answers given.
 *
 * @param slots - The answered slot positions.
 * @returns The highest position, or -1 when nothing has been answered.
 */
function maxAnswered(slots: Set<number>): number{
    let highest=-1;
    for(let slot of slots){
        if (slot>highest) highest=slot;
    }
    return highest;
}

/**
 * Writes the progress for today, which is what survives a reload. A past set is
 * practiced in memory only.
 */
async function persist(): Promise<void>{
    if (activeDate!==localDate()) return;
    let storage=await useStorage();
    await storage.write(PROGRESS_KEY, {date: localDate(), answered: [...answered]});
}

/**
 * Reports whether a date has the year, month and day shape.
 *
 * @param date - The candidate date.
 * @returns True when it matches YYYY-MM-DD.
 */
function isDateShape(date: string): boolean{
    return /^\d{4}-\d{2}-\d{2}$/.test(date);
}

/**
 * Reports whether a date string names a real calendar day that is today or earlier.
 *
 * @param date - The date as year, month and day.
 * @param now - The instant to compare against. Defaults to now.
 * @returns True when the date is valid and not in the future.
 */
export function isPastOrTodayDate(date: string, now: number=Date.now()): boolean{
    if (!isDateShape(date)) return false;
    let [year, month, day]=date.split("-").map(part=>Number(part));
    let parsed=new Date(0);
    parsed.setUTCFullYear(year, month-1, day);
    if (parsed.getUTCMonth()!==month-1||parsed.getUTCDate()!==day) return false;
    return date<=localDate(now);
}

/**
 * Shows the set for a date and asks its first unanswered slot.
 *
 * @param date - The date whose set to show.
 * @returns A promise resolving once the set is on screen.
 */
async function start(date: string): Promise<void>{
    activeDate=date;
    await load(date);
    active=true;
    appState.dailyActive=true;
    appState.currentMode="single";
    syncModeButtons();
    let summary=dom.daily.dailySummary;
    setHidden(summary, false);
    renderSummary();
    await next();
}

/**
 * Switches into the daily mode, resetting the active date to today.
 *
 * @returns A promise resolving once the set is on screen.
 */
export async function enter(): Promise<void>{
    await start(localDate());
}

/**
 * Switches into the daily mode for a past date, or for today through the normal
 * daily flow. Malformed input is ignored; an invalid or future date shows a warning
 * and leaves the current mode untouched.
 *
 * @param date - The date to practice, as YYYY-MM-DD.
 * @returns A promise resolving once the set is on screen, or once the input is rejected.
 */
export async function enterDate(date: string): Promise<void>{
    if (!isDateShape(date)) return;
    if (!isPastOrTodayDate(date)){
        ui.showNotification("Choose a valid date that is today or earlier.");
        return;
    }
    if (date===localDate()){
        await enter();
        return;
    }
    await start(date);
}

/**
 * Leaves the daily mode and returns to the mode it came from. Progress is kept:
 * the answers already given are still on the day's set, so re-entering resumes
 * rather than restarting and the streak still has the day to count.
 */
export function leave(forcedMode?: "single"|"mental"): void{
    active=false;
    appState.dailyActive=false;
    let summary=dom.daily.dailySummary;
    setHidden(summary, true);
    syncModeButtons();
    appState.currentMode=forcedMode??previousMode;
}

/**
 * Reports whether the daily mode is the one in force.
 *
 * @returns True when active.
 */
export function isActive(): boolean{
    return active;
}

/**
 * Remembers which mode the learner came from, so leaving daily restores it.
 *
 * @param mode - The mode being left.
 */
export function rememberMode(mode: "single"|"mental"): void{
    if (!active) previousMode=mode;
}

/**
 * Marks the daily button pressed so the mode is legible from the toolbar.
 */
function syncModeButtons(): void{
    let single=dom.buttons.modeSingleBtn;
    let mental=dom.buttons.modeMentalBtn;
    let daily=dom.daily.modeDailyBtn;
    if (single){
        single.classList.toggle("active", !active&&appState.currentMode==="single");
        single.setAttribute("aria-pressed", String(!active&&appState.currentMode==="single"));
    }
    if (mental){
        mental.classList.toggle("active", !active&&appState.currentMode==="mental");
        mental.setAttribute("aria-pressed", String(!active&&appState.currentMode==="mental"));
    }
    if (daily){
        daily.classList.toggle("active", active);
        daily.setAttribute("aria-pressed", String(active));
    }
}

/**
 * Shows how much of the day is done and, where something is kept, what the streak
 * is.
 */
function renderSummary(): void{
    /* v8 ignore next: the only callers run after load(), which sets today */
    if (!today) return;
    let progress=dailyProgress(today, answered.size);
    let track=dom.daily.dailyProgress;
    let fill=dom.daily.dailyProgressFill;
    let text=dom.daily.dailySummaryText;
    if (track) track.setAttribute("aria-valuenow", String(Math.round(progress*100)));
    if (fill) fill.style.width=Math.round(progress*100)+"%";
    let done=answered.size+" of "+today.slots.length+" done";
    if (activeDate!==localDate()){
        setHidden(dom.daily.dailyStreak, true);
        if (text) text.textContent="Practice "+activeDate+" · "+done+" · does not count toward today's streak";
        return;
    }
    // A streak is a record and not a count. The completed days behind it are read
    // from memory, so without somewhere to keep them the badge could only ever
    // report today's own answer and would reset on every reload — a streak the app
    // cannot stand behind. The set itself is derived from the date, so it works
    // everywhere and only the streak is removed.
    /* v8 ignore next: storageModule is set by the load() that every render path awaits */
    if (!(storageModule?.isPersistenceUsable()??false)){
        setHidden(dom.daily.dailyStreak, true);
        if (text) text.textContent=done;
        return;
    }
    if (text){
        let state=streakAfter(today, answered.size, completedDays());
        text.textContent=done+(state.streak>1?" · "+state.streak+" day streak":"");
    }
    let streak=dom.daily.dailyStreak;
    let count=dom.daily.dailyStreakCount;
    setHidden(streak, false);
    if (count){
        let state=streakAfter(today, answered.size, completedDays());
        count.textContent=String(state.streak);
    }
}

/**
 * The days already completed, read from storage. A private session has none,
 * which is the correct outcome rather than a defect.
 *
 * @returns The completed days as date strings.
 */
function completedDays(): string[]{
    let days=completedCache;
    return days;
}

/** The completed days for the current tab, kept in memory to avoid a read per render. */
let completedCache:string[]=[];

/**
 * Records a completed day once the last slot has been answered.
 */
async function markCompleted(): Promise<void>{
    /* v8 ignore next: called only from next(), which has already checked today */
    if (!today) return;
    let date=today.date;
    if (completedCache.indexOf(date)<0){
        completedCache=[...completedCache, date];
    }
    let storage=await useStorage();
    await storage.write("dailyCompleted", completedCache);
}

/**
 * Loads the completed days into memory.
 *
 * @returns A promise resolving once they are loaded.
 */
export async function loadCompleted(): Promise<void>{
    let storage=await useStorage();
    let stored=await storage.read<string[]>("dailyCompleted");
    completedCache=Array.isArray(stored)?stored:[];
}

/**
 * Finds the next slot that has not been answered. A slot answered in an earlier
 * visit is skipped, and a gap in the answered positions is filled rather than
 * treated as the end of the set.
 *
 * @param from - The position to start looking from.
 * @returns The slot to ask, or one past the end when every slot is answered.
 */
function nextUnanswered(from: number): number{
    /* v8 ignore next: called only from next(), which has already checked today */
    if (!today) return 0;
    let index=Math.max(0,from);
    while(index<today.slots.length&&answered.has(index)) index++;
    if (index<today.slots.length) return index;
    if (answered.size>=today.slots.length) return index;
    index=0;
    while(index<today.slots.length&&answered.has(index)) index++;
    return index;
}

/**
 * Asks for the next slot in today's set, or says plainly that the day is finished.
 */
export async function next(): Promise<void>{
    if (!today||today.slots.length===0){
        ui.showNotification("Today's set has no questions.");
        return;
    }
    current=nextUnanswered(current<0?0:current);
    if (current>=today.slots.length){
        if (activeDate!==localDate()){
            renderSummary();
            ui.showNotification("Practice set for "+activeDate+" is complete.");
            return;
        }
        // nextUnanswered returns a position past the end only when every slot has
        // an answer, so this is the moment the day is complete.
        await markCompleted();
        renderSummary();
        ui.showNotification("Today's set is complete.");
        return;
    }
    let slot:DailySlot=today.slots[current];
    appState.currentDifficulty=slot.difficulty;
    topics.selectTopic(slot.topicId,false);
    ui.showNotification("Question "+(current+1)+" of "+today.slots.length+" · "+slot.difficulty);
    // The slot's own seed is what makes the question inside it the same one for
    // every learner, on every device, for the whole day.
    await generation.generateQuestion(slot.topicId, seededRng(slot.seed));
}

/**
 * Records that the slot now on screen has been answered, and moves the set along.
 *
 * @returns A promise resolving once the next slot is asked.
 */
export async function completeCurrent(): Promise<void>{
    if (!active||current<0||!today) return;
    answered.add(current);
    current++;
    await persist();
    renderSummary();
    await next();
}

/**
 * Reports how far through the day the learner is, for the progress bar.
 *
 * @returns The proportion complete, or zero when there is no set.
 */
export function progress(): number{
    return today?dailyProgress(today, answered.size):0;
}
export function resetDailyCache(): void{
    today=null;
    answered=new Set();
    current=-1;
    completedCache=[];
}

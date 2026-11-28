/**
 * @file The daily challenge: the same ten questions for everyone, on the same day.
 * @description A spaced repetition queue is good at closing a specific gap and bad
 * at giving a learner a reason to come back tomorrow, because what it asks for
 * changes depending on what happened in the last session. The daily set is the
 * opposite: the same questions for every learner, derived only from the date, so
 * two people can compare, a learner can share a link, and a streak has something
 * to be a streak about.
 *
 * The two are separate rather than layered. The daily set is drawn from every
 * topic, whatever the learner's scope and review history say, because a set that
 * changed with the learner would no longer be comparable. The adaptive queue
 * continues to choose what to practice outside the daily mode.
 *
 * Determinism is the whole contract. The same day must produce the same set on
 * every device and in every build, so the seed comes from the date alone, the
 * order is derived by sorting before drawing, never by iterating a map, and each
 * slot's question is seeded from the date and the slot's position.
 */

import{seededRng,shuffle}from"../core/Rng";

/** How many questions a day's set holds. */
export const DAILY_SIZE=10;

/** The largest year the date seed accepts, so a malformed date cannot run the hash off. */
const MAX_YEAR=9999;

/** The fixed mix every day's ten questions follow: three easy, four medium, three hard. */
const DIFFICULTY_MIX: Array<"easy"|"medium"|"hard">=["easy","easy","easy","medium","medium","medium","medium","hard","hard","hard"];

/** One question in a day's set. */
export interface DailySlot{
    /** The topic to ask. */
    topicId: string;
    /** The difficulty the slot is fixed to. */
    difficulty: "easy"|"medium"|"hard";
    /** The seed this slot's question is generated from. */
    seed: number;
}

/** A day's set. */
export interface DailyChallenge{
    /** The date the set belongs to, as year, month and day. */
    date: string;
    /** The slots, in the order they should be asked. */
    slots: DailySlot[];
    /** The seed the set was derived from, so the set can be reproduced. */
    seed: number;
}

/**
 * Reports the local calendar day as year, month and day, which is what a person
 * means by "today". UTC would put the set's boundary at the wrong hour for
 * almost everyone, and a set that changes at four in the afternoon is not a daily
 * set.
 *
 * @param at - The instant to take the day from. Defaults to now.
 * @returns The date as year, month and day.
 */
export function localDate(at: number=Date.now()): string{
    let date=new Date(at);
    return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}`;
}

/** Pads a number to two digits so the date is a fixed width and sorts as text. */
function pad(value: number): string{
    return value<10?"0"+value:String(value);
}

/**
 * Derives the 32-bit seed for a date. The same day always produces the same seed,
 * on any device, in any build, which is what makes the set reproducible.
 *
 * @param date - The date as year, month and day.
 * @returns A 32-bit seed.
 */
export function seedForDate(date: string): number{
    let [year, month, day]=date.split("-").map(part=>Number(part));
    if (!Number.isFinite(year)||!Number.isFinite(month)||!Number.isFinite(day)){
        // A malformed date must still produce a set rather than a crash, and
        // producing the same set for a malformed date is better than producing a
        // different one every time it is read.
        return 1;
    }
    if (year<0||year>MAX_YEAR){
        return 1;
    }
    // The year is folded into the hash so that the same month and day in different
    // years do not collide, which a day-of-year seed would.
    let seed=(year*10000+month*100+day)>>>0;
    seed^=seed>>>16;
    seed=Math.imul(seed,2246822507)>>>0;
    seed^=seed>>>13;
    seed=Math.imul(seed,3266489909)>>>0;
    seed^=seed>>>16;
    return seed>>>0;
}

/**
 * Builds the day's set. Every learner gets the same ten questions in the same
 * order on the same day, so the set is drawn from every topic rather than from
 * the learner's scope or review history: those determine what the adaptive queue
 * asks, and the daily set exists precisely to not be that. The difficulty mix is
 * fixed and the question inside each slot is seeded from the date and the slot,
 * so a refresh, another device or another build reproduces it exactly.
 *
 * @param date - The date to build for.
 * @param topicIds - Every registered topic id. Order does not matter; the set is
 *   sorted before it is drawn, so a different iteration order cannot change it.
 * @param size - How many slots the set holds. Defaults to ten.
 * @returns The day's challenge.
 */
export function buildDaily(date: string, topicIds: string[], size: number=DAILY_SIZE): DailyChallenge{
    let seed=seedForDate(date);
    let rng=seededRng(seed);
    let unique=[...new Set(topicIds)].sort();
    let order=shuffle(rng, unique);
    let count=Math.min(Math.max(0,size), order.length);
    let slots: DailySlot[]=[];
    for(let index=0;index<count;index++){
        slots.push({
            topicId: order[index],
            difficulty: DIFFICULTY_MIX[index%DIFFICULTY_MIX.length],
            seed: seedForSlot(seed, index)
        });
    }
    return {date, slots, seed};
}

/**
 * Derives a slot's seed from the day's seed and the slot's position, so each
 * question is reproducible on its own rather than depending on how many random
 * draws every earlier question happened to make.
 *
 * @param seed - The day's seed.
 * @param index - The slot's position in the set.
 * @returns A 32-bit seed for that slot.
 */
export function seedForSlot(seed: number, index: number): number{
    let mixed=(seed^Math.imul(index+1, 0x9E3779B1))>>>0;
    mixed^=mixed>>>16;
    mixed=Math.imul(mixed, 2246822507)>>>0;
    mixed^=mixed>>>13;
    mixed=Math.imul(mixed, 3266489909)>>>0;
    mixed^=mixed>>>16;
    return mixed>>>0;
}

/**
 * Reports how much of a day's set the learner has finished, so the interface can
 * show progress and a streak without keeping a separate counter.
 *
 * @param challenge - The day's set.
 * @param answered - How many slots have been answered.
 * @returns The proportion complete, between zero and one.
 */
export function dailyProgress(challenge: DailyChallenge, answered: number): number{
    if (challenge.slots.length===0) return 1;
    return Math.max(0, Math.min(1, answered/challenge.slots.length));
}

/**
 * Reports whether finishing the day's set continues a streak. A streak is counted
 * in days the learner completed, so the caller decides which days already count.
 *
 * @param challenge - The day's set.
 * @param answered - How many slots have been answered.
 * @param completedDays - The days already completed, as date strings.
 * @param at - The instant to take the day from. Defaults to now.
 * @returns The new streak length, and whether the day was completed today.
 */
export function streakAfter(challenge: DailyChallenge, answered: number, completedDays: string[], at: number=Date.now()): { streak: number; completedToday: boolean }{
    let today=localDate(at);
    let complete=answered>=challenge.slots.length&&challenge.slots.length>0;
    let days=new Set(completedDays);
    if (complete) days.add(today);
    else days.delete(today);
    // Counting back from today makes the streak a run of consecutive days rather
    // than a total, which is what a streak means to the person keeping it.
    let streak=0;
    let cursor=new Date(`${today}T00:00:00`);
    while(days.has(localDate(cursor.getTime()))){
        streak++;
        cursor.setDate(cursor.getDate()-1);
    }
    return {streak, completedToday: complete};
}

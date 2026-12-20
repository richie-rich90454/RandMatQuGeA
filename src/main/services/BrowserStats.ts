/**
 * @file The browser's view of the learning record, reduced to the numbers the
 * adaptive features ask for.
 * @description The desktop database keeps attempts and per-topic aggregates in
 * SQLite, so its recommendation queries run in Rust. A browser has no such
 * commands: its record is the skill schedule the review store keeps in
 * IndexedDB (or memory for a private session). This module derives the same
 * questions from that schedule, so the adaptive surfaces behave the same in
 * both builds without a second performance store.
 *
 * The thresholds mirror `recommend_next_difficulty` in the Rust backend: below
 * 50% is easy, below 80% is medium, otherwise hard. A change here that is not
 * made there is a web build that quietly teaches a different rule.
 */
import type{SkillState}from"./Scheduler";
/** One topic's record, summed across its topic-level and sub-skill entries. */
export interface TopicAccuracy{
    topicId: string;
    attempts: number;
    correct: number;
    accuracy: number;
}
/**
 * Sums the skill schedule into one row per topic.
 *
 * A sub-skill key is `topic/subSkill`, so both shapes land on the same topic.
 * Rows that have never been reviewed are left out rather than shown at 0%,
 * because no attempts is not a wrong answer.
 *
 * @param entries - The recorded skills, keyed by topic or topic/sub-skill.
 * @returns One row per reviewed topic, in no particular order.
 */
export function topicAccuracies(entries: Array<{key: string, state: SkillState}>): TopicAccuracy[]{
    let byTopic=new Map<string, {attempts: number, correct: number}>();
    for(let entry of entries){
        let topicId=entry.key.split("/")[0];
        let row=byTopic.get(topicId)??{attempts:0, correct:0};
        row.attempts+=entry.state.reviews;
        row.correct+=entry.state.correctReviews;
        byTopic.set(topicId, row);
    }
    let rows: TopicAccuracy[]=[];
    for(let [topicId, row] of byTopic){
        if(row.attempts<=0) continue;
        rows.push({topicId, attempts:row.attempts, correct:row.correct, accuracy:row.correct/row.attempts});
    }
    return rows;
}
/**
 * Chooses the next difficulty from a topic's accuracy.
 *
 * @param accuracy - Correct answers over attempts, or NaN when there are none.
 * @returns The difficulty to ask for.
 */
export function recommendDifficulty(accuracy: number): "easy"|"medium"|"hard"{
    if(!Number.isFinite(accuracy)) return "medium";
    if(accuracy<0.5) return "easy";
    if(accuracy<0.8) return "medium";
    return "hard";
}
/**
 * Orders the rows from weakest to strongest, breaking ties by the topic with
 * more evidence and then by id, so the order is the same on every run.
 *
 * @param rows - The topic rows to order.
 * @returns A new array in weakest-first order.
 */
export function byWeakness(rows: TopicAccuracy[]): TopicAccuracy[]{
    return rows.slice().sort((a, b)=>{
        if(a.accuracy!==b.accuracy) return a.accuracy-b.accuracy;
        if(a.attempts!==b.attempts) return b.attempts-a.attempts;
        return a.topicId<b.topicId?-1:a.topicId>b.topicId?1:0;
    });
}
/**
 * Reports the weakest topic, if any reviewed topic exists.
 *
 * @param rows - The topic rows to search.
 * @returns The weakest topic id, or null when nothing has been reviewed.
 */
export function weakestTopic(rows: TopicAccuracy[]): string|null{
    let ordered=byWeakness(rows);
    return ordered.length>0?ordered[0].topicId:null;
}

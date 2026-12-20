/**
 * @file The progress dashboard modal and its session-only counters.
 * @description The dashboard summarizes what the learner has practiced. When a
 * record is kept, the rows come from the backend; in a private session there is
 * no stored record to honestly show, so the in-memory counters collected during
 * the current tab are shown and labeled as session only.
 */
import{dom}from"./core/DomRegistry";
import{setHidden}from"./core/DomVisibility";
import{getPerformanceStats,getWeakTopics}from"./services/Backend";
import type{PerformanceStat,WeakTopic}from"./services/Backend";
import{topicName}from"./Topics";
import{effectivePersistence}from"./Settings";
interface SessionCounter{
    attempts: number;
    correct: number;
}
interface TopicRow{
    topicId: string;
    attempts: number;
    correct: number;
    accuracy: number;
}
let sessionCounters: Map<string,SessionCounter>=new Map();
let initialized=false;
/**
 * Formats an accuracy ratio as a whole-number percentage.
 *
 * @param accuracy - Correct answers over attempts, between 0 and 1.
 * @returns The percentage with a trailing percent sign.
 */
function formatPercent(accuracy: number): string{
    return Math.round(accuracy*100)+"%";
}
/**
 * Builds one summary stat span.
 *
 * @param text - The text the stat displays.
 * @returns The span element.
 */
function makeStat(text: string): HTMLElement{
    let stat=document.createElement("span");
    stat.className="dashboard-stat";
    stat.textContent=text;
    return stat;
}
/**
 * Aggregates the stored performance rows into one row per topic.
 *
 * @param stats - The rows returned by the backend.
 * @returns One row per practiced topic, skipping topics with no attempts.
 */
function buildStoredRows(stats: PerformanceStat[]): TopicRow[]{
    let byTopic: Map<string,{attempts: number, correct: number}>=new Map();
    for(let stat of stats){
        let entry=byTopic.get(stat.topic_id);
        if(!entry){
            entry={attempts:0,correct:0};
            byTopic.set(stat.topic_id,entry);
        }
        entry.attempts+=stat.attempts;
        entry.correct+=Math.round(stat.accuracy*stat.attempts);
    }
    let rows: TopicRow[]=[];
    for(let [topicId, entry] of byTopic){
        if(entry.attempts<=0) continue;
        rows.push({topicId:topicId,attempts:entry.attempts,correct:entry.correct,accuracy:entry.correct/entry.attempts});
    }
    return rows;
}
/**
 * Turns the in-memory session counters into topic rows.
 *
 * @returns One row per topic practiced in this session.
 */
function buildSessionRows(): TopicRow[]{
    let rows: TopicRow[]=[];
    for(let [topicId, entry] of sessionCounters){
        rows.push({topicId:topicId,attempts:entry.attempts,correct:entry.correct,accuracy:entry.correct/entry.attempts});
    }
    return rows;
}
/**
 * Replaces the dashboard body with a message for a failed backend read.
 */
function renderError(): void{
    let summary=dom.getElement<HTMLElement>("dashboard-summary");
    let weak=dom.getElement<HTMLElement>("dashboard-weak");
    let table=dom.getElement<HTMLElement>("dashboard-table");
    let message=document.createElement("p");
    message.className="dashboard-error";
    message.textContent="Could not load progress data.";
    if(summary) summary.replaceChildren(message);
    if(weak) weak.replaceChildren();
    if(table) table.replaceChildren();
}
/**
 * Renders the summary, weak topics and topic table from the given rows.
 *
 * @param rows - The topic rows to show.
 * @param weakTopics - The weak topics returned by the backend.
 * @param sessionOnly - Whether the rows are the session-only counters.
 */
function renderDashboard(rows: TopicRow[],weakTopics: WeakTopic[],sessionOnly: boolean): void{
    let summary=dom.getElement<HTMLElement>("dashboard-summary");
    let weak=dom.getElement<HTMLElement>("dashboard-weak");
    let table=dom.getElement<HTMLElement>("dashboard-table");
    let totalAttempts=0;
    let totalCorrect=0;
    for(let row of rows){
        totalAttempts+=row.attempts;
        totalCorrect+=row.correct;
    }
    let overallAccuracy=totalAttempts>0?totalCorrect/totalAttempts:0;
    let summaryChildren: HTMLElement[]=[
        makeStat("Answered: "+totalAttempts),
        makeStat("Accuracy: "+formatPercent(overallAccuracy)),
        makeStat("Topics practiced: "+rows.length)
    ];
    if(sessionOnly) summaryChildren.push(makeStat("Session only"));
    let weakLine=document.createElement("p");
    weakLine.className="dashboard-weak-line";
    if(weakTopics.length===0){
        weakLine.textContent="No weak topics yet.";
    }
    else{
        weakLine.textContent="Weak topics: "+weakTopics.map(topic=>topicName(topic.topic_id)).join(", ");
    }
    let tableChildren: HTMLElement[]=[];
    if(rows.length===0){
        let empty=document.createElement("div");
        empty.className="empty-state";
        let message=document.createElement("p");
        message.textContent="No practice recorded yet.";
        empty.appendChild(message);
        tableChildren.push(empty);
    }
    else{
        rows.sort((a,b)=>a.accuracy-b.accuracy);
        for(let row of rows){
            let rowEl=document.createElement("div");
            rowEl.className="dashboard-row";
            let name=document.createElement("span");
            name.className="dashboard-topic";
            name.textContent=topicName(row.topicId);
            let attempts=document.createElement("span");
            attempts.className="dashboard-attempts";
            attempts.textContent="Attempts: "+row.attempts;
            let accuracy=document.createElement("span");
            accuracy.className="dashboard-accuracy";
            accuracy.textContent="Accuracy: "+formatPercent(row.accuracy);
            rowEl.appendChild(name);
            rowEl.appendChild(attempts);
            rowEl.appendChild(accuracy);
            tableChildren.push(rowEl);
        }
    }
    if(summary) summary.replaceChildren(...summaryChildren);
    if(weak) weak.replaceChildren(weakLine);
    if(table) table.replaceChildren(...tableChildren);
}
/**
 * Records one answer in the in-memory session counters that a private session
 * shows instead of stored rows.
 *
 * @param topicId - The topic practiced.
 * @param correct - Whether the answer was right.
 */
export function resetDashboardCache(): void{
    sessionCounters=new Map();
}
export function recordSessionAttempt(topicId: string, correct: boolean): void{
    let entry=sessionCounters.get(topicId);
    if(!entry){
        entry={attempts:0,correct:0};
        sessionCounters.set(topicId,entry);
    }
    entry.attempts+=1;
    if(correct) entry.correct+=1;
}
/**
 * Shows the dashboard modal and refreshes its data.
 *
 * @returns A promise resolving once the refresh has finished.
 */
export async function openDashboard(): Promise<void>{
    let modal=dom.getElement<HTMLElement>("dashboard-modal");
    if(modal){
        modal.classList.add("show");
        setHidden(modal,false);
    }
    await refreshDashboard();
}
/**
 * Hides the dashboard modal.
 */
export function closeDashboard(): void{
    let modal=dom.getElement<HTMLElement>("dashboard-modal");
    if(!modal) return;
    modal.classList.remove("show");
    setHidden(modal,true);
}
/**
 * Loads the performance record and weak topics and renders them. Backend
 * failures are logged and shown as a message rather than thrown.
 *
 * @returns A promise resolving once the dashboard has been rendered.
 */
export async function refreshDashboard(): Promise<void>{
    try{
        let [stats, weakTopics]=await Promise.all([getPerformanceStats(null,null),getWeakTopics(3)]);
        let sessionOnly=effectivePersistence()==="zdr";
        let rows=sessionOnly?buildSessionRows():buildStoredRows(stats);
        renderDashboard(rows,weakTopics,sessionOnly);
    }
    catch(err:unknown){
        console.warn("Failed to refresh dashboard:",err);
        renderError();
    }
}
/**
 * Wires the dashboard controls once. A second call is a no-op.
 */
export function initDashboard(): void{
    if(initialized) return;
    initialized=true;
    let openBtn=dom.getElement<HTMLElement>("dashboard-btn");
    if(openBtn) openBtn.addEventListener("click",openDashboard);
    let closeBtn=dom.getElement<HTMLElement>("dashboard-close");
    if(closeBtn) closeBtn.addEventListener("click",closeDashboard);
    let refreshBtn=dom.getElement<HTMLElement>("dashboard-refresh");
    if(refreshBtn) refreshBtn.addEventListener("click",refreshDashboard);
}

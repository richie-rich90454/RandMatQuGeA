/**
 * @file The mistakes notebook: wrong answers the learner can retry later.
 * @description Entries are kept newest first in memory and saved through the
 * storage module, whose persistence mode decides whether a write outlives the
 * tab. The memory copy is the source of truth for the session, so a private
 * session still shows what was recorded while its writes are dropped. Every
 * stored value is rendered with `textContent`, never as markup.
 */
import{dom}from"../core/DomRegistry";
import{setHidden}from"../core/DomVisibility";
/** The storage key the notebook is saved under. */
const STORAGE_KEY="mistakes";
/** The most recent mistakes kept; older ones fall off the end. */
const MAX_ENTRIES=50;
/** One wrong answer stored in the notebook. */
export interface MistakeEntry{
    topicId: string;
    subskill?: string;
    latex: string;
    correct: string;
    chosen?: string;
}
/** The notebook in memory, newest first, so the current session survives a dropped write. */
let entries: MistakeEntry[]=[];
/** Whether the stored notebook has been loaded into memory. */
let loaded=false;
/** Whether the controls have been wired. */
let initialized=false;
/**
 * Loads the stored notebook once into memory. A failed read is reported and
 * leaves the in-memory copy in place.
 *
 * @returns A promise resolving once the attempt has finished.
 */
async function loadMistakes(): Promise<void>{
    if(loaded) return;
    loaded=true;
    try{
        let storage=await import("./Storage");
        let stored=await storage.read<MistakeEntry[]>(STORAGE_KEY);
        if(Array.isArray(stored)) entries=stored.slice(0,MAX_ENTRIES);
    }
    catch(err){
        console.warn("Could not load the mistakes notebook:",err);
    }
}
/**
 * Writes the current in-memory notebook through the storage module. A refused
 * write is reported and does not hide the entries the learner can still see.
 *
 * @returns A promise resolving once the attempt has finished.
 */
async function saveEntries(): Promise<void>{
    try{
        let storage=await import("./Storage");
        await storage.write(STORAGE_KEY,entries.slice());
    }
    catch(err){
        console.warn("Could not save the mistakes notebook:",err);
    }
}
/**
 * Reports how many mistakes the notebook currently holds.
 *
 * @returns The number of entries in memory.
 */
export function mistakeCount(): number{
    return entries.length;
}
/**
 * Lists the notebook entries, newest first.
 *
 * @returns A copy of the entries, so callers cannot mutate the cache.
 */
export function listMistakes(): MistakeEntry[]{
    return entries.slice();
}
export function resetMistakesCache(): void{
    entries=[];
    loaded=false;
}
/**
 * Records a missed question, ignoring entries without a topic, latex or correct
 * answer and skipping a repeat of the most recent latex. The notebook keeps the
 * 50 newest entries.
 *
 * @param entry - The missed question to record.
 * @returns A promise resolving once the entry has been recorded and saved.
 */
export async function recordMistake(entry: MistakeEntry): Promise<void>{
    if(!entry||!entry.topicId||!entry.latex||!entry.correct) return;
    await loadMistakes();
    if(entries.length>0&&entries[0].latex===entry.latex) return;
    entries.unshift({...entry});
    if(entries.length>MAX_ENTRIES) entries.length=MAX_ENTRIES;
    await saveEntries();
}
/**
 * Opens the mistakes modal and refreshes its list.
 */
function openMistakesModal(): void{
    let modal=dom.getElement<HTMLElement>("mistakes-modal");
    if(modal){
        modal.classList.add("show");
        setHidden(modal,false);
    }
    void refreshMistakes();
}
/**
 * Closes the mistakes modal.
 */
function closeMistakesModal(): void{
    let modal=dom.getElement<HTMLElement>("mistakes-modal");
    if(modal){
        modal.classList.remove("show");
        setHidden(modal,true);
    }
}
/**
 * Clears the in-memory notebook and saves the empty list through storage.
 *
 * @returns A promise resolving once the notebook is cleared and refreshed.
 */
async function clearMistakes(): Promise<void>{
    entries=[];
    loaded=true;
    await saveEntries();
    await refreshMistakes();
}
/**
 * Prepares a missed question for another attempt: closes the modal, selects
 * the topic, switches to Single mode when the events module offers it, and
 * generates the question.
 *
 * @param entry - The notebook entry to retry.
 * @returns A promise resolving once the retry has been requested or reported.
 */
async function retryMistake(entry: MistakeEntry): Promise<void>{
    try{
        closeMistakesModal();
        let topics=await import("../Topics");
        topics.selectTopic(entry.topicId);
        let events=await import("../Events");
        if(typeof events.switchToSingle==="function") events.switchToSingle();
        let generation=await import("../Generation");
        await generation.generateQuestion(entry.topicId);
    }
    catch(err){
        console.warn("Could not retry the missed question:",err);
    }
}
/**
 * Renders the notebook into the mistakes list, showing an empty state when
 * there are no entries. Every row carries the topic name, the human-readable
 * sub-skill, the question, the correct and chosen answers, and a Retry button.
 *
 * @returns A promise resolving once the list has been rendered.
 */
export async function refreshMistakes(): Promise<void>{
    try{
        await loadMistakes();
        let list=dom.getElement<HTMLElement>("mistakes-list");
        if(!list) return;
        let topics=await import("../Topics");
        list.replaceChildren();
        if(entries.length===0){
            let empty=document.createElement("p");
            empty.className="empty-state";
            empty.textContent="No mistakes recorded yet.";
            list.appendChild(empty);
            return;
        }
        for(let entry of entries){
            let row=document.createElement("div");
            row.className="mistake-item";
            let info=document.createElement("div");
            info.className="mistake-info";
            let title=document.createElement("strong");
            title.className="mistake-topic";
            title.textContent=topics.topicName(entry.topicId);
            info.appendChild(title);
            if(entry.subskill){
                let subskill=document.createElement("span");
                subskill.className="mistake-subskill";
                subskill.textContent=entry.subskill.replace(/_/g," ");
                info.appendChild(subskill);
            }
            let question=document.createElement("div");
            question.className="mistake-question";
            question.textContent=entry.latex;
            info.appendChild(question);
            let correct=document.createElement("div");
            correct.className="mistake-correct";
            correct.textContent="Correct answer: "+entry.correct;
            info.appendChild(correct);
            if(entry.chosen){
                let chosen=document.createElement("div");
                chosen.className="mistake-chosen";
                chosen.textContent="Chosen answer: "+entry.chosen;
                info.appendChild(chosen);
            }
            let retry=document.createElement("button");
            retry.type="button";
            retry.className="secondary-button mistake-retry";
            retry.textContent="Retry";
            retry.addEventListener("click",()=>{ void retryMistake(entry); });
            row.append(info,retry);
            list.appendChild(row);
        }
    }
    catch(err){
        console.warn("Could not refresh the mistakes notebook:",err);
    }
}
/**
 * Wires the notebook's open, close and clear controls. Calling it more than once
 * does not add a second set of listeners.
 */
export function initMistakes(): void{
    if(initialized) return;
    initialized=true;
    let openBtn=dom.getElement<HTMLButtonElement>("mistakes-btn");
    if(openBtn) openBtn.addEventListener("click",openMistakesModal);
    let closeBtn=dom.getElement<HTMLButtonElement>("mistakes-close");
    if(closeBtn) closeBtn.addEventListener("click",closeMistakesModal);
    let clearBtn=dom.getElement<HTMLButtonElement>("mistakes-clear");
    if(clearBtn){
        clearBtn.addEventListener("click",()=>{
            void clearMistakes();
        });
    }
}

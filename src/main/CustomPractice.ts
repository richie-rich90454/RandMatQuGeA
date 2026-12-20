/**
 * @file Named custom practice sets built from chosen topics.
 * @description Stores saved sets through the Storage service, renders the topic
 * picker and saved list in the custom sets dialog, and starts single practice
 * over the selected topics.
 */
import{dom}from"./core/DomRegistry";
import{appState}from"./core/StateStore";
export interface CustomSet{
    name: string;
    topics: string[];
}
let customSetsKey="customSets";
let maxPickerTopics=40;
let sets: CustomSet[]=[];
let setsLoaded=false;
let initialized=false;
let selectedTopics: Set<string>=new Set();
export function resetCustomPracticeCache(): void{
    sets=[];
    setsLoaded=false;
    selectedTopics=new Set();
}
/**
 * Reads stored sets while ignoring malformed data, keeping only entries with a
 * usable name and a topics array of non-empty strings.
 *
 * @param raw - The value read from storage.
 * @returns The valid saved sets.
 */
function parseSets(raw: unknown): CustomSet[]{
    if(!Array.isArray(raw)) return [];
    let result: CustomSet[]=[];
    for(let entry of raw){
        if(!entry||typeof entry!=="object") continue;
        let record=entry as {name?: unknown,topics?: unknown};
        if(typeof record.name!=="string") continue;
        let name=record.name.trim();
        if(name.length===0) continue;
        if(!Array.isArray(record.topics)) continue;
        let topics: string[]=[];
        for(let topic of record.topics){
            if(typeof topic!=="string") continue;
            let id=topic.trim();
            if(id.length===0) continue;
            topics.push(id);
        }
        result.push({name:name,topics:topics});
    }
    return result;
}
/**
 * Copies the in-memory sets so callers cannot mutate module state.
 *
 * @returns A copy of the saved sets.
 */
function cloneSets(): CustomSet[]{
    return sets.map(set=>({name:set.name,topics:set.topics.slice()}));
}
/**
 * Validates topic ids against the registered topics and drops duplicates.
 *
 * @param topics - The candidate topic ids.
 * @param known - The registered topic ids.
 * @returns The cleaned topic ids, or null when the input is invalid or empty.
 */
function validateTopics(topics: unknown,known: Set<string>): string[]|null{
    if(!Array.isArray(topics)||topics.length===0) return null;
    let clean: string[]=[];
    let seen: Set<string>=new Set();
    for(let topic of topics){
        if(typeof topic!=="string") return null;
        let id=topic.trim();
        if(id===""||!known.has(id)) return null;
        if(!seen.has(id)){
            seen.add(id);
            clean.push(id);
        }
    }
    return clean;
}
/**
 * Writes a status message when the status element exists.
 *
 * @param message - The text to show.
 */
function setStatus(message: string): void{
    let status=dom.getElement<HTMLElement>("custom-sets-status");
    if(status) status.textContent=message;
}
/**
 * Hides the custom sets dialog.
 */
function closeModal(): void{
    let modal=dom.getElement<HTMLElement>("custom-sets-modal");
    if(!modal) return;
    modal.classList.remove("show");
    modal.classList.add("hidden");
}
/**
 * Attaches an event listener when the element exists.
 *
 * @param id - The element id.
 * @param eventName - The event to listen for.
 * @param handler - The listener to attach.
 */
function bindElement(id: string,eventName: string,handler: EventListener): void{
    let element=dom.getElement<HTMLElement>(id);
    if(!element) return;
    element.addEventListener(eventName,handler);
}
/**
 * Loads the saved sets from storage lazily, tolerating malformed data.
 *
 * @returns A promise resolving to the valid saved sets.
 */
export async function loadSets(): Promise<CustomSet[]>{
    try{
        let storage=await import("./services/Storage");
        sets=parseSets(await storage.read<unknown>(customSetsKey));
    }
    catch(err){
        console.error("customSets: failed to load saved sets:",err);
        sets=[];
        setStatus("Could not load saved sets.");
    }
    setsLoaded=true;
    return cloneSets();
}
/**
 * Saves a named set of topics, replacing any existing set with the same name.
 *
 * @param name - The display name of the set.
 * @param topics - The topic ids the set contains.
 * @returns A promise resolving to true when the set was saved.
 */
export async function saveSet(name: string,topics: string[]): Promise<boolean>{
    let trimmedName=name.trim();
    if(trimmedName===""){
        setStatus("Enter a name for the set.");
        return false;
    }
    try{
        let topicsModule=await import("./Topics");
        let known: Set<string>=new Set(topicsModule.allTopics().map(topic=>topic.id));
        let cleanTopics=validateTopics(topics,known);
        if(!cleanTopics){
            setStatus("Select at least one valid topic.");
            return false;
        }
        let storage=await import("./services/Storage");
        if(!setsLoaded){
            sets=parseSets(await storage.read<unknown>(customSetsKey));
            setsLoaded=true;
        }
        let next: CustomSet[]=sets.filter(set=>set.name!==trimmedName);
        next.push({name:trimmedName,topics:cleanTopics});
        await storage.write(customSetsKey,next);
        sets=next;
    }
    catch(err){
        console.error("customSets: failed to save set:",err);
        setStatus("Could not save the set.");
        return false;
    }
    setStatus("Saved \""+trimmedName+"\".");
    return true;
}
/**
 * Deletes a saved set by name and persists the remaining sets.
 *
 * @param name - The display name of the set to delete.
 * @returns A promise resolving once the delete has been attempted.
 */
export async function deleteSet(name: string): Promise<void>{
    let trimmedName=name.trim();
    try{
        let storage=await import("./services/Storage");
        if(!setsLoaded){
            sets=parseSets(await storage.read<unknown>(customSetsKey));
            setsLoaded=true;
        }
        let next: CustomSet[]=sets.filter(set=>set.name!==trimmedName);
        await storage.write(customSetsKey,next);
        sets=next;
    }
    catch(err){
        console.error("customSets: failed to delete set:",err);
        setStatus("Could not delete the set.");
        return;
    }
    setStatus("Deleted \""+trimmedName+"\".");
}
/**
 * Reports the topic ids of the active custom practice set.
 *
 * @returns A copy of the active custom topic ids.
 */
export function getActiveCustomTopics(): string[]{
    return appState.customTopics.slice();
}
/**
 * Clears the active custom practice set.
 */
export function clearActiveCustomTopics(): void{
    appState.customTopics=[];
}
/**
 * Toggles a topic in the current selection and updates its button state.
 *
 * @param topicId - The toggled topic id.
 * @param button - The option button that was clicked.
 */
function toggleTopic(topicId: string,button: HTMLButtonElement): void{
    if(selectedTopics.has(topicId)){
        selectedTopics.delete(topicId);
        button.setAttribute("aria-pressed","false");
        return;
    }
    selectedTopics.add(topicId);
    button.setAttribute("aria-pressed","true");
}
/**
 * Renders the saved sets list with Practice and Delete controls.
 *
 * @param container - The list container element.
 */
function renderSets(container: HTMLElement): void{
    container.replaceChildren();
    if(sets.length===0){
        let empty=document.createElement("p");
        empty.className="custom-set-empty";
        empty.textContent="No saved sets yet.";
        container.appendChild(empty);
        return;
    }
    let rows: HTMLElement[]=[];
    for(let set of sets){
        let row=document.createElement("div");
        row.className="custom-set-row";
        let nameSpan=document.createElement("span");
        nameSpan.className="custom-set-name";
        nameSpan.textContent=set.name;
        let practiceButton=document.createElement("button");
        practiceButton.type="button";
        practiceButton.className="secondary-button custom-set-practice";
        practiceButton.textContent="Practice";
        practiceButton.addEventListener("click",()=>{
            startPractice(set.topics);
        });
        let deleteButton=document.createElement("button");
        deleteButton.type="button";
        deleteButton.className="secondary-button custom-set-delete";
        deleteButton.textContent="Delete";
        deleteButton.addEventListener("click",()=>{
            handleDeleteSet(set.name);
        });
        row.append(nameSpan,practiceButton,deleteButton);
        rows.push(row);
    }
    container.replaceChildren(...rows);
}
/**
 * Renders the saved sets list when its container exists.
 */
function renderList(): void{
    let list=dom.getElement<HTMLElement>("custom-sets-list");
    if(!list) return;
    renderSets(list);
}
/**
 * Reports a topic picker rendering failure in the status line.
 *
 * @param err - The failure to log.
 */
function reportPickerError(err: unknown): void{
    console.error("customSets: failed to load topics:",err);
    setStatus("Could not load topics.");
}
/**
 * Renders topic picker buttons limited to the current search results, or the
 * first forty topics when the search box is empty.
 *
 * @returns A promise resolving once the picker has rendered.
 */
async function renderPicker(): Promise<void>{
    let container=dom.getElement<HTMLElement>("custom-sets-topics");
    if(!container) return;
    let searchInput=dom.getElement<HTMLInputElement>("custom-sets-search");
    let term=searchInput?searchInput.value.trim():"";
    let topicsModule=await import("./Topics");
    let topics=term===""?topicsModule.allTopics().slice(0,maxPickerTopics):topicsModule.searchTopics(term);
    let buttons: HTMLButtonElement[]=[];
    for(let topic of topics){
        let button=document.createElement("button");
        button.type="button";
        button.className="custom-topic-option";
        button.textContent=topic.name;
        let pressed=selectedTopics.has(topic.id);
        button.setAttribute("aria-pressed",pressed?"true":"false");
        button.addEventListener("click",()=>{
            toggleTopic(topic.id,button);
        });
        buttons.push(button);
    }
    container.replaceChildren(...buttons);
}
/**
 * Re-renders the topic picker from the search input.
 */
function onSearchInput(): void{
    renderPicker().catch(reportPickerError);
}
/**
 * Starts single practice for the chosen topic ids.
 *
 * @param topicIds - The topic ids to practice.
 * @returns A promise resolving once practice has been requested.
 */
async function startPractice(topicIds: string[]): Promise<void>{
    if(topicIds.length===0){
        setStatus("Select at least one topic to practice.");
        return;
    }
    let firstTopic=topicIds[0];
    try{
        let topicsModule=await import("./Topics");
        if(typeof topicsModule.selectTopic==="function") topicsModule.selectTopic(firstTopic);
        else appState.selectedTopic=firstTopic;
        let eventsModule=await import("./Events");
        let generationModule=await import("./Generation");
        eventsModule.switchToSingle();
        await generationModule.generateQuestion(firstTopic);
        appState.customTopics=topicIds.slice();
        closeModal();
    }
    catch(err){
        console.error("customSets: failed to start practice:",err);
        setStatus("Could not start practice.");
    }
}
/**
 * Saves the selected topics under the typed name and refreshes the list.
 */
function handleSaveClick(): void{
    let nameInput=dom.getElement<HTMLInputElement>("custom-sets-name");
    let name=nameInput?nameInput.value:"";
    saveSet(name,Array.from(selectedTopics)).then((saved)=>{
        if(saved) renderList();
    });
}
/**
 * Deletes a saved set and refreshes the list.
 *
 * @param name - The display name of the set to delete.
 */
function handleDeleteSet(name: string): void{
    deleteSet(name).then(renderList);
}
/**
 * Starts practice for the currently selected picker topics.
 */
function handleStartSelected(): void{
    startPractice(Array.from(selectedTopics));
}
/**
 * Opens the dialog, resets the form, and lazily loads saved sets on first open.
 */
function openModal(): void{
    let modal=dom.getElement<HTMLElement>("custom-sets-modal");
    if(!modal) return;
    selectedTopics=new Set<string>();
    modal.classList.remove("hidden");
    modal.classList.add("show");
    setStatus("");
    let searchInput=dom.getElement<HTMLInputElement>("custom-sets-search");
    if(searchInput){
        searchInput.value="";
        searchInput.focus();
    }
    let nameInput=dom.getElement<HTMLInputElement>("custom-sets-name");
    if(nameInput) nameInput.value="";
    renderPicker().catch(reportPickerError);
    if(setsLoaded){
        renderList();
        return;
    }
    loadSets().then(renderList);
}
/**
 * Wires the custom sets dialog controls once.
 */
export function initCustomPractice(): void{
    if(initialized) return;
    initialized=true;
    bindElement("custom-sets-btn","click",openModal);
    bindElement("custom-sets-close","click",closeModal);
    bindElement("custom-sets-search","input",onSearchInput);
    bindElement("custom-sets-save","click",handleSaveClick);
    bindElement("custom-sets-start-selected","click",handleStartSelected);
}

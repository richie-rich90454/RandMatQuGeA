import{dom}from"./core/DomRegistry";
import{appState}from"./core/StateStore";
import{isFavoriteId as isFavorite}from"./core/Favorites";
import * as ui from"./Ui";
import{scopeLadder}from"./Constants";
import type{Topic}from"../types/global";
/** The topic definitions, arriving through a dynamic import boot awaits. */
let topicList: Topic[]=[];
/** The scope lists by scope name, arriving with the topic definitions. */
let scopeTable: Record<string,string[]>={};
/** Whether the tables have landed, so a second call is a no-op. */
let dataLoaded=false;
/**
 * Loads the curriculum tables, which travel in their own chunk rather than the
 * entry chunk. Boot awaits this before the first render; every reader below runs
 * after boot, so they read the cached tables synchronously instead of awaiting
 * on the interaction path.
 *
 * @returns A promise resolving once the tables are indexed.
 */
export async function ensureTopicData(): Promise<void>{
    if(dataLoaded) return;
    let data=await import("./TopicData");
    let subSkills=await import("../modules/shared/SubSkills");
    topicList=data.topics;
    scopeTable=data.scopeTopics;
    buildIndexes(subSkills.allSubSkills());
    dataLoaded=true;
}
/**
 * Reports the display name of a topic, or the id itself when it is unknown.
 * State can outlive a release that renamed a topic, and a lookup that threw on
 * an unknown id would break every surface that names one.
 *
 * @param topicId - The topic to name.
 * @returns The display name, or the id when no topic carries it.
 */
export function topicName(topicId: string): string{
    let topic=topicById.get(topicId);
    return topic?topic.name:topicId;
}
/**
 * Reports the topic ids in a scope, falling back the way the caller already did.
 *
 * @param scope - The scope name.
 * @param fallback - The scope to use when the name is unknown.
 * @returns A copy of the scope list, so no caller can reorder the tables.
 */
export function scopeIds(scope: string, fallback: string="simple"): string[]{
    let ids=scopeTable[scope]||scopeTable[fallback]||[];
    return ids.slice();
}
/**
 * Reports every topic definition, in curriculum order.
 *
 * @returns A copy of the topic list, so no caller can reorder the tables.
 */
export function allTopics(): Topic[]{
    return topicList.slice();
}
/** The category value that means "do not narrow by category". */
const ALL_CATEGORIES="all";
let gridInitialized=false;
/** Every pill element, by topic id, so no interaction path has to search the DOM. */
let topicElements: Map<string, HTMLButtonElement>=new Map();
/** Every topic, by id, so a selection does not scan the topic list. */
let topicById: Map<string, Topic>=new Map();
/** The scope lists as sets, so filtering is a lookup per topic rather than a scan. */
let scopeSets: Map<string, Set<string>>=new Map();
/** The one pill that carries the active class, so it never has to be searched for. */
let activeElement: HTMLButtonElement|null=null;
/**
 * The categories in the order the topic list first mentions them, and the topics
 * in each. Derived from `topics` rather than declared beside it, because a second
 * list of the categories would be a second place a topic's category could be
 * written down and the two would eventually disagree.
 */
let categoryOrder: string[]=[];
let topicsByCategory: Map<string, Topic[]>=new Map();
/** The heading element for each category, so a group is hidden by one class toggle. */
let headingElements: Map<string, HTMLElement>=new Map();
/** The category chip for each category, so the active chip is never searched for. */
let chipElements: Map<string, HTMLButtonElement>=new Map();
/** Whether the search, chips and scope controls are locked for a running session. */
let filtersDisabled=false;
/** The empty-result message, created once with the grid. */
let emptyStateElement: HTMLElement|null=null;
/** Whether the grid is narrowed to the learner's starred topics. */
let starredOnly=false;
/**
 * Narrows the grid to starred topics, or restores the whole list.
 *
 * @param enabled - Whether to show only starred topics.
 */
export function setStarredOnly(enabled: boolean): void{
    starredOnly=enabled;
    renderTopicGrid();
}
/**
 * Reports whether the starred-only filter is on.
 *
 * @returns True when the grid shows only starred topics.
 */
export function isStarredOnly(): boolean{
    return starredOnly;
}
/**
 * Reports whether a topic survives the starred-only filter.
 *
 * @param topicId - The topic to test.
 * @returns True when the filter is off or the topic is starred.
 */
function passesStarred(topicId: string): boolean{
    return !starredOnly||isFavorite(topicId);
}
/**
 * Reflects the selected topic's star state on the header button.
 */
function syncStarButton(): void{
    let button=dom.buttons?.starTopicBtn;
    if(!button) return;
    let starred=Boolean(appState.selectedTopic)&&isFavorite(appState.selectedTopic as string);
    button.setAttribute("aria-pressed",String(starred));
    button.textContent=starred?"★":"☆";
}
/**
 * Searches topics by name, id, category and sub-skill for the command palette.
 *
 * @param term - The typed search text.
 * @returns At most thirty matching topic summaries, in curriculum order.
 */
export function searchTopics(term: string): Array<{id: string; name: string; category: string}>{
    buildIndexes();
    let searchTerm=term.toLowerCase().trim();
    if(searchTerm===""){
        return topicList.slice(0,20).map(topic=>({id:topic.id,name:topic.name,category:topic.category}));
    }
    let matches: Array<{id: string; name: string; category: string}>= [];
    for(let topic of topicList){
        if(matchesSearch(topic.id,searchTerm)){
            matches.push({id:topic.id,name:topic.name,category:topic.category});
        }
    }
    return matches.slice(0,30);
}
/** Lower-cased searchable text per topic id: its name, its id and its category. */
let searchTextById: Map<string, string>=new Map();
/**
 * Builds the id indexes once. The topic list and the scope lists are static, so
 * indexing them at module load turns every later lookup into a single map read
 * instead of a scan, which is what made a keystroke in the topic search scale
 * with the length of both lists. The category index is built here for the same
 * reason: a filter that grouped the grid by scanning all 204 topics on every
 * keystroke would be slower than the thing it is meant to make easier.
 *
 * @param subSkillTable - The sub-skills of each topic, keyed by topic id.
 */
function buildIndexes(subSkillTable: { [topicId: string]: string[] } = {}): void{
    if (topicById.size>0) return;
    for(let topic of topicList){
        topicById.set(topic.id, topic);
        let category=topic.category;
        let group=topicsByCategory.get(category);
        if (!group){
            group=[];
            topicsByCategory.set(category, group);
            categoryOrder.push(category);
        }
        group.push(topic);
        // A learner who types "trig" or "geometry" is looking for a category, and
        // no topic is named after one, so the category is part of the searchable
        // text. The sub-skill names are indexed too: the search box promises
        // skills, the scheduler already tracks them per procedure, and the
        // underscores are dropped so "half angle" finds "half_angle".
        let skills=(subSkillTable[topic.id]||[]).map(skill=>skill.replace(/_/g," "));
        searchTextById.set(topic.id, `${topic.name} ${topic.id} ${category} ${skills.join(" ")}`.toLowerCase());
    }
    for(let key of Object.keys(scopeTable)){
        let ids=scopeTable[key];
        scopeSets.set(key, new Set<string>(ids));
    }
}
/**
 * Reports whether the grid is showing every category.
 *
 * An empty value, or one naming no category the topic list declares, counts as
 * showing everything. State can outlive a release that renamed a category, and a
 * filter that narrowed the grid to nothing because it did not recognize its own
 * value would leave the learner with an empty grid and no way out of it.
 *
 * @returns True when no single category has been chosen.
 */
function isAllCategories(): boolean{
    let value=appState.topicCategory;
    if (!value||value===ALL_CATEGORIES) return true;
    return !topicsByCategory.has(value);
}
/**
 * Reports whether the topic's category is the one the grid is narrowed to.
 *
 * @param topicId - The topic to test.
 * @returns True when the topic's category is the selected one.
 */
function inCategory(topicId: string): boolean{
    if (isAllCategories()) return true;
    let topic=topicById.get(topicId);
    return topic?topic.category===appState.topicCategory:false;
}
/**
 * Reports whether a topic survives the current search text, comparing against
 * the text indexed once per topic rather than lower-casing on every keystroke.
 *
 * @param topicId - The topic to test.
 * @param searchTerm - The lower-cased search text, empty when the box is clear.
 * @returns True when the topic matches, or when nothing has been typed.
 */
function matchesSearch(topicId: string, searchTerm: string): boolean{
    if (searchTerm==="") return true;
    let text=searchTextById.get(topicId);
    return text?text.includes(searchTerm):false;
}
/**
 * Builds one chip per category, once. The counts and the pressed state are
 * updated on every render rather than rebuilt, because this runs on the search
 * path and a keystroke should not throw away and recreate eight buttons.
 */
function ensureCategoryChips(): void{
    let container=dom.displays.topicCategoryFilter;
    if (!container||chipElements.size>0) return;
    container.innerHTML="";
    let addChip=(value: string, label: string):void=>{
        let chip=document.createElement("button");
        chip.type="button";
        chip.className="topic-chip";
        chip.dataset.category=value;
        chip.textContent=label;
        chip.disabled=filtersDisabled;
        container.appendChild(chip);
        chipElements.set(value, chip);
    };
    // The filter value is "all" and the label is "All": the value is what a stale
    // state or a test reads back, and it never appears on screen.
    addChip(ALL_CATEGORIES, "All");
    for(let category of categoryOrder){
        addChip(category, category);
    }
    // One delegated handler on the row, which outlives the chips inside it. Each
    // chip therefore never needs a listener of its own, and rebuilding a chip
    // cannot leave a second handler attached to it.
    container.addEventListener("click",(event: Event)=>{
        let target=event.target as HTMLElement|null;
        let category=target?.dataset.category;
        if (!category) return;
        appState.topicCategory=category;
        reachCategory(category);
        renderTopicGrid();
    });
}
/**
 * Moves the mode's scope to a wider one and puts the scope control in step, so the
 * learner can see which narrowing was given up and take it back.
 *
 * @param next - The scope to move to.
 */
function applyScope(next: string): void{
    if (appState.currentMode==="single"){
        appState.scope=next;
        if (dom.inputs.scopeSelect) dom.inputs.scopeSelect.value=next;
    }
    else{
        appState.mentalScope=next;
        if (dom.inputs.mentalScopeSelect) dom.inputs.mentalScopeSelect.value=next;
    }
}
/**
 * Reports how many topics of a scope the current search term matches.
 *
 * @param scope - The scope name.
 * @param searchTerm - The lower-cased term already in the box.
 * @returns True when the scope holds at least one match.
 */
function scopeHasMatch(scope: string, searchTerm: string): boolean{
    let set=scopeSets.get(scope);
    if (!set) return false;
    for(let id of set.keys()){
        if (matchesSearch(id, searchTerm)) return true;
    }
    return false;
}
/**
 * Reports the narrowest scope on the ladder that holds a topic of the category.
 *
 * @param category - The category the learner chose.
 * @returns The scope name to widen to, or null when no scope holds the category.
 */
function narrowestScopeWith(category: string): string|null{
    for(let scope of scopeLadder){
        let set=scopeSets.get(scope);
        if (!set) continue;
        for(let topic of topicsByCategory.get(category)||[]){
            if (set.has(topic.id)) return scope;
        }
    }
    return null;
}
/**
 * Makes the chosen category reachable, widening the scope when the current one
 * holds none of it.
 *
 * The default scope is the twelve arithmetic topics, and against that scope every
 * other chip reads "0" in the dimmed style, which reads as *unavailable* rather
 * than as *not in this scope*. A learner who has just discovered there are 204
 * topics and then clicked Calculus was told, by a dimmed zero, that there was
 * nothing to see. The chip is the primary way into a category, so it cannot lead
 * to a dead end: choosing one that the scope excludes widens the scope to the
 * narrowest that includes it, and leaves the scope control showing what changed.
 *
 * "All" is the same case with a bigger target. It means every category, and a
 * scope of twelve arithmetic topics cannot show every category, so it widens to
 * the whole curriculum.
 *
 * @param category - The category the learner chose.
 */
function reachCategory(category: string): void{
    if(filtersDisabled) return;
    let scope=currentScope();
    if (category===ALL_CATEGORIES){
        if (scope!=="all") applyScope("all");
        return;
    }
    let allowed=scopeSets.get(scope)||new Set<string>();
    for(let topic of topicsByCategory.get(category)||[]){
        if (allowed.has(topic.id)) return;
    }
    let wider=narrowestScopeWith(category);
    if (!wider) return;
    applyScope(wider);
}
/**
 * Makes a search term reachable, widening the scope when nothing in it matches.
 *
 * Filtering the grid by the scope and the search box together means a learner who
 * types the name of a topic is told nothing exists if the default scope excludes
 * it. Typing "sin" is about as unambiguous a request as this interface gets, and
 * answering it with an empty grid is the same dead end as a chip reading zero.
 *
 * Widening rather than ignoring the scope is the deliberate choice: ignoring it
 * would show a topic the scope says is out of bounds and leave the control
 * claiming otherwise, and the learner would have no way back.
 *
 * @param searchTerm - The lower-cased term already in the box.
 */
function reachSearch(searchTerm: string): void{
    let scope=currentScope();
    if (scopeHasMatch(scope, searchTerm)) return;
    for(let candidate of scopeLadder){
        if (scopeHasMatch(candidate, searchTerm)){
            applyScope(candidate);
            return;
        }
    }
}
/**
 * Writes the matching count onto each chip and marks the chosen one. The counts
 * are what make the filter usable at 204 topics: without them there is no way to
 * tell which category is worth opening, and "Linear Algebra 22" is a different
 * decision from "Calculus 19". A count is the answer to "how many can I find
 * here", so it follows the search box as well as the scope; a chip that says 22
 * while the grid below it is narrowed to one match is a lie about the grid.
 *
 * @param allowed - The topic ids the current scope permits.
 * @param searchTerm - The lower-cased search text, empty when the box is clear.
 */
function updateCategoryChips(allowed: Set<string>,searchTerm: string): void{
    ensureCategoryChips();
    let allCount=0;
    for(let id of allowed.keys()){
        if (matchesSearch(id, searchTerm)) allCount++;
    }
    for(let [value, chip] of chipElements){
        let count=0;
        if (value===ALL_CATEGORIES) count=allCount;
        else{
            for(let topic of topicsByCategory.get(value)!){
                if (allowed.has(topic.id)&&matchesSearch(topic.id, searchTerm)) count++;
            }
        }
        let label=value===ALL_CATEGORIES?"All":value;
        // The count is printed even when it is zero: a category showing "Algebra 0"
        // says this scope has none of it, and choosing it widens the scope. Hiding
        // the zero instead would make the learner believe the category is missing.
        chip.textContent=`${label} ${count}`;
        let selected=value===appState.topicCategory;
        chip.setAttribute("aria-pressed", selected?"true":"false");
        chip.classList.toggle("active", selected);
        chip.classList.toggle("empty", count===0);
        chip.disabled=filtersDisabled;
    }
}
/**
 * Locks or unlocks the search box, the category chips and the scope controls.
 *
 * A session owns the selected topic: the next question is generated from it. A
 * filter that hid the selected pill used to clear the selection and end the
 * session with no message, so the controls that can hide it are closed while a
 * session is running rather than the session being made accidental.
 *
 * @param disabled - True to lock the controls.
 */
export function setTopicFiltersDisabled(disabled: boolean): void{
    filtersDisabled=disabled;
    if(dom.inputs.topicSearch)dom.inputs.topicSearch.disabled=disabled;
    if(dom.inputs.scopeSelect)dom.inputs.scopeSelect.disabled=disabled;
    if(dom.inputs.mentalScopeSelect)dom.inputs.mentalScopeSelect.disabled=disabled;
    for(let chip of chipElements.values())chip.disabled=disabled;
}
/**
 * Creates the pills and the category headings, once. A heading is a direct child
 * of the grid and forces a line break, so the grid stays a flat list of children
 * that the registry can walk without a document-wide search.
 */
function buildGridContent(): void{
    let grid=dom.displays.topicGrid!;
    for(let category of categoryOrder){
        let heading=document.createElement("h3");
        heading.className="topic-group-heading";
        heading.textContent=category;
        grid.appendChild(heading);
        headingElements.set(category, heading);
        for(let topic of topicsByCategory.get(category)!){
            let topicElement=document.createElement("button");
            topicElement.className="topic-pill";
            topicElement.dataset.topicId=topic.id;
            topicElement.innerHTML=`
      <span class="topic-pill-icon">${topic.icon}</span>
      <span class="topic-pill-name">${topic.name}</span>
    `;
            topicElement.addEventListener("click",()=>selectTopic(topic.id));
            topicElements.set(topic.id, topicElement);
            grid.appendChild(topicElement);
        }
    }
    emptyStateElement=document.createElement("div");
    emptyStateElement.className="topic-empty-state hidden";
    let message=document.createElement("p");
    message.textContent="No topics match this search.";
    let clearButton=document.createElement("button");
    clearButton.type="button";
    clearButton.className="secondary-button";
    clearButton.textContent="Clear search";
    clearButton.addEventListener("click",()=>{
        if(dom.inputs.topicSearch)dom.inputs.topicSearch.value="";
        appState.topicCategory=ALL_CATEGORIES;
        renderTopicGrid();
        dom.inputs.topicSearch?.focus();
    });
    emptyStateElement.append(message,clearButton);
    grid.appendChild(emptyStateElement);
}
/**
 * Reports whether a topic is in a scope, without scanning the scope list.
 *
 * @param scope - The scope name.
 * @param topicId - The topic to test.
 * @returns True when the topic belongs to the scope.
 */
function inScope(scope: string, topicId: string): boolean{
    let set=scopeSets.get(scope);
    return set?set.has(topicId):false;
}
/**
 * Reports whether the mode's current scope has any topic at all.
 *
 * @returns The scope name in effect.
 */
function currentScope(): string{
    return appState.currentMode==="single"?appState.scope:appState.mentalScope;
}
/**
 * Moves the active class onto one pill, clearing it from whichever pill had it.
 * Tracking the element directly is what removes the repeated full-document
 * query from every selection.
 *
 * @param element - The pill to mark active, or null to clear the mark.
 */
function setActive(element: HTMLButtonElement|null): void{
    if (activeElement===element) return;
    if (activeElement) activeElement.classList.remove("active");
    activeElement=element;
    if (activeElement) activeElement.classList.add("active");
}
/**
 * Clears the selection and tells the user there is nothing selected.
 */
function clearSelection(): void{
    // A running session generates from the selected topic. Clearing it here is
    // what made a search or a chip click end a session with no message, so the
    // selection is the session's while the session is running.
    if(appState.sessionActive||appState.dailyActive) return;
    appState.selectedTopic=null;
    setActive(null);
    if (dom.displays.currentTopicDisplay){
        dom.displays.currentTopicDisplay.textContent="Select a topic to begin";
    }
    if (dom.buttons.generateQuestionButton){
        dom.buttons.generateQuestionButton.disabled=true;
        dom.buttons.generateQuestionButton.setAttribute("aria-disabled","true");
    }
    syncStarButton();
}
export function resetTopicGrid(): void{
    let grid=dom.displays.topicGrid;
    if(grid)grid.innerHTML="";
    let chips=dom.displays.topicCategoryFilter;
    if(chips)chips.innerHTML="";
    gridInitialized=false;
    topicElements.clear();
    headingElements.clear();
    chipElements.clear();
    emptyStateElement=null;
    activeElement=null;
}
export function renderTopicGrid(): void{
    buildIndexes();
    if (!dom.displays.topicGrid) return;
    let searchTerm=(dom.inputs.topicSearch?.value||"").toLowerCase().trim();
    if (searchTerm&&!filtersDisabled) reachSearch(searchTerm);
    let scope=currentScope();
    let allowed=scopeSets.get(scope)||scopeSets.get("simple")||new Set<string>();
    updateCategoryChips(allowed,searchTerm);
    if (!gridInitialized){
        buildGridContent();
        gridInitialized=true;
    }
    // Grouped by category only helps while every category is on screen. With one
    // category chosen the chip already says which, and a heading repeating it
    // would spend a line of a container that fits about eight rows on a phone.
    let grouped=isAllCategories();
    let visibleByCategory: Map<string, number>=new Map();
    let visible=0;
    for(let [id, element] of topicElements){
        let topic=topicById.get(id);
        let show=allowed.has(id)&&passesStarred(id)&&inCategory(id)&&matchesSearch(id, searchTerm);
        element.classList.toggle("starred", isFavorite(id));
        element.classList.toggle("hidden", !show);
        if (!show||!topic) continue;
        visible++;
        let n=(visibleByCategory.get(topic.category)||0)+1;
        visibleByCategory.set(topic.category, n);
    }
    for(let [category, heading] of headingElements){
        let n=visibleByCategory.get(category)||0;
        heading.classList.toggle("hidden", !grouped||n===0);
    }
    emptyStateElement!.classList.toggle("hidden", visible>0);
    if (dom.displays.topicCount){
        // "N of M" rather than a bare N, because a learner who has just narrowed
        // the grid needs to see how much is still behind the filter, and because a
        // bare count cannot distinguish an empty result from a narrow scope.
        let suffix=grouped?"topics":"topics in "+appState.topicCategory;
        dom.displays.topicCount.textContent=`${visible} of ${allowed.size} ${suffix}`;
    }
    let selected=appState.selectedTopic;
    if (selected){
        // A selected topic the filter has hidden must not stay selected: the
        // learner would press Generate and be answered by a topic whose pill they
        // can no longer see. A session is the exception, because its selected
        // topic is what the next question is generated from.
        if (appState.sessionActive||appState.dailyActive){
            setActive(topicElements.get(selected)||null);
        }
        else{
            let stillVisible=allowed.has(selected)&&passesStarred(selected)&&inCategory(selected)&&matchesSearch(selected, searchTerm);
            if (!stillVisible) clearSelection();
            else setActive(topicElements.get(selected)||null);
        }
    }
    if (!appState.sessionActive&&!appState.selectedTopic&&searchTerm===""&&grouped){
        let first=topicById.get(firstVisibleId());
        if (first) selectTopic(first.id);
    }
    syncStarButton();
}
/**
 * Returns the id of the first topic the current scope, category and search allow,
 * or an empty string when nothing is visible.
 *
 * The three conditions are the three the render uses. Keeping them in one
 * function is what stops the auto-selection from choosing a topic the learner
 * cannot see, which is exactly what happens when the category is dropped from the
 * condition guarding the call.
 *
 * @returns A topic id, or an empty string.
 */
function firstVisibleId(): string{
    let allowed=scopeSets.get(currentScope())||scopeSets.get("simple")||new Set<string>();
    let searchTerm=(dom.inputs.topicSearch?.value||"").toLowerCase().trim();
    for(let topic of topicList){
        if (allowed.has(topic.id)&&passesStarred(topic.id)&&inCategory(topic.id)&&matchesSearch(topic.id, searchTerm)) return topic.id;
    }
    return "";
}
export function selectTopic(topicId: string, toggle: boolean=true): void{
    if(appState.dailyActive&&toggle) return;
    buildIndexes();
    // Choosing a topic by hand ends any custom set that was driving Generate.
    if(toggle) appState.customTopics=[];
    if(toggle&&appState.selectedTopic===topicId){
        clearSelection();
        ui.updateUIState();
        return;
    }
    setActive(topicElements.get(topicId)||null);
    appState.selectedTopic=topicId;
    let topic=topicById.get(topicId);
    if (dom.displays.currentTopicDisplay){
        dom.displays.currentTopicDisplay.textContent=topic?topic.name:"Select a topic to begin";
    }
    if (dom.buttons.generateQuestionButton){
        dom.buttons.generateQuestionButton.disabled=false;
        dom.buttons.generateQuestionButton.setAttribute("aria-disabled","false");
    }
    ui.updateUIState();
}
export function pickRandomTopic(): string|null{
    let scope=currentScope();
    let allowed=scopeTable[scope]||scopeTable.simple||[];
    if (allowed.length===0) return null;
    return allowed[Math.floor(Math.random()*allowed.length)];
}
/**
 * Reports whether a topic belongs to the current scope, which the adaptive and
 * daily pickers use to stay inside what the learner has chosen to study.
 *
 * @param topicId - The topic to test.
 * @returns True when the topic is in scope.
 */
export function isTopicInScope(topicId: string): boolean{
    buildIndexes();
    return inScope(currentScope(), topicId);
}

/**
 * Returns the topic ids in a scope, in the order the constants declare them. The
 * daily set needs a stable order so that the same date produces the same set on
 * every device, and a set or a sorted copy would not be that order.
 *
 * @param scope - The scope name.
 * @returns The topic ids, which may be empty for an unknown scope.
 */
export function scopeTopicIds(scope: string): string[]{
    return scopeIds(scope,"simple");
}

/**
 * @file Keyboard command palette for actions and topic search.
 * @description Wires the palette trigger and dialog, filters the fixed actions
 * and curriculum topics as the learner types, and runs the selected item.
 */
import{dom}from"./core/DomRegistry";
import * as Topics from"./Topics";
interface PaletteAction{
    label: string;
    targetId: string;
}
interface PaletteItem{
    label: string;
    category: string;
    run: ()=>void;
}
let actions: PaletteAction[]=[
    {label:"Generate question",targetId:"genQ"},
    {label:"Print worksheet",targetId:"print-worksheet-btn"},
    {label:"Settings",targetId:"settings-button"},
    {label:"Toggle theme",targetId:"theme-toggle"},
    {label:"Daily challenge",targetId:"mode-daily"},
    {label:"Mental mode",targetId:"mode-mental"},
    {label:"Single mode",targetId:"mode-single"},
    {label:"Progress dashboard",targetId:"dashboard-btn"},
    {label:"Mistakes notebook",targetId:"mistakes-btn"},
    {label:"Custom practice sets",targetId:"custom-sets-btn"}
];
let initialized=false;
let activeIndex=0;
let renderedItems: PaletteItem[]=[];
let itemElements: HTMLButtonElement[]=[];
/**
 * Reports whether the palette dialog is showing.
 *
 * @returns True when the modal exists and carries the show class.
 */
function isPaletteOpen(): boolean{
    let modal=dom.getElement<HTMLElement>("command-palette-modal");
    return modal!==null&&modal.classList.contains("show");
}
/**
 * Updates the selected state on the rendered item buttons.
 */
function updateActiveSelection(): void{
    for(let i=0;i<itemElements.length;i++){
        itemElements[i].setAttribute("aria-selected",i===activeIndex?"true":"false");
    }
}
/**
 * Moves the active item by a step, wrapping at both ends.
 *
 * @param step - The offset to apply, 1 for down and -1 for up.
 */
function moveActive(step: number): void{
    if(renderedItems.length===0) return;
    activeIndex=(activeIndex+step+renderedItems.length)%renderedItems.length;
    updateActiveSelection();
}
/**
 * Runs an item and closes the palette.
 *
 * @param item - The item to run.
 */
function runItem(item: PaletteItem): void{
    item.run();
    closeCommandPalette();
}
/**
 * Runs the active item when there is one.
 */
function executeActive(): void{
    if(renderedItems.length===0) return;
    runItem(renderedItems[activeIndex]);
}
/**
 * Renders the actions and topics matching the search term into the results list.
 *
 * @param term - The raw text currently in the palette input.
 */
function renderCommandPalette(term: string): void{
    let results=dom.getElement<HTMLElement>("command-palette-results");
    if(!results) return;
    let query=term.trim();
    let lower=query.toLowerCase();
    let items: PaletteItem[]=[];
    for(let action of actions){
        if(action.label.toLowerCase().includes(lower)){
            items.push({label:action.label,category:"",run:()=>dom.getElement<HTMLElement>(action.targetId)?.click()});
        }
    }
    for(let topic of Topics.searchTopics(query)){
        items.push({label:topic.name,category:topic.category,run:()=>Topics.selectTopic(topic.id)});
    }
    renderedItems=items;
    activeIndex=Math.max(0,Math.min(activeIndex,items.length-1));
    itemElements=[];
    let nodes: HTMLButtonElement[]=[];
    for(let i=0;i<items.length;i++){
        let item=items[i];
        let button=document.createElement("button");
        button.type="button";
        button.className="command-palette-item";
        button.setAttribute("role","option");
        button.setAttribute("aria-selected",i===activeIndex?"true":"false");
        button.textContent=item.label;
        if(item.category!==""){
            let category=document.createElement("span");
            category.className="command-palette-category";
            category.textContent=item.category;
            button.appendChild(category);
        }
        button.addEventListener("click",()=>runItem(item));
        itemElements.push(button);
        nodes.push(button);
    }
    results.replaceChildren(...nodes);
}
/**
 * Handles palette navigation keys while the dialog is open.
 *
 * @param event - The keydown event from the palette input.
 */
function handleInputKeydown(event: KeyboardEvent): void{
    if(!isPaletteOpen()) return;
    if(event.key==="ArrowDown"){
        event.preventDefault();
        moveActive(1);
    }
    else if(event.key==="ArrowUp"){
        event.preventDefault();
        moveActive(-1);
    }
    else if(event.key==="Enter"){
        event.preventDefault();
        executeActive();
    }
    else if(event.key==="Escape"){
        closeCommandPalette();
    }
}
/**
 * Opens the palette from the global Ctrl+K or Cmd+K shortcut.
 *
 * @param event - The document keydown event.
 */
function handleDocumentKeydown(event: KeyboardEvent): void{
    if(!(event.ctrlKey||event.metaKey)) return;
    if(event.shiftKey||event.altKey) return;
    if(event.key.toLowerCase()!=="k") return;
    event.preventDefault();
    openCommandPalette();
}
/**
 * Opens the command palette, resetting the search and active item.
 */
export function openCommandPalette(): void{
    let modal=dom.getElement<HTMLElement>("command-palette-modal");
    if(modal){
        modal.classList.remove("hidden");
        modal.classList.add("show");
    }
    let input=dom.getElement<HTMLInputElement>("command-palette-input");
    if(input){
        input.value="";
        input.focus();
    }
    activeIndex=0;
    renderCommandPalette("");
}
/**
 * Closes the command palette.
 */
export function closeCommandPalette(): void{
    let modal=dom.getElement<HTMLElement>("command-palette-modal");
    if(modal){
        modal.classList.add("hidden");
        modal.classList.remove("show");
    }
}
/**
 * Wires the palette controls and the global open shortcut once.
 */
export function initCommandPalette(): void{
    if(initialized) return;
    initialized=true;
    let trigger=dom.getElement<HTMLElement>("command-palette-btn");
    if(trigger) trigger.addEventListener("click",openCommandPalette);
    let close=dom.getElement<HTMLElement>("command-palette-close");
    if(close) close.addEventListener("click",closeCommandPalette);
    let input=dom.getElement<HTMLInputElement>("command-palette-input");
    if(input){
        input.addEventListener("input",()=>{
            activeIndex=0;
            renderCommandPalette(input.value);
        });
        input.addEventListener("keydown",handleInputKeydown);
    }
    document.addEventListener("keydown",handleDocumentKeydown);
}

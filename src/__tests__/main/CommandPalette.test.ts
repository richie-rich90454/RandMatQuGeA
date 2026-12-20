/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const hoisted=vi.hoisted(()=>({
    elements:new Map<string,HTMLElement>(),
    topicFixtures:[
        {id:"linear_eq",name:"Linear Equations",category:"Algebra"},
        {id:"derivatives",name:"Derivatives",category:"Calculus"}
    ],
    searchTopics:vi.fn(),
    selectTopic:vi.fn()
}));
vi.mock("../../main/core/DomRegistry",()=>({
    dom:{
        getElement:(id: string)=>{
            let element=hoisted.elements.get(id);
            return element??null;
        }
    }
}));
vi.mock("../../main/Topics",()=>({
    searchTopics:hoisted.searchTopics,
    selectTopic:hoisted.selectTopic
}));
let trigger: HTMLButtonElement;
let closeButton: HTMLButtonElement;
let modal: HTMLDivElement;
let input: HTMLInputElement;
let results: HTMLDivElement;
let actionSpies: Map<string, ReturnType<typeof vi.fn>>;
let keydownListeners: Array<EventListenerOrEventListenerObject>=[];
function buildDom(): void{
    trigger=document.createElement("button");
    trigger.id="command-palette-btn";
    modal=document.createElement("div");
    modal.id="command-palette-modal";
    modal.className="modal hidden";
    closeButton=document.createElement("button");
    closeButton.id="command-palette-close";
    input=document.createElement("input");
    input.id="command-palette-input";
    results=document.createElement("div");
    results.id="command-palette-results";
    document.body.append(trigger,modal,closeButton,input,results);
    hoisted.elements.set(trigger.id,trigger);
    hoisted.elements.set(modal.id,modal);
    hoisted.elements.set(closeButton.id,closeButton);
    hoisted.elements.set(input.id,input);
    hoisted.elements.set(results.id,results);
    actionSpies=new Map();
    let actionIds=["genQ","print-worksheet-btn","settings-button","theme-toggle","mode-daily","mode-mental","mode-single","dashboard-btn","mistakes-btn","custom-sets-btn"];
    for(let id of actionIds){
        let button=document.createElement("button");
        button.id=id;
        let spy=vi.fn();
        button.addEventListener("click",spy);
        document.body.appendChild(button);
        actionSpies.set(id,spy);
        hoisted.elements.set(id,button);
    }
}
async function loadPalette(){
    return await import("../../main/CommandPalette");
}
function typeTerm(value: string): void{
    input.value=value;
    input.dispatchEvent(new Event("input",{bubbles:true}));
}
function pressKey(key: string): KeyboardEvent{
    let event=new KeyboardEvent("keydown",{key,bubbles:true,cancelable:true});
    input.dispatchEvent(event);
    return event;
}
function documentKey(key: string,init: KeyboardEventInit={}): KeyboardEvent{
    let event=new KeyboardEvent("keydown",{key,bubbles:true,cancelable:true,...init});
    document.dispatchEvent(event);
    return event;
}
function resultButtons(): HTMLButtonElement[]{
    return Array.from(results.children) as HTMLButtonElement[];
}
beforeEach(()=>{
    vi.resetModules();
    vi.clearAllMocks();
    document.body.innerHTML="";
    hoisted.elements.clear();
    keydownListeners=[];
    let originalAdd=document.addEventListener.bind(document);
    vi.spyOn(document,"addEventListener").mockImplementation(function(type: string,listener: EventListenerOrEventListenerObject|null,options?: boolean|AddEventListenerOptions): void{
        if(type==="keydown"&&listener) keydownListeners.push(listener);
        if(listener) originalAdd(type,listener,options);
    });
    hoisted.searchTopics.mockReset();
    hoisted.selectTopic.mockReset();
    hoisted.searchTopics.mockImplementation((term: string)=>{
        let query=term.toLowerCase();
        if(query==="") return hoisted.topicFixtures.slice();
        return hoisted.topicFixtures.filter(topic=>topic.name.toLowerCase().includes(query)||topic.category.toLowerCase().includes(query)||topic.id.toLowerCase().includes(query));
    });
    buildDom();
});
afterEach(()=>{
    for(let listener of keydownListeners){
        document.removeEventListener("keydown",listener);
    }
    keydownListeners=[];
    vi.restoreAllMocks();
});
describe("command palette",()=>{
    it("opens from the trigger, clears and focuses the input, and closes from the close button",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        input.value="stale";
        trigger.click();
        expect(modal.classList.contains("hidden")).toBe(false);
        expect(modal.classList.contains("show")).toBe(true);
        expect(input.value).toBe("");
        expect(document.activeElement).toBe(input);
        let buttons=resultButtons();
        expect(buttons.length).toBe(12);
        expect(buttons[0].className).toBe("command-palette-item");
        expect(buttons[0].getAttribute("role")).toBe("option");
        expect(buttons[0].getAttribute("aria-selected")).toBe("true");
        expect(buttons[1].getAttribute("aria-selected")).toBe("false");
        closeButton.click();
        expect(modal.classList.contains("hidden")).toBe(true);
        expect(modal.classList.contains("show")).toBe(false);
    });
    it("opens and closes through the exported controls",async()=>{
        let palette=await loadPalette();
        palette.openCommandPalette();
        expect(modal.classList.contains("show")).toBe(true);
        palette.closeCommandPalette();
        expect(modal.classList.contains("hidden")).toBe(true);
        expect(modal.classList.contains("show")).toBe(false);
    });
    it("is idempotent when initialized more than once",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.initCommandPalette();
        expect(keydownListeners.length).toBe(1);
    });
    it("opens with Ctrl+K and prevents the browser default",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        let event=documentKey("k",{ctrlKey:true});
        expect(event.defaultPrevented).toBe(true);
        expect(modal.classList.contains("show")).toBe(true);
        expect(modal.classList.contains("hidden")).toBe(false);
    });
    it("opens with Cmd+K including an uppercase key",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        let event=documentKey("K",{metaKey:true});
        expect(event.defaultPrevented).toBe(true);
        expect(modal.classList.contains("show")).toBe(true);
    });
    it("ignores global shortcuts with another key, no modifier, Shift, or Alt",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        expect(documentKey("g",{ctrlKey:true}).defaultPrevented).toBe(false);
        expect(documentKey("k").defaultPrevented).toBe(false);
        expect(documentKey("k",{ctrlKey:true,shiftKey:true}).defaultPrevented).toBe(false);
        expect(documentKey("k",{ctrlKey:true,altKey:true}).defaultPrevented).toBe(false);
        expect(modal.classList.contains("show")).toBe(false);
    });
    it("filters actions by label and ignores case",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.openCommandPalette();
        typeTerm("THEME");
        let buttons=resultButtons();
        expect(buttons.length).toBe(1);
        expect(buttons[0].textContent).toBe("Toggle theme");
        expect(buttons[0].getAttribute("aria-selected")).toBe("true");
        expect(hoisted.searchTopics).toHaveBeenLastCalledWith("THEME");
    });
    it("filters topics and shows the category label",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.openCommandPalette();
        typeTerm("  linear  ");
        let buttons=resultButtons();
        expect(buttons.length).toBe(1);
        expect(buttons[0].childNodes[0].textContent).toBe("Linear Equations");
        let category=buttons[0].querySelector("span");
        expect(category?.className).toBe("command-palette-category");
        expect(category?.textContent).toBe("Algebra");
        expect(hoisted.searchTopics).toHaveBeenLastCalledWith("linear");
    });
    it("wraps arrow navigation in both directions and updates aria-selected",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.openCommandPalette();
        let buttons=resultButtons();
        let down=pressKey("ArrowDown");
        expect(down.defaultPrevented).toBe(true);
        expect(buttons[1].getAttribute("aria-selected")).toBe("true");
        expect(buttons[0].getAttribute("aria-selected")).toBe("false");
        pressKey("ArrowUp");
        expect(buttons[0].getAttribute("aria-selected")).toBe("true");
        let up=pressKey("ArrowUp");
        expect(up.defaultPrevented).toBe(true);
        expect(buttons[buttons.length-1].getAttribute("aria-selected")).toBe("true");
        expect(buttons[0].getAttribute("aria-selected")).toBe("false");
        pressKey("ArrowDown");
        expect(buttons[0].getAttribute("aria-selected")).toBe("true");
    });
    it("runs every fixed action from its item and closes the palette",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        let expected: Array<[string,string]>=[
            ["Generate question","genQ"],
            ["Print worksheet","print-worksheet-btn"],
            ["Settings","settings-button"],
            ["Toggle theme","theme-toggle"],
            ["Daily challenge","mode-daily"],
            ["Mental mode","mode-mental"],
            ["Single mode","mode-single"],
            ["Progress dashboard","dashboard-btn"],
            ["Mistakes notebook","mistakes-btn"],
            ["Custom practice sets","custom-sets-btn"]
        ];
        for(let [label,id] of expected){
            palette.openCommandPalette();
            let button=resultButtons().find(entry=>entry.textContent===label);
            expect(button).toBeDefined();
            button!.click();
            expect(actionSpies.get(id)).toHaveBeenCalledTimes(1);
            expect(modal.classList.contains("hidden")).toBe(true);
            expect(modal.classList.contains("show")).toBe(false);
        }
    });
    it("runs the active action with Enter and closes the palette",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.openCommandPalette();
        pressKey("ArrowDown");
        let enter=pressKey("Enter");
        expect(enter.defaultPrevented).toBe(true);
        expect(actionSpies.get("print-worksheet-btn")).toHaveBeenCalledTimes(1);
        expect(actionSpies.get("genQ")).not.toHaveBeenCalled();
        expect(modal.classList.contains("hidden")).toBe(true);
        expect(modal.classList.contains("show")).toBe(false);
    });
    it("runs a topic with Enter and selects its topic",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.openCommandPalette();
        typeTerm("linear");
        let buttons=resultButtons();
        expect(buttons.length).toBe(1);
        expect(buttons[0].getAttribute("aria-selected")).toBe("true");
        pressKey("Enter");
        expect(hoisted.selectTopic).toHaveBeenCalledWith("linear_eq");
        expect(modal.classList.contains("hidden")).toBe(true);
        expect(modal.classList.contains("show")).toBe(false);
    });
    it("runs a topic when its item is clicked",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.openCommandPalette();
        typeTerm("deriv");
        resultButtons()[0].click();
        expect(hoisted.selectTopic).toHaveBeenCalledWith("derivatives");
        expect(modal.classList.contains("hidden")).toBe(true);
        expect(modal.classList.contains("show")).toBe(false);
    });
    it("closes on Escape",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.openCommandPalette();
        pressKey("Escape");
        expect(modal.classList.contains("hidden")).toBe(true);
        expect(modal.classList.contains("show")).toBe(false);
    });
    it("ignores unrelated keys in the palette",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.openCommandPalette();
        let event=pressKey("a");
        expect(event.defaultPrevented).toBe(false);
        expect(modal.classList.contains("show")).toBe(true);
        expect(resultButtons()[0].getAttribute("aria-selected")).toBe("true");
    });
    it("ignores navigation and Enter when the palette is closed",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        typeTerm("");
        let enter=pressKey("Enter");
        expect(enter.defaultPrevented).toBe(false);
        expect(actionSpies.get("genQ")).not.toHaveBeenCalled();
        let down=pressKey("ArrowDown");
        expect(down.defaultPrevented).toBe(false);
        expect(modal.classList.contains("show")).toBe(false);
    });
    it("ignores keyboard input when the modal element is missing",async()=>{
        hoisted.elements.delete("command-palette-modal");
        let palette=await loadPalette();
        palette.initCommandPalette();
        typeTerm("");
        let enter=pressKey("Enter");
        expect(enter.defaultPrevented).toBe(false);
        expect(actionSpies.get("genQ")).not.toHaveBeenCalled();
    });
    it("ignores arrow, Enter, and Escape when there are no results",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.openCommandPalette();
        typeTerm("zzzz");
        expect(resultButtons().length).toBe(0);
        expect(pressKey("ArrowUp").defaultPrevented).toBe(true);
        expect(pressKey("ArrowDown").defaultPrevented).toBe(true);
        expect(pressKey("Enter").defaultPrevented).toBe(true);
        expect(hoisted.selectTopic).not.toHaveBeenCalled();
        for(let spy of actionSpies.values()) expect(spy).not.toHaveBeenCalled();
        expect(modal.classList.contains("show")).toBe(true);
    });
    it("does not throw when all palette elements are missing",async()=>{
        hoisted.elements.clear();
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.openCommandPalette();
        palette.closeCommandPalette();
        let event=documentKey("k",{ctrlKey:true});
        expect(event.defaultPrevented).toBe(true);
        expect(hoisted.searchTopics).not.toHaveBeenCalled();
    });
    it("opens and renders when the input element is missing",async()=>{
        hoisted.elements.delete("command-palette-input");
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.openCommandPalette();
        expect(modal.classList.contains("show")).toBe(true);
        expect(resultButtons().length).toBe(12);
    });
    it("renders nothing when the results container is missing",async()=>{
        hoisted.elements.delete("command-palette-results");
        let palette=await loadPalette();
        palette.initCommandPalette();
        input.value="stale";
        palette.openCommandPalette();
        expect(input.value).toBe("");
        expect(document.activeElement).toBe(input);
        expect(modal.classList.contains("show")).toBe(true);
    });
    it("skips an action whose target button is absent",async()=>{
        hoisted.elements.delete("genQ");
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.openCommandPalette();
        typeTerm("generate");
        let buttons=resultButtons();
        expect(buttons.length).toBe(1);
        expect(buttons[0].textContent).toBe("Generate question");
        pressKey("Enter");
        expect(modal.classList.contains("hidden")).toBe(true);
        expect(modal.classList.contains("show")).toBe(false);
    });
    it("resets the search and active item when reopened",async()=>{
        let palette=await loadPalette();
        palette.initCommandPalette();
        palette.openCommandPalette();
        pressKey("ArrowDown");
        expect(resultButtons()[1].getAttribute("aria-selected")).toBe("true");
        input.value="theme";
        palette.closeCommandPalette();
        palette.openCommandPalette();
        expect(input.value).toBe("");
        let buttons=resultButtons();
        expect(buttons.length).toBe(12);
        expect(buttons[0].getAttribute("aria-selected")).toBe("true");
        expect(buttons[1].getAttribute("aria-selected")).toBe("false");
    });
});

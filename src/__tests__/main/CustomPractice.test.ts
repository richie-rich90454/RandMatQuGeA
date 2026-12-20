/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const hoisted=vi.hoisted(()=>({
    store:new Map<string,unknown>(),
    read:vi.fn(),
    write:vi.fn(),
    allTopics:vi.fn(),
    searchTopics:vi.fn(),
    selectTopic:vi.fn() as ReturnType<typeof vi.fn>|undefined,
    switchToSingle:vi.fn(),
    generateQuestion:vi.fn(),
    state:{selectedTopic:null as string|null,customTopics:[] as string[]}
}));
vi.mock("../../main/core/DomRegistry.js",()=>({
    dom:{
        getElement:(id: string)=>document.getElementById(id)
    }
}));
vi.mock("../../main/core/StateStore.js",()=>({
    appState:hoisted.state
}));
vi.mock("../../main/services/Storage.js",()=>({
    read:hoisted.read,
    write:hoisted.write
}));
vi.mock("../../main/Topics.js",()=>({
    allTopics:hoisted.allTopics,
    searchTopics:hoisted.searchTopics,
    get selectTopic(){
        return hoisted.selectTopic;
    }
}));
vi.mock("../../main/Events.js",()=>({
    switchToSingle:hoisted.switchToSingle
}));
vi.mock("../../main/Generation.js",()=>({
    generateQuestion:hoisted.generateQuestion
}));
let defaultTopics=[
    {id:"linear_eq",name:"Linear Equations",category:"Algebra"},
    {id:"quadratic",name:"Quadratic Equations",category:"Algebra"},
    {id:"derivatives",name:"Derivatives",category:"Calculus"}
];
function buildShell(): void{
    document.body.innerHTML=`
<button id="custom-sets-btn"></button>
<div id="custom-sets-modal" class="modal hidden"></div>
<button id="custom-sets-close"></button>
<div id="custom-sets-list"></div>
<input id="custom-sets-name">
<input id="custom-sets-search">
<div id="custom-sets-topics"></div>
<p id="custom-sets-status"></p>
<button id="custom-sets-save"></button>
<button id="custom-sets-start-selected"></button>`;
}
function el(id: string): HTMLElement{
    return document.getElementById(id) as HTMLElement;
}
function input(id: string): HTMLInputElement{
    return el(id) as HTMLInputElement;
}
function optionButtons(): HTMLButtonElement[]{
    return Array.from(el("custom-sets-topics").children) as HTMLButtonElement[];
}
function topicButton(name: string): HTMLButtonElement{
    let button=optionButtons().find(option=>option.textContent===name);
    if(!button) throw new Error("Missing topic option: "+name);
    return button;
}
function savedRow(name: string): HTMLElement{
    let rows=Array.from(el("custom-sets-list").children) as HTMLElement[];
    let row=rows.find(candidate=>candidate.classList.contains("custom-set-row")&&(candidate.textContent||"").includes(name));
    if(!row) throw new Error("Missing saved row: "+name);
    return row;
}
function rowButton(row: HTMLElement,label: string): HTMLButtonElement{
    let buttons=Array.from(row.querySelectorAll("button")) as HTMLButtonElement[];
    let button=buttons.find(candidate=>candidate.textContent===label);
    if(!button) throw new Error("Missing row button: "+label);
    return button;
}
async function settle(): Promise<void>{
    await new Promise<void>(resolve=>{
        setTimeout(resolve,0);
    });
}
async function loadCustomPractice(): Promise<typeof import("../../main/CustomPractice.js")>{
    return await import("../../main/CustomPractice.js");
}
beforeEach(()=>{
    vi.resetModules();
    document.body.innerHTML="";
    hoisted.store.clear();
    hoisted.state.selectedTopic=null;
    hoisted.state.customTopics=[];
    hoisted.read.mockReset();
    hoisted.read.mockImplementation(async (key: string)=>hoisted.store.get(key));
    hoisted.write.mockReset();
    hoisted.write.mockImplementation(async (key: string,value: unknown)=>{
        hoisted.store.set(key,value);
    });
    hoisted.allTopics.mockReset();
    hoisted.allTopics.mockImplementation(()=>defaultTopics.slice());
    hoisted.searchTopics.mockReset();
    hoisted.searchTopics.mockImplementation((term: string)=>{
        let query=term.toLowerCase();
        return defaultTopics.filter(topic=>topic.name.toLowerCase().includes(query)||topic.category.toLowerCase().includes(query)||topic.id.toLowerCase().includes(query));
    });
    hoisted.selectTopic=vi.fn();
    hoisted.switchToSingle.mockReset();
    hoisted.generateQuestion.mockReset();
    hoisted.generateQuestion.mockResolvedValue(undefined);
    buildShell();
});
afterEach(()=>{
    vi.restoreAllMocks();
});
describe("custom practice dialog",()=>{
    it("opens, loads sets lazily, renders topics, and closes",async()=>{
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        expect(hoisted.read).not.toHaveBeenCalled();
        input("custom-sets-search").value="stale";
        input("custom-sets-name").value="stale";
        el("custom-sets-btn").click();
        await settle();
        expect(el("custom-sets-modal").classList.contains("hidden")).toBe(false);
        expect(el("custom-sets-modal").classList.contains("show")).toBe(true);
        expect(hoisted.read).toHaveBeenCalledWith("customSets");
        expect(hoisted.read).toHaveBeenCalledTimes(1);
        expect(input("custom-sets-search").value).toBe("");
        expect(input("custom-sets-name").value).toBe("");
        expect(document.activeElement).toBe(el("custom-sets-search"));
        expect(optionButtons().length).toBe(3);
        expect(optionButtons()[0].className).toBe("custom-topic-option");
        expect(optionButtons()[0].textContent).toBe("Linear Equations");
        expect(optionButtons()[0].getAttribute("aria-pressed")).toBe("false");
        expect(el("custom-sets-list").textContent).toContain("No saved sets yet.");
        expect(el("custom-sets-status").textContent).toBe("");
        el("custom-sets-close").click();
        expect(el("custom-sets-modal").classList.contains("hidden")).toBe(true);
        expect(el("custom-sets-modal").classList.contains("show")).toBe(false);
        el("custom-sets-btn").click();
        await settle();
        expect(el("custom-sets-modal").classList.contains("show")).toBe(true);
        expect(hoisted.read).toHaveBeenCalledTimes(1);
    });
    it("initializes only once",async()=>{
        let cp=await loadCustomPractice();
        let trigger=el("custom-sets-btn");
        let addSpy=vi.spyOn(trigger,"addEventListener");
        cp.initCustomPractice();
        cp.initCustomPractice();
        expect(addSpy).toHaveBeenCalledTimes(1);
        trigger.click();
        await settle();
        expect(el("custom-sets-modal").classList.contains("show")).toBe(true);
    });
    it("handles a missing dialog when opening and closing",async()=>{
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-modal").remove();
        el("custom-sets-btn").click();
        el("custom-sets-close").click();
        await settle();
        expect(document.getElementById("custom-sets-modal")).toBeNull();
        expect(hoisted.switchToSingle).not.toHaveBeenCalled();
    });
    it("does nothing when none of its elements exist at init",async()=>{
        document.body.innerHTML="";
        let cp=await loadCustomPractice();
        expect(()=>cp.initCustomPractice()).not.toThrow();
    });
    it("renders topics when the search input is absent and saves an empty name when the name input is missing",async()=>{
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        input("custom-sets-search").remove();
        input("custom-sets-name").remove();
        el("custom-sets-btn").click();
        await settle();
        expect(el("custom-sets-modal").classList.contains("show")).toBe(true);
        expect(optionButtons().length).toBe(3);
        el("custom-sets-save").click();
        await settle();
        expect(el("custom-sets-status").textContent).toBe("Enter a name for the set.");
        expect(hoisted.write).not.toHaveBeenCalled();
    });
    it("skips the saved list when its container is absent",async()=>{
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-list").remove();
        el("custom-sets-btn").click();
        await settle();
        expect(el("custom-sets-modal").classList.contains("show")).toBe(true);
    });
    it("skips picker rendering when the topic container is absent",async()=>{
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-topics").remove();
        el("custom-sets-btn").click();
        await settle();
        expect(el("custom-sets-modal").classList.contains("show")).toBe(true);
    });
    it("tolerates a missing status element",async()=>{
        el("custom-sets-status").remove();
        let cp=await loadCustomPractice();
        expect(await cp.saveSet("",[])).toBe(false);
    });
    it("toggles a topic option and keeps its pressed state across a search",async()=>{
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-btn").click();
        await settle();
        let quadratic=topicButton("Quadratic Equations");
        expect(quadratic.getAttribute("aria-pressed")).toBe("false");
        quadratic.click();
        expect(quadratic.getAttribute("aria-pressed")).toBe("true");
        quadratic.click();
        expect(quadratic.getAttribute("aria-pressed")).toBe("false");
        quadratic.click();
        expect(quadratic.getAttribute("aria-pressed")).toBe("true");
        input("custom-sets-search").value="  quad  ";
        input("custom-sets-search").dispatchEvent(new Event("input",{bubbles:true}));
        await settle();
        expect(hoisted.searchTopics).toHaveBeenCalledWith("quad");
        expect(optionButtons().length).toBe(1);
        expect(topicButton("Quadratic Equations").getAttribute("aria-pressed")).toBe("true");
    });
    it("limits the empty-search picker to the first forty topics",async()=>{
        hoisted.allTopics.mockReturnValue(Array.from({length:45},(_,index)=>({
            id:"topic_"+index,
            name:"Topic "+index,
            category:"Algebra"
        })));
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-btn").click();
        await settle();
        expect(optionButtons().length).toBe(40);
        expect(optionButtons()[0].textContent).toBe("Topic 0");
        expect(optionButtons()[39].textContent).toBe("Topic 39");
    });
    it("saves selected topics under a trimmed name and renders the saved row",async()=>{
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-btn").click();
        await settle();
        topicButton("Linear Equations").click();
        topicButton("Derivatives").click();
        input("custom-sets-name").value="  Calculus Review  ";
        el("custom-sets-save").click();
        await settle();
        expect(hoisted.write).toHaveBeenCalledWith("customSets",[{name:"Calculus Review",topics:["linear_eq","derivatives"]}]);
        expect(el("custom-sets-status").textContent).toBe("Saved \"Calculus Review\".");
        let row=savedRow("Calculus Review");
        expect(row.classList.contains("custom-set-row")).toBe(true);
        expect(row.querySelector(".custom-set-name")!.textContent).toBe("Calculus Review");
        expect(rowButton(row,"Practice").textContent).toBe("Practice");
        expect(rowButton(row,"Delete").textContent).toBe("Delete");
    });
    it("rejects saving a whitespace-only name from the dialog",async()=>{
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-btn").click();
        await settle();
        input("custom-sets-name").value="   ";
        el("custom-sets-save").click();
        await settle();
        expect(el("custom-sets-status").textContent).toBe("Enter a name for the set.");
        expect(hoisted.write).not.toHaveBeenCalled();
    });
    it("deletes a saved set from its row",async()=>{
        hoisted.store.set("customSets",[{name:"Saved Set",topics:["linear_eq"]}]);
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-btn").click();
        await settle();
        rowButton(savedRow("Saved Set"),"Delete").click();
        await settle();
        expect(hoisted.write).toHaveBeenCalledWith("customSets",[]);
        expect(el("custom-sets-status").textContent).toBe("Deleted \"Saved Set\".");
        expect(el("custom-sets-list").textContent).toContain("No saved sets yet.");
    });
    it("reports a failed delete and keeps the row",async()=>{
        hoisted.store.set("customSets",[{name:"Saved Set",topics:["linear_eq"]}]);
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-btn").click();
        await settle();
        hoisted.write.mockRejectedValueOnce(new Error("write failed"));
        let consoleSpy=vi.spyOn(console,"error").mockImplementation(()=>{});
        rowButton(savedRow("Saved Set"),"Delete").click();
        await settle();
        expect(el("custom-sets-status").textContent).toBe("Could not delete the set.");
        expect(consoleSpy).toHaveBeenCalledWith("customSets: failed to delete set:",expect.any(Error));
        expect(savedRow("Saved Set")).toBeTruthy();
    });
    it("practices the selected topics from the picker",async()=>{
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-btn").click();
        await settle();
        topicButton("Linear Equations").click();
        topicButton("Derivatives").click();
        let duringSelect: string[]|null=null;
        hoisted.selectTopic!.mockImplementation(()=>{
            duringSelect=hoisted.state.customTopics.slice();
        });
        el("custom-sets-start-selected").click();
        await settle();
        expect(duringSelect).toEqual([]);
        expect(hoisted.state.customTopics).toEqual(["linear_eq","derivatives"]);
        expect(hoisted.selectTopic).toHaveBeenCalledWith("linear_eq");
        expect(el("custom-sets-modal").classList.contains("hidden")).toBe(true);
        expect(el("custom-sets-modal").classList.contains("show")).toBe(false);
        expect(hoisted.switchToSingle).toHaveBeenCalledTimes(1);
        expect(hoisted.generateQuestion).toHaveBeenCalledWith("linear_eq");
    });
    it("falls back to the selected topic when Topics.selectTopic is unavailable",async()=>{
        hoisted.selectTopic=undefined;
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-btn").click();
        await settle();
        topicButton("Linear Equations").click();
        el("custom-sets-start-selected").click();
        await settle();
        expect(hoisted.state.selectedTopic).toBe("linear_eq");
        expect(hoisted.state.customTopics).toEqual(["linear_eq"]);
        expect(hoisted.switchToSingle).toHaveBeenCalledTimes(1);
        expect(hoisted.generateQuestion).toHaveBeenCalledTimes(1);
    });
    it("requires a selected topic before practicing",async()=>{
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-btn").click();
        await settle();
        el("custom-sets-start-selected").click();
        await settle();
        expect(el("custom-sets-status").textContent).toBe("Select at least one topic to practice.");
        expect(el("custom-sets-modal").classList.contains("show")).toBe(true);
        expect(hoisted.selectTopic).not.toHaveBeenCalled();
        expect(hoisted.switchToSingle).not.toHaveBeenCalled();
        expect(hoisted.generateQuestion).not.toHaveBeenCalled();
    });
    it("practices a saved set from its row",async()=>{
        hoisted.store.set("customSets",[{name:"Review",topics:["quadratic","derivatives"]}]);
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-btn").click();
        await settle();
        rowButton(savedRow("Review"),"Practice").click();
        await settle();
        expect(hoisted.state.customTopics).toEqual(["quadratic","derivatives"]);
        expect(hoisted.selectTopic).toHaveBeenCalledWith("quadratic");
        expect(el("custom-sets-modal").classList.contains("hidden")).toBe(true);
        expect(el("custom-sets-modal").classList.contains("show")).toBe(false);
        expect(hoisted.switchToSingle).toHaveBeenCalledTimes(1);
        expect(hoisted.generateQuestion).toHaveBeenCalledTimes(1);
    });
    it("reports a generation failure when starting practice",async()=>{
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        el("custom-sets-btn").click();
        await settle();
        topicButton("Linear Equations").click();
        hoisted.generateQuestion.mockRejectedValueOnce(new Error("generation failed"));
        let consoleSpy=vi.spyOn(console,"error").mockImplementation(()=>{});
        el("custom-sets-start-selected").click();
        await settle();
        expect(el("custom-sets-status").textContent).toBe("Could not start practice.");
        expect(consoleSpy).toHaveBeenCalledWith("customSets: failed to start practice:",expect.any(Error));
        expect(el("custom-sets-modal").classList.contains("hidden")).toBe(false);
        expect(el("custom-sets-modal").classList.contains("show")).toBe(true);
        expect(hoisted.switchToSingle).toHaveBeenCalledTimes(1);
    });
    it("reports a picker failure when topics cannot be listed",async()=>{
        hoisted.allTopics.mockImplementationOnce(()=>{
            throw new Error("topics failed");
        });
        let cp=await loadCustomPractice();
        cp.initCustomPractice();
        let consoleSpy=vi.spyOn(console,"error").mockImplementation(()=>{});
        el("custom-sets-btn").click();
        await settle();
        expect(el("custom-sets-status").textContent).toBe("Could not load topics.");
        expect(consoleSpy).toHaveBeenCalledWith("customSets: failed to load topics:",expect.any(Error));
    });
});
describe("custom practice storage helpers",()=>{
    it("tolerates malformed stored sets",async()=>{
        hoisted.store.set("customSets",{not:"an array"});
        let cp=await loadCustomPractice();
        expect(await cp.loadSets()).toEqual([]);
        hoisted.store.set("customSets",[
            null,
            "junk",
            {topics:["linear_eq"]},
            {name:"   ",topics:["linear_eq"]},
            {name:"BadTopics",topics:"nope"},
            {name:"  Mixed  ",topics:[" linear_eq ",7,"","quadratic"]}
        ]);
        let loaded=await cp.loadSets();
        expect(loaded).toEqual([{name:"Mixed",topics:["linear_eq","quadratic"]}]);
    });
    it("validates set names and topics before writing",async()=>{
        let cp=await loadCustomPractice();
        expect(await cp.saveSet("   ",["linear_eq"])).toBe(false);
        expect(el("custom-sets-status").textContent).toBe("Enter a name for the set.");
        expect(await cp.saveSet("Set",[])).toBe(false);
        expect(el("custom-sets-status").textContent).toBe("Select at least one valid topic.");
        expect(await cp.saveSet("Set","linear_eq" as unknown as string[])).toBe(false);
        expect(await cp.saveSet("Set",[7] as unknown as string[])).toBe(false);
        expect(await cp.saveSet("Set",[""])).toBe(false);
        expect(await cp.saveSet("Set",["not_a_topic"])).toBe(false);
        expect(hoisted.write).not.toHaveBeenCalled();
    });
    it("trims, deduplicates, preserves other sets, and replaces a same-name set",async()=>{
        hoisted.store.set("customSets",[{name:"Existing",topics:["linear_eq"]}]);
        let cp=await loadCustomPractice();
        expect(await cp.saveSet("  My Set  ",[" linear_eq ","linear_eq","quadratic"])).toBe(true);
        expect(hoisted.store.get("customSets")).toEqual([
            {name:"Existing",topics:["linear_eq"]},
            {name:"My Set",topics:["linear_eq","quadratic"]}
        ]);
        expect(el("custom-sets-status").textContent).toBe("Saved \"My Set\".");
        expect(await cp.saveSet("My Set",["derivatives"])).toBe(true);
        expect(hoisted.store.get("customSets")).toEqual([
            {name:"Existing",topics:["linear_eq"]},
            {name:"My Set",topics:["derivatives"]}
        ]);
        expect(hoisted.read).toHaveBeenCalledTimes(1);
    });
    it("reports a storage write failure when saving",async()=>{
        hoisted.write.mockRejectedValueOnce(new Error("write failed"));
        let cp=await loadCustomPractice();
        let consoleSpy=vi.spyOn(console,"error").mockImplementation(()=>{});
        expect(await cp.saveSet("Fail",["linear_eq"])).toBe(false);
        expect(el("custom-sets-status").textContent).toBe("Could not save the set.");
        expect(consoleSpy).toHaveBeenCalledWith("customSets: failed to save set:",expect.any(Error));
    });
    it("loads stored sets before deleting when none are loaded",async()=>{
        hoisted.store.set("customSets",[
            {name:"Keep",topics:["linear_eq"]},
            {name:"Drop",topics:["quadratic"]}
        ]);
        let cp=await loadCustomPractice();
        await cp.deleteSet(" Drop ");
        expect(hoisted.read).toHaveBeenCalledWith("customSets");
        expect(hoisted.store.get("customSets")).toEqual([{name:"Keep",topics:["linear_eq"]}]);
        expect(el("custom-sets-status").textContent).toBe("Deleted \"Drop\".");
    });
    it("reports a storage read failure when loading",async()=>{
        hoisted.read.mockRejectedValueOnce(new Error("read failed"));
        let cp=await loadCustomPractice();
        let consoleSpy=vi.spyOn(console,"error").mockImplementation(()=>{});
        expect(await cp.loadSets()).toEqual([]);
        expect(el("custom-sets-status").textContent).toBe("Could not load saved sets.");
        expect(consoleSpy).toHaveBeenCalledWith("customSets: failed to load saved sets:",expect.any(Error));
    });
    it("reports and clears the active custom topics",async()=>{
        let cp=await loadCustomPractice();
        hoisted.state.customTopics=["linear_eq","quadratic"];
        let active=cp.getActiveCustomTopics();
        expect(active).toEqual(["linear_eq","quadratic"]);
        active.push("derivatives");
        expect(cp.getActiveCustomTopics()).toEqual(["linear_eq","quadratic"]);
        cp.clearActiveCustomTopics();
        expect(hoisted.state.customTopics).toEqual([]);
        expect(cp.getActiveCustomTopics()).toEqual([]);
    });
});

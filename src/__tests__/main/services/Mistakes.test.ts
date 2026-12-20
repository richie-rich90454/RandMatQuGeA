/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const h=vi.hoisted(()=>({
    elements:new Map<string,HTMLElement>(),
    read:vi.fn(),
    write:vi.fn(),
    topicName:vi.fn((id:string)=>id),
    selectTopic:vi.fn(),
    switchToSingle:vi.fn(),
    generateQuestion:vi.fn(async()=>{}),
    hasSwitchToSingle:true
}));
vi.mock("../../../main/core/DomRegistry.js",()=>({
    dom:{getElement:(id:string)=>h.elements.get(id)??null}
}));
vi.mock("../../../main/services/Storage.js",()=>({
    read:h.read,
    write:h.write
}));
vi.mock("../../../main/Topics.js",()=>({
    topicName:h.topicName,
    selectTopic:h.selectTopic
}));
vi.mock("../../../main/Events.js",()=>({
    get switchToSingle(){ return h.hasSwitchToSingle?h.switchToSingle:undefined; }
}));
vi.mock("../../../main/Generation.js",()=>({
    generateQuestion:h.generateQuestion
}));
type MistakesModule=typeof import("../../../main/services/Mistakes.js");
type MistakeEntry=import("../../../main/services/Mistakes.js").MistakeEntry;
let mistakes:MistakesModule;
function makeEntry(overrides:Partial<MistakeEntry>={}):MistakeEntry{
    return{topicId:"linear_eq",subskill:"two_step",latex:"x+1=2",correct:"1",chosen:"2",...overrides};
}
function buildDom():void{
    document.body.innerHTML="";
    h.elements=new Map();
    let open=document.createElement("button");
    open.id="mistakes-btn";
    let close=document.createElement("button");
    close.id="mistakes-close";
    let clear=document.createElement("button");
    clear.id="mistakes-clear";
    let modal=document.createElement("div");
    modal.id="mistakes-modal";
    modal.className="modal hidden";
    let list=document.createElement("div");
    list.id="mistakes-list";
    document.body.append(open,close,clear,modal,list);
    h.elements.set("mistakes-btn",open);
    h.elements.set("mistakes-close",close);
    h.elements.set("mistakes-clear",clear);
    h.elements.set("mistakes-modal",modal);
    h.elements.set("mistakes-list",list);
}
function get(id:string):HTMLElement{
    return h.elements.get(id) as HTMLElement;
}
beforeEach(async()=>{
    vi.clearAllMocks();
    h.hasSwitchToSingle=true;
    h.read.mockReset();
    h.read.mockResolvedValue(undefined);
    h.write.mockReset();
    h.write.mockResolvedValue(undefined);
    h.topicName.mockReset();
    h.topicName.mockImplementation((id:string)=>id==="linear_eq"?"Linear Equations":id);
    h.selectTopic.mockReset();
    h.switchToSingle.mockReset();
    h.generateQuestion.mockReset();
    h.generateQuestion.mockResolvedValue(undefined);
    vi.spyOn(console,"warn").mockImplementation(()=>{});
    vi.spyOn(console,"error").mockImplementation(()=>{});
    buildDom();
    vi.resetModules();
    mistakes=await import("../../../main/services/Mistakes.js");
});
afterEach(()=>{
    vi.restoreAllMocks();
    vi.resetModules();
});
describe("recording mistakes",()=>{
    it("records a mistake and saves it through storage",async()=>{
        let entry=makeEntry();
        await mistakes.recordMistake(entry);
        expect(mistakes.mistakeCount()).toBe(1);
        expect(mistakes.listMistakes()).toEqual([entry]);
        expect(h.read).toHaveBeenCalledWith("mistakes");
        expect(h.write).toHaveBeenCalledWith("mistakes",[entry]);
        let copy=mistakes.listMistakes();
        copy.pop();
        expect(mistakes.mistakeCount()).toBe(1);
    });
    it("ignores entries missing a topic, latex, or correct answer",async()=>{
        await mistakes.recordMistake(null as unknown as MistakeEntry);
        await mistakes.recordMistake(makeEntry({topicId:""}));
        await mistakes.recordMistake(makeEntry({latex:""}));
        await mistakes.recordMistake(makeEntry({correct:""}));
        expect(mistakes.mistakeCount()).toBe(0);
        expect(mistakes.listMistakes()).toEqual([]);
        expect(h.read).not.toHaveBeenCalled();
        expect(h.write).not.toHaveBeenCalled();
    });
    it("skips only consecutive identical latex and keeps later repeats",async()=>{
        await mistakes.recordMistake(makeEntry({latex:"q1"}));
        await mistakes.recordMistake(makeEntry({latex:"q1",subskill:"other"}));
        expect(mistakes.mistakeCount()).toBe(1);
        expect(h.write).toHaveBeenCalledTimes(1);
        await mistakes.recordMistake(makeEntry({latex:"q2"}));
        await mistakes.recordMistake(makeEntry({latex:"q1"}));
        expect(mistakes.listMistakes().map(entry=>entry.latex)).toEqual(["q1","q2","q1"]);
        expect(h.read).toHaveBeenCalledTimes(1);
    });
    it("keeps only the 50 newest mistakes",async()=>{
        for(let index=0; index<51; index++) await mistakes.recordMistake(makeEntry({latex:"q"+index}));
        let listed=mistakes.listMistakes();
        expect(listed).toHaveLength(50);
        expect(listed[0].latex).toBe("q50");
        expect(listed[49].latex).toBe("q1");
    });
    it("keeps a recorded mistake visible when the durable write fails",async()=>{
        let error=new Error("disk full");
        h.write.mockRejectedValue(error);
        await mistakes.recordMistake(makeEntry({latex:"keep me"}));
        expect(mistakes.mistakeCount()).toBe(1);
        expect(mistakes.listMistakes()[0].latex).toBe("keep me");
        expect(console.warn).toHaveBeenCalledWith("Could not save the mistakes notebook:",error);
        await mistakes.refreshMistakes();
        let list=get("mistakes-list");
        expect(list.querySelectorAll(".mistake-item")).toHaveLength(1);
        expect(list.textContent).toContain("keep me");
    });
});
describe("loading and rendering mistakes",()=>{
    it("loads stored mistakes and keeps only the newest 50",async()=>{
        let stored=Array.from({length:60},(_,index)=>makeEntry({latex:"stored"+index}));
        h.read.mockResolvedValue(stored);
        await mistakes.refreshMistakes();
        expect(mistakes.mistakeCount()).toBe(50);
        expect(mistakes.listMistakes()[0].latex).toBe("stored0");
        expect(mistakes.listMistakes()[49].latex).toBe("stored49");
        expect(get("mistakes-list").querySelectorAll(".mistake-item")).toHaveLength(50);
    });
    it("shows an empty state when the notebook has no entries",async()=>{
        h.read.mockResolvedValue(undefined);
        await mistakes.refreshMistakes();
        let list=get("mistakes-list");
        expect(list.children).toHaveLength(1);
        expect(list.textContent).toContain("No mistakes recorded yet.");
    });
    it("reports a failed load and still shows the empty state",async()=>{
        let error=new Error("read refused");
        h.read.mockRejectedValue(error);
        await mistakes.refreshMistakes();
        expect(console.warn).toHaveBeenCalledWith("Could not load the mistakes notebook:",error);
        expect(get("mistakes-list").textContent).toContain("No mistakes recorded yet.");
    });
    it("returns quietly when the list element is missing",async()=>{
        h.elements.delete("mistakes-list");
        await expect(mistakes.refreshMistakes()).resolves.toBeUndefined();
        expect(h.read).toHaveBeenCalledWith("mistakes");
    });
    it("renders topic names, human sub-skills, answers, and retry buttons",async()=>{
        h.read.mockResolvedValue([
            makeEntry({topicId:"linear_eq",subskill:"solve_two_step",latex:"x+1=2",correct:"1",chosen:"2"}),
            makeEntry({topicId:"geometry",subskill:undefined,latex:"A=pi r^2",correct:"pi r^2",chosen:undefined})
        ]);
        await mistakes.refreshMistakes();
        expect(h.topicName).toHaveBeenNthCalledWith(1,"linear_eq");
        expect(h.topicName).toHaveBeenNthCalledWith(2,"geometry");
        let rows=get("mistakes-list").querySelectorAll<HTMLElement>(".mistake-item");
        expect(rows).toHaveLength(2);
        expect(rows[0].querySelector(".mistake-topic")?.textContent).toBe("Linear Equations");
        expect(rows[0].querySelector(".mistake-subskill")?.textContent).toBe("solve two step");
        expect(rows[0].querySelector(".mistake-question")?.textContent).toBe("x+1=2");
        expect(rows[0].querySelector(".mistake-correct")?.textContent).toBe("Correct answer: 1");
        expect(rows[0].querySelector(".mistake-chosen")?.textContent).toBe("Chosen answer: 2");
        expect(rows[1].querySelector(".mistake-subskill")).toBeNull();
        expect(rows[1].querySelector(".mistake-chosen")).toBeNull();
        expect(rows[1].querySelector(".mistake-topic")?.textContent).toBe("geometry");
        let buttons=get("mistakes-list").querySelectorAll<HTMLButtonElement>(".mistake-retry");
        expect(buttons).toHaveLength(2);
        expect(buttons[0].textContent).toBe("Retry");
    });
    it("renders stored text with textContent so markup stays inert",async()=>{
        h.topicName.mockImplementation(()=>"<img id=\"evil-topic\">");
        h.read.mockResolvedValue([
            makeEntry({
                subskill:"a_b",
                latex:"<img id=\"evil-question\">",
                correct:"<script>bad()</script>",
                chosen:"<b id=\"evil-chosen\">x</b>"
            })
        ]);
        await mistakes.refreshMistakes();
        let list=get("mistakes-list");
        expect(list.querySelector("img")).toBeNull();
        expect(list.querySelector("script")).toBeNull();
        expect(list.querySelector("b")).toBeNull();
        expect(list.textContent).toContain("<img id=\"evil-question\">");
        expect(list.textContent).toContain("<script>bad()</script>");
    });
    it("warns when rendering a row fails",async()=>{
        let error=new Error("topic lookup failed");
        h.read.mockResolvedValue([makeEntry()]);
        h.topicName.mockImplementation(()=>{ throw error; });
        await mistakes.refreshMistakes();
        expect(console.warn).toHaveBeenCalledWith("Could not refresh the mistakes notebook:",error);
    });
});
describe("notebook controls",()=>{
    it("opens the modal and refreshes the list, then closes from the close button",async()=>{
        mistakes.initMistakes();
        get("mistakes-btn").click();
        let modal=get("mistakes-modal");
        expect(modal.classList.contains("show")).toBe(true);
        expect(modal.hidden).toBe(false);
        expect(modal.classList.contains("hidden")).toBe(false);
        await vi.waitFor(()=>expect(get("mistakes-list").textContent).toContain("No mistakes recorded yet."));
        get("mistakes-close").click();
        expect(modal.classList.contains("show")).toBe(false);
        expect(modal.hidden).toBe(true);
        expect(modal.classList.contains("hidden")).toBe(true);
    });
    it("clears the notebook and storage from the clear button",async()=>{
        await mistakes.recordMistake(makeEntry());
        mistakes.initMistakes();
        get("mistakes-btn").click();
        await vi.waitFor(()=>expect(get("mistakes-list").querySelectorAll(".mistake-item")).toHaveLength(1));
        get("mistakes-clear").click();
        await vi.waitFor(()=>expect(get("mistakes-list").textContent).toContain("No mistakes recorded yet."));
        expect(mistakes.mistakeCount()).toBe(0);
        expect(mistakes.listMistakes()).toEqual([]);
        expect(h.write).toHaveBeenLastCalledWith("mistakes",[]);
    });
    it("does not stack listeners on a second initialization",()=>{
        let openBtn=get("mistakes-btn");
        let spy=vi.spyOn(openBtn,"addEventListener");
        mistakes.initMistakes();
        mistakes.initMistakes();
        expect(spy).toHaveBeenCalledTimes(1);
    });
    it("tolerates missing controls during initialization",()=>{
        h.elements.clear();
        expect(()=>mistakes.initMistakes()).not.toThrow();
    });
    it("tolerates a missing modal when opening and closing",async()=>{
        h.elements.delete("mistakes-modal");
        mistakes.initMistakes();
        get("mistakes-btn").click();
        await vi.waitFor(()=>expect(get("mistakes-list").textContent).toContain("No mistakes recorded yet."));
        expect(()=>get("mistakes-close").click()).not.toThrow();
    });
});
describe("retrying a mistake",()=>{
    it("closes the modal, selects the topic, switches to Single mode, and generates a question",async()=>{
        h.read.mockResolvedValue([makeEntry({topicId:"linear_eq",latex:"retry me"})]);
        await mistakes.refreshMistakes();
        let modal=get("mistakes-modal");
        modal.classList.add("show");
        modal.hidden=false;
        modal.classList.remove("hidden");
        let retry=get("mistakes-list").querySelector<HTMLButtonElement>(".mistake-retry");
        expect(retry).not.toBeNull();
        retry!.click();
        expect(modal.classList.contains("show")).toBe(false);
        expect(modal.hidden).toBe(true);
        expect(modal.classList.contains("hidden")).toBe(true);
        await vi.waitFor(()=>expect(h.generateQuestion).toHaveBeenCalledWith("linear_eq"));
        expect(h.selectTopic).toHaveBeenCalledWith("linear_eq");
        expect(h.switchToSingle).toHaveBeenCalledTimes(1);
    });
    it("retries even when the events module has no switchToSingle",async()=>{
        h.hasSwitchToSingle=false;
        h.read.mockResolvedValue([makeEntry({topicId:"geometry",latex:"retry me"})]);
        await mistakes.refreshMistakes();
        get("mistakes-list").querySelector<HTMLButtonElement>(".mistake-retry")!.click();
        await vi.waitFor(()=>expect(h.generateQuestion).toHaveBeenCalledWith("geometry"));
        expect(h.selectTopic).toHaveBeenCalledWith("geometry");
        expect(h.switchToSingle).not.toHaveBeenCalled();
    });
    it("warns when generating the retry question fails",async()=>{
        let error=new Error("generation failed");
        h.read.mockResolvedValue([makeEntry({topicId:"linear_eq"})]);
        await mistakes.refreshMistakes();
        h.generateQuestion.mockRejectedValue(error);
        get("mistakes-list").querySelector<HTMLButtonElement>(".mistake-retry")!.click();
        await vi.waitFor(()=>expect(console.warn).toHaveBeenCalledWith("Could not retry the missed question:",error));
        expect(h.selectTopic).toHaveBeenCalledWith("linear_eq");
    });
});

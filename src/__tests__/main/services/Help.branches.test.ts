/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const h=vi.hoisted(()=>({
    hintPanel:null as HTMLElement|null,
    showHintBtn:null as HTMLButtonElement|null,
    showSolutionBtn:null as HTMLElement|null,
    confidenceRow:null as HTMLElement|null,
    buttons:[] as HTMLButtonElement[],
    recordReview:vi.fn()
}));
vi.mock("../../../main/core/DomRegistry.js",()=>{
    h.hintPanel=document.createElement("div");
    h.showHintBtn=document.createElement("button");
    h.showSolutionBtn=document.createElement("button");
    h.confidenceRow=document.createElement("div");
    h.buttons=["low","medium","high"].map(value=>{
        let button=document.createElement("button");
        button.dataset.confidence=value;
        return button;
    });
    return{dom:{help:{
        get hintPanel(){return h.hintPanel;},
        get showHintBtn(){return h.showHintBtn;},
        get showSolutionBtn(){return h.showSolutionBtn;},
        get confidenceRow(){return h.confidenceRow;},
        get confidenceButtons(){return h.buttons;}
    }}};
});
vi.mock("../../../main/services/ReviewStore.js",()=>({
    recordReview:(...args: unknown[])=>h.recordReview(...args)
}));
type HelpModule=typeof import("../../../main/services/Help.js");
type StateModule=typeof import("../../../main/core/QuestionState.js");
let help:HelpModule;
let stateModule:StateModule;
async function boot():Promise<void>{
    vi.resetModules();
    help=await import("../../../main/services/Help.js");
    stateModule=await import("../../../main/core/QuestionState.js");
}
function dto(overrides: Record<string,unknown>={}){
    return{latex:"\\[2+2\\]",correct:"4",...overrides};
}
function resetElements():void{
    h.hintPanel=document.createElement("div");
    h.showHintBtn=document.createElement("button");
    h.showSolutionBtn=document.createElement("button");
    h.confidenceRow=document.createElement("div");
    h.buttons=["low","medium","high"].map(value=>{
        let button=document.createElement("button");
        button.dataset.confidence=value;
        return button;
    });
}
beforeEach(async()=>{
    resetElements();
    h.recordReview.mockReset();
    h.recordReview.mockResolvedValue({topicId:"t",due:0,priority:1,intervalDays:0,reason:"r"});
    vi.spyOn(console,"warn").mockImplementation(()=>{});
    await boot();
});
afterEach(()=>{
    vi.useRealTimers();
    vi.restoreAllMocks();
});
describe("the choices offered",()=>{
    it("offers all three levels after a wrong answer and two after a correct one",()=>{
        expect(help.confidenceChoices(false)).toEqual(["low","medium","high"]);
        expect(help.confidenceChoices(true)).toEqual(["low","high"]);
    });
});
describe("preparing a question",()=>{
    it("resets the ladder, the panel, the buttons and the confidence",()=>{
        h.showHintBtn!.disabled=true;
        stateModule.questionState.confidence="high";
        help.prepare(dto({expectedFormat:"Enter a number",misconception:"adding instead",solution:["subtract first"]}));
        expect(h.hintPanel!.innerHTML).toBe("");
        expect(h.hintPanel!.classList.contains("hidden")).toBe(true);
        expect(h.showHintBtn!.disabled).toBe(false);
        expect(h.showHintBtn!.textContent).toBe("Hint");
        expect(h.showSolutionBtn!.classList.contains("hidden")).toBe(false);
        expect(stateModule.questionState.confidence).toBeUndefined();
    });
    it("disables the hint button and hides the solution when the question has nothing to show",()=>{
        help.prepare(dto({correct:"42"}));
        expect(h.showSolutionBtn!.classList.contains("hidden")).toBe(true);
        expect(h.showHintBtn!.disabled).toBe(false);
        help.revealSolution();
        expect(h.hintPanel!.textContent).toContain("one step");
    });
    it("survives every help element being absent",()=>{
        h.hintPanel=null;
        h.showHintBtn=null;
        h.showSolutionBtn=null;
        h.confidenceRow=null;
        h.buttons=[];
        expect(()=>help.prepare(dto({hints:{rungs:["a"],concede:"b"}}))).not.toThrow();
        expect(stateModule.questionState.subSkill).toBeUndefined();
    });
});
describe("the hint ladder",()=>{
    it("does nothing before a question has been prepared",()=>{
        expect(()=>help.reveal()).not.toThrow();
    });
    it("reveals one rung at a time and then concedes the answer",()=>{
        help.prepare(dto({expectedFormat:"Enter a number",misconception:"adding instead"}));
        help.reveal();
        expect(h.hintPanel!.querySelectorAll(".hint-row")).toHaveLength(1);
        expect(h.showHintBtn!.textContent).toBe("Next hint");
        help.reveal();
        help.reveal();
        expect(h.showHintBtn!.textContent).toBe("Show the answer");
        help.reveal();
        expect(h.hintPanel!.querySelectorAll(".hint-row")).toHaveLength(4);
        expect(h.hintPanel!.textContent).toContain("The answer");
        expect(h.showHintBtn!.disabled).toBe(true);
        help.reveal();
        expect(h.hintPanel!.querySelectorAll(".hint-row")).toHaveLength(4);
    });
    it("concedes immediately when the ladder has fewer rungs than the maximum",()=>{
        help.prepare(dto({hints:{rungs:["one rung"],concede:"the answer"}}));
        help.reveal();
        expect(h.showHintBtn!.textContent).toBe("Show the answer");
        help.reveal();
        expect(h.hintPanel!.textContent).toContain("the answer");
        expect(h.showHintBtn!.disabled).toBe(true);
    });
    it("concedes without a hint button to disable",()=>{
        help.prepare(dto({hints:{rungs:["one rung"],concede:"the answer"}}));
        h.showHintBtn=null;
        help.reveal();
        help.reveal();
        expect(h.hintPanel!.textContent).toContain("the answer");
    });
    it("does nothing when the panel is absent",()=>{
        help.prepare(dto({}));
        h.hintPanel=null;
        expect(()=>help.reveal()).not.toThrow();
    });
    it("works when the hint button is absent",()=>{
        help.prepare(dto({}));
        h.showHintBtn=null;
        expect(()=>help.reveal()).not.toThrow();
        expect(h.hintPanel!.querySelectorAll(".hint-row").length).toBeGreaterThan(0);
    });
    it("labels each row with a label and its text",()=>{
        help.prepare(dto({}));
        help.reveal();
        let row=h.hintPanel!.querySelector(".hint-row")!;
        expect(row.querySelector(".hint-label")?.textContent).toBe("Hint 1");
        expect(row.querySelector(".hint-text")?.textContent?.length).toBeGreaterThan(0);
    });
});
describe("the worked solution",()=>{
    it("shows one row per solution step",()=>{
        help.prepare(dto({solution:["first","second"]}));
        help.revealSolution();
        expect(h.hintPanel!.querySelectorAll(".hint-row")).toHaveLength(2);
        expect(h.hintPanel!.classList.contains("hidden")).toBe(false);
    });
    it("says plainly that a one-step question has no derivation",()=>{
        help.prepare(dto({correct:"7"}));
        help.revealSolution();
        expect(h.hintPanel!.textContent).toContain("This question has one step");
    });
    it("does nothing when the panel is absent",()=>{
        help.prepare(dto({solution:["first"]}));
        h.hintPanel=null;
        expect(()=>help.revealSolution()).not.toThrow();
    });
});
describe("asking for confidence",()=>{
    it("reveals the row and offers the levels that carry information",()=>{
        help.ask(true,9000,true);
        expect(h.confidenceRow!.classList.contains("hidden")).toBe(false);
        expect(h.buttons[0].classList.contains("hidden")).toBe(false);
        expect(h.buttons[1].classList.contains("hidden")).toBe(true);
        expect(h.buttons[2].classList.contains("hidden")).toBe(false);
    });
    it("offers all three levels after a wrong answer",()=>{
        help.ask(false,9000,true);
        expect(h.buttons.every(button=>!button.classList.contains("hidden"))).toBe(true);
    });
    it("does nothing when adaptive learning cannot run, when the answer was quick, or when the row is absent",()=>{
        help.ask(true,9000,false);
        expect(h.confidenceRow!.classList.contains("hidden")).toBe(false);
        h.confidenceRow!.classList.add("hidden");
        help.ask(true,10,true);
        expect(h.confidenceRow!.classList.contains("hidden")).toBe(true);
        h.confidenceRow=null;
        expect(()=>help.ask(true,9000,true)).not.toThrow();
    });
    it("treats a confidence button without a value as always offered",()=>{
        let unnamed=document.createElement("button");
        h.buttons=[unnamed];
        help.ask(true,9000,true);
        expect(unnamed.classList.contains("hidden")).toBe(false);
    });
    it("records the confidence and hides the row",()=>{
        help.ask(true,9000,true);
        help.recordConfidence("high",true);
        expect(stateModule.questionState.confidence).toBe("high");
        expect(h.buttons[2].classList.contains("selected")).toBe(true);
        expect(h.confidenceRow!.classList.contains("hidden")).toBe(true);
    });
    it("discards the value where adaptive learning cannot run",()=>{
        help.ask(false,9000,true);
        help.recordConfidence("low",false);
        expect(stateModule.questionState.confidence).toBeUndefined();
    });
    it("hides the row and forgets the confidence on a new question",()=>{
        help.ask(true,9000,true);
        help.recordConfidence("low",true);
        help.hideConfidence();
        expect(h.confidenceRow!.classList.contains("hidden")).toBe(true);
        expect(stateModule.questionState.confidence).toBeUndefined();
    });
});
describe("the deferred review",()=>{
    it("writes nothing before the confidence question is answered",async()=>{
        help.queueReview({topicId:"t",correct:true,responseMs:9000},true);
        expect(h.recordReview).not.toHaveBeenCalled();
        help.recordConfidence("high",true);
        await vi.waitFor(()=>expect(h.recordReview).toHaveBeenCalledTimes(1));
        expect(h.recordReview.mock.calls[0][0]).toEqual(expect.objectContaining({
            topicId:"t",
            correct:true,
            confidence:"high"
        }));
    });
    it("queues nothing where adaptive learning cannot run",async()=>{
        help.queueReview({topicId:"t",correct:true,responseMs:9000},false);
        help.prepare(dto({}));
        await Promise.resolve();
        expect(h.recordReview).not.toHaveBeenCalled();
    });
    it("writes the earlier review when a second answer arrives",async()=>{
        help.queueReview({topicId:"first",correct:true,responseMs:9000},true);
        help.queueReview({topicId:"second",correct:false,responseMs:9000},true);
        await vi.waitFor(()=>expect(h.recordReview).toHaveBeenCalledTimes(1));
        expect(h.recordReview.mock.calls[0][0].topicId).toBe("first");
        help.prepare(dto({}));
        await vi.waitFor(()=>expect(h.recordReview).toHaveBeenCalledTimes(2));
        expect(h.recordReview.mock.calls[1][0].topicId).toBe("second");
    });
    it("writes the review without confidence when its timer expires",async()=>{
        vi.useFakeTimers();
        help.queueReview({topicId:"t",correct:true,responseMs:9000},true);
        await vi.advanceTimersByTimeAsync(5000);
        await vi.waitFor(()=>expect(h.recordReview).toHaveBeenCalledTimes(1));
        expect(h.recordReview.mock.calls[0][0].confidence).toBeUndefined();
    });
    it("writes once when the confidence is answered",async()=>{
        help.queueReview({topicId:"t",correct:true,responseMs:9000},true);
        help.ask(true,9000,true);
        help.recordConfidence("low",true);
        await vi.waitFor(()=>expect(h.recordReview).toHaveBeenCalledTimes(1));
        help.flushPendingReview();
        expect(h.recordReview).toHaveBeenCalledTimes(1);
    });
    it("does nothing when nothing is waiting",async()=>{
        await help.flushPendingReview();
        expect(h.recordReview).not.toHaveBeenCalled();
    });
    it("reports a review that could not be written without rejecting",async()=>{
        h.recordReview.mockRejectedValueOnce(new Error("storage down"));
        help.queueReview({topicId:"t",correct:true,responseMs:9000},true);
        help.prepare(dto({}));
        await vi.waitFor(()=>expect(console.warn).toHaveBeenCalledWith(
            "Could not record the review:",
            expect.any(Error)
        ));
    });
    it("drops a waiting review on request",async()=>{
        help.queueReview({topicId:"t",correct:true,responseMs:9000},true);
        help.discardPendingReview();
        help.prepare(dto({}));
        await Promise.resolve();
        expect(h.recordReview).not.toHaveBeenCalled();
        expect(()=>help.discardPendingReview()).not.toThrow();
    });
    it("flushes a waiting review when a new question dismisses the prompt",async()=>{
        help.queueReview({topicId:"t",correct:true,responseMs:9000},true);
        help.prepare(dto({}));
        await vi.waitFor(()=>expect(h.recordReview).toHaveBeenCalledTimes(1));
    });
});

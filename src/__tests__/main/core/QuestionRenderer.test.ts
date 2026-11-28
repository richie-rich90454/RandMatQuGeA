/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const geometry=vi.hoisted(()=>({
    cleanup:vi.fn(),
    create:vi.fn(async()=>{})
}));
vi.mock("../../../modules/Geometry/GeometryVisualization.js",()=>({
    cleanupVisualization:geometry.cleanup,
    createVisualization:geometry.create
}));
type RendererModule=typeof import("../../../main/core/QuestionRenderer.js");
type DomModule=typeof import("../../../main/core/DomRegistry.js");
type StateModule=typeof import("../../../main/core/QuestionState.js");
let rendererModule:RendererModule;
let domModule:DomModule;
let stateModule:StateModule;
let area:HTMLElement;
async function boot():Promise<void>{
    vi.resetModules();
    document.body.innerHTML="";
    delete (window as unknown as Record<string,unknown>).MathJax;
    rendererModule=await import("../../../main/core/QuestionRenderer.js");
    domModule=await import("../../../main/core/DomRegistry.js");
    stateModule=await import("../../../main/core/QuestionState.js");
    area=document.createElement("div");
    area.id="question-area";
    document.body.appendChild(area);
    domModule.dom.invalidateAll();
}
function renderer():InstanceType<RendererModule["QuestionRenderer"]>{
    return new rendererModule.QuestionRenderer(domModule.dom);
}
function mathJax(overrides: Record<string,unknown>={}):void{
    (window as unknown as Record<string,unknown>).MathJax={
        typesetPromise:vi.fn(async()=>{}),
        startup:{promise:Promise.resolve()},
        ...overrides
    };
}
beforeEach(async()=>{
    geometry.cleanup.mockClear();
    geometry.create.mockClear();
    vi.spyOn(console,"log").mockImplementation(()=>{});
    vi.spyOn(console,"warn").mockImplementation(()=>{});
    document.documentElement.removeAttribute("data-typeset-done");
    await boot();
});
afterEach(()=>{
    document.head.querySelectorAll("script").forEach(script=>script.remove());
    delete (window as unknown as Record<string,unknown>).MathJax;
    vi.restoreAllMocks();
});
describe("rendering",()=>{
    it("writes the question into the area and clears it again",()=>{
        mathJax();
        let instance=renderer();
        instance.render("<p>question</p>");
        expect(area.innerHTML).toBe("<p>question</p>");
        instance.renderWithCleanup("<p>next</p>");
        expect(area.innerHTML).toBe("<p>next</p>");
        instance.clearAndRender("<p>last</p>");
        expect(area.innerHTML).toBe("<p>last</p>");
        instance.clear();
        expect(area.innerHTML).toBe("");
    });
    it("does nothing when the question area is absent",()=>{
        let instance=new rendererModule.QuestionRenderer({displays:{questionArea:null}} as unknown as InstanceType<DomModule["DomRegistry"]>);
        expect(()=>instance.render("<p>x</p>")).not.toThrow();
        expect(()=>instance.clear()).not.toThrow();
        expect(instance.hasContent()).toBe(false);
        expect(instance.getInnerHtml()).toBe("");
        expect(instance.isQuestionAreaEmpty()).toBe(true);
        expect(instance.getQuestionAreaHeight()).toBe(0);
        expect(instance.getQuestionArea()).toBeNull();
    });
    it("skips the optional answer, hint and format work when their elements are absent",()=>{
        mathJax();
        let instance=new rendererModule.QuestionRenderer({displays:{
            questionArea:null,
            mcqChoicesContainer:null,
            previewDiv:null
        }} as unknown as InstanceType<DomModule["DomRegistry"]>);
        expect(()=>instance.applyQuestionDto({latex:"x",correct:"1",hint:"hint",choices:["1","2"]})).not.toThrow();
        expect(stateModule.questionState.hasQuestion).toBe(true);
        expect(()=>instance.setQuestionHtml("<b>x</b>")).not.toThrow();
        expect(()=>instance.setQuestionText("x")).not.toThrow();
        expect(()=>instance.showErrorInQuestionArea("t","m")).not.toThrow();
    });
    it("reports and replaces the raw question content",()=>{
        let instance=renderer();
        expect(instance.hasContent()).toBe(false);
        expect(instance.isQuestionAreaEmpty()).toBe(true);
        instance.setQuestionHtml("<b>raw</b>");
        expect(instance.getInnerHtml()).toBe("<b>raw</b>");
        expect(instance.hasContent()).toBe(true);
        expect(instance.isQuestionAreaEmpty()).toBe(false);
        instance.setQuestionText("plain");
        expect(area.textContent).toBe("plain");
        expect(instance.getQuestionAreaHeight()).toBe(area.offsetHeight);
        expect(instance.getQuestionArea()).toBe(area);
        expect(instance.getQuestionAreaElement()).toBe(area);
    });
    it("renders an error card into the question area",()=>{
        let instance=renderer();
        instance.showErrorInQuestionArea("Broken","try again");
        expect(area.querySelector(".error-title")?.textContent).toBe("Broken");
        expect(area.querySelector(".error-message")?.textContent).toBe("try again");
    });
});
describe("applying a question DTO",()=>{
    it("renders the latex, stores the answer and reveals the choice buttons",()=>{
        mathJax();
        let container=document.createElement("div");
        container.id="mcq-choices-container";
        container.className="hidden";
        document.body.appendChild(container);
        domModule.dom.invalidateAll();
        let preview=document.createElement("div");
        preview.id="preview";
        document.body.appendChild(preview);
        domModule.dom.invalidateAll();
        let instance=renderer();
        instance.applyQuestionDto({
            latex:"<p>2+2?</p>",
            correct:"4",
            alternate:"four",
            display:"4",
            choices:["3","4","5"],
            expectedFormat:"Enter a number",
            hint:"count on",
            subskill:"addition"
        });
        expect(area.innerHTML).toBe("<p>2+2?</p>");
        expect(container.classList.contains("hidden")).toBe(false);
        expect(container.querySelectorAll(".mcq-choice")).toHaveLength(3);
        expect((container.querySelector(".mcq-choice") as HTMLButtonElement).dataset.value).toBe("3");
        expect(preview.getAttribute("data-hint")).toBe("count on");
        expect(stateModule.questionState.expectedFormat).toBe("Enter a number");
        expect(stateModule.questionState.hasQuestion).toBe(true);
        expect(stateModule.questionState.correctAnswer).toEqual({
            correct:"4",
            alternate:"four",
            display:"4",
            choices:["3","4","5"]
        });
    });
    it("hides the choice container when the question has no choices",()=>{
        mathJax();
        let container=document.createElement("div");
        container.id="mcq-choices-container";
        document.body.appendChild(container);
        domModule.dom.invalidateAll();
        renderer().applyQuestionDto({latex:"x",correct:"1",choices:[]});
        expect(container.classList.contains("hidden")).toBe(true);
        expect(container.innerHTML).toBe("");
        expect(stateModule.questionState.expectedFormat).toBe("");
    });
    it("does not touch the choice container when it is absent",()=>{
        mathJax();
        expect(()=>renderer().applyQuestionDto({latex:"x",correct:"1",choices:["1","2"]})).not.toThrow();
    });
    it("loads the geometry cleanup when a visualization is already on screen",async()=>{
        mathJax();
        area.innerHTML="<div id=\"geometry-visualization\"></div>";
        let instance=renderer();
        instance.applyQuestionDto({latex:"x",correct:"1",visualization:{shape:"cube",params:{size:2}}});
        await vi.waitFor(()=>expect(geometry.cleanup).toHaveBeenCalledTimes(1));
        await vi.waitFor(()=>expect(geometry.create).toHaveBeenCalledWith("cube",{size:2}));
    });
    it("creates the requested visualization with empty parameters by default",async()=>{
        mathJax();
        renderer().applyQuestionDto({latex:"x",correct:"1",visualization:{shape:"sphere"}});
        await vi.waitFor(()=>expect(geometry.create).toHaveBeenCalledWith("sphere",{}));
    });
    it("reports a visualization that fails to load without breaking rendering",async()=>{
        mathJax();
        geometry.create.mockImplementationOnce(()=>{throw new Error("three failed");});
        renderer().applyQuestionDto({latex:"x",correct:"1",visualization:{shape:"cube"}});
        await vi.waitFor(()=>expect(console.warn).toHaveBeenCalledWith(
            "Failed to load geometry visualization:",
            expect.any(Error)
        ));
    });
    it("ignores a cleanup that throws",async()=>{
        mathJax();
        geometry.cleanup.mockImplementationOnce(()=>{throw new Error("nothing to clean");});
        area.innerHTML="<div id=\"geometry-visualization\"></div>";
        expect(()=>renderer().applyQuestionDto({latex:"x",correct:"1"})).not.toThrow();
        await new Promise<void>(resolve=>setTimeout(resolve,0));
    });
    it("works with an area object that has no query selector",()=>{
        mathJax();
        let plain={innerHTML:"",querySelector:undefined,mcqChoicesContainer:null,previewDiv:null};
        let instance=new rendererModule.QuestionRenderer({displays:{
            questionArea:plain,
            mcqChoicesContainer:null,
            previewDiv:null
        }} as unknown as InstanceType<DomModule["DomRegistry"]>);
        expect(()=>instance.applyQuestionDto({latex:"x",correct:"1"})).not.toThrow();
        expect(plain.innerHTML).toBe("x");
    });
});
describe("the answer and format setters",()=>{
    it("stores the answer, the format and the has-question flag",()=>{
        let instance=renderer();
        instance.setAnswer({correct:"9",alternate:"nine",display:"9"});
        instance.setExpectedFormat("Enter a number");
        instance.setHasQuestion(true);
        expect(stateModule.questionState.correctAnswer.correct).toBe("9");
        expect(instance.getExpectedFormat()).toBe("Enter a number");
        expect(instance.getHasQuestion()).toBe(true);
    });
    it("applies an answer and a format together",()=>{
        let instance=renderer();
        instance.setAnswerWithFormat({correct:"2",alternate:"two",display:"2"},"Enter a number");
        expect(instance.getExpectedFormat()).toBe("Enter a number");
        expect(stateModule.questionState.correctAnswer.alternate).toBe("two");
    });
    it("sets the format and renders in one call",()=>{
        mathJax();
        let instance=renderer();
        instance.setExpectedFormatAndRender("Enter a fraction","<p>half?</p>");
        expect(instance.getExpectedFormat()).toBe("Enter a fraction");
        expect(area.innerHTML).toBe("<p>half?</p>");
    });
});
describe("typesetting",()=>{
    it("uses an already loaded MathJax and waits for its startup",async()=>{
        let startupResolve:()=>void=()=>{};
        let startup=new Promise<void>(resolve=>{startupResolve=resolve;});
        let typesetPromise=vi.fn(async()=>{});
        mathJax({startup:{promise:startup},typesetPromise});
        let pending=renderer().typeset();
        await new Promise<void>(resolve=>setTimeout(resolve,0));
        expect(typesetPromise).not.toHaveBeenCalled();
        startupResolve();
        await pending;
        expect(typesetPromise).toHaveBeenCalledWith([area]);
    });
    it("does not need a startup promise when MathJax is loaded",async()=>{
        let typesetPromise=vi.fn(async()=>{});
        mathJax({startup:undefined,typesetPromise});
        await renderer().typeset();
        expect(typesetPromise).toHaveBeenCalledWith([area]);
    });
    it("resolves when MathJax reports no startup at all",async()=>{
        let typesetPromise=vi.fn(async()=>{});
        mathJax({startup:{},typesetPromise});
        await renderer().typeset();
        expect(typesetPromise).toHaveBeenCalled();
    });
    it("reports a typesetting failure without rejecting",async()=>{
        mathJax({typesetPromise:vi.fn(async()=>{throw new Error("typeset failed");})});
        await expect(renderer().typeset()).resolves.toBeUndefined();
        expect(console.log).toHaveBeenCalledWith("MathJax typeset error:",expect.any(Error));
    });
    it("reports a rejected startup promise without rejecting",async()=>{
        mathJax({startup:{promise:Promise.reject(new Error("startup failed"))}});
        await expect(renderer().typeset()).resolves.toBeUndefined();
        expect(console.log).toHaveBeenCalledWith("MathJax load error:",expect.any(Error));
    });
    it("does nothing when MathJax defines no typeset function",async()=>{
        mathJax({typesetPromise:undefined});
        let instance=renderer();
        let pending=instance.typeset();
        let script=document.head.querySelector<HTMLScriptElement>("script[src=\"/mathjax/tex-chtml.js\"]");
        expect(script).not.toBeNull();
        script!.onload!(new Event("load"));
        await pending;
        expect(console.log).not.toHaveBeenCalled();
    });
    it("does nothing when the area disappears before typesetting",async()=>{
        mathJax();
        let instance=new rendererModule.QuestionRenderer({displays:{questionArea:null}} as unknown as InstanceType<DomModule["DomRegistry"]>);
        await expect(instance.typeset()).resolves.toBeUndefined();
    });
    it("skips typesetting if MathJax loses its function while startup settles",async()=>{
        let resolveStartup:()=>void=()=>{};
        let startup=new Promise<void>(resolve=>{resolveStartup=resolve;});
        let reads=0;
        let typeset=vi.fn(async()=>{});
        (window as unknown as Record<string,unknown>).MathJax={
            startup:{promise:startup},
            get typesetPromise(){
                reads++;
                return reads<=2?typeset:undefined;
            }
        };
        let pending=renderer().typeset();
        await new Promise<void>(resolve=>setTimeout(resolve,0));
        resolveStartup();
        await expect(pending).resolves.toBeUndefined();
        expect(typeset).not.toHaveBeenCalled();
    });
    it("publishes a completion token that increases",async()=>{
        mathJax();
        document.documentElement.setAttribute("data-typeset-done","3");
        await renderer().typeset();
        expect(document.documentElement.getAttribute("data-typeset-done")).toBe("4");
    });
    it("refreshes through the public alias",async()=>{
        mathJax();
        await renderer().refreshTypeset();
        expect(document.documentElement.getAttribute("data-typeset-done")).toBe("1");
    });
});
describe("loading MathJax",()=>{
    it("injects the script once and resolves through its startup promise",async()=>{
        let typesetPromise=vi.fn(async()=>{});
        let pending=renderer().typeset();
        let second=renderer().typeset();
        let scripts=document.head.querySelectorAll("script[src=\"/mathjax/tex-chtml.js\"]");
        expect(scripts).toHaveLength(1);
        (window as unknown as Record<string,unknown>).MathJax={
            typesetPromise,
            startup:{promise:Promise.resolve()}
        };
        (scripts[0] as HTMLScriptElement).onload!(new Event("load"));
        await pending;
        await second;
        expect(typesetPromise).toHaveBeenCalled();
    });
    it("resolves without a startup promise when MathJax appears with no startup",async()=>{
        let pending=renderer().typeset();
        let script=document.head.querySelector<HTMLScriptElement>("script[src=\"/mathjax/tex-chtml.js\"]")!;
        script.onload!(new Event("load"));
        await expect(pending).resolves.toBeUndefined();
    });
    it("resolves through the startup promise once the script loads",async()=>{
        let pending=renderer().typeset();
        let script=document.head.querySelector<HTMLScriptElement>("script[src=\"/mathjax/tex-chtml.js\"]")!;
        let typesetPromise=vi.fn(async()=>{});
        (window as unknown as Record<string,unknown>).MathJax={typesetPromise,startup:{promise:Promise.resolve()}};
        script.onload!(new Event("load"));
        await pending;
        expect(typesetPromise).toHaveBeenCalledWith([area]);
    });
    it("reports a load failure and retries on the next question",async()=>{
        let pending=renderer().typeset();
        let script=document.head.querySelector<HTMLScriptElement>("script[src=\"/mathjax/tex-chtml.js\"]")!;
        script.onerror!(new Event("error"));
        await expect(pending).resolves.toBeUndefined();
        expect(console.log).toHaveBeenCalledWith("MathJax load error:",expect.any(Error));
        let typesetPromise=vi.fn(async()=>{});
        (window as unknown as Record<string,unknown>).MathJax={typesetPromise,startup:{promise:Promise.resolve()}};
        await renderer().typeset();
        expect(typesetPromise).toHaveBeenCalledWith([area]);
    });
    it("reports a rejected startup after the script loads",async()=>{
        let pending=renderer().typeset();
        let script=document.head.querySelector<HTMLScriptElement>("script[src=\"/mathjax/tex-chtml.js\"]")!;
        (window as unknown as Record<string,unknown>).MathJax={startup:{promise:Promise.reject(new Error("bad startup"))}};
        script.onload!(new Event("load"));
        await expect(pending).resolves.toBeUndefined();
        expect(console.log).toHaveBeenCalledWith("MathJax load error:",expect.any(Error));
    });
});

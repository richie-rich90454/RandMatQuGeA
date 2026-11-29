/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach}from"vitest";
const backend=vi.hoisted(()=>({window:null as unknown,error:null as Error|null}));
vi.mock("../../../main/services/Backend.js",()=>({
    getAppWindow:vi.fn(()=>{
        if(backend.error) throw backend.error;
        return backend.window;
    })
}));
import{DomRegistry}from"../../../main/core/DomRegistry.js";
import{getAppWindow}from"../../../main/services/Backend.js";
function element(id:string,tag="div"):HTMLElement{
    let el=document.createElement(tag);
    el.id=id;
    document.body.appendChild(el);
    return el;
}
beforeEach(()=>{
    document.body.innerHTML="";
    backend.window=null;
    backend.error=null;
    vi.mocked(getAppWindow).mockClear();
    vi.spyOn(console,"log").mockImplementation(()=>{});
});
describe("element lookup and the cache",()=>{
    it("re-queries an id that was not found rather than treating null as cached",()=>{
        let registry=new DomRegistry();
        expect(registry.getElement("missing")).toBeNull();
        let el=element("missing");
        expect(registry.getElement("missing")).toBe(el);
    });
    it("returns a cached element without touching the document again",()=>{
        let registry=new DomRegistry();
        let el=element("cached");
        expect(registry.getElement("cached")).toBe(el);
        el.remove();
        expect(registry.getElement("cached")).toBe(el);
    });
    it("re-queries a selector that was not found",()=>{
        let registry=new DomRegistry();
        expect(registry.queryElement(".late")).toBeNull();
        let el=element("late","span");
        el.className="late";
        expect(registry.queryElement(".late")).toBe(el);
    });
    it("caches a selector result",()=>{
        let registry=new DomRegistry();
        let el=element("selector","span");
        el.className="selector";
        expect(registry.queryElement(".selector")).toBe(el);
        el.remove();
        expect(registry.queryElement(".selector")).toBe(el);
    });
    it("invalidates one key and all keys",()=>{
        let registry=new DomRegistry();
        let first=element("first");
        let second=element("second");
        registry.getElement("first");
        registry.getElement("second");
        registry.invalidate("first");
        first.remove();
        expect(registry.getElement("first")).toBeNull();
        expect(registry.getElement("second")).toBe(second);
        registry.invalidateAll();
        second.remove();
        expect(registry.getElement("second")).toBeNull();
    });
});
describe("document helpers",()=>{
    it("creates plain, temporary and classed elements",()=>{
        let registry=new DomRegistry();
        let plain=registry.createElement("div");
        expect(plain.tagName).toBe("DIV");
        let temporary=registry.createTemporaryElement("span");
        expect(temporary.classList.contains("temp-element")).toBe(true);
        let classed=registry.createElementWithClass("button","primary");
        expect(classed.className).toBe("primary");
        expect(registry.getBody()).toBe(document.body);
        expect(registry.getHead()).toBe(document.head);
    });
    it("returns bounds for a found element and null for a missing one",()=>{
        let registry=new DomRegistry();
        let el=element("bounds");
        let rect={top:1,left:2,width:3,height:4} as DOMRect;
        el.getBoundingClientRect=()=>rect;
        expect(registry.getElementBounds("bounds")).toBe(rect);
        expect(registry.getElementBounds("missing")).toBeNull();
    });
    it("lists matching elements",()=>{
        let registry=new DomRegistry();
        let first=element("one");
        let second=element("two");
        first.className="listed";
        second.className="listed";
        expect(registry.querySelectorAll(".listed")).toEqual([first,second]);
    });
    it("reports visibility from the offset parent",()=>{
        let registry=new DomRegistry();
        let el=element("visible");
        Object.defineProperty(el,"offsetParent",{configurable:true,value:document.body});
        expect(registry.isElementVisible("visible")).toBe(true);
        Object.defineProperty(el,"offsetParent",{configurable:true,value:null});
        expect(registry.isElementVisible("visible")).toBe(false);
        expect(registry.isElementVisible("missing")).toBe(false);
    });
});
describe("the application window",()=>{
    it("returns and caches the window the backend provides",()=>{
        let windowLike={theme:vi.fn()};
        backend.window=windowLike;
        let registry=new DomRegistry();
        expect(registry.appWindow).toBe(windowLike);
        expect(registry.appWindow).toBe(windowLike);
        expect(getAppWindow).toHaveBeenCalledTimes(1);
    });
    it("reports no window, once, where the backend has none",()=>{
        let registry=new DomRegistry();
        expect(registry.appWindow).toBeNull();
        expect(registry.appWindow).toBeNull();
        expect(getAppWindow).toHaveBeenCalledTimes(1);
    });
    it("swallows a backend that cannot answer and reports no window",()=>{
        backend.error=new Error("no window");
        let registry=new DomRegistry();
        expect(registry.appWindow).toBeNull();
        expect(getAppWindow).toHaveBeenCalledTimes(1);
    });
});
describe("the accessor groups",()=>{
    it("resolves every element id each group names",()=>{
        let registry=new DomRegistry();
        let groups=["buttons","inputs","displays","modals","help","daily","settings","session"] as const;
        for(let group of groups){
            let accessors=(registry as unknown as Record<string,Record<string,unknown>>)[group];
            for(let key of Object.keys(accessors)){
                expect(()=>accessors[key]).not.toThrow();
            }
        }
    });
    it("resolves an element when one exists for its id",()=>{
        let registry=new DomRegistry();
        let el=element("genQ","button");
        expect(registry.buttons.generateQuestionButton).toBe(el);
        let input=element("answer-box","textarea");
        expect(registry.inputs.userAnswer).toBe(input);
        let area=element("question-area");
        expect(registry.displays.questionArea).toBe(area);
        let answerCard=element("answer-card");
        answerCard.className="answer-card";
        expect(registry.modals.answerCard).toBe(answerCard);
        let hint=element("show-hint","button");
        expect(registry.help.showHintBtn).toBe(hint);
        let daily=element("mode-daily","button");
        expect(registry.daily.modeDailyBtn).toBe(daily);
        let theme=element("settings-theme","select");
        expect(registry.settings.settingsTheme).toBe(theme);
        let controls=element("mental-controls");
        expect(registry.session.mentalControls).toBe(controls);
    });
    it("reports no topic pills when the grid is absent",()=>{
        let registry=new DomRegistry();
        expect(registry.displays.topicPills).toEqual([]);
    });
    it("returns the pills in the grid and skips its headings and non-html children",()=>{
        let grid=element("topic-grid");
        let pill=element("","button");
        pill.className="topic-pill";
        let heading=element("","h3");
        let icon=document.createElementNS("http://www.w3.org/2000/svg","svg");
        grid.append(heading,icon,pill);
        let registry=new DomRegistry();
        expect(registry.displays.topicPills).toEqual([pill]);
    });
});

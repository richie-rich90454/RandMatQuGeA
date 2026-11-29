/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const h=vi.hoisted(()=>({
    input:null as unknown,
    check:null as unknown,
    viewport:null as unknown
}));
vi.mock("../../../main/core/DomRegistry.js",()=>({dom:{
    get inputs(){return{get userAnswer(){return h.input;}};},
    get buttons(){return{get checkAnswerButton(){return h.check;}};}
}}));
type ViewportModule=typeof import("../../../main/services/Viewport.js");
let viewportModule:ViewportModule;
let documentListeners:Map<string,EventListener>;
let windowListeners:Map<string,EventListener>;
let viewportListeners:Map<string,EventListener>;
let frames:FrameRequestCallback[];
let scrollBy:ReturnType<typeof vi.fn>;
let scrollTo:ReturnType<typeof vi.fn>;
let cancelAnimation:ReturnType<typeof vi.fn>;
let savedMatchMedia:unknown;
function input():HTMLElement{
    return h.input as HTMLElement;
}
function setRect(element:HTMLElement,rect:{top:number;bottom:number;height:number}):void{
    element.getBoundingClientRect=()=>({
        top:rect.top,bottom:rect.bottom,height:rect.height,left:0,right:0,width:0,x:0,y:rect.top,
        toJSON(){return{};}
    } as DOMRect);
}
function setViewport(height:number,offsetTop=0):void{
    let viewport=h.viewport as {height:number;offsetTop:number};
    viewport.height=height;
    viewport.offsetTop=offsetTop;
}
function fire(target:Map<string,EventListener>,type:string,event:unknown={}):void{
    let listener=target.get(type);
    if(!listener) throw new Error("no listener for "+type);
    listener(event as Event);
}
beforeEach(async()=>{
    vi.useFakeTimers({toFake:["setTimeout","clearTimeout"]});
    savedMatchMedia=window.matchMedia;
    documentListeners=new Map();
    windowListeners=new Map();
    viewportListeners=new Map();
    frames=[];
    delete document.documentElement.dataset.viewportWatched;
    document.documentElement.className="";
    document.documentElement.removeAttribute("style");
    h.input=document.createElement("input");
    h.check=null;
    setRect(input(),{top:0,bottom:0,height:0});
    h.viewport={
        height:800,
        offsetTop:0,
        addEventListener:(type:string,listener:EventListener)=>{viewportListeners.set(type,listener);},
        removeEventListener:vi.fn()
    };
    Object.defineProperty(window,"visualViewport",{configurable:true,writable:true,value:h.viewport});
    Object.defineProperty(window,"innerHeight",{configurable:true,writable:true,value:800});
    Object.defineProperty(window,"scrollY",{configurable:true,writable:true,value:0});
    window.matchMedia=vi.fn((query:string)=>({
        matches:true,
        media:query,
        onchange:null,
        addListener:vi.fn(),
        removeListener:vi.fn(),
        addEventListener:vi.fn(),
        removeEventListener:vi.fn(),
        dispatchEvent:vi.fn()
    })) as unknown as typeof window.matchMedia;
    vi.spyOn(document,"addEventListener").mockImplementation((type:string,listener:EventListenerOrEventListenerObject)=>{
        documentListeners.set(type,listener as EventListener);
    });
    vi.spyOn(window,"addEventListener").mockImplementation((type:string,listener:EventListenerOrEventListenerObject)=>{
        windowListeners.set(type,listener as EventListener);
    });
    scrollBy=vi.fn();
    scrollTo=vi.fn();
    window.scrollBy=scrollBy as unknown as typeof window.scrollBy;
    window.scrollTo=scrollTo as unknown as typeof window.scrollTo;
    cancelAnimation=vi.fn();
    (globalThis as Record<string,unknown>).requestAnimationFrame=(callback:FrameRequestCallback)=>{
        frames.push(callback);
        return frames.length;
    };
    (globalThis as Record<string,unknown>).cancelAnimationFrame=cancelAnimation;
    vi.resetModules();
    viewportModule=await import("../../../main/services/Viewport.js");
});
afterEach(()=>{
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.matchMedia=savedMatchMedia as typeof window.matchMedia;
    delete (window as unknown as Record<string,unknown>).visualViewport;
    vi.resetModules();
});
describe("coveredHeight",()=>{
    it("reports zero without a visual viewport",()=>{
        delete (window as unknown as Record<string,unknown>).visualViewport;
        expect(viewportModule.coveredHeight()).toBe(0);
    });
    it("reports the height the keyboard covers and never goes negative",()=>{
        setViewport(500);
        expect(viewportModule.coveredHeight()).toBe(300);
        setViewport(900);
        expect(viewportModule.coveredHeight()).toBe(0);
    });
});
describe("watching the viewport",()=>{
    it("measures once without listener overhead on a precise pointer",async()=>{
        window.matchMedia=vi.fn(()=>({matches:false})) as unknown as typeof window.matchMedia;
        setViewport(700,10);
        await viewportModule.watchVisualViewport();
        expect(document.documentElement.dataset.viewportWatched).toBe("true");
        expect(document.documentElement.style.getPropertyValue("--visual-viewport-height")).toBe("700px");
        expect(document.documentElement.style.getPropertyValue("--visual-viewport-top")).toBe("10px");
        expect(documentListeners.size).toBe(0);
        expect(windowListeners.size).toBe(0);
        expect(viewportListeners.size).toBe(0);
        await viewportModule.watchVisualViewport();
        expect(documentListeners.size).toBe(0);
    });
    it("installs every listener where a keyboard can cover the page",async()=>{
        await viewportModule.watchVisualViewport();
        expect(viewportListeners.has("resize")).toBe(true);
        expect(viewportListeners.has("scroll")).toBe(true);
        expect(windowListeners.has("resize")).toBe(true);
        expect(documentListeners.has("focusin")).toBe(true);
        expect(documentListeners.has("pointerdown")).toBe(true);
        expect(documentListeners.has("pointerup")).toBe(true);
        expect(documentListeners.has("pointercancel")).toBe(true);
        expect(documentListeners.has("click")).toBe(true);
        expect(documentListeners.has("focusout")).toBe(true);
    });
    it("falls back to the window viewport when matchMedia is unavailable",async()=>{
        window.matchMedia=undefined as unknown as typeof window.matchMedia;
        setViewport(600,0);
        await viewportModule.watchVisualViewport();
        expect(windowListeners.has("resize")).toBe(true);
        expect(viewportListeners.has("resize")).toBe(true);
        expect(document.documentElement.style.getPropertyValue("--visual-viewport-height")).toBe("600px");
    });
    it("works when the browser has no visual viewport",async()=>{
        delete (window as unknown as Record<string,unknown>).visualViewport;
        await viewportModule.watchVisualViewport();
        expect(windowListeners.has("resize")).toBe(true);
        expect(document.documentElement.style.getPropertyValue("--visual-viewport-height")).toBe("800px");
    });
});
describe("keeping the answer area visible",()=>{
    it("marks the document while narrowed and clears the mark when the keyboard closes",async()=>{
        setViewport(700);
        h.check=document.createElement("button");
        setRect(h.check as HTMLElement,{top:790,bottom:790,height:0});
        await viewportModule.watchVisualViewport();
        expect(document.documentElement.classList.contains("keyboard-open")).toBe(true);
        fire(windowListeners,"resize");
        expect(document.documentElement.classList.contains("keyboard-open")).toBe(true);
        setViewport(750);
        fire(windowListeners,"resize");
        expect(document.documentElement.classList.contains("keyboard-open")).toBe(false);
        expect(document.documentElement.style.getPropertyValue("--visual-viewport-height")).toBe("750px");
    });
    it("scrolls up when the focused control is above the visible area",async()=>{
        setViewport(700,200);
        setRect(input(),{top:100,bottom:140,height:40});
        await viewportModule.watchVisualViewport();
        expect(scrollBy).toHaveBeenCalledWith(0,-112);
    });
    it("scrolls down when the focused control is below the visible area",async()=>{
        setViewport(700,200);
        setRect(input(),{top:900,bottom:950,height:50});
        await viewportModule.watchVisualViewport();
        expect(scrollBy).toHaveBeenCalledWith(0,62);
    });
    it("does not scroll for a control that is already visible or taller than the viewport",async()=>{
        setViewport(700,200);
        setRect(input(),{top:300,bottom:340,height:40});
        await viewportModule.watchVisualViewport();
        expect(scrollBy).not.toHaveBeenCalled();
        setRect(input(),{top:0,bottom:900,height:900});
        fire(windowListeners,"resize");
        expect(scrollBy).not.toHaveBeenCalled();
    });
    it("scrolls the nearest scrollable ancestor instead of the window",async()=>{
        setViewport(700,200);
        let box=document.createElement("div");
        box.style.overflowY="auto";
        Object.defineProperty(box,"scrollHeight",{configurable:true,value:500});
        Object.defineProperty(box,"clientHeight",{configurable:true,value:100});
        box.scrollTop=0;
        box.appendChild(input());
        document.body.appendChild(box);
        setRect(input(),{top:900,bottom:950,height:50});
        await viewportModule.watchVisualViewport();
        expect(box.scrollTop).toBe(62);
        expect(scrollBy).not.toHaveBeenCalled();
    });
    it("keeps walking past an ancestor that cannot scroll and then falls back to the window",async()=>{
        setViewport(700,200);
        let box=document.createElement("div");
        box.style.overflowY="auto";
        Object.defineProperty(box,"scrollHeight",{configurable:true,value:100});
        Object.defineProperty(box,"clientHeight",{configurable:true,value:100});
        box.appendChild(input());
        document.body.appendChild(box);
        setRect(input(),{top:900,bottom:950,height:50});
        await viewportModule.watchVisualViewport();
        expect(scrollBy).toHaveBeenCalledWith(0,62);
    });
    it("reveals both the answer box and the button under it",async()=>{
        setViewport(700,200);
        h.check=document.createElement("button");
        setRect(input(),{top:900,bottom:950,height:50});
        setRect(h.check as HTMLElement,{top:960,bottom:1000,height:40});
        await viewportModule.watchVisualViewport();
        expect(scrollBy).toHaveBeenCalledTimes(2);
    });
    it("reveals only the check button when the answer input is absent",async()=>{
        setViewport(700,200);
        h.input=null;
        h.check=document.createElement("button");
        setRect(h.check as HTMLElement,{top:900,bottom:950,height:50});
        await viewportModule.watchVisualViewport();
        expect(scrollBy).toHaveBeenCalledWith(0,62);
    });
});
describe("deferring a reveal around a tap",()=>{
    it("reveals on the next frame and again after the keyboard settles",async()=>{
        setViewport(700,200);
        setRect(input(),{top:900,bottom:950,height:50});
        await viewportModule.watchVisualViewport();
        scrollBy.mockClear();
        fire(documentListeners,"focusin",{target:input()});
        expect(frames).toHaveLength(1);
        frames[0](0);
        expect(scrollBy).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(250);
        expect(scrollBy).toHaveBeenCalledTimes(2);
    });
    it("ignores focus on something that is not an element or not a control",async()=>{
        await viewportModule.watchVisualViewport();
        fire(documentListeners,"focusin",{target:{}});
        expect(frames).toHaveLength(0);
        fire(documentListeners,"focusin",{target:document.createElement("div")});
        expect(frames).toHaveLength(0);
    });
    it("cancels the deferred reveal when a tap begins first",async()=>{
        setViewport(700,200);
        await viewportModule.watchVisualViewport();
        scrollBy.mockClear();
        fire(documentListeners,"focusin",{target:input()});
        fire(documentListeners,"pointerdown",{});
        expect(cancelAnimation).toHaveBeenCalled();
        frames[0](0);
        vi.advanceTimersByTime(250);
        expect(scrollBy).not.toHaveBeenCalled();
        fire(documentListeners,"pointerup",{});
        fire(documentListeners,"focusin",{target:input()});
        frames[1](0);
        expect(scrollBy).toHaveBeenCalledTimes(1);
    });
    it("cancels a reveal scheduled after the frame when a click arrives",async()=>{
        setViewport(700,200);
        await viewportModule.watchVisualViewport();
        scrollBy.mockClear();
        fire(documentListeners,"focusin",{target:input()});
        frames[0](0);
        expect(scrollBy).toHaveBeenCalledTimes(1);
        fire(documentListeners,"click",{});
        vi.advanceTimersByTime(250);
        expect(scrollBy).toHaveBeenCalledTimes(1);
        fire(documentListeners,"pointercancel",{});
    });
});
describe("restoring the scroll position",()=>{
    it("scrolls back when the keyboard closes",async()=>{
        Object.defineProperty(window,"scrollY",{configurable:true,writable:true,value:100});
        setViewport(700);
        await viewportModule.watchVisualViewport();
        setViewport(800);
        fire(windowListeners,"resize");
        Object.defineProperty(window,"scrollY",{configurable:true,writable:true,value:150});
        fire(documentListeners,"focusout",{});
        vi.advanceTimersByTime(120);
        expect(scrollTo).toHaveBeenCalledWith(0,100);
        expect(document.documentElement.classList.contains("keyboard-open")).toBe(false);
    });
    it("leaves the page alone when the keyboard is still covering it",async()=>{
        setViewport(700);
        await viewportModule.watchVisualViewport();
        fire(documentListeners,"focusout",{});
        vi.advanceTimersByTime(120);
        expect(scrollTo).not.toHaveBeenCalled();
    });
    it("leaves the page alone when the keyboard never opened",async()=>{
        // A tap on any other control blurs the answer box without a keyboard
        // behind it. Restoring the start-up offset would yank the page back to
        // the top mid-task.
        await viewportModule.watchVisualViewport();
        Object.defineProperty(window,"scrollY",{configurable:true,writable:true,value:900});
        fire(documentListeners,"focusout",{});
        vi.advanceTimersByTime(120);
        expect(scrollTo).not.toHaveBeenCalled();
    });
    it("leaves the page alone when nothing moved",async()=>{
        Object.defineProperty(window,"scrollY",{configurable:true,writable:true,value:100});
        setViewport(700);
        await viewportModule.watchVisualViewport();
        setViewport(800);
        fire(windowListeners,"resize");
        fire(documentListeners,"focusout",{});
        vi.advanceTimersByTime(120);
        expect(scrollTo).not.toHaveBeenCalled();
    });
});

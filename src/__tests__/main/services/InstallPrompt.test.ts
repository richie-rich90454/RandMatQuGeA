/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const h=vi.hoisted(()=>({
    elements:new Map<string,HTMLElement>()
}));
vi.mock("../../../main/core/DomRegistry.js",()=>({
    dom:{getElement:(id:string)=>h.elements.get(id)??null}
}));
type InstallPromptModule=typeof import("../../../main/services/InstallPrompt.js");
interface PromptEvent extends Event{
    prompt: ()=>Promise<void>;
    userChoice: Promise<{outcome: "accepted"|"dismissed"}>;
}
let installPrompt:InstallPromptModule;
let button:HTMLButtonElement;
let savedTauri:unknown;
let savedMatchMedia:typeof window.matchMedia;
let windowListeners:Map<string,EventListener>;
function fireWindow(type:string,event:Event):void{
    let listener=windowListeners.get(type);
    if(!listener) throw new Error("missing listener "+type);
    listener(event);
}
function promptEvent(prompt: ()=>Promise<void>,outcome: "accepted"|"dismissed"="accepted"):PromptEvent{
    let event=new Event("beforeinstallprompt",{cancelable:true}) as unknown as PromptEvent;
    event.prompt=prompt;
    event.userChoice=Promise.resolve({outcome});
    return event;
}
beforeEach(async()=>{
    document.body.innerHTML="";
    button=document.createElement("button");
    button.id="install-app-btn";
    button.hidden=false;
    document.body.appendChild(button);
    h.elements.clear();
    h.elements.set("install-app-btn",button);
    savedTauri=(globalThis as Record<string,unknown>).__TAURI_INTERNALS__;
    delete (globalThis as Record<string,unknown>).__TAURI_INTERNALS__;
    delete (window as unknown as Record<string,unknown>).__TAURI_INTERNALS__;
    savedMatchMedia=window.matchMedia;
    window.matchMedia=vi.fn((query:string)=>({matches:false,media:query})) as unknown as typeof window.matchMedia;
    windowListeners=new Map();
    vi.spyOn(window,"addEventListener").mockImplementation((type:string,listener:EventListenerOrEventListenerObject)=>{
        windowListeners.set(type,listener as EventListener);
    });
    vi.spyOn(console,"warn").mockImplementation(()=>{});
    vi.resetModules();
    installPrompt=await import("../../../main/services/InstallPrompt.js");
});
afterEach(()=>{
    (globalThis as Record<string,unknown>).__TAURI_INTERNALS__=savedTauri;
    (window as unknown as Record<string,unknown>).__TAURI_INTERNALS__=savedTauri;
    vi.restoreAllMocks();
    window.matchMedia=savedMatchMedia;
    vi.resetModules();
});
describe("install prompt availability",()=>{
    it("hides the button and adds no listeners in the Tauri shell",()=>{
        (window as unknown as Record<string,unknown>).__TAURI_INTERNALS__={};
        installPrompt.initInstallPrompt();
        expect(button.hidden).toBe(true);
        expect(button.classList.contains("hidden")).toBe(true);
        expect(window.addEventListener).not.toHaveBeenCalled();
        expect(window.matchMedia).not.toHaveBeenCalled();
    });
    it("hides the button and adds no listeners in a standalone window",()=>{
        window.matchMedia=vi.fn((query:string)=>({matches:true,media:query})) as unknown as typeof window.matchMedia;
        installPrompt.initInstallPrompt();
        expect(button.hidden).toBe(true);
        expect(button.classList.contains("hidden")).toBe(true);
        expect(window.matchMedia).toHaveBeenCalledWith("(display-mode: standalone)");
        expect(window.addEventListener).not.toHaveBeenCalled();
    });
    it("wires the listeners when matchMedia is unavailable",()=>{
        window.matchMedia=undefined as unknown as typeof window.matchMedia;
        installPrompt.initInstallPrompt();
        expect(button.hidden).toBe(true);
        expect(button.classList.contains("hidden")).toBe(true);
        expect(windowListeners.has("beforeinstallprompt")).toBe(true);
        expect(windowListeners.has("appinstalled")).toBe(true);
    });
    it("returns quietly when the install button is missing",()=>{
        h.elements.clear();
        installPrompt.initInstallPrompt();
        expect(window.addEventListener).not.toHaveBeenCalled();
        expect(button.hidden).toBe(false);
        expect(button.classList.contains("hidden")).toBe(false);
    });
    it("adds the listeners only once across repeated initialization",()=>{
        let clickSpy=vi.spyOn(button,"addEventListener");
        installPrompt.initInstallPrompt();
        installPrompt.initInstallPrompt();
        expect(window.addEventListener).toHaveBeenCalledTimes(2);
        expect(clickSpy).toHaveBeenCalledTimes(1);
    });
});
describe("install prompt lifecycle",()=>{
    it("reveals the button when a prompt is deferred and hides it again once installed",()=>{
        installPrompt.initInstallPrompt();
        expect(button.hidden).toBe(true);
        let event=promptEvent(vi.fn(async()=>{}));
        fireWindow("beforeinstallprompt",event);
        expect(event.defaultPrevented).toBe(true);
        expect(button.hidden).toBe(false);
        expect(button.classList.contains("hidden")).toBe(false);
        fireWindow("appinstalled",new Event("appinstalled"));
        expect(button.hidden).toBe(true);
        expect(button.classList.contains("hidden")).toBe(true);
    });
    it("hides the button without prompting when no install event was saved",()=>{
        installPrompt.initInstallPrompt();
        button.hidden=false;
        button.classList.remove("hidden");
        button.click();
        expect(button.hidden).toBe(true);
        expect(button.classList.contains("hidden")).toBe(true);
    });
    it("prompts once, consumes the event, and hides the button after the choice",async()=>{
        installPrompt.initInstallPrompt();
        let prompt=vi.fn(async()=>{});
        fireWindow("beforeinstallprompt",promptEvent(prompt,"accepted"));
        expect(button.hidden).toBe(false);
        button.click();
        await vi.waitFor(()=>expect(prompt).toHaveBeenCalledTimes(1));
        await vi.waitFor(()=>expect(button.hidden).toBe(true));
        expect(button.classList.contains("hidden")).toBe(true);
        button.click();
        await new Promise(resolve=>setTimeout(resolve,0));
        expect(prompt).toHaveBeenCalledTimes(1);
    });
    it("logs a warning and still hides the button when the prompt fails",async()=>{
        installPrompt.initInstallPrompt();
        let error=new Error("blocked");
        fireWindow("beforeinstallprompt",promptEvent(vi.fn(()=>Promise.reject(error))));
        button.click();
        await vi.waitFor(()=>expect(console.warn).toHaveBeenCalledWith("Could not show the install prompt:",error));
        expect(button.hidden).toBe(true);
        expect(button.classList.contains("hidden")).toBe(true);
    });
});

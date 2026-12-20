/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach}from"vitest";
const harness=vi.hoisted(()=>({
    persistence:"zdr" as "desktop"|"indexed"|"zdr",
    rejectSettings:false,
    defaultMode:"single" as "single"|"mental",
    rejectViewport:false,
    globalGenerate:null as (()=>void)|null,
    loadRecords:vi.fn(),
    loadCompleted:vi.fn(),
    setupEventListeners:vi.fn(),
    pickRandomTopic:vi.fn(),
    selectTopic:vi.fn(),
    debounceGenerate:vi.fn()
}));
vi.mock("../main/Settings.js",()=>({
    loadSettings:vi.fn(async()=>{
        if(harness.rejectSettings) throw new Error("settings unavailable");
    }),
    applyPersistence:vi.fn(async(chosen:"desktop"|"indexed"|"zdr")=>{
        harness.persistence=chosen;
        let storage=await import("../main/services/Storage.js");
        storage.setPersistenceMode(chosen);
    }),
    applyPersistenceVisibility:vi.fn(),
    applyAdaptiveVisibility:vi.fn(),
    settings:{get defaultMode(){return harness.defaultMode;},adaptive:true,get persistence(){return harness.persistence;}}
}));
vi.mock("../main/Ui.js",()=>({
    syncSettingsToState:vi.fn(),
    updateUIState:vi.fn(),
    showOnboarding:vi.fn()
}));
vi.mock("../main/Topics.js",()=>({
    ensureTopicData:vi.fn(()=>Promise.resolve()),
    pickRandomTopic:harness.pickRandomTopic,
    selectTopic:harness.selectTopic
}));
vi.mock("../main/Session.js",()=>({
    restoreSessionSnapshot:vi.fn(),
    updateLeaderboard:vi.fn()
}));
vi.mock("../main/Events.js",()=>({
    switchToSingle:vi.fn(),
    switchToMental:vi.fn(),
    switchToDaily:vi.fn(),
    setupEventListeners:harness.setupEventListeners
}));
vi.mock("../main/Theme.js",()=>({
    initializeTheme:vi.fn()
}));
vi.mock("../main/services/GlobalShortcuts.js",()=>({
    initGlobalShortcuts:vi.fn(async(callback: ()=>void)=>{
        harness.globalGenerate=callback;
        return ()=>{};
    })
}));
vi.mock("../main/services/Viewport.js",()=>({
    watchVisualViewport:vi.fn(()=>harness.rejectViewport?Promise.reject(new Error("no viewport")):Promise.resolve())
}));
vi.mock("../main/Generation.js",()=>({
    debounceGenerate:harness.debounceGenerate
}));
vi.mock("../main/services/ReviewStore.js",()=>({
    loadRecords:harness.loadRecords
}));
vi.mock("../main/services/DailyMode.js",()=>({
    loadCompleted:harness.loadCompleted
}));
beforeEach(()=>{
    vi.resetModules();
    harness.persistence="zdr";
    harness.rejectSettings=false;
    harness.defaultMode="single";
    harness.rejectViewport=false;
    harness.globalGenerate=null;
    harness.loadRecords.mockClear();
    harness.loadCompleted.mockClear();
    harness.setupEventListeners.mockClear();
    harness.pickRandomTopic.mockReset();
    harness.selectTopic.mockReset();
    harness.debounceGenerate.mockReset();
    document.documentElement.removeAttribute("data-app-ready");
});
describe("boot resilience",()=>{
    it("marks the app ready even when the settings document cannot be read",async()=>{
        harness.rejectSettings=true;
        await (await import("../script.js")).ready;
        // Reaching this line means boot resolved rather than rejecting.
        expect(document.documentElement.getAttribute("data-app-ready")).toBe("true");
        expect(harness.setupEventListeners).toHaveBeenCalled();
    });
    it("shows no record in a private session, so an earlier session's history is not loaded",async()=>{
        await (await import("../script.js")).ready;
        expect(harness.loadRecords).not.toHaveBeenCalled();
        expect(harness.loadCompleted).not.toHaveBeenCalled();
    });
    it("loads the record where the mode keeps one",async()=>{
        harness.persistence="desktop";
        await (await import("../script.js")).ready;
        expect(harness.loadRecords).toHaveBeenCalled();
        expect(harness.loadCompleted).toHaveBeenCalled();
    });
    it("falls back to a private session and loads nothing when the browser cannot write",async()=>{
        // jsdom has no IndexedDB, which is the same situation as a browser whose
        // storage is refused: the promise of a record cannot be kept.
        harness.persistence="indexed";
        await (await import("../script.js")).ready;
        expect(harness.loadRecords).not.toHaveBeenCalled();
        expect(harness.loadCompleted).not.toHaveBeenCalled();
    });
    it("sets the ready flag in a finally, so a rejected dependency cannot withhold it",async()=>{
        harness.rejectSettings=true;
        await (await import("../script.js")).ready;
        expect(document.documentElement.getAttribute("data-app-ready")).toBe("true");
    });
    it("selects a topic on a global generate when none is chosen, then generates",async()=>{
        let{appState}=await import("../main/core/StateStore.js");
        appState.selectedTopic=null;
        harness.pickRandomTopic.mockReturnValue("add");
        harness.selectTopic.mockImplementation((id:string)=>{appState.selectedTopic=id;});
        await (await import("../script.js")).ready;
        expect(harness.globalGenerate).not.toBeNull();
        harness.globalGenerate!();
        await vi.waitFor(()=>expect(harness.debounceGenerate).toHaveBeenCalled());
        expect(harness.pickRandomTopic).toHaveBeenCalled();
        expect(harness.selectTopic).toHaveBeenCalledWith("add");
    });
    it("generates from a global generate without replacing a chosen topic",async()=>{
        let{appState}=await import("../main/core/StateStore.js");
        appState.selectedTopic="fraction";
        await (await import("../script.js")).ready;
        harness.globalGenerate!();
        await vi.waitFor(()=>expect(harness.debounceGenerate).toHaveBeenCalled());
        expect(harness.pickRandomTopic).not.toHaveBeenCalled();
        expect(harness.selectTopic).not.toHaveBeenCalled();
    });
    it("still generates when the scope offers no topic to pick",async()=>{
        let{appState}=await import("../main/core/StateStore.js");
        appState.selectedTopic=null;
        harness.pickRandomTopic.mockReturnValue(null);
        await (await import("../script.js")).ready;
        harness.globalGenerate!();
        await vi.waitFor(()=>expect(harness.debounceGenerate).toHaveBeenCalled());
        expect(harness.selectTopic).not.toHaveBeenCalled();
    });
    it("reports a global generate whose generation chunk cannot load",async()=>{
        let{appState}=await import("../main/core/StateStore.js");
        appState.selectedTopic="fraction";
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        vi.doMock("../main/Generation.js",()=>{
            throw new Error("generation chunk failed");
        });
        await (await import("../script.js")).ready;
        harness.globalGenerate!();
        await vi.waitFor(()=>expect(error).toHaveBeenCalledWith("global generate failed:",expect.any(Error)));
        error.mockRestore();
        vi.doUnmock("../main/Generation.js");
    });
    it("opens in the mental mode the settings ask for",async()=>{
        harness.defaultMode="mental";
        await (await import("../script.js")).ready;
        let events=await import("../main/Events.js");
        expect(events.switchToMental).toHaveBeenCalled();
    });
    it("opens the daily challenge from the manifest shortcut query",async()=>{
        window.history.replaceState({},"","/?mode=daily");
        try{
            let events=await import("../main/Events.js");
            vi.mocked(events.switchToDaily).mockClear();
            vi.mocked(events.switchToSingle).mockClear();
            await (await import("../script.js")).ready;
            expect(events.switchToDaily).toHaveBeenCalled();
            expect(events.switchToSingle).not.toHaveBeenCalled();
        }
        finally{
            window.history.replaceState({},"","/");
        }
    });
    it("warns when the visual viewport cannot be watched",async()=>{
        harness.rejectViewport=true;
        let warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
        await (await import("../script.js")).ready;
        await vi.waitFor(()=>expect(warn).toHaveBeenCalledWith("viewport watcher unavailable:",expect.any(Error)));
        warn.mockRestore();
    });
    it("reports a storage module that cannot load and boots without it",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        vi.doMock("../main/services/Storage.js",()=>{
            throw new Error("storage chunk failed");
        });
        await (await import("../script.js")).ready;
        expect(document.documentElement.getAttribute("data-app-ready")).toBe("true");
        expect(error).toHaveBeenCalledWith("storage failed:",expect.any(Error));
        error.mockRestore();
        vi.doUnmock("../main/services/Storage.js");
    });
    it("reports a boot that rejects outside its guarded steps",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        harness.persistence="indexed";
        vi.doMock("../main/services/Storage.js",()=>({
            isPersistenceUsableHere:()=>Promise.reject(new Error("probe failed")),
            getPersistenceMode:()=>"indexed",
            setPersistenceMode:vi.fn()
        }));
        await (await import("../script.js")).ready;
        expect(error).toHaveBeenCalledWith("initApp failed:",expect.any(Error));
        expect(document.documentElement.getAttribute("data-app-ready")).toBe("true");
        error.mockRestore();
        vi.doUnmock("../main/services/Storage.js");
    });
    it("starts on DOMContentLoaded when the document is still loading",async()=>{
        Object.defineProperty(document,"readyState",{configurable:true,get:()=>"loading"});
        try{
            let script=await import("../script.js");
            expect(document.documentElement.getAttribute("data-app-ready")).toBeNull();
            document.dispatchEvent(new Event("DOMContentLoaded"));
            await script.ready;
            expect(document.documentElement.getAttribute("data-app-ready")).toBe("true");
        }
        finally{
            delete (document as any).readyState;
        }
    });
    it("registers the service worker in a production build and survives a failure",async()=>{
        vi.stubEnv("PROD",true as any);
        delete (window as any).__TAURI_INTERNALS__;
        let register=vi.fn(()=>Promise.reject(new Error("no sw")));
        Object.defineProperty(navigator,"serviceWorker",{value:{register},configurable:true});
        try{
            await (await import("../script.js")).ready;
            await vi.waitFor(()=>expect(register).toHaveBeenCalledWith(expect.stringContaining("sw.js")));
        }
        finally{
            (window as any).__TAURI_INTERNALS__={};
            delete (navigator as any).serviceWorker;
            vi.unstubAllEnvs();
        }
    });
    it("does not reach for a service worker the browser does not have",async()=>{
        vi.stubEnv("PROD",true as any);
        delete (window as any).__TAURI_INTERNALS__;
        delete (navigator as any).serviceWorker;
        try{
            await (await import("../script.js")).ready;
            expect("serviceWorker" in navigator).toBe(false);
        }
        finally{
            (window as any).__TAURI_INTERNALS__={};
            vi.unstubAllEnvs();
        }
    });
    it("removes an old service worker in the desktop shell instead of registering",async()=>{
        (window as any).__TAURI_INTERNALS__={};
        let unregister=vi.fn(()=>Promise.resolve(true));
        let register=vi.fn(()=>Promise.resolve());
        let getRegistrations=vi.fn(()=>Promise.resolve([{unregister}]));
        Object.defineProperty(navigator,"serviceWorker",{value:{getRegistrations,register},configurable:true});
        vi.stubEnv("PROD",true as any);
        try{
            await (await import("../script.js")).ready;
            await vi.waitFor(()=>expect(unregister).toHaveBeenCalled());
            expect(getRegistrations).toHaveBeenCalled();
            expect(register).not.toHaveBeenCalled();
        }
        finally{
            (window as any).__TAURI_INTERNALS__={};
            delete (navigator as any).serviceWorker;
            vi.unstubAllEnvs();
        }
    });
    it("survives a service worker that cannot be unregistered",async()=>{
        (window as any).__TAURI_INTERNALS__={};
        let unregister=vi.fn(()=>Promise.reject(new Error("cannot unregister")));
        Object.defineProperty(navigator,"serviceWorker",{value:{getRegistrations:()=>Promise.resolve([{unregister}]),register:vi.fn()},configurable:true});
        vi.stubEnv("PROD",true as any);
        try{
            await (await import("../script.js")).ready;
            await vi.waitFor(()=>expect(unregister).toHaveBeenCalled());
            await new Promise(resolve=>setTimeout(resolve,0));
            expect(document.documentElement.getAttribute("data-app-ready")).toBe("true");
        }
        finally{
            (window as any).__TAURI_INTERNALS__={};
            delete (navigator as any).serviceWorker;
            vi.unstubAllEnvs();
        }
    });
    it("does not look for service workers in a desktop shell that has none",async()=>{
        (window as any).__TAURI_INTERNALS__={};
        delete (navigator as any).serviceWorker;
        vi.stubEnv("PROD",true as any);
        try{
            await (await import("../script.js")).ready;
            expect("serviceWorker" in navigator).toBe(false);
            expect(document.documentElement.getAttribute("data-app-ready")).toBe("true");
        }
        finally{
            (window as any).__TAURI_INTERNALS__={};
            vi.unstubAllEnvs();
        }
    });
});

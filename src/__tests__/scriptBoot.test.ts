/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach}from"vitest";
const harness=vi.hoisted(()=>({
    persistence:"zdr" as "desktop"|"indexed"|"zdr",
    rejectSettings:false,
    loadRecords:vi.fn(),
    loadCompleted:vi.fn(),
    setupEventListeners:vi.fn()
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
    settings:{defaultMode:"single",adaptive:true,get persistence(){return harness.persistence;}}
}));
vi.mock("../main/Ui.js",()=>({
    syncSettingsToState:vi.fn(),
    updateUIState:vi.fn(),
    showOnboarding:vi.fn()
}));
vi.mock("../main/Topics.js",()=>({
    ensureTopicData:vi.fn(()=>Promise.resolve())
}));
vi.mock("../main/Session.js",()=>({
    restoreSessionSnapshot:vi.fn(),
    updateLeaderboard:vi.fn()
}));
vi.mock("../main/Events.js",()=>({
    switchToSingle:vi.fn(),
    switchToMental:vi.fn(),
    setupEventListeners:harness.setupEventListeners
}));
vi.mock("../main/Theme.js",()=>({
    initializeTheme:vi.fn()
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
    harness.loadRecords.mockClear();
    harness.loadCompleted.mockClear();
    harness.setupEventListeners.mockClear();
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
});

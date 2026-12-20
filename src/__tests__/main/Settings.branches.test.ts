/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const store=vi.hoisted(()=>({
    readPersisted:vi.fn(),
    read:vi.fn(),
    readModePreference:vi.fn(),
    write:vi.fn(),
    hasPersisted:vi.fn(),
    setPersistenceMode:vi.fn(),
    writeModePreference:vi.fn(),
    migrateFromLocalStorage:vi.fn()
}));
const mcq=vi.hoisted(()=>({generateChoicesForCurrentQuestion:vi.fn()}));
const stateVars=vi.hoisted(()=>({mcqMode:false,hasQuestion:false,correct:""}));
const domState=vi.hoisted(()=>({
    settings:{} as Record<string, any>,
    inputs:{} as Record<string, any>,
    displays:{previewDiv:null as {classList:{toggle:unknown}}|null},
    buttons:{themeToggle:null as {innerHTML:string}|null},
    modals:{settingsModal:null as HTMLElement|null},
    appWindow:null as any,
    getElement:()=>null as HTMLElement|null
}));
vi.mock("../../main/services/Storage.js",()=>({
    readPersisted:store.readPersisted,
    read:store.read,
    readModePreference:store.readModePreference,
    write:store.write,
    hasPersisted:store.hasPersisted,
    setPersistenceMode:store.setPersistenceMode,
    writeModePreference:store.writeModePreference,
    migrateFromLocalStorage:store.migrateFromLocalStorage
}));
vi.mock("../../main/Mcq.js",()=>({generateChoicesForCurrentQuestion:mcq.generateChoicesForCurrentQuestion}));
vi.mock("../../main/core/DomRegistry",()=>({dom:domState}));
vi.mock("../../main/core/StateStore",()=>({
    appState:{
        get mcqMode(){return stateVars.mcqMode;},
        set mcqMode(v:boolean){stateVars.mcqMode=v;}
    }
}));
vi.mock("../../main/core/QuestionState",()=>({
    questionState:{
        get hasQuestion(){return stateVars.hasQuestion;},
        set hasQuestion(v:boolean){stateVars.hasQuestion=v;},
        get correctAnswer(){return{correct:stateVars.correct};}
    }
}));
import{settings,loadSettings,saveSettings,resetSettings,openSettings,cancelSettings,applyPersistenceVisibility,previewSetting,applySettingsToApp,applyTheme,isAnswerCorrect}from"../../main/Settings.js";
/**
 * A fresh set of the controls the settings dialog ships.
 *
 * @returns The dialog's controls and the live toggles the page owns.
 */
function freshControls(){
    return{
        settings:{
            settingsTheme:{value:"system"},
            settingsDefaultMode:{value:"single"},
            settingsAutoContinue:{checked:false},
            settingsShuffle:{checked:false},
            settingsScope:{value:"simple"},
            settingsDifficulty:{value:"medium"},
            settingsTimer:{value:"30"},
            settingsMaxQuestions:{value:"5"},
            settingsFont:{value:"default"},
            settingsPerfMaster:{checked:false},
            settingsPerfWave:{checked:true},
            settingsPerfBlur:{checked:true},
            settingsPerfPreview:{checked:true},
            settingsPerfAnimations:{checked:true},
            settingsFpsCap:{value:"0"},
            settingsNotifications:{checked:true},
            settingsAutoCheckDelay:{value:"800"},
            settingsDecimalPlaces:{value:"2"},
            settingsSound:{checked:false},
            settingsVibration:{checked:false},
            settingsMcqChoices:{value:"4"},
            settingsAdaptive:{checked:true},
            settingsPersistence:{value:"zdr",disabled:false},
            settingsPersistenceHelp:{textContent:""}
        } as Record<string, any>,
        inputs:{
            unlimitedToggle:{checked:false},
            mcqToggle:{checked:false},
            autocontinueToggle:{checked:false},
            shuffleToggle:{checked:false},
            mentalShuffleToggle:{checked:false},
            scopeSelect:{value:"simple"},
            mentalScopeSelect:{value:"simple"},
            difficultySelect:{value:"medium"}
        } as Record<string, any>
    };
}
/**
 * Removes every control the settings dialog can carry, which is the state a
 * stripped shell or an older markup leaves behind.
 */
function dropEveryControl(): void{
    for(let key of Object.keys(domState.settings)) domState.settings[key]=null;
    for(let key of Object.keys(domState.inputs)) domState.inputs[key]=null;
}
let defaults: Record<string, any>;
let nativeMatchMedia: typeof window.matchMedia;
async function settle(): Promise<void>{
    for(let i=0;i<5;i++) await new Promise<void>(resolve=>setTimeout(resolve,0));
}
beforeEach(()=>{
    defaults=defaults||JSON.parse(JSON.stringify(settings));
    Object.assign(settings,defaults);
    let controls=freshControls();
    domState.settings=controls.settings;
    domState.inputs=controls.inputs;
    domState.displays={previewDiv:null};
    domState.buttons={themeToggle:null};
    domState.modals={settingsModal:null};
    domState.appWindow=null;
    domState.getElement=()=>null;
    nativeMatchMedia=window.matchMedia;
    localStorage.clear();
    for(let mock of Object.values(store)) (mock as any).mockReset();
    store.readPersisted.mockResolvedValue(undefined);
    store.read.mockResolvedValue(undefined);
    store.readModePreference.mockResolvedValue(undefined);
    store.write.mockResolvedValue(undefined);
    store.hasPersisted.mockResolvedValue(false);
    mcq.generateChoicesForCurrentQuestion.mockReset();
    mcq.generateChoicesForCurrentQuestion.mockResolvedValue(undefined);
    stateVars.mcqMode=false;
    stateVars.hasQuestion=false;
    stateVars.correct="";
    delete (window as any).__TAURI_INTERNALS__;
    delete (globalThis as any).__TAURI_INTERNALS__;
    vi.clearAllMocks();
});
afterEach(()=>{
    Object.defineProperty(window,"matchMedia",{writable:true,value:nativeMatchMedia});
    vi.restoreAllMocks();
    delete (window as any).__TAURI_INTERNALS__;
    delete (globalThis as any).__TAURI_INTERNALS__;
    localStorage.clear();
});
describe("loadSettings without a stored document",()=>{
    it("rebuilds the document from the recorded mode alone",async()=>{
        store.readModePreference.mockResolvedValue("indexed");
        await loadSettings();
        expect(settings.persistence).toBe("indexed");
        expect(domState.settings.settingsPersistence.value).toBe("indexed");
    });
    it("survives a legacy read that localStorage refuses",async()=>{
        vi.spyOn(Storage.prototype,"getItem").mockImplementation(()=>{throw new Error("denied");});
        await expect(loadSettings()).resolves.toBeUndefined();
        expect(settings.theme).toBe("system");
    });
});
describe("loadSettings clamping and apply failures",()=>{
    it("keeps an explicit zero precision and restores the default choice count from zero",async()=>{
        store.readPersisted.mockResolvedValue({decimalPlaces:0,mcqChoicesCount:0});
        await loadSettings();
        expect(settings.decimalPlaces).toBe(0);
        expect(settings.mcqChoicesCount).toBe(4);
    });
    it("logs when the stored settings cannot be applied",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        Object.defineProperty(window,"matchMedia",{writable:true,value:()=>{throw new Error("no media");}});
        store.readPersisted.mockResolvedValue({theme:"system"});
        await loadSettings();
        await settle();
        expect(error).toHaveBeenCalledWith("applySettingsToApp failed:",expect.any(Error));
    });
});
describe("loadSettings with no controls at all",()=>{
    it("fills nothing and does not throw",async()=>{
        dropEveryControl();
        store.readPersisted.mockResolvedValue({theme:"dark",timer:45});
        await loadSettings();
        expect(settings.theme).toBe("dark");
        expect(settings.timer).toBe(45);
    });
});
describe("saveSettings",()=>{
    it("copies every control and clamps the unreadable numbers",async()=>{
        domState.settings.settingsDecimalPlaces.value="";
        domState.settings.settingsMcqChoices.value="";
        domState.settings.settingsAutoCheckDelay.value="";
        domState.settings.settingsFpsCap.value="";
        domState.settings.settingsTimer.value="";
        domState.settings.settingsMaxQuestions.value="";
        saveSettings();
        expect(settings.decimalPlaces).toBe(2);
        expect(settings.mcqChoicesCount).toBe(4);
        expect(settings.autoCheckDelay).toBe(800);
        expect(settings.fpsCap).toBe(0);
        expect(settings.timer).toBe(30);
        expect(settings.maxQuestions).toBe(5);
        await vi.waitFor(()=>expect(store.write).toHaveBeenCalledWith("appSettings",settings));
    });
    it("does nothing drastic when the dialog has no controls",async()=>{
        dropEveryControl();
        expect(()=>saveSettings()).not.toThrow();
        await vi.waitFor(()=>expect(store.write).toHaveBeenCalled());
    });
    it("regenerates the options when the count rises during an MCQ question",async()=>{
        stateVars.mcqMode=true;
        stateVars.hasQuestion=true;
        stateVars.correct="4";
        domState.settings.settingsMcqChoices.value="6";
        saveSettings();
        expect(mcq.generateChoicesForCurrentQuestion).toHaveBeenCalled();
    });
    it("leaves the options alone when the count did not change",async()=>{
        settings.mcqChoicesCount=5;
        stateVars.mcqMode=true;
        stateVars.hasQuestion=true;
        stateVars.correct="4";
        domState.settings.settingsMcqChoices.value="5";
        saveSettings();
        expect(mcq.generateChoicesForCurrentQuestion).not.toHaveBeenCalled();
    });
    it("warns when the regenerated options fail",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        stateVars.mcqMode=true;
        stateVars.hasQuestion=true;
        stateVars.correct="4";
        domState.settings.settingsMcqChoices.value="6";
        mcq.generateChoicesForCurrentQuestion.mockRejectedValue(new Error("no options"));
        saveSettings();
        await settle();
        expect(error).toHaveBeenCalledWith("generateChoicesForCurrentQuestion failed:",expect.any(Error));
    });
    it("warns when the settings cannot be written",async()=>{
        let warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
        store.write.mockRejectedValueOnce(new Error("quota"));
        saveSettings();
        await settle();
        expect(warn).toHaveBeenCalledWith("Failed to persist settings",expect.any(Error));
    });
    it("logs when the saved settings cannot be applied",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        Object.defineProperty(window,"matchMedia",{writable:true,value:()=>{throw new Error("no media");}});
        saveSettings();
        await settle();
        expect(error).toHaveBeenCalledWith("applySettingsToApp failed:",expect.any(Error));
    });
});
describe("resetSettings",()=>{
    it("restores every default and saves them",async()=>{
        resetSettings();
        expect(domState.settings.settingsTheme.value).toBe("system");
        expect(domState.settings.settingsTimer.value).toBe("30");
        expect(domState.inputs.mcqToggle.checked).toBe(false);
        await vi.waitFor(()=>expect(store.write).toHaveBeenCalled());
    });
    it("copes with a dialog that has no controls",()=>{
        dropEveryControl();
        expect(()=>resetSettings()).not.toThrow();
    });
});
describe("the settings dialog",()=>{
    it("logs when cancelling cannot re-apply the restored settings",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        domState.modals.settingsModal=document.createElement("div");
        openSettings();
        settings.theme="dark";
        Object.defineProperty(window,"matchMedia",{writable:true,value:()=>{throw new Error("no media");}});
        cancelSettings();
        await settle();
        expect(settings.theme).toBe("system");
        expect(error).toHaveBeenCalledWith("cancelSettings failed:",expect.any(Error));
    });
    it("does not persist previews when an immediate setting save runs during the dialog",async()=>{
        domState.modals.settingsModal=document.createElement("div");
        openSettings();
        await settle();
        await previewSetting("theme","dark");
        saveSettings(false);
        await settle();
        expect(store.write).toHaveBeenCalledWith("appSettings",expect.objectContaining({theme:"system"}));
        cancelSettings();
        expect(settings.theme).toBe("system");
    });
    it("keeps an immediate adaptive change across cancel without retaining previews",async()=>{
        domState.modals.settingsModal=document.createElement("div");
        openSettings();
        await settle();
        await previewSetting("theme","dark");
        settings.adaptive=false;
        saveSettings(false);
        await settle();
        cancelSettings();
        expect(settings.adaptive).toBe(false);
        expect(settings.theme).toBe("system");
    });
    it("ignores a settings read that finishes after the dialog was cancelled",async()=>{
        domState.modals.settingsModal=document.createElement("div");
        let resolveStored=vi.fn();
        store.readPersisted.mockReturnValueOnce(new Promise(resolve=>{resolveStored=resolve as any;}));
        openSettings();
        cancelSettings();
        resolveStored({theme:"dark",timer:90});
        await settle();
        expect(settings.theme).toBe("system");
        expect(settings.timer).toBe(30);
    });
});
describe("persistence visibility without the controls",()=>{
    it("applies the mode with no select or help text to write",()=>{
        domState.settings.settingsPersistence=null;
        domState.settings.settingsPersistenceHelp=null;
        expect(()=>applyPersistenceVisibility()).not.toThrow();
    });
    it("warns when retained history cannot be checked",async()=>{
        let warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
        store.hasPersisted.mockRejectedValue(new Error("no store"));
        applyPersistenceVisibility();
        await settle();
        expect(warn).toHaveBeenCalledWith("Could not check retained history:",expect.any(Error));
    });
});
describe("previewSetting branches",()=>{
    it("falls back to light when the window reports no theme",async()=>{
        domState.appWindow={theme:vi.fn().mockResolvedValue(null),setTheme:vi.fn().mockResolvedValue(undefined)};
        await previewSetting("theme","system");
        expect(document.documentElement.classList.contains("light")).toBe(true);
    });
    it("falls back to the system preference when the window query fails",async()=>{
        domState.appWindow={theme:vi.fn().mockRejectedValue(new Error("denied")),setTheme:vi.fn().mockResolvedValue(undefined)};
        Object.defineProperty(window,"matchMedia",{writable:true,value:vi.fn(()=>({matches:false}))});
        await previewSetting("theme","system");
        expect(document.documentElement.classList.contains("light")).toBe(true);
    });
    it("skips controls the page does not have",async()=>{
        domState.inputs.autocontinueToggle=null;
        domState.inputs.unlimitedToggle=null;
        domState.inputs.mcqToggle=null;
        domState.settings.settingsMcqChoices=null;
        await previewSetting("autoContinue",true);
        await previewSetting("unlimitedMode",true);
        await previewSetting("mcqMode",true);
        await previewSetting("mcqChoicesCount","5");
        expect(settings.autoContinue).toBe(false);
    });
    it("leaves the animated surfaces alone while the master switch is on",async()=>{
        settings.perfMaster=true;
        domState.displays.previewDiv={classList:{toggle:vi.fn()}};
        let wave=document.createElement("div");
        wave.id="wave-container";
        document.body.appendChild(wave);
        try{
            await previewSetting("perfWave",false);
            await previewSetting("perfBlur",false);
            await previewSetting("perfPreview",false);
            await previewSetting("perfAnimations",false);
            expect(settings.perfWave).toBe(false);
            expect(wave.classList.contains("hidden")).toBe(false);
            expect(domState.displays.previewDiv.classList.toggle).not.toHaveBeenCalled();
        }
        finally{
            wave.remove();
        }
    });
    it("falls back to zero when the numeric previews are unreadable",async()=>{
        await previewSetting("fpsCap","abc");
        expect(settings.fpsCap).toBe(0);
        await previewSetting("decimalPlaces","abc");
        expect(settings.decimalPlaces).toBe(2);
        await previewSetting("decimalPlaces",null);
        expect(settings.decimalPlaces).toBe(2);
        await previewSetting("decimalPlaces",undefined);
        expect(settings.decimalPlaces).toBe(2);
        await previewSetting("autoCheckDelay","abc");
        expect(settings.autoCheckDelay).toBe(800);
    });
});
describe("applySettingsToApp branches",()=>{
    it("falls back to light when the window reports no theme",async()=>{
        settings.theme="system";
        domState.appWindow={theme:vi.fn().mockResolvedValue(null),setTheme:vi.fn().mockResolvedValue(undefined)};
        await applySettingsToApp();
        expect(document.documentElement.classList.contains("light")).toBe(true);
    });
    it("uses the dark system preference when the window query fails",async()=>{
        settings.theme="system";
        domState.appWindow={theme:vi.fn().mockRejectedValue(new Error("denied")),setTheme:vi.fn().mockResolvedValue(undefined)};
        Object.defineProperty(window,"matchMedia",{writable:true,value:vi.fn(()=>({matches:true}))});
        await applySettingsToApp();
        expect(document.documentElement.classList.contains("dark")).toBe(true);
    });
    it("uses the dark system preference without a window",async()=>{
        settings.theme="system";
        Object.defineProperty(window,"matchMedia",{writable:true,value:vi.fn(()=>({matches:true}))});
        await applySettingsToApp();
        expect(document.documentElement.classList.contains("dark")).toBe(true);
    });
    it("skips the toggles the page does not have",async()=>{
        dropEveryControl();
        await expect(applySettingsToApp()).resolves.toBeUndefined();
    });
});
describe("alternate answer forms",()=>{
    it("matches an alternate that only the numeric reading proves",async()=>{
        expect(await isAnswerCorrect("0.3333333333333333","x","1/3")).toBe(true);
    });
    it("matches an alternate that is numerically different",async()=>{
        expect(await isAnswerCorrect("0.5","x","\\frac{1}{3}")).toBe(false);
    });
    it("ignores an alternate that cannot be read",async()=>{
        expect(await isAnswerCorrect("0.5","x","banana")).toBe(false);
    });
    it("ignores a reading that is not a plain number",async()=>{
        expect(await isAnswerCorrect("sqrt(-1)","5")).toBe(false);
    });
    it("matches an alternate after symbolic normalization",async()=>{
        expect(await isAnswerCorrect("x + 1","y","X+1")).toBe(true);
    });
});
describe("window theme writes",()=>{
    it("logs a window that refuses the theme",async()=>{
        let log=vi.spyOn(console,"log").mockImplementation(()=>{});
        domState.appWindow={setTheme:vi.fn().mockRejectedValue(new Error("denied"))};
        applyTheme("dark");
        await settle();
        expect(log).toHaveBeenCalledWith("Failed to set window theme:",expect.any(Error));
    });
});

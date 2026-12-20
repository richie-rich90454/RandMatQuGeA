/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const store=vi.hoisted(()=>({
    readPersisted:vi.fn(),
    read:vi.fn(),
    readModePreference:vi.fn(),
    write:vi.fn().mockResolvedValue(undefined),
    hasPersisted:vi.fn().mockResolvedValue(false),
    setPersistenceMode:vi.fn(),
    writeModePreference:vi.fn().mockResolvedValue(undefined),
    migrateFromLocalStorage:vi.fn().mockResolvedValue(0)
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
vi.mock("../../main/Mcq.js",()=>({generateChoicesForCurrentQuestion:vi.fn().mockResolvedValue(undefined)}));
import{loadAppDom}from"./domFixture";
import{dom}from"../../main/core/DomRegistry";
import{appState}from"../../main/core/StateStore";
import{questionState}from"../../main/core/QuestionState";
import{settings,loadSettings,saveSettings,resetSettings,openSettings,closeSettings,cancelSettings,applyPersistence,applyPersistenceVisibility,applyAdaptiveVisibility,refreshRetainedHistory,effectivePersistence,previewSetting,applySettingsToApp,applyTheme,applyFont,applyWaveBackground,applyBlurEffects,applyLivePreview,applyAnimations,applyFPSCap,applyPerformanceMaster,isAnswerCorrect,applyDisplayPreferences,isFavorite,toggleFavorite}from"../../main/Settings.js";
import * as mcq from"../../main/Mcq.js";
let defaults: Record<string, any>;
beforeEach(()=>{
    defaults=defaults||JSON.parse(JSON.stringify(settings));
    loadAppDom();
    dom.invalidateAll();
    appState.reset();
    appState.modeButtons=[dom.buttons.modeSingleBtn,dom.buttons.modeMentalBtn];
    questionState.reset();
    Object.assign(settings,defaults);
    delete (window as any).__TAURI_INTERNALS__;
    delete (globalThis as any).__TAURI_INTERNALS__;
    localStorage.clear();
    for(let mock of Object.values(store)) (mock as any).mockClear();
    store.readPersisted.mockResolvedValue(undefined);
    store.read.mockResolvedValue(undefined);
    store.readModePreference.mockResolvedValue(undefined);
    store.hasPersisted.mockResolvedValue(false);
    store.write.mockResolvedValue(undefined);
    store.writeModePreference.mockResolvedValue(undefined);
    store.migrateFromLocalStorage.mockResolvedValue(0);
    vi.clearAllMocks();
    delete (window as any).MathJax;
});
afterEach(()=>{
    delete (window as any).MathJax;
    delete (window as any).__TAURI_INTERNALS__;
    delete (globalThis as any).__TAURI_INTERNALS__;
    Object.defineProperty(dom,"appWindow",{configurable:true,get(){return null;}});
});
describe("settings against the real shell",()=>{
    it("fills the controls from the defaults before storage answers",async()=>{
        let pending: (value: any)=>void=()=>{};
        store.readPersisted.mockReturnValue(new Promise(resolve=>{pending=resolve;}));
        let loading=loadSettings();
        expect(dom.settings.settingsTimer!.value).toBe("30");
        expect(dom.settings.settingsTheme!.value).toBe("system");
        pending(undefined);
        await loading;
    });
    it("merges a stored document, clamps its numbers and fills the controls",async()=>{
        store.readPersisted.mockResolvedValue({
            theme:"dark",timer:45,maxQuestions:12,font:"opendyslexic",notifications:false,
            decimalPlaces:99,mcqChoicesCount:99,persistence:"indexed",shuffle:true
        });
        await loadSettings();
        expect(settings.theme).toBe("dark");
        expect(settings.timer).toBe(45);
        expect(settings.maxQuestions).toBe(12);
        expect(settings.decimalPlaces).toBe(6);
        expect(settings.mcqChoicesCount).toBe(6);
        expect(dom.settings.settingsTheme!.value).toBe("dark");
        expect(dom.settings.settingsTimer!.value).toBe("45");
        expect(dom.settings.settingsDecimalPlaces!.value).toBe("6");
        expect(document.body.classList.contains("font-opendyslexic")).toBe(true);
    });
    it("restores the documented defaults for fields an older document omits",async()=>{
        Object.assign(settings,{adaptive:false,showWeakTopicsPopup:false,onboardingShown:true});
        store.readPersisted.mockResolvedValue({theme:"light"});
        await loadSettings();
        expect(settings.adaptive).toBe(true);
        expect(settings.showWeakTopicsPopup).toBe(true);
        expect(settings.onboardingShown).toBe(false);
    });
    it("lets the recorded mode preference override the settings document",async()=>{
        store.readPersisted.mockResolvedValue({theme:"light",persistence:"indexed"});
        store.readModePreference.mockResolvedValue("zdr");
        await loadSettings();
        expect(settings.persistence).toBe("zdr");
    });
    it("reads settings an earlier build left in localStorage",async()=>{
        localStorage.setItem("appSettings",JSON.stringify({theme:"dark",timer:60}));
        await loadSettings();
        expect(settings.theme).toBe("dark");
        expect(settings.timer).toBe(60);
    });
    it("ignores a legacy value that is not JSON",async()=>{
        localStorage.setItem("appSettings","{not json");
        await expect(loadSettings()).resolves.toBeUndefined();
        expect(settings.theme).toBe("system");
    });
    it("survives a storage read that rejects",async()=>{
        store.readPersisted.mockRejectedValue(new Error("no store"));
        await expect(loadSettings()).resolves.toBeUndefined();
        expect(settings.timer).toBe(30);
    });
    it("copies every control into settings when saved, clamping invalid values",async()=>{
        dom.settings.settingsTheme!.value="dark";
        dom.settings.settingsDefaultMode!.value="mental";
        dom.settings.settingsAutoContinue!.checked=true;
        dom.settings.settingsShuffle!.checked=true;
        dom.settings.settingsScope!.value="all";
        dom.settings.settingsDifficulty!.value="hard";
        dom.settings.settingsTimer!.value="";
        dom.settings.settingsMaxQuestions!.value="";
        dom.settings.settingsFont!.value="opendyslexic";
        dom.settings.settingsPerfMaster!.checked=true;
        dom.settings.settingsPerfWave!.checked=false;
        dom.settings.settingsPerfBlur!.checked=false;
        dom.settings.settingsPerfPreview!.checked=false;
        dom.settings.settingsPerfAnimations!.checked=false;
        dom.settings.settingsFpsCap!.value="";
        dom.settings.settingsNotifications!.checked=false;
        dom.settings.settingsAutoCheckDelay!.value="";
        dom.settings.settingsDecimalPlaces!.value="99";
        dom.settings.settingsSound!.checked=true;
        dom.settings.settingsVibration!.checked=true;
        dom.inputs.unlimitedToggle!.checked=true;
        dom.inputs.mcqToggle!.checked=true;
        dom.inputs.mentalScopeSelect!.value="all";
        dom.inputs.mentalShuffleToggle!.checked=true;
        dom.settings.settingsMcqChoices!.value="9";
        dom.settings.settingsAdaptive!.checked=false;
        saveSettings();
        expect(settings).toMatchObject({
            theme:"dark",defaultMode:"mental",autoContinue:true,shuffle:true,scope:"all",
            difficulty:"hard",timer:30,maxQuestions:5,font:"opendyslexic",perfMaster:true,
            perfWave:false,perfBlur:false,perfPreview:false,perfAnimations:false,fpsCap:0,
            notifications:false,autoCheckDelay:800,decimalPlaces:6,sound:true,vibration:true,
            unlimitedMode:true,mcqMode:true,mentalScope:"all",mentalShuffle:true,
            mcqChoicesCount:6,adaptive:false
        });
        await vi.waitFor(()=>expect(store.write).toHaveBeenCalledWith("appSettings",settings));
    });
    it("regenerates the options when the configured count changes during an MCQ question",()=>{
        appState.mcqMode=true;
        questionState.hasQuestion=true;
        questionState.correctAnswer={correct:"4",alternate:"",display:"4"};
        dom.settings.settingsMcqChoices!.value="6";
        saveSettings();
        expect(mcq.generateChoicesForCurrentQuestion).toHaveBeenCalled();
    });
    it("applies a private session without writing the settings document",async()=>{
        await applyPersistence("zdr");
        expect(settings.persistence).toBe("zdr");
        expect(store.setPersistenceMode).toHaveBeenCalledWith("zdr");
        expect(store.writeModePreference).toHaveBeenCalledWith("zdr");
        expect(store.migrateFromLocalStorage).toHaveBeenCalled();
        expect(store.write).not.toHaveBeenCalled();
        expect((document.getElementById("setting-adaptive") as HTMLElement).classList.contains("hidden")).toBe(true);
        expect((document.getElementById("manage-data-btn") as HTMLElement).classList.contains("hidden")).toBe(true);
    });
    it("applies an indexed session, writing the mode and the settings document",async()=>{
        await applyPersistence("indexed");
        expect(settings.persistence).toBe("indexed");
        expect(store.setPersistenceMode).toHaveBeenCalledWith("indexed");
        expect(store.writeModePreference).toHaveBeenCalledWith("indexed");
        expect(store.write).toHaveBeenCalledWith("appSettings",settings);
        // A browser that keeps its record can run the scheduler too.
        expect((document.getElementById("setting-adaptive") as HTMLElement).classList.contains("hidden")).toBe(false);
        expect((document.getElementById("manage-data-btn") as HTMLElement).classList.contains("hidden")).toBe(false);
    });
    it("reports and applies the desktop store whatever was chosen",async()=>{
        (window as any).__TAURI_INTERNALS__={};
        (globalThis as any).__TAURI_INTERNALS__={};
        expect(effectivePersistence()).toBe("desktop");
        await applyPersistence("zdr");
        expect(settings.persistence).toBe("desktop");
        expect(store.setPersistenceMode).toHaveBeenCalledWith("desktop");
        expect(store.write).toHaveBeenCalledWith("appSettings",settings);
        expect((document.getElementById("setting-adaptive") as HTMLElement).classList.contains("hidden")).toBe(false);
        expect((document.getElementById("updates-section") as HTMLElement).classList.contains("hidden")).toBe(false);
    });
    it("reports retained history through the erase control in a private session",async()=>{
        store.hasPersisted.mockResolvedValue(true);
        await refreshRetainedHistory();
        expect((document.getElementById("setting-erase-data") as HTMLElement).classList.contains("hidden")).toBe(false);
        store.hasPersisted.mockResolvedValue(false);
        await refreshRetainedHistory();
        expect((document.getElementById("setting-erase-data") as HTMLElement).classList.contains("hidden")).toBe(true);
    });
    it("writes the help text and the mode select for each persistence mode",async()=>{
        settings.persistence="zdr";
        applyPersistenceVisibility();
        expect(dom.settings.settingsPersistence!.value).toBe("zdr");
        expect(dom.settings.settingsPersistenceHelp!.textContent).toContain("private session");
        settings.persistence="indexed";
        applyPersistenceVisibility();
        expect(dom.settings.settingsPersistenceHelp!.textContent).toContain("this browser only");
        (window as any).__TAURI_INTERNALS__={};
        (globalThis as any).__TAURI_INTERNALS__={};
        applyPersistenceVisibility();
        expect(dom.settings.settingsPersistence!.value).toBe("desktop");
        expect(dom.settings.settingsPersistence!.disabled).toBe(true);
        expect(dom.settings.settingsPersistenceHelp!.textContent).toContain("this computer only");
        expect((document.getElementById("updates-section") as HTMLElement).classList.contains("hidden")).toBe(false);
    });
    it("turns the adaptive preference off where it cannot be honored",()=>{
        settings.adaptive=true;
        applyAdaptiveVisibility();
        expect(settings.adaptive).toBe(false);
        expect((document.getElementById("recommend-btn") as HTMLElement).classList.contains("hidden")).toBe(true);
        (window as any).__TAURI_INTERNALS__={};
        (globalThis as any).__TAURI_INTERNALS__={};
        applyAdaptiveVisibility();
        expect((document.getElementById("recommend-btn") as HTMLElement).classList.contains("hidden")).toBe(false);
    });
    it("previews every control that changes the document immediately",async()=>{
        (window as any).matchMedia=vi.fn(()=>({matches:true,addEventListener:vi.fn()}));
        await previewSetting("theme","system");
        expect(document.documentElement.classList.contains("dark")).toBe(true);
        await previewSetting("theme","light");
        expect(document.documentElement.classList.contains("light")).toBe(true);
        await previewSetting("defaultMode","mental");
        await previewSetting("autoContinue",true);
        expect(dom.inputs.autocontinueToggle!.checked).toBe(true);
        await previewSetting("shuffle",true);
        expect(dom.inputs.shuffleToggle!.checked).toBe(true);
        expect(dom.inputs.mentalShuffleToggle!.checked).toBe(true);
        await previewSetting("scope","all");
        expect(dom.inputs.scopeSelect!.value).toBe("all");
        expect(dom.inputs.mentalScopeSelect!.value).toBe("all");
        await previewSetting("difficulty","hard");
        expect(dom.inputs.difficultySelect!.value).toBe("hard");
        await previewSetting("timer",10);
        await previewSetting("maxQuestions",2);
        await previewSetting("font","opendyslexic");
        expect(document.body.classList.contains("font-opendyslexic")).toBe(true);
        await previewSetting("perfWave",false);
        expect(document.getElementById("wave-container")!.classList.contains("hidden")).toBe(true);
        await previewSetting("perfBlur",false);
        expect(document.documentElement.classList.contains("no-blur")).toBe(true);
        await previewSetting("perfPreview",false);
        expect(dom.displays.previewDiv!.classList.contains("hidden")).toBe(true);
        await previewSetting("perfAnimations",false);
        expect(document.documentElement.classList.contains("reduce-motion")).toBe(true);
        await previewSetting("perfMaster",true);
        expect(settings.perfMaster).toBe(true);
        await previewSetting("fpsCap","60");
        expect(settings.fpsCap).toBe(60);
        expect((document.querySelector(".liquid-bg") as HTMLElement).style.animationDuration).not.toBe("");
        await previewSetting("notifications",false);
        expect(settings.notifications).toBe(false);
        await previewSetting("autoCheckDelay","1000");
        expect(settings.autoCheckDelay).toBe(1000);
        await previewSetting("decimalPlaces","4");
        expect(settings.decimalPlaces).toBe(4);
        await previewSetting("sound",true);
        expect(settings.sound).toBe(true);
        await previewSetting("vibration",true);
        expect(settings.vibration).toBe(true);
        await previewSetting("unlimitedMode",true);
        expect(dom.inputs.unlimitedToggle!.checked).toBe(true);
        await previewSetting("mcqMode",true);
        expect(dom.inputs.mcqToggle!.checked).toBe(true);
        await previewSetting("mcqChoicesCount","5");
        expect(dom.settings.settingsMcqChoices!.value).toBe("5");
        await previewSetting("adaptive",false);
        expect(settings.adaptive).toBe(false);
    });
    it("uses the desktop window theme for a system preview and falls back when it fails",async()=>{
        let windowTheme=vi.fn().mockResolvedValue("dark");
        Object.defineProperty(dom,"appWindow",{configurable:true,get(){return{theme:windowTheme,setTheme:vi.fn().mockResolvedValue(undefined),onThemeChanged:vi.fn()};}});
        await previewSetting("theme","system");
        expect(windowTheme).toHaveBeenCalled();
        expect(document.documentElement.classList.contains("dark")).toBe(true);
        windowTheme.mockRejectedValueOnce(new Error("denied"));
        (window as any).matchMedia=vi.fn(()=>({matches:true,addEventListener:vi.fn()}));
        await previewSetting("theme","system");
        expect(document.documentElement.classList.contains("dark")).toBe(true);
    });
    it("applies the stored settings, including the performance master switch",async()=>{
        (window as any).matchMedia=vi.fn(()=>({matches:false,addEventListener:vi.fn()}));
        settings.theme="system";
        settings.font="default";
        settings.autoContinue=true;
        settings.shuffle=true;
        settings.mentalShuffle=true;
        settings.scope="all";
        settings.mentalScope="all";
        settings.difficulty="hard";
        settings.unlimitedMode=true;
        settings.mcqMode=true;
        settings.mcqChoicesCount=5;
        settings.adaptive=false;
        settings.perfMaster=true;
        settings.fpsCap=30;
        await applySettingsToApp();
        expect(document.documentElement.classList.contains("light")).toBe(true);
        expect(dom.inputs.autocontinueToggle!.checked).toBe(true);
        expect(dom.inputs.mentalShuffleToggle!.checked).toBe(true);
        expect(dom.inputs.scopeSelect!.value).toBe("all");
        expect(dom.inputs.difficultySelect!.value).toBe("hard");
        expect(dom.settings.settingsMcqChoices!.value).toBe("5");
        expect(dom.settings.settingsAdaptive!.checked).toBe(false);
        expect(document.getElementById("wave-container")!.classList.contains("hidden")).toBe(true);
        settings.perfMaster=false;
        await applySettingsToApp();
        expect(document.getElementById("wave-container")!.classList.contains("hidden")).toBe(false);
    });
    it("applies the desktop window theme when one is present, and falls back when it rejects",async()=>{
        let windowTheme=vi.fn().mockResolvedValue("dark");
        Object.defineProperty(dom,"appWindow",{configurable:true,get(){return{theme:windowTheme,setTheme:vi.fn().mockResolvedValue(undefined),onThemeChanged:vi.fn()};}});
        settings.theme="system";
        await applySettingsToApp();
        expect(document.documentElement.classList.contains("dark")).toBe(true);
        windowTheme.mockRejectedValueOnce(new Error("denied"));
        (window as any).matchMedia=vi.fn(()=>({matches:false,addEventListener:vi.fn()}));
        await applySettingsToApp();
        expect(document.documentElement.classList.contains("light")).toBe(true);
    });
    it("applies an explicit theme without consulting the system",async()=>{
        settings.theme="dark";
        await applySettingsToApp();
        expect(document.documentElement.classList.contains("dark")).toBe(true);
        expect(document.documentElement.classList.contains("light")).toBe(false);
    });
    it("resets every control and saves the defaults",async()=>{
        dom.settings.settingsTheme!.value="dark";
        dom.settings.settingsTimer!.value="90";
        dom.settings.settingsMcqChoices!.value="6";
        dom.inputs.mcqToggle!.checked=true;
        resetSettings();
        expect(dom.settings.settingsTheme!.value).toBe("system");
        expect(dom.settings.settingsTimer!.value).toBe("30");
        expect(dom.settings.settingsMcqChoices!.value).toBe("4");
        expect(dom.inputs.mcqToggle!.checked).toBe(false);
        expect(settings.theme).toBe("system");
        await vi.waitFor(()=>expect(store.write).toHaveBeenCalled());
    });
    it("opens, closes and cancels the settings dialog",()=>{
        openSettings();
        expect(dom.modals.settingsModal!.classList.contains("show")).toBe(true);
        settings.theme="dark";
        cancelSettings();
        expect(settings.theme).toBe("system");
        expect(dom.modals.settingsModal!.classList.contains("hidden")).toBe(true);
        cancelSettings();
        expect(dom.modals.settingsModal!.classList.contains("hidden")).toBe(true);
        openSettings();
        closeSettings();
        expect(dom.modals.settingsModal!.classList.contains("hidden")).toBe(true);
        dom.modals.settingsModal!.remove();
        expect(()=>openSettings()).not.toThrow();
        expect(()=>closeSettings()).not.toThrow();
        expect(()=>cancelSettings()).not.toThrow();
    });
    it("applies the theme class and each toolbar icon",()=>{
        settings.theme="system";
        applyTheme("dark");
        expect(document.documentElement.classList.contains("dark")).toBe(true);
        expect(document.documentElement.classList.contains("light")).toBe(false);
        expect(dom.buttons.themeToggle!.innerHTML).toContain("M12 2C6.48");
        settings.theme="dark";
        applyTheme("light");
        expect(dom.buttons.themeToggle!.innerHTML).toContain("M12 3c");
        settings.theme="light";
        applyTheme("light");
        expect(dom.buttons.themeToggle!.innerHTML).toContain("M12 7c");
        dom.buttons.themeToggle!.remove();
        expect(()=>applyTheme("dark")).not.toThrow();
    });
    it("asks MathJax to re-typeset after a theme change, and survives its failure",async()=>{
        let typeset=vi.fn().mockResolvedValue(undefined);
        (window as any).MathJax={typesetPromise:typeset};
        applyTheme("dark");
        await vi.waitFor(()=>expect(typeset).toHaveBeenCalled());
        (window as any).MathJax={startup:{promise:Promise.resolve()},typesetPromise:vi.fn().mockRejectedValue(new Error("no"))};
        expect(()=>applyTheme("light")).not.toThrow();
        (window as any).MathJax={};
        expect(()=>applyTheme("dark")).not.toThrow();
    });
    it("toggles the font, the wave, the blur, the preview, the animations and the fps cap",()=>{
        applyFont("opendyslexic");
        expect(document.body.classList.contains("font-opendyslexic")).toBe(true);
        applyFont("default");
        expect(document.body.classList.contains("font-opendyslexic")).toBe(false);
        applyWaveBackground(false);
        expect(document.getElementById("wave-container")!.classList.contains("hidden")).toBe(true);
        applyWaveBackground(true);
        expect(document.getElementById("wave-container")!.classList.contains("hidden")).toBe(false);
        document.getElementById("wave-container")!.remove();
        expect(()=>applyWaveBackground(true)).not.toThrow();
        applyBlurEffects(false);
        expect(document.documentElement.classList.contains("no-blur")).toBe(true);
        applyBlurEffects(true);
        expect(document.documentElement.classList.contains("no-blur")).toBe(false);
        applyLivePreview(false);
        expect(dom.displays.previewDiv!.classList.contains("hidden")).toBe(true);
        applyLivePreview(true);
        expect(dom.displays.previewDiv!.classList.contains("hidden")).toBe(false);
        dom.displays.previewDiv!.remove();
        expect(()=>applyLivePreview(false)).not.toThrow();
        applyAnimations(false);
        expect(document.documentElement.classList.contains("reduce-motion")).toBe(true);
        applyAnimations(true);
        expect(document.documentElement.classList.contains("reduce-motion")).toBe(false);
        let liquid=document.createElement("div");
        liquid.className="liquid-bg";
        document.body.appendChild(liquid);
        applyFPSCap(30);
        expect(liquid.style.animationDuration).toContain("s,");
        applyFPSCap(0);
        expect(liquid.style.animationDuration).toBe("");
        liquid.remove();
        expect(()=>applyFPSCap(30)).not.toThrow();
    });
    it("applies the performance master switch to every animated surface",()=>{
        settings.perfWave=true;
        settings.perfBlur=true;
        settings.perfPreview=true;
        settings.perfAnimations=true;
        applyPerformanceMaster(true);
        expect(document.getElementById("wave-container")!.classList.contains("hidden")).toBe(true);
        expect(document.documentElement.classList.contains("no-blur")).toBe(true);
        expect(dom.displays.previewDiv!.classList.contains("hidden")).toBe(true);
        expect(document.documentElement.classList.contains("reduce-motion")).toBe(true);
        applyPerformanceMaster(false);
        expect(document.getElementById("wave-container")!.classList.contains("hidden")).toBe(false);
        expect(document.documentElement.classList.contains("no-blur")).toBe(false);
        expect(dom.displays.previewDiv!.classList.contains("hidden")).toBe(false);
        expect(document.documentElement.classList.contains("reduce-motion")).toBe(false);
    });
});
describe("isAnswerCorrect extra branches",()=>{
    it("keeps an exact format exact and honors a stated decimal precision",async()=>{
        expect(await isAnswerCorrect("2.30","2.304","", "exact")).toBe(false);
        expect(await isAnswerCorrect("2.30","2.304","", "2 decimal places")).toBe(true);
        expect(await isAnswerCorrect("2.31","2.304","", "2 decimal places")).toBe(false);
    });
    it("matches an alternate numerically and symbolically",async()=>{
        expect(await isAnswerCorrect("0.5","1/2","0.50")).toBe(true);
        expect(await isAnswerCorrect("2 pi","2pi","2\\pi")).toBe(true);
        expect(await isAnswerCorrect("PI","pi")).toBe(true);
    });
    it("falls back to a configured precision when the key has no decimals",async()=>{
        settings.decimalPlaces=0;
        expect(await isAnswerCorrect("3.4","3")).toBe(true);
        settings.decimalPlaces=Number.NaN;
        expect(await isAnswerCorrect("3.4","3")).toBe(false);
    });
});

describe("display controls, favorites and mental variant",()=>{
    it("ships accessible defaults and applies text scale and contrast",()=>{
        expect(settings.textScale).toBe("normal");
        expect(settings.highContrast).toBe(false);
        expect(settings.mentalVariant).toBe("focus");
        settings.textScale="large";
        settings.highContrast=true;
        applyDisplayPreferences();
        expect(document.documentElement.dataset.textScale).toBe("large");
        expect(document.documentElement.classList.contains("high-contrast")).toBe(true);
    });
    it("normalizes stored display and favorite values and mirrors the list",async()=>{
        store.readPersisted.mockResolvedValue({textScale:"giant",highContrast:true,mentalVariant:"loud",favorites:["add","add","",42]});
        await loadSettings();
        expect(settings.textScale).toBe("normal");
        expect(settings.highContrast).toBe(true);
        expect(settings.mentalVariant).toBe("focus");
        expect(settings.favorites).toEqual(["add"]);
        expect(dom.settings.settingsTextScale!.value).toBe("normal");
        expect(dom.settings.settingsHighContrast!.checked).toBe(true);
        expect(dom.settings.settingsMentalVariant!.value).toBe("focus");
    });
    it("accepts every valid stored display value and repairs a missing favorite list",async()=>{
        store.readPersisted.mockResolvedValue({textScale:"large",highContrast:false,mentalVariant:"quiz",favorites:"add"});
        await loadSettings();
        expect(settings.textScale).toBe("large");
        expect(settings.highContrast).toBe(false);
        expect(settings.mentalVariant).toBe("quiz");
        expect(settings.favorites).toEqual([]);
        store.readPersisted.mockResolvedValue({textScale:"xlarge",highContrast:true,mentalVariant:"sprint",favorites:["mult"]});
        await loadSettings();
        expect(settings.textScale).toBe("xlarge");
        expect(settings.mentalVariant).toBe("sprint");
        expect(settings.favorites).toEqual(["mult"]);
    });
    it("toggles a favorite through saveSettings",()=>{
        expect(toggleFavorite("")).toBe(false);
        expect(toggleFavorite("mult")).toBe(true);
        expect(isFavorite("mult")).toBe(true);
        expect(settings.favorites).toEqual(["mult"]);
        expect(toggleFavorite("mult")).toBe(false);
        expect(isFavorite("mult")).toBe(false);
    });
    it("saves and previews the new controls",async()=>{
        dom.settings.settingsTextScale!.value="xlarge";
        dom.settings.settingsHighContrast!.checked=true;
        dom.settings.settingsMentalVariant!.value="quiz";
        dom.inputs.mentalVariantSelect!.value="sprint";
        saveSettings();
        expect(settings.textScale).toBe("xlarge");
        expect(settings.highContrast).toBe(true);
        expect(settings.mentalVariant).toBe("sprint");
        await previewSetting("textScale","large");
        expect(settings.textScale).toBe("large");
        await previewSetting("highContrast",false);
        expect(settings.highContrast).toBe(false);
        await previewSetting("mentalVariant","quiz");
        expect(settings.mentalVariant).toBe("quiz");
        expect(dom.inputs.mentalVariantSelect!.value).toBe("quiz");
    });
    it("resets the new controls to their defaults",()=>{
        settings.textScale="xlarge";
        settings.highContrast=true;
        settings.mentalVariant="quiz";
        resetSettings();
        expect(dom.settings.settingsTextScale!.value).toBe("normal");
        expect(dom.settings.settingsHighContrast!.checked).toBe(false);
        expect(dom.settings.settingsMentalVariant!.value).toBe("focus");
        expect(dom.inputs.mentalVariantSelect!.value).toBe("focus");
    });
});

describe("competition preset setting",()=>{
    it("defaults to UIL and accepts the official presets while repairing invalid stored values",async()=>{
        expect(settings.competitionPreset).toBe("uil");
        store.readPersisted.mockResolvedValue({mentalVariant:"competition",competitionPreset:"mathcounts-sprint"});
        await loadSettings();
        expect(settings.mentalVariant).toBe("competition");
        expect(settings.competitionPreset).toBe("mathcounts-sprint");
        store.readPersisted.mockResolvedValue({competitionPreset:"invented"});
        await loadSettings();
        expect(settings.competitionPreset).toBe("uil");
    });
    it("saves, previews and resets the preset control",async()=>{
        dom.settings.settingsCompetitionPreset!.value="mathcounts-target";
        dom.inputs.mentalCompetitionPreset!.value="mathcounts-countdown";
        saveSettings();
        expect(settings.competitionPreset).toBe("mathcounts-countdown");
        await previewSetting("competitionPreset","mathcounts-target");
        expect(settings.competitionPreset).toBe("mathcounts-target");
        expect(dom.inputs.mentalCompetitionPreset!.value).toBe("mathcounts-target");
        resetSettings();
        expect(dom.settings.settingsCompetitionPreset!.value).toBe("uil");
        expect(dom.inputs.mentalCompetitionPreset!.value).toBe("uil");
    });
});

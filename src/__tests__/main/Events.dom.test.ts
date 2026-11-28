/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeAll,beforeEach,afterEach}from"vitest";
const updater=vi.hoisted(()=>({check:vi.fn()}));
const processPlugin=vi.hoisted(()=>({relaunch:vi.fn()}));
vi.mock("@tauri-apps/plugin-updater",()=>({check:updater.check}));
vi.mock("@tauri-apps/plugin-process",()=>({relaunch:processPlugin.relaunch}));
vi.mock("../../main/Generation.js",()=>({
    debounceGenerate:vi.fn(),
    generateQuestion:vi.fn().mockResolvedValue(undefined)
}));
import{loadAppDom,captureDocumentListeners}from"./domFixture";
import{switchToSingle,switchToMental,switchToDaily,setupEventListeners,isVersionGreater}from"../../main/Events.js";
import{dom}from"../../main/core/DomRegistry";
import{appState}from"../../main/core/StateStore";
import{questionState}from"../../main/core/QuestionState";
import{settings}from"../../main/Settings.js";
import * as storage from"../../main/services/Storage.js";
import * as topics from"../../main/Topics.js";
import * as generation from"../../main/Generation.js";
let defaults: Record<string, any>;
beforeAll(async()=>{
    await topics.ensureTopicData();
});
function resetSettings(): void{
    Object.assign(settings,defaults);
}
beforeEach(async()=>{
    defaults=defaults||JSON.parse(JSON.stringify(settings));
    loadAppDom();
    dom.invalidateAll();
    appState.reset();
    appState.modeButtons=[dom.buttons.modeSingleBtn,dom.buttons.modeMentalBtn];
    questionState.reset();
    resetSettings();
    localStorage.clear();
    await storage.clear();
    vi.mocked(generation.debounceGenerate).mockClear();
    vi.mocked(generation.generateQuestion).mockClear();
    updater.check.mockReset();
    processPlugin.relaunch.mockReset();
    vi.stubGlobal("confirm",vi.fn(()=>true));
    (window as any).__TAURI_INTERNALS__={};
});
afterEach(()=>{
    vi.unstubAllGlobals();
    vi.useRealTimers();
});
/**
 * Boots the event layer and hands back the document handlers it installed.
 *
 * @returns The keydown and click handlers from this setup call.
 */
async function boot(){
    let capture=captureDocumentListeners();
    await setupEventListeners();
    capture.restore();
    return capture.handlers;
}
function change(element: Element,value?: string): void{
    if(value!==undefined&&"value" in element) (element as HTMLInputElement).value=value;
    element.dispatchEvent(new Event("change",{bubbles:true}));
}
function input(element: Element,value: string): void{
    (element as HTMLInputElement).value=value;
    element.dispatchEvent(new Event("input",{bubbles:true}));
}
function click(element: Element): void{
    element.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true}));
}
function notificationText(): string{
    let nodes=document.querySelectorAll("#notification-stack .notification");
    return nodes.length?nodes[nodes.length-1].textContent||"":"";
}
describe("events against the real shell",()=>{
    it("does not switch to single while the single mode button is disabled",()=>{
        appState.currentMode="mental";
        dom.buttons.modeSingleBtn!.classList.add("disabled");
        let pressed=dom.buttons.modeSingleBtn!.getAttribute("aria-pressed");
        switchToSingle();
        expect(appState.currentMode).toBe("mental");
        expect(dom.buttons.modeSingleBtn!.getAttribute("aria-pressed")).toBe(pressed);
    });
    it("leaves the daily set when switching to single, and hands the answer box back",async()=>{
        dom.daily.modeDailyBtn!.classList.add("active");
        appState.sessionActive=true;
        appState.mcqMode=true;
        questionState.hasQuestion=true;
        let pending=setTimeout(()=>{},10000);
        appState.autoTimeout=pending;
        switchToSingle();
        expect(appState.currentMode).toBe("single");
        expect(dom.buttons.modeSingleBtn!.classList.contains("active")).toBe(true);
        expect(dom.daily.modeDailyBtn!.classList.contains("active")).toBe(false);
        expect(dom.daily.modeDailyBtn!.getAttribute("aria-pressed")).toBe("false");
        expect(dom.session.mentalControls!.classList.contains("hidden")).toBe(true);
        expect(dom.session.singleControls!.classList.contains("hidden")).toBe(false);
        expect(appState.autoTimeout).toBeNull();
        expect(dom.inputs.userAnswer!.disabled).toBe(true);
        expect(dom.displays.topicPills.length).toBeGreaterThan(0);
        await vi.waitFor(()=>expect(appState.currentMode).toBe("single"));
    });
    it("clears the daily button when switching to mental and syncs its controls",()=>{
        dom.daily.modeDailyBtn!.classList.add("active");
        appState.mentalScope="all";
        appState.mentalShuffle=true;
        appState.autoTimeout=setTimeout(()=>{},10000);
        switchToMental();
        expect(appState.currentMode).toBe("mental");
        expect(dom.session.mentalControls!.classList.contains("hidden")).toBe(false);
        expect(dom.session.singleControls!.classList.contains("hidden")).toBe(true);
        expect(dom.daily.modeDailyBtn!.classList.contains("active")).toBe(false);
        expect(dom.inputs.mentalScopeSelect!.value).toBe("all");
        expect(dom.inputs.mentalShuffleToggle!.checked).toBe(true);
        expect(appState.autoTimeout).toBeNull();
    });
    it("enters the daily mode from whichever mode was in force",async()=>{
        appState.currentMode="mental";
        switchToDaily();
        expect(dom.daily.modeDailyBtn!.classList.contains("active")).toBe(true);
        expect(dom.buttons.modeSingleBtn!.classList.contains("active")).toBe(false);
        expect(dom.buttons.modeMentalBtn!.classList.contains("active")).toBe(false);
        expect(appState.currentMode).toBe("single");
        expect(dom.session.mentalControls!.classList.contains("hidden")).toBe(true);
        await vi.waitFor(()=>expect(generation.generateQuestion).toHaveBeenCalled());
    });
    it("does not switch to daily while the daily button is disabled",()=>{
        appState.currentMode="mental";
        dom.daily.modeDailyBtn!.classList.add("disabled");
        switchToDaily();
        expect(appState.currentMode).toBe("mental");
        expect(dom.daily.modeDailyBtn!.getAttribute("aria-pressed")).not.toBe("true");
    });
    it("inserts the exponent and subscript templates from the answer box",async()=>{
        await boot();
        let box=dom.inputs.userAnswer!;
        box.disabled=false;
        box.value="x";
        box.focus();
        box.setSelectionRange(1,1);
        box.dispatchEvent(new KeyboardEvent("keydown",{key:"^",bubbles:true,cancelable:true}));
        expect(box.value).toBe("x^{}");
        box.value="";
        box.dispatchEvent(new KeyboardEvent("keydown",{key:"_",bubbles:true,cancelable:true}));
        expect(box.value).toBe("_{}");
    });
    it("leaves the answer box alone for a key that is not a template, a modifier press, or a blurred box",async()=>{
        await boot();
        let box=dom.inputs.userAnswer!;
        box.disabled=false;
        box.value="x";
        box.focus();
        let first=new KeyboardEvent("keydown",{key:"^",ctrlKey:true,bubbles:true,cancelable:true});
        box.dispatchEvent(first);
        expect(box.value).toBe("x");
        let second=new KeyboardEvent("keydown",{key:"a",bubbles:true,cancelable:true});
        box.dispatchEvent(second);
        expect(box.value).toBe("x");
        (document.activeElement as HTMLElement)?.blur();
        let third=new KeyboardEvent("keydown",{key:"^",bubbles:true,cancelable:true});
        box.dispatchEvent(third);
        expect(box.value).toBe("x");
    });
    it("traps Tab inside the open dialog",async()=>{
        await boot();
        dom.modals.settingsModal!.classList.add("show");
        let focusable=dom.modals.settingsModal!.querySelectorAll("button, input, select, textarea, a[href]");
        let first=focusable[0] as HTMLElement;
        let last=focusable[focusable.length-1] as HTMLElement;
        await vi.waitFor(()=>expect(document.activeElement).toBe(first));
        last.focus();
        let handlers=(await boot()).keydown;
        let tab=new KeyboardEvent("keydown",{key:"Tab",bubbles:true,cancelable:true});
        handlers[handlers.length-1](tab);
        expect(tab.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(first);
        first.focus();
        let shiftTab=new KeyboardEvent("keydown",{key:"Tab",shiftKey:true,bubbles:true,cancelable:true});
        handlers[handlers.length-1](shiftTab);
        expect(shiftTab.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(last);
        let middle=focusable[1] as HTMLElement;
        middle.focus();
        let forward=new KeyboardEvent("keydown",{key:"Tab",bubbles:true,cancelable:true});
        handlers[handlers.length-1](forward);
        expect(forward.defaultPrevented).toBe(false);
    });
    it("does not trap Tab when no dialog is open or the dialog has no enabled target",async()=>{
        dom.modals.settingsModal!.classList.remove("show");
        let handlers=await boot();
        let event=new KeyboardEvent("keydown",{key:"Tab",bubbles:true,cancelable:true});
        handlers.keydown[handlers.keydown.length-1](event);
        expect(event.defaultPrevented).toBe(false);
        dom.modals.settingsModal!.classList.add("show");
        for(let element of dom.modals.settingsModal!.querySelectorAll("button, input, select, textarea, a[href]")){
            (element as HTMLElement).setAttribute("disabled","true");
        }
        let disabled=new KeyboardEvent("keydown",{key:"Tab",bubbles:true,cancelable:true});
        let second=await boot();
        second.keydown[second.keydown.length-1](disabled);
        expect(disabled.defaultPrevented).toBe(false);
    });
    it("moves focus into a dialog when it opens and back to its opener when it closes",async()=>{
        await boot();
        let opener=dom.buttons.settingsButton!;
        opener.focus();
        dom.modals.settingsModal!.classList.add("show");
        await vi.waitFor(()=>expect(document.activeElement).toBe(dom.buttons.settingsClose));
        dom.modals.settingsModal!.classList.remove("show");
        await vi.waitFor(()=>expect(document.activeElement).toBe(opener));
    });
    it("returns focus to the main landmark when the opener is gone",async()=>{
        await boot();
        dom.buttons.settingsButton!.focus();
        dom.modals.settingsModal!.classList.add("show");
        await vi.waitFor(()=>expect(document.activeElement).toBe(dom.buttons.settingsClose));
        dom.buttons.settingsButton!.remove();
        dom.modals.settingsModal!.classList.remove("show");
        await vi.waitFor(()=>expect(document.activeElement?.id).toBe("main-content"));
    });
    it("closes the settings dialog on Escape, cancelling the previewed settings",async()=>{
        await boot();
        let handlers=await boot();
        dom.buttons.settingsButton!.focus();
        click(dom.buttons.settingsButton!);
        change(dom.settings.settingsTheme!,"dark");
        await vi.waitFor(()=>expect(document.documentElement.classList.contains("dark")).toBe(true));
        dom.modals.settingsModal!.classList.add("show");
        handlers.keydown[1](new KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true}));
        expect(dom.modals.settingsModal!.classList.contains("show")).toBe(false);
        expect(dom.modals.settingsModal!.classList.contains("hidden")).toBe(true);
        await vi.waitFor(()=>expect(document.documentElement.classList.contains("dark")).toBe(false));
    });
    it("closes the shortcuts, onboarding, print, weak-topics and data dialogs on Escape",async()=>{
        await boot();
        let handlers=await boot();
        let escape=()=>handlers.keydown[1](new KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true}));
        dom.modals.shortcutsModal!.classList.add("show");
        escape();
        expect(dom.modals.shortcutsModal!.classList.contains("show")).toBe(false);
        expect(dom.modals.shortcutsModal!.classList.contains("hidden")).toBe(true);
        dom.modals.onboardingOverlay!.classList.add("show");
        escape();
        expect(dom.modals.onboardingOverlay!.classList.contains("show")).toBe(false);
        expect(settings.onboardingShown).toBe(true);
        dom.modals.printModal!.classList.add("show");
        escape();
        expect(dom.modals.printModal!.classList.contains("hidden")).toBe(true);
        expect(document.activeElement?.id).toBe("print-worksheet-btn");
        dom.modals.weakTopicsModal!.classList.add("show");
        escape();
        expect(dom.modals.weakTopicsModal!.classList.contains("hidden")).toBe(true);
        expect(document.activeElement?.id).toBe("recommend-btn");
        dom.modals.dataModal!.classList.add("show");
        escape();
        expect(dom.modals.dataModal!.classList.contains("hidden")).toBe(true);
        expect(document.activeElement?.id).toBe("manage-data-btn");
    });
    it("closes the math dropdown on Escape and returns focus to its button",async()=>{
        await boot();
        let handlers=await boot();
        let dropdown=document.getElementById("math-dropdown")!;
        dropdown.classList.add("show");
        handlers.keydown[1](new KeyboardEvent("keydown",{key:"Escape",bubbles:true,cancelable:true}));
        expect(dropdown.classList.contains("show")).toBe(false);
        expect(document.getElementById("math-dropdown-btn")!.getAttribute("aria-expanded")).toBe("false");
        expect(document.activeElement?.id).toBe("math-dropdown-btn");
    });
    it("drives generation, checking, the mode buttons, settings and theme from the keyboard",async()=>{
        await boot();
        let handlers=await boot();
        let ctrl=(key: string,mods: any={})=>handlers.keydown[0](Object.assign({ctrlKey:true,metaKey:false,key,preventDefault:vi.fn()},mods));
        ctrl("g");
        expect(generation.debounceGenerate).toHaveBeenCalled();
        questionState.hasQuestion=false;
        ctrl("Enter");
        questionState.hasQuestion=true;
        dom.buttons.checkAnswerButton!.disabled=true;
        ctrl("Enter");
        ctrl("1");
        expect(appState.currentMode).toBe("single");
        ctrl("2");
        expect(appState.currentMode).toBe("mental");
        ctrl(",");
        expect(dom.modals.settingsModal!.classList.contains("show")).toBe(true);
        dom.modals.settingsModal!.classList.remove("show");
        let themeClicks=vi.fn();
        dom.buttons.themeToggle!.addEventListener("click",themeClicks);
        ctrl("t",{shiftKey:true});
        expect(themeClicks).toHaveBeenCalled();
    });
    it("ignores the keyboard shortcuts while a modal is shown or the learner is typing",async()=>{
        await boot();
        let handlers=await boot();
        dom.modals.settingsModal!.classList.add("show");
        handlers.keydown[0]({ctrlKey:true,metaKey:false,key:"g",preventDefault:vi.fn()});
        expect(generation.debounceGenerate).not.toHaveBeenCalled();
        dom.modals.settingsModal!.classList.remove("show");
        dom.inputs.userAnswer!.disabled=false;
        dom.inputs.userAnswer!.focus();
        handlers.keydown[0]({ctrlKey:true,metaKey:false,key:"g",preventDefault:vi.fn()});
        expect(generation.debounceGenerate).not.toHaveBeenCalled();
    });
    it("checks the answer from the answer box with Shift+Enter only when a question is ready",async()=>{
        await boot();
        appState.selectedTopic="add";
        let box=dom.inputs.userAnswer!;
        box.disabled=false;
        questionState.hasQuestion=false;
        box.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",shiftKey:true,bubbles:true,cancelable:true}));
        questionState.hasQuestion=true;
        dom.buttons.checkAnswerButton!.disabled=true;
        box.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",shiftKey:true,bubbles:true,cancelable:true}));
        dom.buttons.checkAnswerButton!.disabled=false;
        box.value="";
        box.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",shiftKey:true,bubbles:true,cancelable:true}));
        await vi.waitFor(()=>expect(notificationText()).toContain("Please enter an answer"));
    });
    it("answers a mental question from the visible Check button and from Shift+Enter",async()=>{
        await boot();
        appState.selectedTopic="add";
        appState.currentMode="mental";
        appState.sessionActive=true;
        questionState.hasQuestion=true;
        dom.inputs.userAnswer!.disabled=false;
        dom.inputs.userAnswer!.value="";
        click(document.getElementById("mental-check-answer")!);
        await vi.waitFor(()=>expect(notificationText()).toContain("Please enter an answer"));
        dom.buttons.checkAnswerButton!.disabled=false;
        dom.inputs.userAnswer!.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",shiftKey:true,bubbles:true,cancelable:true}));
        await vi.waitFor(()=>expect(notificationText()).toContain("Please enter an answer"));
    });
    it("shows help, opens settings, saves, resets and closes on the backdrop",async()=>{
        await boot();
        click(dom.buttons.helpButton!);
        expect(notificationText()).toContain("Select a topic");
        click(dom.buttons.settingsButton!);
        expect(dom.modals.settingsModal!.classList.contains("show")).toBe(true);
        click(dom.buttons.settingsSave!);
        expect(dom.modals.settingsModal!.classList.contains("show")).toBe(false);
        click(dom.buttons.settingsButton!);
        click(dom.buttons.settingsReset!);
        expect(dom.settings.settingsTheme!.value).toBe("system");
        click(dom.buttons.settingsClose!);
        expect(dom.modals.settingsModal!.classList.contains("hidden")).toBe(true);
        click(dom.buttons.settingsButton!);
        click(dom.modals.settingsModal!);
        expect(dom.modals.settingsModal!.classList.contains("show")).toBe(false);
    });
    it("switches between the basic and advanced settings tabs",async()=>{
        await boot();
        click(dom.buttons.settingsTabAdvanced!);
        expect(dom.buttons.settingsTabAdvanced!.classList.contains("active")).toBe(true);
        expect(dom.session.settingsBasicPanel!.classList.contains("hidden")).toBe(true);
        expect(dom.session.settingsAdvancedPanel!.classList.contains("hidden")).toBe(false);
        click(dom.buttons.settingsTabBasic!);
        expect(dom.buttons.settingsTabBasic!.classList.contains("active")).toBe(true);
        expect(dom.session.settingsBasicPanel!.classList.contains("hidden")).toBe(false);
        expect(dom.session.settingsAdvancedPanel!.classList.contains("hidden")).toBe(true);
    });
    it("previews the appearance settings as each control changes",async()=>{
        await boot();
        change(dom.settings.settingsTheme!,"dark");
        expect(document.documentElement.classList.contains("dark")).toBe(true);
        change(dom.settings.settingsTheme!,"light");
        expect(document.documentElement.classList.contains("light")).toBe(true);
        change(dom.settings.settingsAutoContinue!);
        dom.settings.settingsAutoContinue!.checked=true;
        change(dom.settings.settingsAutoContinue!);
        expect(dom.inputs.autocontinueToggle!.checked).toBe(true);
        dom.settings.settingsShuffle!.checked=true;
        change(dom.settings.settingsShuffle!);
        expect(dom.inputs.shuffleToggle!.checked).toBe(true);
        expect(dom.inputs.mentalShuffleToggle!.checked).toBe(true);
        change(dom.settings.settingsScope!,"all");
        expect(dom.inputs.scopeSelect!.value).toBe("all");
        expect(dom.inputs.mentalScopeSelect!.value).toBe("all");
        change(dom.settings.settingsDifficulty!,"hard");
        expect(dom.inputs.difficultySelect!.value).toBe("hard");
        change(dom.settings.settingsFont!,"opendyslexic");
        expect(document.body.classList.contains("font-opendyslexic")).toBe(true);
    });
    it("previews the performance settings, including the master switch",async()=>{
        await boot();
        let wave=document.getElementById("wave-container")!;
        let preview=dom.displays.previewDiv!;
        dom.settings.settingsPerfMaster!.checked=true;
        change(dom.settings.settingsPerfMaster!);
        expect(wave.classList.contains("hidden")).toBe(true);
        expect(document.documentElement.classList.contains("no-blur")).toBe(true);
        expect(preview.classList.contains("hidden")).toBe(true);
        expect(document.documentElement.classList.contains("reduce-motion")).toBe(true);
        dom.settings.settingsPerfMaster!.checked=false;
        change(dom.settings.settingsPerfMaster!);
        expect(wave.classList.contains("hidden")).toBe(false);
        dom.settings.settingsPerfWave!.checked=false;
        change(dom.settings.settingsPerfWave!);
        expect(wave.classList.contains("hidden")).toBe(true);
        dom.settings.settingsPerfBlur!.checked=false;
        change(dom.settings.settingsPerfBlur!);
        expect(document.documentElement.classList.contains("no-blur")).toBe(true);
        dom.settings.settingsPerfPreview!.checked=false;
        change(dom.settings.settingsPerfPreview!);
        expect(preview.classList.contains("hidden")).toBe(true);
        dom.settings.settingsPerfAnimations!.checked=false;
        change(dom.settings.settingsPerfAnimations!);
        expect(document.documentElement.classList.contains("reduce-motion")).toBe(true);
        change(dom.settings.settingsFpsCap!,"30");
        let liquid=document.querySelector(".liquid-bg") as HTMLElement;
        expect(liquid.style.animationDuration).not.toBe("");
        change(dom.settings.settingsFpsCap!,"0");
        expect(liquid.style.animationDuration).toBe("");
    });
    it("previews the input, audio and adaptive settings",async()=>{
        await boot();
        dom.settings.settingsNotifications!.checked=false;
        change(dom.settings.settingsNotifications!);
        expect(settings.notifications).toBe(false);
        input(dom.settings.settingsAutoCheckDelay!,"1200");
        expect(settings.autoCheckDelay).toBe(1200);
        input(dom.settings.settingsDecimalPlaces!,"6");
        expect(settings.decimalPlaces).toBe(6);
        dom.settings.settingsSound!.checked=true;
        change(dom.settings.settingsSound!);
        expect(settings.sound).toBe(true);
        dom.settings.settingsVibration!.checked=true;
        change(dom.settings.settingsVibration!);
        expect(settings.vibration).toBe(true);
        input(dom.settings.settingsMcqChoices!,"6");
        expect(dom.settings.settingsMcqChoices!.value).toBe("6");
        change(dom.settings.settingsDefaultMode!,"mental");
        expect(dom.modals.settingsModal!.classList.contains("show")).toBe(false);
    });
    it("turns the adaptive preference off and saves it when its checkbox changes",async()=>{
        await boot();
        dom.settings.settingsAdaptive!.checked=false;
        change(dom.settings.settingsAdaptive!);
        await vi.waitFor(()=>expect(settings.adaptive).toBe(false));
        expect(await storage.read("appSettings")).toMatchObject({adaptive:false});
    });
    it("applies either persistence choice, rewriting the help and the gates",async()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (globalThis as any).__TAURI_INTERNALS__;
        await boot();
        dom.settings.settingsPersistence!.value="indexed";
        change(dom.settings.settingsPersistence!,"indexed");
        await vi.waitFor(()=>expect(settings.persistence).toBe("indexed"));
        await vi.waitFor(()=>expect(dom.settings.settingsPersistenceHelp!.textContent).toContain("this browser only"));
        await vi.waitFor(()=>expect(notificationText()).toContain("progress will be remembered"));
        expect((document.getElementById("manage-data-btn") as HTMLElement).classList.contains("hidden")).toBe(false);
        dom.settings.settingsPersistence!.value="zdr";
        change(dom.settings.settingsPersistence!,"zdr");
        await vi.waitFor(()=>expect(settings.persistence).toBe("zdr"));
        await vi.waitFor(()=>expect(dom.settings.settingsPersistenceHelp!.textContent).toContain("private session"));
        await vi.waitFor(()=>expect(notificationText()).toContain("Private session on"));
        expect((document.getElementById("manage-data-btn") as HTMLElement).classList.contains("hidden")).toBe(true);
    });
    it("erases the learning record only when the confirmation is accepted",async()=>{
        await boot();
        await storage.write("kept",{value:1});
        vi.stubGlobal("confirm",vi.fn(()=>false));
        click(dom.settings.settingsEraseData!);
        await vi.waitFor(()=>expect(storage.read("kept")).resolves.toEqual({value:1}));
        vi.stubGlobal("confirm",vi.fn(()=>true));
        click(dom.settings.settingsEraseData!);
        await vi.waitFor(()=>expect(notificationText()).toContain("erased"));
        expect(await storage.read("kept")).toBeUndefined();
    });
    it("reveals a hint and the solution through the help buttons",async()=>{
        await boot();
        let help=await import("../../main/services/Help.js");
        help.prepare({latex:"2+2",correct:"4"});
        click(dom.help.showHintBtn!);
        await vi.waitFor(()=>expect(dom.help.hintPanel!.innerHTML.length).toBeGreaterThan(0));
        click(dom.help.showSolutionBtn!);
        await vi.waitFor(()=>expect(dom.help.hintPanel!.innerHTML).toContain("Solution"));
        expect(dom.help.hintPanel!.classList.contains("hidden")).toBe(false);
    });
    it("records a confidence the learner reports",async()=>{
        await boot();
        let button=document.createElement("button");
        button.className="confidence-button";
        button.dataset.confidence="high";
        dom.help.confidenceRow!.appendChild(button);
        await boot();
        click(button);
        await vi.waitFor(()=>expect(questionState.confidence).toBe("high"));
    });
    it("reports that updates are desktop-only outside the desktop app",async()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (globalThis as any).__TAURI_INTERNALS__;
        await boot();
        click(dom.buttons.checkUpdatesBtn!);
        await vi.waitFor(()=>expect(notificationText()).toContain("only available in the desktop app"));
    });
    it("reports when the desktop app is already current, with and without an update object",async()=>{
        await boot();
        updater.check.mockResolvedValueOnce(null);
        click(dom.buttons.checkUpdatesBtn!);
        await vi.waitFor(()=>expect(notificationText()).toContain("latest version"));
        updater.check.mockResolvedValueOnce({version:"v1.0.0"});
        click(dom.buttons.checkUpdatesBtn!);
        await vi.waitFor(()=>expect(notificationText()).toContain("latest version"));
    });
    it("installs a newer update and restarts, reporting progress as it goes",async()=>{
        await boot();
        let callback: any=null;
        let update={version:"v99.0.0",body:"notes",downloadAndInstall:vi.fn(async(cb: any)=>{
            callback=cb;
            cb({event:"Started",data:{contentLength:100}});
            cb({event:"Progress",data:{chunkLength:50}});
            cb({event:"Finished",data:{}});
        })};
        updater.check.mockResolvedValueOnce(update);
        vi.stubGlobal("confirm",vi.fn(()=>true));
        click(dom.buttons.checkUpdatesBtn!);
        await vi.waitFor(()=>expect(update.downloadAndInstall).toHaveBeenCalled());
        expect(callback).not.toBeNull();
        await vi.waitFor(()=>expect(processPlugin.relaunch).toHaveBeenCalled());
        expect(notificationText()).toContain("Update installed");
        expect(dom.buttons.checkUpdatesBtn!.disabled).toBe(false);
    });
    it("leaves the app on the current version when the update is declined",async()=>{
        await boot();
        let update={version:"v99.0.0",body:"",downloadAndInstall:vi.fn()};
        updater.check.mockResolvedValueOnce(update);
        vi.stubGlobal("confirm",vi.fn(()=>false));
        click(dom.buttons.checkUpdatesBtn!);
        await vi.waitFor(()=>expect(updater.check).toHaveBeenCalled());
        expect(update.downloadAndInstall).not.toHaveBeenCalled();
    });
    it("reports an update that could not be installed",async()=>{
        await boot();
        updater.check.mockRejectedValueOnce(new Error("offline"));
        click(dom.buttons.checkUpdatesBtn!);
        await vi.waitFor(()=>expect(notificationText()).toContain("could not be installed"));
        expect(dom.buttons.checkUpdatesBtn!.disabled).toBe(false);
    });
    it("wires the daily start and streak controls to the daily mode",async()=>{
        await boot();
        click(dom.daily.dailyStartBtn!);
        click(dom.daily.dailyStreak!);
        await vi.waitFor(()=>expect(generation.generateQuestion).toHaveBeenCalled());
    });
    it("records a difficulty the learner picks and saves it",async()=>{
        await boot();
        change(dom.inputs.difficultySelect!,"hard");
        expect(appState.currentDifficulty).toBe("hard");
        expect(appState.userPickedDifficulty).toBe(true);
    });
    it("starts and stops a mental session from the session button",async()=>{
        await boot();
        appState.selectedTopic="add";
        click(dom.buttons.startSessionBtn!);
        expect(appState.sessionActive).toBe(true);
        expect(dom.buttons.startSessionBtn!.textContent).toBe("Stop Session");
        click(dom.buttons.startSessionBtn!);
        await vi.waitFor(()=>expect(appState.sessionActive).toBe(false));
        expect(dom.buttons.startSessionBtn!.textContent).toBe("Start Session");
    });
    it("syncs the autocontinue, scope, shuffle and unlimited controls",async()=>{
        await boot();
        dom.inputs.autocontinueToggle!.checked=true;
        change(dom.inputs.autocontinueToggle!);
        expect(appState.autocontinue).toBe(true);
        let pending=setTimeout(()=>{},10000);
        appState.autoTimeout=pending;
        dom.inputs.autocontinueToggle!.checked=false;
        change(dom.inputs.autocontinueToggle!);
        expect(appState.autoTimeout).toBeNull();
        change(dom.inputs.scopeSelect!,"all");
        expect(appState.scope).toBe("all");
        dom.inputs.scopeSelect!.value="simple";
        change(dom.inputs.scopeSelect!,"simple");
        expect(appState.scope).toBe("simple");
        dom.inputs.shuffleToggle!.checked=true;
        change(dom.inputs.shuffleToggle!);
        expect(appState.shuffle).toBe(true);
        change(dom.inputs.mentalScopeSelect!,"all");
        expect(appState.mentalScope).toBe("all");
        dom.inputs.mentalShuffleToggle!.checked=true;
        change(dom.inputs.mentalShuffleToggle!);
        expect(appState.mentalShuffle).toBe(true);
        dom.inputs.unlimitedToggle!.checked=true;
        change(dom.inputs.unlimitedToggle!);
        expect(appState.unlimitedMode).toBe(true);
        expect(settings.unlimitedMode).toBe(true);
    });
    it("refuses to change unlimited mode during a session",async()=>{
        await boot();
        appState.sessionActive=true;
        appState.unlimitedMode=false;
        dom.inputs.unlimitedToggle!.checked=true;
        change(dom.inputs.unlimitedToggle!);
        expect(appState.unlimitedMode).toBe(false);
        expect(dom.inputs.unlimitedToggle!.checked).toBe(false);
        expect(notificationText()).toContain("cannot be changed during a session");
    });
    it("toggles MCQ mode and saves it",async()=>{
        await boot();
        dom.inputs.mcqToggle!.checked=true;
        change(dom.inputs.mcqToggle!);
        expect(appState.mcqMode).toBe(true);
        expect(settings.mcqMode).toBe(true);
        expect(dom.inputs.userAnswer!.classList.contains("hidden")).toBe(true);
        dom.inputs.mcqToggle!.checked=false;
        change(dom.inputs.mcqToggle!);
        expect(appState.mcqMode).toBe(false);
    });
    it("filters the grid from the search box, clears the answer, copies it and opens the shortcut help",async()=>{
        await boot();
        dom.inputs.topicSearch!.value="frac";
        dom.inputs.topicSearch!.dispatchEvent(new Event("input",{bubbles:true}));
        expect(dom.displays.topicCount!.textContent).toContain("of");
        dom.inputs.userAnswer!.value="1/2";
        click(dom.buttons.clearAnswerBtn!);
        expect(dom.inputs.userAnswer!.value).toBe("");
        questionState.correctAnswer={correct:"1/2",alternate:"",display:"1/2"};
        Object.defineProperty(navigator,"clipboard",{value:{writeText:vi.fn().mockResolvedValue(undefined)},configurable:true});
        click(dom.buttons.copyAnswerBtn!);
        await vi.waitFor(()=>expect(notificationText()).toContain("copied"));
        click(dom.buttons.shortcutsButton!);
        expect(dom.modals.shortcutsModal!.classList.contains("show")).toBe(true);
        click(dom.buttons.shortcutsGotit!);
        expect(dom.modals.shortcutsModal!.classList.contains("hidden")).toBe(true);
        click(dom.buttons.shortcutsButton!);
        click(dom.buttons.shortcutsClose!);
        expect(dom.modals.shortcutsModal!.classList.contains("hidden")).toBe(true);
        click(dom.buttons.shortcutsButton!);
        click(dom.modals.shortcutsModal!);
        expect(dom.modals.shortcutsModal!.classList.contains("hidden")).toBe(true);
    });
    it("inserts a toolbar symbol, closes the dropdown and tracks focus on the answer card",async()=>{
        await boot();
        let answerCard=dom.modals.answerCard!;
        dom.inputs.userAnswer!.value="";
        let plus=dom.displays.mathToolbarButtons.find(b=>b.dataset.symbol==="+")!;
        click(plus);
        expect(dom.inputs.userAnswer!.value).toBe("+");
        let dropdown=document.getElementById("math-dropdown")!;
        let dropdownBtn=document.getElementById("math-dropdown-btn")!;
        click(dropdownBtn);
        expect(dropdown.classList.contains("show")).toBe(true);
        click(plus);
        expect(dropdown.classList.contains("show")).toBe(false);
        dom.inputs.userAnswer!.dispatchEvent(new FocusEvent("focus"));
        expect(answerCard.classList.contains("focused")).toBe(true);
        dom.inputs.userAnswer!.dispatchEvent(new FocusEvent("blur",{relatedTarget:null}));
        expect(answerCard.classList.contains("focused")).toBe(false);
    });
    it("closes the leaderboard card, the onboarding overlay and the print, weak-topic and data dialogs from their controls",async()=>{
        await boot();
        click(dom.buttons.leaderboardClose!);
        expect(dom.session.leaderboardCard!.classList.contains("hidden")).toBe(true);
        dom.modals.onboardingOverlay!.classList.add("show");
        click(dom.buttons.onboardingClose!);
        expect(dom.modals.onboardingOverlay!.classList.contains("hidden")).toBe(true);
        dom.modals.onboardingOverlay!.classList.add("show");
        click(dom.modals.onboardingOverlay!);
        expect(dom.modals.onboardingOverlay!.classList.contains("hidden")).toBe(true);
        dom.modals.printModal!.classList.add("show");
        click(dom.modals.printModal!);
        expect(dom.modals.printModal!.classList.contains("hidden")).toBe(true);
        dom.modals.weakTopicsModal!.classList.add("show");
        click(dom.modals.weakTopicsModal!);
        expect(dom.modals.weakTopicsModal!.classList.contains("hidden")).toBe(true);
        dom.modals.dataModal!.classList.add("show");
        click(dom.modals.dataModal!);
        expect(dom.modals.dataModal!.classList.contains("hidden")).toBe(true);
    });
    it("opens the print, data and recommendation surfaces from their buttons",async()=>{
        await boot();
        click(document.getElementById("print-worksheet-btn")!);
        expect(dom.modals.printModal!.classList.contains("show")).toBe(true);
        click(document.getElementById("manage-data-btn")!);
        await vi.waitFor(()=>expect(dom.modals.dataModal!.classList.contains("show")).toBe(true));
        click(dom.buttons.recommendBtn!);
        await vi.waitFor(()=>expect(notificationText()).toContain("No weak topics"));
    });
    it("wires the onboarding close and got-it buttons",async()=>{
        await boot();
        dom.modals.onboardingOverlay!.classList.add("show");
        click(dom.buttons.onboardingGotit!);
        expect(dom.modals.onboardingOverlay!.classList.contains("hidden")).toBe(true);
    });
});
describe("version comparison",()=>{
    it("compares without the v prefix and reports an older update",async()=>{
        expect(await isVersionGreater("v2.0.0","1.0.0")).toBe(true);
        expect(await isVersionGreater("1.0.0","2.0.0")).toBe(false);
    });
});

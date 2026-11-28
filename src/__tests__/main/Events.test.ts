/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach}from"vitest";
vi.mock("@tauri-apps/plugin-updater",()=>({
    check:vi.fn(),
}));
vi.mock("@tauri-apps/plugin-process",()=>({
    relaunch:vi.fn(),
}));
vi.mock("semver",()=>{
    const gt=vi.fn(()=>false);
    return{gt,default:{gt}};
});
vi.mock("../../package.json",()=>({default:{version:"1.0.0"},version:"1.0.0"}));
vi.mock("../../main/core/DomRegistry",()=>{
    const btnProps=(o:any={})=>({addEventListener:vi.fn(),classList:{add:vi.fn(),remove:vi.fn(),contains:vi.fn()},disabled:false,textContent:"",setAttribute:vi.fn(),click:vi.fn(),style:{display:""},value:"",checked:false,innerHTML:"",querySelectorAll:vi.fn(()=>[]),dataset:{},...o});
    const modalProps=()=>({classList:{add:vi.fn(),remove:vi.fn(),contains:vi.fn(()=>false)},style:{display:""},addEventListener:vi.fn()});
    const inputProps=(o:any={})=>({value:"",disabled:false,style:{display:""},focus:vi.fn(),addEventListener:vi.fn(),selectionStart:0,selectionEnd:0,setAttribute:vi.fn(),removeAttribute:vi.fn(),checked:false,...o});
    const generateQuestionButton=btnProps();
    const checkAnswerButton=btnProps();
    const userAnswer=inputProps();
    const themeToggle=btnProps();
    const helpButton=btnProps();
    const settingsButton=btnProps();
    const modeSingleBtn=btnProps();
    const modeMentalBtn=btnProps();
    const mentalControls={style:{display:""},classList:{add:vi.fn(),remove:vi.fn(),contains:vi.fn()}};
    const singleControls={style:{display:""},classList:{add:vi.fn(),remove:vi.fn(),contains:vi.fn()}};
    const difficultySelect=btnProps({value:"medium"});
    const timerDisplay={innerHTML:""};
    const scoreDisplay={innerHTML:""};
    const startSessionBtn=btnProps();
    const pauseSessionBtn=btnProps({style:{display:""}});
    const skipQuestionBtn=btnProps({style:{display:""}});
    const autocontinueToggle=inputProps();
    const scopeSelect=btnProps({value:"simple"});
    const shuffleToggle=inputProps();
    const mentalScopeSelect=btnProps({value:"simple"});
    const mentalShuffleToggle=inputProps();
    const settingsModal=modalProps();
    const settingsClose=btnProps();
    const settingsSave=btnProps();
    const settingsReset=btnProps();
    const settingsTheme=btnProps({value:"system"});
    const settingsDefaultMode=btnProps({value:"single"});
    const settingsAutoContinue=inputProps();
    const settingsShuffle=inputProps();
    const settingsScope=btnProps({value:"simple"});
    const settingsDifficulty=btnProps({value:"medium"});
    const settingsTimer=inputProps({value:"30"});
    const settingsMaxQuestions=inputProps({value:"5"});
    const settingsFont=btnProps({value:"default"});
    const settingsPerfMaster=inputProps();
    const settingsPerfWave=inputProps();
    const settingsPerfBlur=inputProps();
    const settingsPerfPreview=inputProps();
    const settingsPerfAnimations=inputProps();
    const settingsFpsCap=btnProps({value:"0"});
    const settingsNotifications=inputProps();
    const settingsAutoCheckDelay=inputProps({value:"800"});
    const settingsDecimalPlaces=inputProps({value:"2"});
    const settingsSound=inputProps();
    const settingsVibration=inputProps();
    const mcqToggle=inputProps();
    const topicSearch=inputProps();
    const clearAnswerBtn=btnProps();
    const mathToolbar={style:{display:""},contains:vi.fn(()=>false)};
    const copyAnswerBtn=btnProps({style:{display:""}});
    const shortcutsButton=btnProps();
    const shortcutsClose=btnProps();
    const shortcutsGotit=btnProps();
    const shortcutsModal=modalProps();
    const leaderboardClose=btnProps();
    const leaderboardCard={style:{display:""},classList:{add:vi.fn(),remove:vi.fn()}};
    const onboardingClose=btnProps();
    const onboardingGotit=btnProps();
    const onboardingOverlay=modalProps();
    const answerCard={classList:{add:vi.fn(),remove:vi.fn()}};
    const checkUpdatesBtn=btnProps();
    const unlimitedToggle=inputProps();
    const settingsAdaptive=inputProps();
    const settingsShowWeakPopup=inputProps();
    const settingsMcqChoices=btnProps({value:"4"});
    const settingsTabBasic=btnProps();
    const settingsTabAdvanced=btnProps();
    const settingsBasicPanel={style:{display:""},classList:{add:vi.fn(),remove:vi.fn(),contains:vi.fn()}};
    const settingsAdvancedPanel={style:{display:""},classList:{add:vi.fn(),remove:vi.fn(),contains:vi.fn()}};
    const mcqChoicesContainer={style:{display:""}};
    const previewDiv={style:{display:""}};
    const expectedFormatDiv={style:{display:""}};
    const mentalProgressBar={style:{width:""},setAttribute:vi.fn()};
    const buttons={generateQuestionButton,checkAnswerButton,themeToggle,helpButton,settingsButton,modeSingleBtn,modeMentalBtn,startSessionBtn,pauseSessionBtn,skipQuestionBtn,clearAnswerBtn,copyAnswerBtn,shortcutsButton,shortcutsClose,shortcutsGotit,leaderboardClose,onboardingClose,onboardingGotit,settingsClose,settingsSave,settingsReset,checkUpdatesBtn,settingsTabBasic,settingsTabAdvanced};
    const inputs={userAnswer,difficultySelect,autocontinueToggle,scopeSelect,shuffleToggle,mentalScopeSelect,mentalShuffleToggle,mcqToggle,topicSearch,unlimitedToggle};
    const displays={timerDisplay,scoreDisplay,mathToolbar,mathToolbarButtons:[],previewDiv,expectedFormatDiv,mentalProgressBar,mcqChoicesContainer};
    const modals={settingsModal,shortcutsModal,onboardingOverlay,answerCard};
    const session={mentalControls,singleControls,leaderboardCard,settingsBasicPanel,settingsAdvancedPanel,mentalProgressBar};
    const settings={settingsTheme,settingsDefaultMode,settingsAutoContinue,settingsShuffle,settingsScope,settingsDifficulty,settingsTimer,settingsMaxQuestions,settingsFont,settingsPerfMaster,settingsPerfWave,settingsPerfBlur,settingsPerfPreview,settingsPerfAnimations,settingsFpsCap,settingsNotifications,settingsAutoCheckDelay,settingsDecimalPlaces,settingsSound,settingsVibration,settingsMcqChoices,settingsAdaptive,settingsShowWeakPopup};
    const dom={
        get generateQuestionButton(){return buttons.generateQuestionButton;},
        set generateQuestionButton(v:any){buttons.generateQuestionButton=v;},
        checkAnswerButton,
        userAnswer,
        modeSingleBtn,
        modeMentalBtn,
        settingsModal,
        buttons,
        inputs,
        displays,
        modals,
        session,
        settings,
        // The registry grew a help group and a daily group. They are present here
        // as absent controls, which is what a page without them looks like, rather
        // than omitted, which is not a shape the registry can take.
        help:{
            showHintBtn:null,
            showSolutionBtn:null,
            hintPanel:null,
            confidenceRow:null,
            confidenceButtons:[]
        },
        daily:{
            modeDailyBtn:null,
            dailySummary:null,
            dailyProgress:null,
            dailyProgressFill:null,
            dailySummaryText:null,
            dailyStartBtn:null,
            dailyStreak:null,
            dailyStreakCount:null
        },
        appWindow:null,
        getElement:vi.fn(()=>null)
    };
    return{dom};
});
vi.mock("../../main/core/StateStore",()=>{
    let sessionActive=false;
    let autoTimeout:any=null;
    let mcqMode=false;
    let scope="simple";
    let mentalScope="simple";
    let shuffle=false;
    let mentalShuffle=false;
    let selectedTopic:string|null=null;
    let currentDifficulty="medium";
    let autocontinue=false;
    let currentMode="single";
    const setSessionActive=vi.fn((a:boolean)=>{sessionActive=a;});
    const setAutoTimeout=vi.fn((t:any)=>{autoTimeout=t;});
    const setCurrentMode=vi.fn();
    const setScope=vi.fn((s:string)=>{scope=s;});
    const setMentalScope=vi.fn((s:string)=>{mentalScope=s;});
    const setShuffle=vi.fn((s:boolean)=>{shuffle=s;});
    const setMentalShuffle=vi.fn((s:boolean)=>{mentalShuffle=s;});
    const setMcqMode=vi.fn((m:boolean)=>{mcqMode=m;});
    const setSelectedTopic=vi.fn((t:string|null)=>{selectedTopic=t;});
    const setCurrentDifficulty=vi.fn((d:string)=>{currentDifficulty=d;});
    const setAutocontinue=vi.fn((a:boolean)=>{autocontinue=a;});
    const appState={
        get sessionActive(){return sessionActive;},
        set sessionActive(v:boolean){sessionActive=v;},
        get autoTimeout(){return autoTimeout;},
        set autoTimeout(v:any){autoTimeout=v;setAutoTimeout(v);},
        get mcqMode(){return mcqMode;},
        get currentMode(){return currentMode;},
        set currentMode(v:string){currentMode=v;setCurrentMode(v);},
        get scope(){return scope;},
        set scope(v:string){scope=v;setScope(v);},
        get mentalScope(){return mentalScope;},
        set mentalScope(v:string){mentalScope=v;setMentalScope(v);},
        get shuffle(){return shuffle;},
        set shuffle(v:boolean){shuffle=v;setShuffle(v);},
        get mentalShuffle(){return mentalShuffle;},
        set mentalShuffle(v:boolean){mentalShuffle=v;setMentalShuffle(v);},
        get selectedTopic(){return selectedTopic;},
        get currentDifficulty(){return currentDifficulty;},
        set currentDifficulty(v:string){currentDifficulty=v;setCurrentDifficulty(v);},
        get autocontinue(){return autocontinue;},
        set autocontinue(v:boolean){autocontinue=v;setAutocontinue(v);},
        setSessionActive,
        setAutoTimeout,
        setCurrentMode,
        setScope,
        setMentalScope,
        setShuffle,
        setMentalShuffle,
        setMcqMode,
        setSelectedTopic,
        setCurrentDifficulty,
        setAutocontinue
    };
    return{appState};
});
vi.mock("../../main/Settings.js",()=>({
    openSettings:vi.fn(),
    closeSettings:vi.fn(),
    cancelSettings:vi.fn(),
    refreshRetainedHistory:vi.fn().mockResolvedValue(undefined),
    saveSettings:vi.fn(),
    resetSettings:vi.fn(),
    applyTheme:vi.fn(),
    previewSetting:vi.fn(()=>Promise.resolve()),
    settings:{theme:"system",mcqMode:false},
}));
vi.mock("../../main/services/DailyMode.js",()=>({
    leave:vi.fn(()=>Promise.reject(new Error("leave failed"))),
    enter:vi.fn(()=>Promise.reject(new Error("enter failed"))),
    next:vi.fn(()=>Promise.reject(new Error("next failed"))),
    rememberMode:vi.fn(),
    loadCompleted:vi.fn(),
}));
vi.mock("../../main/services/Help.js",()=>({
    reveal:vi.fn(()=>Promise.reject(new Error("hint failed"))),
    revealSolution:vi.fn(()=>Promise.reject(new Error("solution failed"))),
    recordConfidence:vi.fn(()=>Promise.reject(new Error("confidence failed"))),
}));
vi.mock("../../main/Ui.js",()=>({
    clearAllTimeouts:vi.fn(),
    updateAriaPressed:vi.fn(),
    updateCheckboxAria:vi.fn(),
    updateUIState:vi.fn(),
    showNotification:vi.fn(),
    insertSymbol:vi.fn(),
    updatePreviewDebounced:vi.fn(),
    syncSettingsToState:vi.fn(),
    showShortcutsModal:vi.fn(),
    hideShortcutsModal:vi.fn(),
    showOnboarding:vi.fn(),
    hideOnboarding:vi.fn(),
    clearAnswer:vi.fn(),
    copyCorrectAnswer:vi.fn(),
    toggleMcqMode:vi.fn(),
}));
vi.mock("../../main/Topics.js",()=>({
    renderTopicGrid:vi.fn(),
}));
vi.mock("../../main/Generation.js",()=>({
    debounceGenerate:vi.fn(),
}));
vi.mock("../../main/Answer.js",()=>({
    checkAnswer:vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../main/Session.js",()=>({
    endMentalSession:vi.fn().mockResolvedValue(undefined),
    startMentalSession:vi.fn(),
    stopMentalSession:vi.fn(),
    pauseMentalSession:vi.fn(),
    skipMentalQuestion:vi.fn(),
    handleMentalAnswer:vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../main/PrintWorksheet.js",()=>({
    initPrintModal:vi.fn(),
    openPrintModal:vi.fn(),
}));
vi.mock("../../main/WeakTopics.js",()=>({
    checkAndShowWeakTopicsPopup:vi.fn(()=>Promise.resolve()),
}));
vi.mock("../../main/DataManagement.js",()=>({
    openDataModal:vi.fn(),
    initDataModal:vi.fn(),
}));
import{switchToSingle,switchToMental,switchToDaily,setupEventListeners,isVersionGreater}from"../../main/Events.js";
import*as stateStore from"../../main/core/StateStore";
let state:any=stateStore.appState;
import*as domRegistry from"../../main/core/DomRegistry";
let dom:any=domRegistry.dom;
import{questionState}from"../../main/core/QuestionState";
import * as session from "../../main/Session.js";
import{gt as semverGt}from"semver";
import*as generation from"../../main/Generation.js";
import*as answer from"../../main/Answer.js";
import*as ui from"../../main/Ui.js";
import*as settingsModule from"../../main/Settings.js";
beforeEach(()=>{
    state.currentMode="single";
    state.sessionActive=false;
    state.autoTimeout=null;
    questionState.hasQuestion=false;
    questionState.correctAnswer={correct:"",alternate:"",display:""};
});
describe("events",()=>{
    it("should export switchToSingle",()=>{
        expect(typeof switchToSingle).toBe("function");
    });
    it("switchToSingle should not throw",()=>{
        expect(()=>switchToSingle()).not.toThrow();
    });
    it("should export switchToMental",()=>{
        expect(typeof switchToMental).toBe("function");
    });
    it("switchToMental should not throw",()=>{
        expect(()=>switchToMental()).not.toThrow();
    });
    it("should export setupEventListeners",()=>{
        expect(typeof setupEventListeners).toBe("function");
    });
    it("setupEventListeners should not throw",async()=>{
        await expect(setupEventListeners()).resolves.not.toThrow();
    });
});
describe("switchToSingle",()=>{
    it("should be a function",()=>{
        expect(typeof switchToSingle).toBe("function");
    });
    it("should set current mode to single",()=>{
        switchToSingle();
        expect(state.setCurrentMode).toHaveBeenCalledWith("single");
    });
    it("should add active class to single button",()=>{
        switchToSingle();
        expect(dom.modeSingleBtn!.classList.add).toHaveBeenCalledWith("active");
    });
    it("should remove active class from mental button",()=>{
        switchToSingle();
        expect(dom.modeMentalBtn!.classList.remove).toHaveBeenCalledWith("active");
    });
    it("should end mental session if active",()=>{
        (state as any).sessionActive=true;
        switchToSingle();
        expect(session.endMentalSession).toHaveBeenCalled();
        (state as any).sessionActive=false;
    });
    it("should clear auto timeout",()=>{
        (state as any).autoTimeout=12345;
        switchToSingle();
        expect(state.setAutoTimeout).toHaveBeenCalledWith(null);
        (state as any).autoTimeout=null;
    });
});
describe("switchToMental",()=>{
    it("should be a function",()=>{
        expect(typeof switchToMental).toBe("function");
    });
    it("should set current mode to mental",()=>{
        switchToMental();
        expect(state.setCurrentMode).toHaveBeenCalledWith("mental");
    });
    it("should add active class to mental button",()=>{
        switchToMental();
        expect(dom.modeMentalBtn!.classList.add).toHaveBeenCalledWith("active");
    });
    it("should remove active class from single button",()=>{
        switchToMental();
        expect(dom.modeSingleBtn!.classList.remove).toHaveBeenCalledWith("active");
    });
    it("should end mental session if active",()=>{
        (state as any).sessionActive=true;
        switchToMental();
        expect(session.endMentalSession).toHaveBeenCalled();
        (state as any).sessionActive=false;
    });
    it("should clear auto timeout",()=>{
        (state as any).autoTimeout=12345;
        switchToMental();
        expect(state.setAutoTimeout).toHaveBeenCalledWith(null);
        (state as any).autoTimeout=null;
    });
});
describe("setupEventListeners",()=>{
    it("should be a function",()=>{
        expect(typeof setupEventListeners).toBe("function");
    });
    it("should not throw when called",async()=>{
        await expect(setupEventListeners()).resolves.not.toThrow();
    });
    it("should skip missing elements without aborting setup",async()=>{
        const orig=dom.generateQuestionButton;
        (dom as any).generateQuestionButton=null;
        (dom.checkAnswerButton as any).addEventListener.mockClear();
        await setupEventListeners();
        expect((dom.checkAnswerButton as any).addEventListener).toHaveBeenCalled();
        (dom as any).generateQuestionButton=orig;
    });
    it("inserts the symbol of a math toolbar button the registry hands back",async()=>{
        vi.mocked(ui.insertSymbol).mockClear();
        let toolbarButton={id:"math-plus",addEventListener:vi.fn()};
        dom.displays.mathToolbarButtons=[toolbarButton];
        await setupEventListeners();
        let click=(toolbarButton.addEventListener.mock.calls as any[]).find((c:any[])=>c[0]==="click");
        expect(click).toBeDefined();
        click![1]({target:{dataset:{symbol:"+"}}});
        expect(ui.insertSymbol).toHaveBeenCalledWith("+");
        dom.displays.mathToolbarButtons=[];
    });
    it("wires the visible mental Check button to the session",async()=>{
        let mentalCheck={disabled:false,addEventListener:vi.fn()};
        vi.mocked(dom.getElement).mockImplementation((id:string)=>id==="mental-check-answer"?mentalCheck:null);
        await setupEventListeners();
        let click=(mentalCheck.addEventListener.mock.calls as any[]).find((c:any[])=>c[0]==="click");
        expect(click).toBeDefined();
        (state as any).sessionActive=true;
        click![1]();
        expect(session.handleMentalAnswer).toHaveBeenCalled();
        (state as any).sessionActive=false;
        vi.mocked(dom.getElement).mockImplementation(()=>null);
    });
});
describe("switchToSingle - answer box",()=>{
    it("hands the answer box back when leaving a session",()=>{
        dom.userAnswer.disabled=true;
        questionState.hasQuestion=true;
        switchToSingle();
        expect(dom.userAnswer.disabled).toBe(false);
        questionState.hasQuestion=false;
    });
});
describe("isVersionGreater",()=>{
    it("should compare version strings correctly",async()=>{
        (semverGt as any).mockReturnValueOnce(true);
        expect(await isVersionGreater("2.0.0","1.0.0")).toBe(true);
    });
    it("should handle v-prefixed versions",async()=>{
        (semverGt as any).mockReturnValueOnce(true);
        await isVersionGreater("v2.0.0","v1.0.0");
        expect(semverGt).toHaveBeenCalledWith("2.0.0","1.0.0");
    });
    it("should return false for equal versions",async()=>{
        (semverGt as any).mockReturnValueOnce(false);
        expect(await isVersionGreater("1.0.0","1.0.0")).toBe(false);
    });
    it("should return true for newer version",async()=>{
        (semverGt as any).mockReturnValueOnce(true);
        expect(await isVersionGreater("2.0.0","1.0.0")).toBe(true);
    });
    it("should return false for older version",async()=>{
        (semverGt as any).mockReturnValueOnce(false);
        expect(await isVersionGreater("1.0.0","2.0.0")).toBe(false);
    });
});
describe("keyboard shortcuts",()=>{
    let mathKeydownHandler:any;
    let mathShortcutHandler:any;
    let ctrlKeydownHandler:any;
    let escapeKeydownHandler:any;
    beforeEach(async()=>{
        vi.clearAllMocks();
        // clearAllMocks leaves a return value set by mockReturnValue in place, and
        // the shortcut handler now asks the modals whether one of them is shown,
        // so a test that made one look shown has to stop looking shown.
        vi.mocked(dom.settingsModal!.classList.contains).mockReturnValue(false);
        let docAddSpy=vi.spyOn(document,"addEventListener");
        await setupEventListeners();
        let userAnswerCalls=(dom.userAnswer!.addEventListener as any).mock.calls;
        let keydownCalls=userAnswerCalls.filter((c:any[])=>c[0]==="keydown");
        mathKeydownHandler=keydownCalls.length>0?keydownCalls[0][1]:null;
        // The second keydown listener is the template shortcut handler; the first
        // is Shift+Enter.
        mathShortcutHandler=keydownCalls.length>1?keydownCalls[1][1]:null;
        let docKeydownCalls=docAddSpy.mock.calls.filter((c:any[])=>c[0]==="keydown");
        ctrlKeydownHandler=docKeydownCalls.length>0?docKeydownCalls[0][1]:null;
        escapeKeydownHandler=docKeydownCalls.length>1?docKeydownCalls[1][1]:null;
        docAddSpy.mockRestore();
    });
    it("should handle Shift+Enter key in answer box",()=>{
        expect(mathKeydownHandler).toBeDefined();
        questionState.hasQuestion=true;
        let mockEvent={shiftKey:true,key:"Enter",preventDefault:vi.fn(),ctrlKey:false,metaKey:false};
        mathKeydownHandler(mockEvent);
        expect(answer.checkAnswer).toHaveBeenCalled();
        questionState.hasQuestion=false;
    });
    it("should handle Escape key to close modals",()=>{
        expect(escapeKeydownHandler).toBeDefined();
        vi.mocked(dom.settingsModal!.classList.contains).mockReturnValue(true);
        let mockEvent={key:"Escape",preventDefault:vi.fn()};
        escapeKeydownHandler(mockEvent);
        expect(dom.settingsModal!.classList.remove).toHaveBeenCalledWith("show");
    });
    it("should handle keyboard shortcut for generate",()=>{
        expect(ctrlKeydownHandler).toBeDefined();
        let mockEvent={ctrlKey:true,key:"g",preventDefault:vi.fn(),metaKey:false};
        ctrlKeydownHandler(mockEvent);
        expect(generation.debounceGenerate).toHaveBeenCalled();
    });
    it("should not trigger shortcuts when typing in input",()=>{
        expect(mathKeydownHandler).toBeDefined();
        Object.defineProperty(document,"activeElement",{get:()=>dom.userAnswer,configurable:true});
        let mockEvent={key:"a",preventDefault:vi.fn(),ctrlKey:false,metaKey:false};
        mathKeydownHandler(mockEvent);
        expect(ui.insertSymbol).not.toHaveBeenCalled();
        Object.defineProperty(document,"activeElement",{get:()=>document.body,configurable:true});
    });
    it("does not consume a slash, so a fraction typed as 1/2 stays 1/2",()=>{
        expect(mathShortcutHandler).toBeDefined();
        Object.defineProperty(document,"activeElement",{get:()=>dom.userAnswer,configurable:true});
        vi.mocked(ui.insertSymbol).mockClear();
        let mockEvent={key:"/",preventDefault:vi.fn(),ctrlKey:false,metaKey:false};
        mathShortcutHandler(mockEvent);
        expect(mockEvent.preventDefault).not.toHaveBeenCalled();
        expect(ui.insertSymbol).not.toHaveBeenCalled();
        Object.defineProperty(document,"activeElement",{get:()=>document.body,configurable:true});
    });
    it("still inserts the exponent template on ^",()=>{
        expect(mathShortcutHandler).toBeDefined();
        Object.defineProperty(document,"activeElement",{get:()=>dom.userAnswer,configurable:true});
        vi.mocked(ui.insertSymbol).mockClear();
        let mockEvent={key:"^",preventDefault:vi.fn(),ctrlKey:false,metaKey:false};
        mathShortcutHandler(mockEvent);
        expect(mockEvent.preventDefault).toHaveBeenCalled();
        expect(ui.insertSymbol).toHaveBeenCalledWith("^{}");
        Object.defineProperty(document,"activeElement",{get:()=>document.body,configurable:true});
    });
    it("should handle Tab key navigation",()=>{
        expect(mathKeydownHandler).toBeDefined();
        Object.defineProperty(document,"activeElement",{get:()=>dom.userAnswer,configurable:true});
        let mockEvent={key:"Tab",preventDefault:vi.fn(),ctrlKey:false,metaKey:false};
        mathKeydownHandler(mockEvent);
        expect(mockEvent.preventDefault).not.toHaveBeenCalled();
        expect(ui.insertSymbol).not.toHaveBeenCalled();
        Object.defineProperty(document,"activeElement",{get:()=>document.body,configurable:true});
    });
    it("should suppress shortcuts while a modal is shown",()=>{
        expect(ctrlKeydownHandler).toBeDefined();
        vi.mocked(dom.settingsModal!.classList.contains).mockReturnValue(true);
        ctrlKeydownHandler({ctrlKey:true,key:"g",preventDefault:vi.fn(),metaKey:false});
        expect(generation.debounceGenerate).not.toHaveBeenCalled();
        vi.mocked(dom.settingsModal!.classList.contains).mockReturnValue(false);
    });
});
describe("isVersionGreater - edge cases",()=>{
    it("should handle pre-release versions",async()=>{
        (semverGt as any).mockReturnValueOnce(true);
        expect(await isVersionGreater("2.0.0-alpha","1.0.0")).toBe(true);
        expect(semverGt).toHaveBeenCalledWith("2.0.0-alpha","1.0.0");
    });
    it("should handle build metadata",async()=>{
        (semverGt as any).mockReturnValueOnce(true);
        expect(await isVersionGreater("2.0.0+build.123","1.0.0")).toBe(true);
        expect(semverGt).toHaveBeenCalledWith("2.0.0+build.123","1.0.0");
    });
    it("should handle single digit versions",async()=>{
        (semverGt as any).mockReturnValueOnce(true);
        expect(await isVersionGreater("2","1")).toBe(true);
        expect(semverGt).toHaveBeenCalledWith("2","1");
    });
    it("should handle very long version strings",async()=>{
        (semverGt as any).mockReturnValueOnce(false);
        let longVer="1.0."+("0".repeat(1000));
        await expect(isVersionGreater(longVer,"1.0.0")).resolves.not.toThrow();
    });
    it("should handle null inputs gracefully",async()=>{
        await expect(isVersionGreater(null as any,"1.0.0")).rejects.toThrow();
    });
});
function clickable(): any{
    return{addEventListener:vi.fn()};
}
function clickHandler(element: any): any{
    return (element.addEventListener as any).mock.calls.find((call: any[])=>call[0]==="click")![1];
}
function keydownHandlers(element: any): any[]{
    return (element.addEventListener as any).mock.calls.filter((call: any[])=>call[0]==="keydown").map((call: any[])=>call[1]);
}
describe("reported failures",()=>{
    it("reports every settings preview that rejects",async()=>{
        vi.clearAllMocks();
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        vi.mocked(settingsModule.previewSetting).mockRejectedValue(new Error("preview rejected"));
        await setupEventListeners();
        let controls: Array<[any,string,any]>=[
            [dom.settings.settingsTheme,"change",{target:{value:"dark"}}],
            [dom.settings.settingsDefaultMode,"change",{target:{value:"mental"}}],
            [dom.settings.settingsAutoContinue,"change",{target:{checked:true}}],
            [dom.settings.settingsShuffle,"change",{target:{checked:true}}],
            [dom.settings.settingsScope,"change",{target:{value:"all"}}],
            [dom.settings.settingsDifficulty,"change",{target:{value:"hard"}}],
            [dom.settings.settingsTimer,"input",{target:{value:"60"}}],
            [dom.settings.settingsMaxQuestions,"input",{target:{value:"10"}}],
            [dom.settings.settingsFont,"change",{target:{value:"opendyslexic"}}],
            [dom.settings.settingsPerfMaster,"change",{target:{checked:true}}],
            [dom.settings.settingsPerfWave,"change",{target:{checked:false}}],
            [dom.settings.settingsPerfBlur,"change",{target:{checked:false}}],
            [dom.settings.settingsPerfPreview,"change",{target:{checked:false}}],
            [dom.settings.settingsPerfAnimations,"change",{target:{checked:false}}],
            [dom.settings.settingsFpsCap,"change",{target:{value:"30"}}],
            [dom.settings.settingsNotifications,"change",{target:{checked:false}}],
            [dom.settings.settingsAutoCheckDelay,"input",{target:{value:"1200"}}],
            [dom.settings.settingsDecimalPlaces,"input",{target:{value:"4"}}],
            [dom.settings.settingsSound,"change",{target:{checked:true}}],
            [dom.settings.settingsVibration,"change",{target:{checked:true}}],
            [dom.settings.settingsMcqChoices,"input",{target:{value:""}}],
            [dom.settings.settingsAdaptive,"change",{target:{checked:false}}],
        ];
        for(let [element,type,event] of controls){
            let call=(element.addEventListener as any).mock.calls.find((entry: any[])=>entry[0]===type);
            expect(call).toBeDefined();
            call![1](event);
        }
        await vi.waitFor(()=>expect(error.mock.calls.length).toBeGreaterThanOrEqual(controls.length));
        error.mockRestore();
        vi.mocked(settingsModule.previewSetting).mockResolvedValue(undefined);
    });
    it("reports a leave, an end and a daily entry that reject",async()=>{
        vi.clearAllMocks();
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        let dailyBtn=clickable();
        dailyBtn.classList={add:vi.fn(),remove:vi.fn(),contains:vi.fn((name:string)=>name==="active")};
        dailyBtn.setAttribute=vi.fn();
        dom.daily.modeDailyBtn=dailyBtn;
        state.sessionActive=true;
        vi.mocked(session.endMentalSession).mockRejectedValue(new Error("end failed"));
        switchToSingle();
        switchToMental();
        switchToDaily();
        await vi.waitFor(()=>expect(error.mock.calls.length).toBeGreaterThanOrEqual(5));
        dom.daily.modeDailyBtn=null;
        state.sessionActive=false;
        vi.mocked(session.endMentalSession).mockResolvedValue(undefined);
        error.mockRestore();
    });
    it("reports answer and session rejections from the button, the box and the keyboard",async()=>{
        vi.clearAllMocks();
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        let mentalCheck=clickable();
        vi.mocked(dom.getElement).mockImplementation((id:string)=>id==="mental-check-answer"?mentalCheck:null);
        await setupEventListeners();
        vi.mocked(answer.checkAnswer).mockRejectedValue(new Error("check failed"));
        state.currentMode="single";
        questionState.hasQuestion=true;
        dom.checkAnswerButton.disabled=false;
        clickHandler(dom.checkAnswerButton)();
        await vi.waitFor(()=>expect(error.mock.calls.length).toBeGreaterThanOrEqual(1));
        let boxHandlers=keydownHandlers(dom.userAnswer);
        boxHandlers[0]({shiftKey:true,key:"Enter",preventDefault:vi.fn()});
        state.currentMode="mental";
        state.sessionActive=true;
        vi.mocked(session.handleMentalAnswer).mockRejectedValue(new Error("mental failed"));
        clickHandler(dom.checkAnswerButton)();
        clickHandler(mentalCheck)();
        boxHandlers[0]({shiftKey:true,key:"Enter",preventDefault:vi.fn()});
        let docAdd=vi.spyOn(document,"addEventListener");
        await setupEventListeners();
        let ctrl=(docAdd.mock.calls.filter((call: any[])=>call[0]==="keydown")[0][1]) as any;
        docAdd.mockRestore();
        state.currentMode="single";
        ctrl({ctrlKey:true,metaKey:false,key:"Enter",shiftKey:false,preventDefault:vi.fn()});
        state.currentMode="mental";
        ctrl({ctrlKey:true,metaKey:false,key:"Enter",shiftKey:false,preventDefault:vi.fn()});
        state.sessionActive=false;
        ctrl({ctrlKey:true,metaKey:false,key:"Enter",shiftKey:false,preventDefault:vi.fn()});
        let inputHandler=(dom.userAnswer.addEventListener as any).mock.calls.find((call: any[])=>call[0]==="input")![1];
        inputHandler();
        expect(ui.updatePreviewDebounced).toHaveBeenCalled();
        await vi.waitFor(()=>expect(error.mock.calls.length).toBeGreaterThanOrEqual(7));
        vi.mocked(answer.checkAnswer).mockResolvedValue(undefined);
        vi.mocked(session.handleMentalAnswer).mockResolvedValue(undefined);
        vi.mocked(dom.getElement).mockImplementation(()=>null);
        error.mockRestore();
    });
    it("reports help and daily controls that reject",async()=>{
        vi.clearAllMocks();
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        dom.help.showHintBtn=clickable();
        dom.help.showSolutionBtn=clickable();
        let confidence=clickable();
        confidence.dataset={confidence:"high"};
        dom.help.confidenceButtons=[confidence];
        dom.daily.dailyStartBtn=clickable();
        dom.daily.dailyStreak=clickable();
        await setupEventListeners();
        clickHandler(dom.help.showHintBtn)();
        clickHandler(dom.help.showSolutionBtn)();
        clickHandler(confidence)();
        clickHandler(dom.daily.dailyStartBtn)();
        clickHandler(dom.daily.dailyStreak)();
        await vi.waitFor(()=>expect(error.mock.calls.length).toBeGreaterThanOrEqual(5));
        dom.help.showHintBtn=null;
        dom.help.showSolutionBtn=null;
        dom.help.confidenceButtons=[];
        dom.daily.dailyStartBtn=null;
        dom.daily.dailyStreak=null;
        error.mockRestore();
    });
    it("reports feature modules that fail to load and to initialise",async()=>{
        vi.clearAllMocks();
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        vi.resetModules();
        let reason=new Error("chunk failed");
        vi.doMock("../../main/PrintWorksheet.js",()=>{throw reason;});
        vi.doMock("../../main/DataManagement.js",()=>{throw reason;});
        vi.doMock("../../main/WeakTopics.js",()=>{throw reason;});
        await setupEventListeners();
        await vi.waitFor(()=>expect(error.mock.calls.filter((call: any[])=>String(call[0]).includes("Failed to load")).length).toBeGreaterThanOrEqual(3));
        vi.doUnmock("../../main/PrintWorksheet.js");
        vi.doUnmock("../../main/DataManagement.js");
        vi.doUnmock("../../main/WeakTopics.js");
        vi.resetModules();
        vi.doMock("../../main/PrintWorksheet.js",()=>({initPrintModal:()=>{throw new Error("print init");},openPrintModal:vi.fn()}));
        vi.doMock("../../main/DataManagement.js",()=>({initDataModal:()=>{throw new Error("data init");},openDataModal:vi.fn()}));
        let originalRecommend=dom.buttons.recommendBtn;
        dom.buttons.recommendBtn={addEventListener:()=>{throw new Error("no listener");}};
        await setupEventListeners();
        await vi.waitFor(()=>expect(error.mock.calls.filter((call: any[])=>String(call[0]).includes("Failed to init")).length).toBeGreaterThanOrEqual(3));
        dom.buttons.recommendBtn=originalRecommend;
        vi.doUnmock("../../main/PrintWorksheet.js");
        vi.doUnmock("../../main/DataManagement.js");
        vi.resetModules();
        error.mockRestore();
    });
});

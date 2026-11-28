/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const store=vi.hoisted(()=>{
    const data=new Map<string, unknown>();
    return{
        data,
        read:vi.fn(async(key: string)=>data.get(key)),
        write:vi.fn(async(key: string,value: unknown)=>{data.set(key,value);}),
        remove:vi.fn(async(key: string)=>{data.delete(key);}),
        clear:vi.fn(async()=>{data.clear();})
    };
});
const backend=vi.hoisted(()=>({
    saveScore:vi.fn().mockResolvedValue(undefined),
    loadScores:vi.fn().mockResolvedValue([]),
    deleteScore:vi.fn().mockResolvedValue(undefined)
}));
const generator=vi.hoisted(()=>({generateQuestion:vi.fn()}));
const mcq=vi.hoisted(()=>({generateChoicesForCurrentQuestion:vi.fn().mockResolvedValue(undefined)}));
const answer=vi.hoisted(()=>({
    gradeAnswer:vi.fn().mockResolvedValue(true),
    getAudioContext:vi.fn()
}));
const topics=vi.hoisted(()=>({
    pickRandomTopic:vi.fn((()=>"add") as () => string|null),
    selectTopic:vi.fn(),
    topicName:vi.fn((id: string)=>id),
    scopeIds:vi.fn(()=>["add","subtract"]),
    setTopicFiltersDisabled:vi.fn()
}));
const ui=vi.hoisted(()=>({
    showNotification:vi.fn(),
    clearAllTimeouts:vi.fn(),
    updateScoreDisplay:vi.fn(),
    updateTimerDisplay:vi.fn(),
    updateProgressBar:vi.fn(),
    disableTopicSelection:vi.fn(),
    disableModeButtons:vi.fn(),
    disableDifficulty:vi.fn(),
    setSessionButton:vi.fn(),
    updateUIState:vi.fn(),
    updatePreview:vi.fn(),
    updateStatistics:vi.fn()
}));
vi.mock("../../main/services/Storage.js",()=>({
    read:store.read,
    write:store.write,
    remove:store.remove,
    clear:store.clear
}));
vi.mock("../../main/services/Backend.js",()=>({
    saveScore:backend.saveScore,
    loadScores:backend.loadScores,
    deleteScore:backend.deleteScore
}));
vi.mock("../../main/QuestionGenerator.js",()=>({generateQuestion:generator.generateQuestion}));
vi.mock("../../main/Mcq.js",()=>({generateChoicesForCurrentQuestion:mcq.generateChoicesForCurrentQuestion}));
vi.mock("../../main/Answer.js",()=>({
    gradeAnswer:answer.gradeAnswer,
    getAudioContext:answer.getAudioContext
}));
vi.mock("../../main/Topics.js",()=>({
    pickRandomTopic:topics.pickRandomTopic,
    selectTopic:topics.selectTopic,
    topicName:topics.topicName,
    scopeIds:topics.scopeIds,
    setTopicFiltersDisabled:topics.setTopicFiltersDisabled
}));
vi.mock("../../main/Ui.js",()=>({
    showNotification:ui.showNotification,
    clearAllTimeouts:ui.clearAllTimeouts,
    updateScoreDisplay:ui.updateScoreDisplay,
    updateTimerDisplay:ui.updateTimerDisplay,
    updateProgressBar:ui.updateProgressBar,
    disableTopicSelection:ui.disableTopicSelection,
    disableModeButtons:ui.disableModeButtons,
    disableDifficulty:ui.disableDifficulty,
    setSessionButton:ui.setSessionButton,
    updateUIState:ui.updateUIState,
    updatePreview:ui.updatePreview,
    updateStatistics:ui.updateStatistics
}));
import{loadAppDom}from"./domFixture";
import{dom}from"../../main/core/DomRegistry";
import{appState}from"../../main/core/StateStore";
import{questionState}from"../../main/core/QuestionState";
import{settings}from"../../main/Settings.js";
import * as storage from"../../main/services/Storage.js";
import * as session from"../../main/Session.js";
let defaults: Record<string, any>;
/**
 * Removes an element and the registry entry that cached it, which is the only
 * way to reach a guard for a control the shipped shell does not have.
 *
 * @param id - The element id to remove.
 */
function removeElement(id: string): void{
    let element=document.getElementById(id);
    if(element) element.remove();
    dom.invalidate(id);
}
/**
 * Lets the unawaited writes and generates that the session starts finish before
 * an assertion or the next test runs.
 *
 * @returns A promise resolving after a macrotask.
 */
async function settle(): Promise<void>{
    for(let i=0;i<5;i++) await new Promise<void>(resolve=>setTimeout(resolve,0));
}
/**
 * Restores the desktop marker so a test that needs the browser build does not
 * leak its environment into the next one.
 */
function useDesktopBuild(): void{
    (window as any).__TAURI_INTERNALS__={};
    (globalThis as any).__TAURI_INTERNALS__={};
}
function useBrowserBuild(): void{
    delete (window as any).__TAURI_INTERNALS__;
    delete (globalThis as any).__TAURI_INTERNALS__;
}
function snapshot(overrides: Record<string, unknown>={}): Record<string, unknown>{
    return{
        sessionScore:{correct:1,total:2},
        timeLeft:20,
        maxQuestions:5,
        currentDifficulty:"medium",
        mentalShuffle:false,
        mentalScope:"simple",
        unlimitedMode:false,
        selectedTopic:"add",
        timestamp:Date.now(),
        ...overrides
    };
}
beforeEach(async()=>{
    defaults=defaults||JSON.parse(JSON.stringify(settings));
    if(appState.sessionTimer) clearInterval(appState.sessionTimer);
    appState.sessionTimer=null;
    if(appState.mentalNextQuestionTimeout) clearTimeout(appState.mentalNextQuestionTimeout);
    appState.mentalNextQuestionTimeout=null;
    loadAppDom();
    dom.invalidateAll();
    appState.reset();
    appState.selectedTopic="add";
    appState.modeButtons=[dom.buttons.modeSingleBtn,dom.buttons.modeMentalBtn];
    questionState.reset();
    questionState.correctAnswer={correct:"42",alternate:"",display:"42"};
    Object.assign(settings,defaults);
    localStorage.clear();
    await storage.clear();
    vi.clearAllMocks();
    generator.generateQuestion.mockReset();
    generator.generateQuestion.mockImplementation(async()=>{
        questionState.correctAnswer={correct:"42",alternate:"",display:"42"};
        questionState.expectedFormat="";
        return{latex:"42",correct:"42"};
    });
    mcq.generateChoicesForCurrentQuestion.mockResolvedValue(undefined);
    answer.gradeAnswer.mockResolvedValue(true);
    store.read.mockImplementation(async(key: string)=>store.data.get(key));
    store.write.mockImplementation(async(key: string,value: unknown)=>{store.data.set(key,value);});
    store.remove.mockImplementation(async(key: string)=>{store.data.delete(key);});
    backend.loadScores.mockResolvedValue([]);
    backend.saveScore.mockResolvedValue(undefined);
    backend.deleteScore.mockResolvedValue(undefined);
    topics.pickRandomTopic.mockReturnValue("add");
    useDesktopBuild();
});
afterEach(()=>{
    vi.useRealTimers();
    if(appState.sessionTimer) clearInterval(appState.sessionTimer);
    appState.sessionTimer=null;
    if(appState.mentalNextQuestionTimeout) clearTimeout(appState.mentalNextQuestionTimeout);
    appState.mentalNextQuestionTimeout=null;
    vi.restoreAllMocks();
});
describe("session snapshot storage failures",()=>{
    it("warns when the snapshot cannot be written",async()=>{
        store.write.mockRejectedValueOnce(new Error("quota"));
        let warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
        appState.sessionActive=true;
        session.saveSessionSnapshot();
        await settle();
        expect(warn).toHaveBeenCalledWith("Failed to save session snapshot",expect.any(Error));
    });
    it("warns when the snapshot cannot be removed at the end",async()=>{
        useBrowserBuild();
        store.remove.mockRejectedValueOnce(new Error("locked"));
        let warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
        appState.sessionActive=true;
        await session.endMentalSession();
        await settle();
        expect(warn).toHaveBeenCalledWith("Failed to clear session snapshot",expect.any(Error));
    });
});
describe("session restore without the optional controls",()=>{
    it("restores an unlimited snapshot without the mental button, the bars or the toggle",async()=>{
        removeElement("mode-mental");
        removeElement("mental-progress-bar");
        removeElement("timer-display");
        removeElement("unlimited-toggle");
        await storage.write("mentalSessionSnapshot",snapshot({unlimitedMode:true,selectedTopic:"add"}));
        await session.restoreSessionSnapshot();
        expect(appState.sessionActive).toBe(true);
        expect(appState.unlimitedMode).toBe(true);
        expect(appState.selectedTopic).toBe("add");
    });
    it("restores a limited snapshot without the bars",async()=>{
        removeElement("mental-progress-bar");
        removeElement("timer-display");
        await storage.write("mentalSessionSnapshot",snapshot({unlimitedMode:false}));
        await session.restoreSessionSnapshot();
        expect(appState.sessionActive).toBe(true);
        expect(appState.unlimitedMode).toBe(false);
        expect(appState.sessionScore).toEqual({correct:1,total:2});
    });
    it("logs a first question that fails right after a restore",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        topics.pickRandomTopic.mockImplementation(()=>{throw new Error("no topics");});
        await storage.write("mentalSessionSnapshot",snapshot({mentalShuffle:true}));
        await session.restoreSessionSnapshot();
        await settle();
        expect(error).toHaveBeenCalledWith("generateNextMentalQuestion failed:",expect.any(Error));
    });
});
describe("scheduled questions",()=>{
    it("drops a scheduled question when the session has ended",async()=>{
        vi.useFakeTimers();
        appState.sessionActive=true;
        appState.unlimitedMode=true;
        questionState.hasQuestion=true;
        await session.handleMentalAnswer("42");
        expect(appState.mentalNextQuestionTimeout).not.toBeNull();
        // A timeout that has already been queued cannot be cancelled, so this is
        // the state the callback finds when the session ended in the same turn.
        appState.sessionActive=false;
        await vi.advanceTimersByTimeAsync(settings.autoCheckDelay);
        expect(generator.generateQuestion).not.toHaveBeenCalled();
        expect(appState.mentalNextQuestionTimeout).toBeNull();
    });
    it("skips a scheduled question when the session was paused after it was queued",async()=>{
        vi.useFakeTimers();
        appState.sessionActive=true;
        appState.unlimitedMode=true;
        questionState.hasQuestion=true;
        session.skipMentalQuestion();
        expect(appState.mentalNextQuestionTimeout).not.toBeNull();
        // Modeling the same race as above: a pause that lands between the timer
        // firing and its callback running.
        appState.sessionPaused=true;
        await vi.advanceTimersByTimeAsync(settings.autoCheckDelay);
        expect(generator.generateQuestion).not.toHaveBeenCalled();
    });
    it("logs a scheduled question that fails to generate",async()=>{
        vi.useFakeTimers();
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        appState.sessionActive=true;
        appState.unlimitedMode=true;
        questionState.hasQuestion=true;
        session.skipMentalQuestion();
        ui.updateUIState.mockImplementationOnce(()=>{throw new Error("ui");});
        await vi.advanceTimersByTimeAsync(settings.autoCheckDelay);
        expect(error).toHaveBeenCalledWith("generateNextMentalQuestion failed:",expect.any(Error));
    });
});
describe("timer branches",()=>{
    it("repaints when the clock runs out mid-answer",async()=>{
        vi.useFakeTimers();
        appState.sessionActive=true;
        appState.unlimitedMode=false;
        appState.answering=true;
        appState.timeLeft=1;
        session.startTimer();
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.timeLeft).toBe(settings.timer);
        ui.updateTimerDisplay.mockClear();
        await vi.advanceTimersByTimeAsync(20);
        expect(ui.updateTimerDisplay).toHaveBeenCalled();
    });
    it("scores a timeout without the progress bar or the answer box",async()=>{
        vi.useFakeTimers();
        removeElement("mental-progress-bar");
        removeElement("answer-box");
        appState.sessionActive=true;
        appState.unlimitedMode=false;
        appState.maxQuestions=5;
        appState.timeLeft=1;
        session.startTimer();
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.sessionScore).toEqual({correct:0,total:1});
        expect(ui.showNotification).toHaveBeenCalledWith("Time is up!","warning");
        expect(ui.updateUIState).toHaveBeenCalled();
    });
    it("logs a failed end when a timeout reaches the question count",async()=>{
        vi.useFakeTimers();
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        ui.clearAllTimeouts.mockImplementationOnce(()=>{throw new Error("halt");});
        appState.sessionActive=true;
        appState.unlimitedMode=false;
        appState.maxQuestions=1;
        appState.timeLeft=1;
        session.startTimer();
        await vi.advanceTimersByTimeAsync(1000);
        await vi.advanceTimersByTimeAsync(0);
        expect(error).toHaveBeenCalledWith("endMentalSession failed:",expect.any(Error));
    });
});
describe("generateNextMentalQuestion optional surfaces",()=>{
    it("picks a shuffled topic without the topic display",async()=>{
        removeElement("current-topic");
        appState.sessionActive=true;
        appState.mentalShuffle=true;
        topics.pickRandomTopic.mockReturnValue("subtract");
        await session.generateNextMentalQuestion();
        expect(appState.selectedTopic).toBe("subtract");
        expect(generator.generateQuestion).toHaveBeenCalledWith("subtract","medium");
    });
    it("generates without the results panel or the copy button",async()=>{
        removeElement("answer-results");
        removeElement("copy-answer");
        appState.sessionActive=true;
        await session.generateNextMentalQuestion();
        expect(questionState.hasQuestion).toBe(true);
    });
    it("renders MCQ choices without the toolbar or the choices container",async()=>{
        removeElement("math-toolbar");
        removeElement("mcq-choices-container");
        appState.sessionActive=true;
        appState.mcqMode=true;
        await session.generateNextMentalQuestion();
        expect(mcq.generateChoicesForCurrentQuestion).toHaveBeenCalled();
        expect(questionState.hasQuestion).toBe(true);
    });
    it("leaves the mcq choices unfocused when the container is empty",async()=>{
        appState.sessionActive=true;
        appState.mcqMode=true;
        await session.generateNextMentalQuestion();
        expect(dom.displays.mcqChoicesContainer!.querySelector("button")).toBeNull();
        expect(questionState.hasQuestion).toBe(true);
    });
    it("renders the answer box without the toolbar or the choices container",async()=>{
        removeElement("math-toolbar");
        removeElement("mcq-choices-container");
        appState.sessionActive=true;
        await session.generateNextMentalQuestion();
        expect(questionState.hasQuestion).toBe(true);
        expect(dom.inputs.userAnswer!.classList.contains("hidden")).toBe(false);
    });
});
describe("answer handling guards",()=>{
    it("ignores an answer when the answer box is missing",async()=>{
        removeElement("answer-box");
        appState.sessionActive=true;
        questionState.hasQuestion=true;
        await session.handleMentalAnswer("42");
        expect(answer.gradeAnswer).not.toHaveBeenCalled();
    });
    it("ignores an answer while another is being graded",async()=>{
        appState.sessionActive=true;
        questionState.hasQuestion=true;
        appState.answering=true;
        await session.handleMentalAnswer("42");
        expect(answer.gradeAnswer).not.toHaveBeenCalled();
    });
    it("reads the typed answer and copes with a missing Check button",async()=>{
        removeElement("check-answer");
        appState.sessionActive=true;
        appState.unlimitedMode=true;
        questionState.hasQuestion=true;
        dom.inputs.userAnswer!.value="   ";
        await session.handleMentalAnswer();
        expect(ui.showNotification).toHaveBeenCalledWith("Please enter an answer","warning");
        dom.inputs.userAnswer!.value="42";
        await session.handleMentalAnswer();
        expect(answer.gradeAnswer).toHaveBeenCalledWith("42","42","");
        expect(appState.sessionScore).toEqual({correct:1,total:1});
    });
    it("abandons the score when the session ends while grading",async()=>{
        appState.sessionActive=true;
        questionState.hasQuestion=true;
        answer.gradeAnswer.mockImplementation(async()=>{appState.sessionActive=false;return true;});
        await session.handleMentalAnswer("42");
        expect(appState.sessionScore).toEqual({correct:0,total:0});
        expect(ui.updateScoreDisplay).not.toHaveBeenCalled();
    });
    it("logs a failed end when the answer reaches the question count",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        ui.clearAllTimeouts.mockImplementationOnce(()=>{throw new Error("halt");});
        appState.sessionActive=true;
        appState.unlimitedMode=false;
        appState.maxQuestions=1;
        appState.sessionScore={correct:0,total:0};
        questionState.hasQuestion=true;
        await session.handleMentalAnswer("42");
        await settle();
        expect(error).toHaveBeenCalledWith("endMentalSession failed:",expect.any(Error));
        expect(appState.sessionScore).toEqual({correct:1,total:1});
    });
});
describe("starting a session",()=>{
    it("clears a question that was already scheduled",async()=>{
        vi.useFakeTimers();
        let stale=vi.fn();
        appState.mentalNextQuestionTimeout=setTimeout(stale,5000);
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(5000);
        expect(stale).not.toHaveBeenCalled();
    });
    it("starts without an unlimited toggle",()=>{
        removeElement("unlimited-toggle");
        session.startMentalSession();
        expect(appState.sessionActive).toBe(true);
        expect(appState.unlimitedMode).toBe(false);
    });
    it("logs a first question that fails to render",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        ui.updateUIState.mockImplementationOnce(()=>{throw new Error("ui");});
        session.startMentalSession();
        await settle();
        expect(error).toHaveBeenCalledWith("generateNextMentalQuestion failed:",expect.any(Error));
    });
});
describe("ending a session",()=>{
    it("logs a failed end when a skip reaches the question count",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        ui.clearAllTimeouts.mockImplementationOnce(()=>{throw new Error("halt");});
        appState.sessionActive=true;
        appState.unlimitedMode=false;
        appState.maxQuestions=1;
        questionState.hasQuestion=true;
        session.skipMentalQuestion();
        await settle();
        expect(error).toHaveBeenCalledWith("endMentalSession failed:",expect.any(Error));
    });
    it("logs a failed end when the session is stopped",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        ui.clearAllTimeouts.mockImplementationOnce(()=>{throw new Error("halt");});
        appState.sessionActive=true;
        session.stopMentalSession();
        await settle();
        expect(error).toHaveBeenCalledWith("endMentalSession failed:",expect.any(Error));
    });
    it("logs a failed end when a shuffled question cannot be generated",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        ui.clearAllTimeouts.mockImplementationOnce(()=>{throw new Error("halt");});
        appState.sessionActive=true;
        appState.mentalShuffle=true;
        topics.pickRandomTopic.mockReturnValue(null);
        await session.generateNextMentalQuestion();
        await settle();
        expect(error).toHaveBeenCalledWith("endMentalSession failed:",expect.any(Error));
    });
    it("logs a failed end when no topic is selected",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        ui.clearAllTimeouts.mockImplementationOnce(()=>{throw new Error("halt");});
        appState.sessionActive=true;
        appState.selectedTopic=null;
        await session.generateNextMentalQuestion();
        await settle();
        expect(error).toHaveBeenCalledWith("endMentalSession failed:",expect.any(Error));
    });
    it("logs a failed end when the generator returns no answer",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        ui.clearAllTimeouts.mockImplementationOnce(()=>{throw new Error("halt");});
        generator.generateQuestion.mockImplementationOnce(async()=>{
            questionState.correctAnswer={correct:"",alternate:"",display:""};
        });
        appState.sessionActive=true;
        await session.generateNextMentalQuestion();
        await settle();
        expect(error).toHaveBeenCalledWith("endMentalSession failed:",expect.any(Error));
    });
    it("logs a failed end when generation throws",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        ui.clearAllTimeouts.mockImplementationOnce(()=>{throw new Error("halt");});
        generator.generateQuestion.mockRejectedValueOnce(new Error("boom"));
        appState.sessionActive=true;
        await session.generateNextMentalQuestion();
        await settle();
        expect(error).toHaveBeenCalledWith("endMentalSession failed:",expect.any(Error));
    });
});
/**
 * Removes the leaderboard card while keeping its content element reachable, so
 * the card guard can be exercised without also losing the content it contains.
 */
function detachLeaderboardCard(): void{
    let content=document.getElementById("leaderboard-content")!;
    let card=document.getElementById("leaderboard-card")!;
    card.remove();
    document.body.appendChild(content);
    dom.invalidate("leaderboard-card");
    dom.invalidate("leaderboard-content");
}
describe("controls the shell may not have",()=>{
    it("scores without the copy button",async()=>{
        removeElement("copy-answer");
        appState.sessionActive=true;
        appState.unlimitedMode=true;
        questionState.hasQuestion=true;
        await session.handleMentalAnswer("42");
        expect(appState.sessionScore).toEqual({correct:1,total:1});
    });
    it("starts an unlimited session without the panels or the bars",async()=>{
        vi.useFakeTimers();
        removeElement("statistics-panel");
        removeElement("mental-progress-bar");
        removeElement("timer-display");
        dom.inputs.unlimitedToggle!.checked=true;
        session.startMentalSession();
        expect(appState.unlimitedMode).toBe(true);
        await vi.advanceTimersByTimeAsync(0);
    });
    it("starts a limited session without the panels or the bars",async()=>{
        vi.useFakeTimers();
        removeElement("statistics-panel");
        removeElement("mental-progress-bar");
        removeElement("timer-display");
        dom.inputs.unlimitedToggle!.checked=false;
        session.startMentalSession();
        expect(appState.unlimitedMode).toBe(false);
        await vi.advanceTimersByTimeAsync(0);
    });
    it("pauses without the pause button or the answer box",()=>{
        removeElement("pause-session");
        removeElement("answer-box");
        appState.sessionActive=true;
        session.pauseMentalSession();
        expect(appState.sessionPaused).toBe(true);
    });
    it("resumes with nothing pending to show",()=>{
        appState.sessionActive=true;
        session.pauseMentalSession();
        expect(appState.sessionPaused).toBe(true);
        session.pauseMentalSession();
        expect(appState.sessionPaused).toBe(false);
        expect(ui.updateUIState).toHaveBeenCalled();
    });
    it("skips without the answer surfaces or the progress bar",()=>{
        removeElement("answer-box");
        removeElement("answer-results");
        removeElement("mental-progress-bar");
        appState.sessionActive=true;
        appState.unlimitedMode=true;
        questionState.hasQuestion=true;
        session.skipMentalQuestion();
        expect(appState.sessionScore).toEqual({correct:0,total:1});
    });
    it("ends without the optional surfaces",async()=>{
        useBrowserBuild();
        removeElement("statistics-panel");
        removeElement("unlimited-toggle");
        removeElement("answer-box");
        removeElement("check-answer");
        removeElement("answer-results");
        removeElement("copy-answer");
        removeElement("expected-format");
        appState.sessionActive=true;
        await expect(session.endMentalSession()).resolves.toBeUndefined();
        expect(appState.sessionActive).toBe(false);
    });
});
describe("leaderboard without every surface",()=>{
    it("ignores a delete button that carries no id",async()=>{
        backend.loadScores.mockResolvedValue([{id:1,topic:"add",score:1,total:2,difficulty:"easy",date:"x"}]);
        await session.updateLeaderboard();
        let button=document.createElement("button");
        button.className="delete-score-btn";
        dom.displays.leaderboardContent!.appendChild(button);
        button.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true}));
        await settle();
        expect(backend.deleteScore).not.toHaveBeenCalled();
    });
    it("hides nothing when there is no leaderboard card",async()=>{
        detachLeaderboardCard();
        backend.loadScores.mockResolvedValue([]);
        await expect(session.updateLeaderboard()).resolves.toBeUndefined();
        expect(dom.displays.leaderboardContent!.innerHTML).toContain("No scores yet");
    });
    it("renders scores without the leaderboard card",async()=>{
        detachLeaderboardCard();
        backend.loadScores.mockResolvedValue([{id:2,topic:"add",score:2,total:3,difficulty:"easy",date:"x"}]);
        await expect(session.updateLeaderboard()).resolves.toBeUndefined();
        expect(dom.displays.leaderboardContent!.innerHTML).toContain("2/3");
    });
});

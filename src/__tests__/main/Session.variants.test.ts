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
    pickRandomTopic:vi.fn(()=>"add"),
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
import{allCompetitionPresets}from"../../main/mental/CompetitionPresets";
import * as storage from"../../main/services/Storage.js";
import * as session from"../../main/Session.js";
let defaults: Record<string, any>;
/**
 * Removes an element and its cached registry entry so an optional-surface guard
 * can be exercised against the real shell.
 *
 * @param id - The element id to remove.
 */
function removeElement(id: string): void{
    let element=document.getElementById(id);
    if(element) element.remove();
    dom.invalidate(id);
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
        questionState.subSkill=undefined;
        dom.displays.questionArea!.innerHTML="question";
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
    topics.topicName.mockImplementation((id: string)=>id==="add"?"Addition":id);
    delete (window as any).__TAURI_INTERNALS__;
    delete (globalThis as any).__TAURI_INTERNALS__;
});
afterEach(()=>{
    vi.useRealTimers();
    if(appState.sessionTimer) clearInterval(appState.sessionTimer);
    appState.sessionTimer=null;
    if(appState.mentalNextQuestionTimeout) clearTimeout(appState.mentalNextQuestionTimeout);
    appState.mentalNextQuestionTimeout=null;
    vi.restoreAllMocks();
});
describe("focus variant",()=>{
    it("starts without a countdown and hides the timer",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="focus";
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(appState.sessionActive).toBe(true);
        expect(appState.sessionTimer).toBeNull();
        expect(appState.timeLeft).toBe(settings.timer);
        expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(true);
        expect(dom.displays.mentalProgressBar!.classList.contains("hidden")).toBe(false);
        expect(questionState.hasQuestion).toBe(true);
    });
    it("does not reset timeLeft after an answer and still advances",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="focus";
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        appState.timeLeft=17;
        vi.mocked(ui.updateTimerDisplay).mockClear();
        await session.handleMentalAnswer("42");
        expect(appState.timeLeft).toBe(17);
        expect(ui.updateTimerDisplay).not.toHaveBeenCalled();
        expect(appState.sessionScore).toEqual({correct:1,total:1});
        await vi.advanceTimersByTimeAsync(settings.autoCheckDelay);
        expect(generator.generateQuestion).toHaveBeenCalledTimes(2);
    });
    it("pauses, resumes and skips in focus without touching the clock",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="focus";
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        appState.timeLeft=12;
        session.pauseMentalSession();
        expect(appState.sessionPaused).toBe(true);
        await vi.advanceTimersByTimeAsync(5000);
        expect(appState.timeLeft).toBe(12);
        session.pauseMentalSession();
        expect(appState.sessionPaused).toBe(false);
        session.skipMentalQuestion();
        expect(appState.sessionScore).toEqual({correct:0,total:1});
        expect(appState.timeLeft).toBe(12);
    });
    it("restores the timer display when a focus session ends",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="focus";
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(true);
        await session.endMentalSession();
        expect(appState.sessionActive).toBe(false);
        expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(false);
        settings.mentalVariant="sprint";
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(false);
        expect(appState.sessionTimer).not.toBeNull();
    });
});
describe("quiz variant",()=>{
    it("starts a single total countdown and hides hint and solution",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="quiz";
        settings.timer=30;
        settings.maxQuestions=4;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(appState.timeLeft).toBe(120);
        expect(appState.sessionTimer).not.toBeNull();
        expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(false);
        expect(dom.help.showHintBtn!.classList.contains("hidden")).toBe(true);
        expect(dom.help.showSolutionBtn!.classList.contains("hidden")).toBe(true);
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.timeLeft).toBe(119);
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.timeLeft).toBe(118);
    });
    it("clamps the total countdown to at least one second",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="quiz";
        settings.timer=0;
        settings.maxQuestions=4;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(appState.timeLeft).toBe(1);
    });
    it("does not reset the countdown after an answer",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="quiz";
        settings.timer=10;
        settings.maxQuestions=3;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        appState.timeLeft=17;
        vi.mocked(ui.updateTimerDisplay).mockClear();
        await session.handleMentalAnswer("42");
        expect(appState.timeLeft).toBe(17);
        expect(ui.updateTimerDisplay).not.toHaveBeenCalled();
        expect(appState.sessionScore).toEqual({correct:1,total:1});
    });
    it("ends immediately when the total countdown reaches zero",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="quiz";
        settings.timer=10;
        settings.maxQuestions=2;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(questionState.hasQuestion).toBe(true);
        appState.timeLeft=1;
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.sessionActive).toBe(false);
        expect(appState.sessionScore).toEqual({correct:0,total:1});
        expect(ui.showNotification).toHaveBeenCalledWith("Time is up!","warning");
        expect(ui.showNotification).toHaveBeenCalledWith("Session finished! Score: 0/1","info");
        expect(dom.displays.answerResults!.textContent).toContain("Results review");
        expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(false);
        expect(dom.help.showHintBtn!.classList.contains("hidden")).toBe(false);
        expect(dom.help.showSolutionBtn!.classList.contains("hidden")).toBe(false);
        expect(generator.generateQuestion).toHaveBeenCalledTimes(1);
        await vi.advanceTimersByTimeAsync(settings.autoCheckDelay*2);
        expect(generator.generateQuestion).toHaveBeenCalledTimes(1);
    });
    it("ends the quiz when the clock reaches zero during grading",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="quiz";
        settings.timer=10;
        settings.maxQuestions=2;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        appState.answering=true;
        appState.timeLeft=1;
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.sessionActive).toBe(false);
        expect(appState.sessionScore).toEqual({correct:0,total:1});
        expect(ui.showNotification).toHaveBeenCalledWith("Time is up!","warning");
        expect(ui.showNotification).toHaveBeenCalledWith("Session finished! Score: 0/1","info");
    });
    it("pauses the total countdown and resumes it",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="quiz";
        settings.timer=10;
        settings.maxQuestions=3;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(appState.timeLeft).toBe(30);
        session.pauseMentalSession();
        await vi.advanceTimersByTimeAsync(3000);
        expect(appState.timeLeft).toBe(30);
        session.pauseMentalSession();
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.timeLeft).toBe(29);
    });
    it("keeps the total countdown visible and running under unlimited mode",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="quiz";
        settings.timer=10;
        settings.maxQuestions=2;
        dom.inputs.unlimitedToggle!.checked=true;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(appState.unlimitedMode).toBe(true);
        expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(false);
        expect(dom.displays.mentalProgressBar!.classList.contains("hidden")).toBe(true);
        expect(appState.sessionTimer).not.toBeNull();
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.timeLeft).toBe(19);
    });
    it("records answers and renders a numbered review with verdicts",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="quiz";
        settings.timer=10;
        settings.maxQuestions=2;
        generator.generateQuestion.mockImplementation(async()=>{
            questionState.correctAnswer={correct:"42",alternate:"",display:"42"};
            questionState.subSkill="basic_addition";
            return{latex:"42",correct:"42"};
        });
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(questionState.hasQuestion).toBe(true);
        answer.gradeAnswer.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
        await session.handleMentalAnswer("42");
        await vi.advanceTimersByTimeAsync(settings.autoCheckDelay);
        questionState.subSkill="word_problems";
        await session.handleMentalAnswer("nope");
        expect(appState.sessionActive).toBe(false);
        expect(appState.sessionScore).toEqual({correct:1,total:2});
        let results=dom.displays.answerResults!;
        expect(results.textContent).toContain("Results review");
        expect(results.textContent).toContain("1. Addition (basic addition): Correct. Your answer: 42. Correct answer: 42.");
        expect(results.textContent).toContain("2. Addition (word problems): Incorrect. Your answer: nope. Correct answer: 42.");
        expect(results.querySelectorAll(".quiz-result").length).toBe(2);
        expect(results.querySelector(".quiz-result.correct")).not.toBeNull();
        expect(results.querySelector(".quiz-result.incorrect")).not.toBeNull();
        expect(ui.showNotification).toHaveBeenCalledWith("Session finished! Score: 1/2","info");
        expect(dom.help.showHintBtn!.classList.contains("hidden")).toBe(false);
        expect(dom.help.showSolutionBtn!.classList.contains("hidden")).toBe(false);
    });
    it("records an empty topic id when no topic is selected",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="quiz";
        settings.timer=10;
        settings.maxQuestions=1;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        appState.selectedTopic=null;
        await session.handleMentalAnswer("42");
        expect(appState.sessionActive).toBe(false);
        expect(dom.displays.answerResults!.textContent).toContain("1. : Correct. Your answer: 42. Correct answer: 42.");
    });
    it("omits the sub-skill when a quiz question has none",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="quiz";
        settings.timer=10;
        settings.maxQuestions=1;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        await session.handleMentalAnswer("42");
        expect(appState.sessionActive).toBe(false);
        expect(dom.displays.answerResults!.textContent).toContain("1. Addition: Correct. Your answer: 42. Correct answer: 42.");
    });
    it("falls back to escaped text when the results element cannot hold nodes",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="quiz";
        settings.timer=10;
        settings.maxQuestions=1;
        let plain=document.createElement("div");
        plain.id="answer-results";
        Object.defineProperty(plain,"append",{value:undefined});
        document.getElementById("answer-results")!.replaceWith(plain);
        dom.invalidate("answer-results");
        generator.generateQuestion.mockImplementation(async()=>{
            questionState.correctAnswer={correct:"x<1 & y>0",alternate:"",display:"x<1 & y>0"};
            return{latex:"x<1",correct:"x<1"};
        });
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        questionState.subSkill="solve_for_x";
        await session.handleMentalAnswer('"x>1"');
        expect(appState.sessionActive).toBe(false);
        expect(plain.textContent).toContain("Results review");
        expect(plain.textContent).toContain("1. Addition (solve for x): Correct.");
        expect(plain.textContent).toContain("Correct answer: x<1 & y>0.");
        expect(plain.innerHTML).toContain("Results review<br>");
        expect(plain.innerHTML).toContain("x&lt;1 &amp; y&gt;0");
    });
    it("skips a quiz question without resetting the countdown or adding a line",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="quiz";
        settings.timer=10;
        settings.maxQuestions=3;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        appState.timeLeft=17;
        session.skipMentalQuestion();
        expect(appState.sessionScore).toEqual({correct:0,total:1});
        expect(appState.timeLeft).toBe(17);
        expect(dom.displays.answerResults!.innerHTML).toContain("Skipped");
        await session.endMentalSession();
        expect(dom.displays.answerResults!.textContent).toContain("Results review");
        expect(dom.displays.answerResults!.textContent).not.toContain("Correct.");
    });
    it("ends a quiz when optional surfaces are absent",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="quiz";
        removeElement("show-hint");
        removeElement("show-solution");
        removeElement("timer-display");
        removeElement("answer-results");
        removeElement("mental-check-answer");
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(appState.sessionActive).toBe(true);
        await expect(session.endMentalSession()).resolves.toBeUndefined();
        expect(appState.sessionActive).toBe(false);
    });
    it("handles answers and empty input without the mental check button or progress bar",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="focus";
        removeElement("mental-check-answer");
        removeElement("mental-progress-bar");
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        dom.inputs.userAnswer!.value="   ";
        await session.handleMentalAnswer();
        expect(ui.showNotification).toHaveBeenCalledWith("Please enter an answer","warning");
        await session.handleMentalAnswer("42");
        expect(appState.sessionScore).toEqual({correct:1,total:1});
    });
    it("routes an mcq choice through the answer flow",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="focus";
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        await session.handleMcqChoice("42");
        expect(appState.sessionScore).toEqual({correct:1,total:1});
    });
});
describe("sprint variant",()=>{
    it("hides the timer and skips the countdown under unlimited mode",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="sprint";
        dom.inputs.unlimitedToggle!.checked=true;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(true);
        expect(dom.displays.mentalProgressBar!.classList.contains("hidden")).toBe(true);
        expect(appState.sessionTimer).toBeNull();
    });
    it("resets the countdown on a skip",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="sprint";
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        appState.timeLeft=7;
        session.skipMentalQuestion();
        expect(appState.timeLeft).toBe(settings.timer);
    });
    it("reschedules a pending advance when the clock times out first",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="sprint";
        settings.timer=1;
        settings.maxQuestions=5;
        settings.autoCheckDelay=5000;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        await session.handleMentalAnswer("42");
        expect(appState.sessionScore).toEqual({correct:1,total:1});
        expect(appState.timeLeft).toBe(1);
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.sessionScore).toEqual({correct:1,total:2});
        expect(appState.sessionActive).toBe(true);
    });
    it("replaces an existing timer and debounce when startTimer runs again",async()=>{
        vi.useFakeTimers();
        appState.sessionActive=true;
        appState.sessionPaused=false;
        appState.unlimitedMode=false;
        appState.timeLeft=30;
        session.startTimer();
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.sessionTimer).not.toBeNull();
        session.startTimer();
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.timeLeft).toBe(28);
    });
    it("returns quietly when restoring with no snapshot",async()=>{
        await expect(session.restoreSessionSnapshot()).resolves.toBeUndefined();
        expect(appState.sessionActive).toBe(false);
    });
    it("defaults to sprint when the variant setting is missing",async()=>{
        vi.useFakeTimers();
        delete (settings as any).mentalVariant;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(appState.sessionTimer).not.toBeNull();
        expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(false);
        expect(dom.help.showHintBtn!.classList.contains("hidden")).toBe(false);
        expect(appState.timeLeft).toBe(settings.timer);
        appState.timeLeft=9;
        await session.handleMentalAnswer("42");
        expect(appState.timeLeft).toBe(settings.timer);
    });
});
describe("competition variant",()=>{
    for(let preset of allCompetitionPresets()){
        it(`starts ${preset.id} with its preset count, total countdown and hidden hints`,async()=>{
            vi.useFakeTimers();
            settings.mentalVariant="competition";
            settings.competitionPreset=preset.id as typeof settings.competitionPreset;
            settings.maxQuestions=999;
            settings.timer=7;
            session.startMentalSession();
            await vi.advanceTimersByTimeAsync(0);
            expect(appState.sessionActive).toBe(true);
            expect(appState.maxQuestions).toBe(preset.questions);
            expect(appState.timeLeft).toBe(preset.seconds);
            expect(appState.sessionTimer).not.toBeNull();
            expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(false);
            expect(dom.help.showHintBtn!.classList.contains("hidden")).toBe(true);
            expect(dom.help.showSolutionBtn!.classList.contains("hidden")).toBe(true);
            await vi.advanceTimersByTimeAsync(1000);
            expect(appState.timeLeft).toBe(preset.seconds-1);
        });
        it(`ends ${preset.id} when its preset question count is reached`,async()=>{
            vi.useFakeTimers();
            settings.mentalVariant="competition";
            settings.competitionPreset=preset.id as typeof settings.competitionPreset;
            settings.maxQuestions=999;
            settings.timer=1;
            settings.autoCheckDelay=1;
            session.startMentalSession();
            await vi.advanceTimersByTimeAsync(0);
            for(let i=0;i<preset.questions;i++){
                if(i>0) await vi.advanceTimersByTimeAsync(1);
                expect(questionState.hasQuestion).toBe(true);
                await session.handleMentalAnswer("42");
                expect(appState.sessionScore).toEqual({correct:i+1,total:i+1});
                expect(appState.sessionActive).toBe(i+1<preset.questions);
            }
            expect(dom.displays.answerResults!.textContent).toContain("Results review");
            expect(dom.help.showHintBtn!.classList.contains("hidden")).toBe(false);
            expect(dom.help.showSolutionBtn!.classList.contains("hidden")).toBe(false);
            expect(ui.showNotification).toHaveBeenCalledWith(expect.stringContaining("Session finished! Score: "+preset.questions+"/"+preset.questions),"info");
        });
    }
    it("falls back to UIL when the competition preset setting is missing",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="competition";
        delete (settings as any).competitionPreset;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(appState.maxQuestions).toBe(80);
        expect(appState.timeLeft).toBe(600);
    });
    it("falls back to UIL when the competition preset setting is unknown",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="competition";
        (settings as any).competitionPreset="unknown";
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(appState.maxQuestions).toBe(80);
        expect(appState.timeLeft).toBe(600);
    });
    it("ignores a checked unlimited toggle for the preset count and timer",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="competition";
        settings.competitionPreset="mathcounts-countdown";
        settings.maxQuestions=99;
        settings.timer=7;
        dom.inputs.unlimitedToggle!.checked=true;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(appState.unlimitedMode).toBe(false);
        expect(appState.maxQuestions).toBe(1);
        expect(appState.timeLeft).toBe(45);
        expect(appState.sessionTimer).not.toBeNull();
        expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(false);
        await session.handleMentalAnswer("42");
        expect(appState.sessionActive).toBe(false);
        expect(appState.sessionScore).toEqual({correct:1,total:1});
        expect(dom.displays.answerResults!.textContent).toContain("Results review");
    });
    it("scores UIL with +5 and -4, ends on timeout and shows points in review and notification",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="competition";
        settings.competitionPreset="uil";
        settings.maxQuestions=3;
        settings.timer=5;
        settings.autoCheckDelay=10;
        generator.generateQuestion.mockImplementation(async()=>{
            questionState.correctAnswer={correct:"42",alternate:"",display:"42"};
            questionState.subSkill="basic_addition";
            return{latex:"42",correct:"42"};
        });
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        expect(appState.maxQuestions).toBe(80);
        expect(appState.timeLeft).toBe(600);
        answer.gradeAnswer.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
        await session.handleMentalAnswer("42");
        expect(appState.timeLeft).toBe(600);
        await vi.advanceTimersByTimeAsync(settings.autoCheckDelay);
        expect(questionState.hasQuestion).toBe(true);
        await session.handleMentalAnswer("nope");
        expect(appState.sessionScore).toEqual({correct:1,total:2});
        appState.timeLeft=1;
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.sessionActive).toBe(false);
        expect(appState.sessionScore).toEqual({correct:1,total:3});
        expect(ui.showNotification).toHaveBeenCalledWith("Time is up!","warning");
        expect(ui.showNotification).toHaveBeenCalledWith("Session finished! Score: 1/3. Competition points: 1","info");
        let results=dom.displays.answerResults!;
        expect(results.textContent).toContain("Results review");
        expect(results.textContent).toContain("1. Addition (basic addition): Correct. Your answer: 42. Correct answer: 42.");
        expect(results.textContent).toContain("2. Addition (basic addition): Incorrect. Your answer: nope. Correct answer: 42.");
        expect(results.textContent).toContain("Competition points: 1");
        expect(results.querySelector(".quiz-results-points")).not.toBeNull();
        expect(dom.help.showHintBtn!.classList.contains("hidden")).toBe(false);
        expect(dom.help.showSolutionBtn!.classList.contains("hidden")).toBe(false);
    });
    it("ends a non-UIL competition when the clock reaches zero during grading",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="competition";
        settings.competitionPreset="mathcounts-sprint";
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        appState.answering=true;
        appState.timeLeft=1;
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.sessionActive).toBe(false);
        expect(appState.sessionScore).toEqual({correct:0,total:1});
        expect(ui.showNotification).toHaveBeenCalledWith("Time is up!","warning");
        expect(ui.showNotification).toHaveBeenCalledWith("Session finished! Score: 0/1","info");
        expect(dom.displays.answerResults!.textContent).toContain("Results review");
        expect(dom.displays.answerResults!.textContent).not.toContain("Competition points");
        expect(dom.help.showHintBtn!.classList.contains("hidden")).toBe(false);
        expect(dom.help.showSolutionBtn!.classList.contains("hidden")).toBe(false);
    });
    it("counts a UIL skip as unanswered without resetting the clock or subtracting points",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="competition";
        settings.competitionPreset="uil";
        settings.autoCheckDelay=5000;
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        appState.timeLeft=100;
        session.skipMentalQuestion();
        expect(appState.sessionScore).toEqual({correct:0,total:1});
        expect(appState.timeLeft).toBe(100);
        expect(appState.sessionActive).toBe(true);
        expect(dom.displays.answerResults!.innerHTML).toContain("Skipped");
        appState.timeLeft=1;
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.sessionActive).toBe(false);
        expect(appState.sessionScore).toEqual({correct:0,total:2});
        expect(dom.displays.answerResults!.textContent).toContain("Competition points: 0");
        expect(dom.displays.answerResults!.textContent).not.toContain("Correct.");
        expect(ui.showNotification).toHaveBeenCalledWith("Session finished! Score: 0/2. Competition points: 0","info");
    });
    it("ends a countdown competition when its only question is skipped",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="competition";
        settings.competitionPreset="mathcounts-countdown";
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        session.skipMentalQuestion();
        expect(appState.sessionActive).toBe(false);
        expect(appState.sessionScore).toEqual({correct:0,total:1});
        expect(dom.displays.answerResults!.textContent).toContain("Results review");
        expect(ui.showNotification).toHaveBeenCalledWith("Session finished! Score: 0/1","info");
    });
    it("renders competition points in the escaped fallback review",async()=>{
        vi.useFakeTimers();
        settings.mentalVariant="competition";
        settings.competitionPreset="uil";
        let plain=document.createElement("div");
        plain.id="answer-results";
        Object.defineProperty(plain,"append",{value:undefined});
        document.getElementById("answer-results")!.replaceWith(plain);
        dom.invalidate("answer-results");
        session.startMentalSession();
        await vi.advanceTimersByTimeAsync(0);
        await session.handleMentalAnswer("42");
        await session.endMentalSession();
        expect(plain.textContent).toContain("Results review");
        expect(plain.textContent).toContain("1. Addition: Correct. Your answer: 42. Correct answer: 42.");
        expect(plain.textContent).toContain("Competition points: 5");
        expect(plain.innerHTML).toContain("Competition points: 5");
    });
});

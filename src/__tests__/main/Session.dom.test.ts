/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const generator=vi.hoisted(()=>({generateQuestion:vi.fn()}));
const backend=vi.hoisted(()=>({
    saveScore:vi.fn().mockResolvedValue(undefined),
    loadScores:vi.fn().mockResolvedValue([]),
    deleteScore:vi.fn().mockResolvedValue(undefined)
}));
const answerMock=vi.hoisted(()=>({gradeAnswer:vi.fn().mockResolvedValue(true),getAudioContext:vi.fn()}));
const topicsMock=vi.hoisted(()=>({
    pickRandomTopic:vi.fn(()=>"add"),
    selectTopic:vi.fn(),
    topicName:vi.fn((id: string)=>id),
    scopeIds:vi.fn(()=>["add","subtract"]),
    setTopicFiltersDisabled:vi.fn()
}));
const storeMock=vi.hoisted(()=>{
    let data=new Map<string, unknown>();
    return{
        data,
        read:vi.fn(async(key: string)=>data.get(key)),
        write:vi.fn(async(key: string,value: unknown)=>{data.set(key,value);}),
        remove:vi.fn(async(key: string)=>{data.delete(key);}),
        clear:vi.fn(async()=>{data.clear();})
    };
});
vi.mock("../../main/services/Storage.js",()=>({
    read:storeMock.read,
    write:storeMock.write,
    remove:storeMock.remove,
    clear:storeMock.clear
}));
vi.mock("../../main/services/Backend.js",()=>({
    saveScore:backend.saveScore,
    loadScores:backend.loadScores,
    deleteScore:backend.deleteScore
}));
vi.mock("../../main/QuestionGenerator.js",()=>({generateQuestion:generator.generateQuestion}));
vi.mock("../../main/Mcq.js",()=>({generateChoicesForCurrentQuestion:vi.fn().mockResolvedValue(undefined)}));
vi.mock("../../main/Answer.js",()=>({
    gradeAnswer:answerMock.gradeAnswer,
    getAudioContext:answerMock.getAudioContext
}));
vi.mock("../../main/Topics.js",()=>({
    pickRandomTopic:topicsMock.pickRandomTopic,
    selectTopic:topicsMock.selectTopic,
    topicName:topicsMock.topicName,
    scopeIds:topicsMock.scopeIds,
    setTopicFiltersDisabled:topicsMock.setTopicFiltersDisabled
}));
import{loadAppDom}from"./domFixture";
import{dom}from"../../main/core/DomRegistry";
import{appState}from"../../main/core/StateStore";
import{questionState}from"../../main/core/QuestionState";
import{settings}from"../../main/Settings.js";
import * as storage from"../../main/services/Storage.js";
import * as mcq from"../../main/Mcq.js";
import * as session from"../../main/Session.js";
let defaults: Record<string, any>;
let audio: any;
beforeEach(async()=>{
    defaults=defaults||JSON.parse(JSON.stringify(settings));
    if(appState.sessionTimer) clearInterval(appState.sessionTimer);
    appState.sessionTimer=null;
    if(appState.mentalNextQuestionTimeout) clearTimeout(appState.mentalNextQuestionTimeout);
    appState.mentalNextQuestionTimeout=null;
    if(appState.autoTimeout) clearTimeout(appState.autoTimeout);
    appState.autoTimeout=null;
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
    backend.saveScore.mockResolvedValue(undefined);
    backend.loadScores.mockResolvedValue([]);
    backend.deleteScore.mockResolvedValue(undefined);
    answerMock.gradeAnswer.mockResolvedValue(true);
    topicsMock.pickRandomTopic.mockReturnValue("add");
    topicsMock.scopeIds.mockReturnValue(["add","subtract"]);
    topicsMock.topicName.mockImplementation((id: string)=>id);
    audio={createOscillator:vi.fn(()=>({connect:vi.fn(),frequency:{value:0},start:vi.fn(),stop:vi.fn()})),createGain:vi.fn(()=>({connect:vi.fn(),gain:{setValueAtTime:vi.fn()}})),destination:{},currentTime:0};
    answerMock.getAudioContext.mockReturnValue(audio);
    generator.generateQuestion.mockImplementation(async()=>{
        questionState.correctAnswer={correct:"42",alternate:"",display:"42"};
        questionState.expectedFormat="";
        dom.displays.questionArea!.innerHTML="question";
        return {latex:"42",correct:"42"};
    });
    (window as any).__TAURI_INTERNALS__={};
    (globalThis as any).__TAURI_INTERNALS__={};
    delete (window as any).katex;
    vi.stubGlobal("confirm",vi.fn(()=>true));
    vi.stubGlobal("alert",vi.fn());
});
afterEach(()=>{
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete (window as any).katex;
    delete (globalThis as any).__TAURI_INTERNALS__;
});
function addPill(id: string): HTMLButtonElement{
    let pill=document.createElement("button");
    pill.className="topic-pill";
    pill.dataset.topicId=id;
    dom.displays.topicGrid!.appendChild(pill);
    return pill;
}
function notificationText(): string{
    let nodes=document.querySelectorAll("#notification-stack .notification");
    return nodes.length?nodes[nodes.length-1].textContent||"":"";
}
function allNotifications(): string{
    return Array.from(document.querySelectorAll("#notification-stack .notification")).map(node=>node.textContent||"").join(" | ");
}
describe("session against the real shell",()=>{
    it("asks for a topic or shuffle before starting",()=>{
        appState.selectedTopic=null;
        appState.mentalShuffle=false;
        session.startMentalSession();
        expect(appState.sessionActive).toBe(false);
        expect(notificationText()).toContain("select a topic or enable shuffle");
    });
    it("refuses to start shuffling when the scope holds no topic",()=>{
        appState.selectedTopic=null;
        appState.mentalShuffle=true;
        topicsMock.pickRandomTopic.mockReturnValue(null as any);
        session.startMentalSession();
        expect(appState.sessionActive).toBe(false);
        expect(notificationText()).toContain("No topics available");
    });
    it("starts a session, resets its score and disables the controls",async()=>{
        vi.useFakeTimers();
        appState.selectedTopic="add";
        appState.sessionScore={correct:5,total:9};
        appState.timeLeft=2;
        session.startMentalSession();
        expect(appState.sessionActive).toBe(true);
        expect(appState.sessionPaused).toBe(false);
        expect(appState.sessionScore).toEqual({correct:0,total:0});
        expect(appState.timeLeft).toBe(settings.timer);
        expect(appState.maxQuestions).toBe(settings.maxQuestions);
        expect(dom.buttons.startSessionBtn!.textContent).toBe("Stop Session");
        expect(dom.buttons.pauseSessionBtn!.classList.contains("hidden")).toBe(false);
        expect(dom.inputs.userAnswer!.disabled).toBe(true);
        expect(dom.displays.statisticsPanel!.classList.contains("hidden")).toBe(false);
        expect(dom.displays.mentalProgressBar!.style.width).toBe("0%");
        expect(dom.inputs.unlimitedToggle!.disabled).toBe(true);
        expect(topicsMock.setTopicFiltersDisabled).toHaveBeenCalledWith(true);
        await vi.advanceTimersByTimeAsync(0);
        expect(generator.generateQuestion).toHaveBeenCalledWith("add","medium");
    });
    it("hides the progress and timer in an unlimited session",async()=>{
        vi.useFakeTimers();
        appState.selectedTopic="add";
        dom.inputs.unlimitedToggle!.checked=true;
        session.startMentalSession();
        expect(appState.unlimitedMode).toBe(true);
        expect(dom.displays.mentalProgressBar!.classList.contains("hidden")).toBe(true);
        expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(true);
        expect(appState.sessionTimer).toBeNull();
        await vi.advanceTimersByTimeAsync(0);
    });
    it("does not generate while inactive, paused or already generating",async()=>{
        appState.sessionActive=false;
        await session.generateNextMentalQuestion();
        appState.sessionActive=true;
        appState.sessionPaused=true;
        await session.generateNextMentalQuestion();
        appState.sessionPaused=false;
        appState.isGenerating=true;
        await session.generateNextMentalQuestion();
        appState.isGenerating=false;
        expect(generator.generateQuestion).not.toHaveBeenCalled();
    });
    it("picks, marks and names a shuffled topic",async()=>{
        addPill("add");
        addPill("subtract");
        appState.sessionActive=true;
        appState.mentalShuffle=true;
        topicsMock.pickRandomTopic.mockReturnValue("subtract");
        await session.generateNextMentalQuestion();
        expect(appState.selectedTopic).toBe("subtract");
        expect(dom.displays.topicPills[1].classList.contains("active")).toBe(true);
        expect(dom.displays.currentTopicDisplay!.textContent).toBe("subtract");
    });
    it("ends the session when shuffle has nothing to pick or no topic is selected",async()=>{
        appState.sessionActive=true;
        appState.mentalShuffle=true;
        topicsMock.pickRandomTopic.mockReturnValue(null as any);
        await session.generateNextMentalQuestion();
        expect(appState.sessionActive).toBe(false);
        expect(allNotifications()).toContain("No topics available");
        appState.sessionActive=true;
        appState.mentalShuffle=false;
        appState.selectedTopic=null;
        await session.generateNextMentalQuestion();
        expect(appState.sessionActive).toBe(false);
    });
    it("returns without touching the page when the question surfaces are absent",async()=>{
        appState.sessionActive=true;
        appState.selectedTopic="add";
        dom.inputs.userAnswer!.remove();
        dom.invalidate("answer-box");
        await session.generateNextMentalQuestion();
        expect(generator.generateQuestion).not.toHaveBeenCalled();
    });
    it("renders a generated question and focuses the answer box",async()=>{
        appState.sessionActive=true;
        appState.selectedTopic="add";
        generator.generateQuestion.mockImplementation(async()=>{
            questionState.correctAnswer={correct:"42",alternate:"",display:"42"};
            questionState.expectedFormat="a number";
        });
        await session.generateNextMentalQuestion();
        expect(questionState.hasQuestion).toBe(true);
        expect(questionState.expectedFormat).toBe("a number");
        expect(dom.displays.expectedFormatDiv!.textContent).toBe("Expected format: a number");
        expect(dom.inputs.userAnswer!.disabled).toBe(false);
        expect(document.activeElement).toBe(dom.inputs.userAnswer);
        expect(dom.inputs.userAnswer!.value).toBe("");
        expect(dom.buttons.checkAnswerButton!.disabled).toBe(false);
    });
    it("renders MCQ choices and focuses the first choice",async()=>{
        appState.sessionActive=true;
        appState.selectedTopic="add";
        appState.mcqMode=true;
        vi.mocked(mcq.generateChoicesForCurrentQuestion).mockImplementation(async()=>{
            let button=document.createElement("button");
            button.className="choice-button";
            dom.displays.mcqChoicesContainer!.appendChild(button);
        });
        await session.generateNextMentalQuestion();
        expect(mcq.generateChoicesForCurrentQuestion).toHaveBeenCalled();
        expect(dom.inputs.userAnswer!.classList.contains("hidden")).toBe(true);
        expect(dom.displays.mathToolbar!.classList.contains("hidden")).toBe(true);
        expect(dom.displays.mcqChoicesContainer!.classList.contains("hidden")).toBe(false);
        expect(document.activeElement).toBe(dom.displays.mcqChoicesContainer!.querySelector("button"));
    });
    it("leaves the box disabled when the session was paused during generation",async()=>{
        appState.sessionActive=true;
        appState.selectedTopic="add";
        generator.generateQuestion.mockImplementation(async()=>{
            appState.sessionPaused=true;
            questionState.correctAnswer={correct:"42",alternate:"",display:"42"};
        });
        await session.generateNextMentalQuestion();
        expect(dom.inputs.userAnswer!.disabled).toBe(true);
        expect(document.activeElement).not.toBe(dom.inputs.userAnswer);
    });
    it("shows an empty state and ends the session when generation fails",async()=>{
        appState.sessionActive=true;
        appState.selectedTopic="add";
        generator.generateQuestion.mockRejectedValue(new Error("boom"));
        await session.generateNextMentalQuestion();
        expect(dom.displays.questionArea!.innerHTML).toContain("Generation failed");
        expect(questionState.hasQuestion).toBe(false);
        expect(appState.sessionActive).toBe(false);
    });
    it("shows an empty state and ends the session when no usable answer comes back",async()=>{
        appState.sessionActive=true;
        appState.selectedTopic="add";
        generator.generateQuestion.mockImplementation(async()=>{
            questionState.correctAnswer={correct:"",alternate:"",display:""};
        });
        await session.generateNextMentalQuestion();
        expect(dom.displays.questionArea!.innerHTML).toContain("Could not generate question");
        expect(appState.sessionActive).toBe(false);
    });
    it("stops when the session ended while the generator was running",async()=>{
        appState.sessionActive=true;
        appState.selectedTopic="add";
        generator.generateQuestion.mockImplementation(async()=>{
            questionState.correctAnswer={correct:"42",alternate:"",display:"42"};
            appState.sessionActive=false;
        });
        await session.generateNextMentalQuestion();
        expect(dom.inputs.userAnswer!.disabled).toBe(true);
    });
    it("generates without the optional hint panel or expected-format label",async()=>{
        document.getElementById("hint-panel")!.remove();
        dom.invalidate("hint-panel");
        document.getElementById("expected-format")!.remove();
        dom.invalidate("expected-format");
        appState.sessionActive=true;
        appState.selectedTopic="add";
        questionState.hasQuestion=false;
        generator.generateQuestion.mockImplementation(async()=>{
            questionState.correctAnswer={correct:"42",alternate:"",display:"42"};
            questionState.expectedFormat="";
            return {latex:"42",correct:"42"};
        });
        await session.generateNextMentalQuestion();
        expect(questionState.hasQuestion).toBe(true);
    });
    it("generates without the optional help group present",async()=>{
        Object.defineProperty(dom,"help",{configurable:true,value:null});
        try{
            appState.sessionActive=true;
            appState.selectedTopic="add";
            questionState.hasQuestion=false;
            generator.generateQuestion.mockImplementation(async()=>{
                questionState.correctAnswer={correct:"42",alternate:"",display:"42"};
                questionState.expectedFormat="";
                return {latex:"42",correct:"42"};
            });
            await session.generateNextMentalQuestion();
            expect(questionState.hasQuestion).toBe(true);
        }finally{
            delete (dom as any).help;
        }
    });
    it("stops applying a generated question when the session ends during choice generation",async()=>{
        appState.sessionActive=true;
        appState.selectedTopic="add";
        appState.mcqMode=true;
        generator.generateQuestion.mockImplementation(async()=>{
            questionState.correctAnswer={correct:"42",alternate:"",display:"42"};
            questionState.expectedFormat="";
            return {latex:"42",correct:"42"};
        });
        vi.mocked(mcq.generateChoicesForCurrentQuestion).mockImplementationOnce(async()=>{
            appState.sessionActive=false;
        });
        await session.generateNextMentalQuestion();
        expect(dom.inputs.userAnswer!.disabled).toBe(true);
        appState.mcqMode=false;
    });
    it("ignores a skip while an answer is being graded",()=>{
        questionState.hasQuestion=true;
        appState.sessionActive=true;
        appState.sessionPaused=false;
        appState.answering=true;
        let before=appState.sessionScore.total;
        session.skipMentalQuestion();
        expect(appState.sessionScore.total).toBe(before);
        appState.answering=false;
        questionState.hasQuestion=false;
    });
    it("ignores an answer outside a running, unpaused session or without a question",async()=>{
        appState.sessionActive=false;
        await session.handleMentalAnswer("42");
        appState.sessionActive=true;
        appState.sessionPaused=true;
        await session.handleMentalAnswer("42");
        appState.sessionPaused=false;
        questionState.hasQuestion=false;
        await session.handleMentalAnswer("42");
        appState.answering=true;
        await session.handleMentalAnswer("42");
        appState.answering=false;
        expect(answerMock.gradeAnswer).not.toHaveBeenCalled();
    });
    it("asks for an answer when the box is empty and re-enables Check",async()=>{
        appState.sessionActive=true;
        questionState.hasQuestion=true;
        dom.inputs.userAnswer!.value="   ";
        dom.buttons.checkAnswerButton!.disabled=true;
        await session.handleMentalAnswer();
        expect(notificationText()).toContain("Please enter an answer");
        expect(dom.buttons.checkAnswerButton!.disabled).toBe(false);
    });
    it("scores a correct answer, clears the box and schedules the next question",async()=>{
        vi.useFakeTimers();
        appState.sessionActive=true;
        appState.unlimitedMode=true;
        appState.timeLeft=1;
        questionState.hasQuestion=true;
        dom.inputs.userAnswer!.value="42";
        appState.currentQuestionStartTime=Date.now()-1000;
        (window as any).katex={renderToString:vi.fn((text: string)=>"<span>"+text+"</span>")};
        await session.handleMentalAnswer("42");
        expect(appState.sessionScore).toEqual({correct:1,total:1});
        expect(appState.answeredQuestionsCount).toBe(1);
        expect(appState.totalTimeSpent).toBeGreaterThanOrEqual(900);
        expect(appState.currentQuestionStartTime).toBeNull();
        expect(dom.displays.answerResults!.innerHTML).toContain("Correct!");
        expect(dom.displays.answerResults!.className).toContain("correct");
        expect(dom.buttons.copyAnswerBtn!.classList.contains("hidden")).toBe(false);
        expect(dom.inputs.userAnswer!.value).toBe("");
        expect(appState.timeLeft).toBe(settings.timer);
        await vi.advanceTimersByTimeAsync(settings.autoCheckDelay);
        expect(generator.generateQuestion).toHaveBeenCalled();
    });
    it("scores an incorrect answer with a longer wait and the plain key when KaTeX is absent",async()=>{
        vi.useFakeTimers();
        answerMock.gradeAnswer.mockResolvedValue(false);
        appState.sessionActive=true;
        appState.unlimitedMode=true;
        questionState.hasQuestion=true;
        await session.handleMentalAnswer("nope");
        expect(appState.sessionScore).toEqual({correct:0,total:1});
        expect(dom.displays.answerResults!.innerHTML).toContain("Incorrect");
        expect(dom.displays.answerResults!.innerHTML).toContain("42");
        expect(dom.displays.answerResults!.className).toContain("incorrect");
        await vi.advanceTimersByTimeAsync(2999);
        expect(generator.generateQuestion).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);
        expect(generator.generateQuestion).toHaveBeenCalled();
    });
    it("falls back to plain text when KaTeX throws while showing the key",async()=>{
        (window as any).katex={renderToString:()=>{throw new Error("no");}};
        appState.sessionActive=true;
        appState.unlimitedMode=true;
        questionState.hasQuestion=true;
        await session.handleMentalAnswer("42");
        expect(dom.displays.answerResults!.innerHTML).toContain("42");
    });
    it("plays a rising or falling tone and vibrates when those preferences are on",async()=>{
        settings.sound=true;
        settings.vibration=true;
        Object.defineProperty(navigator,"vibrate",{value:vi.fn(),configurable:true});
        appState.sessionActive=true;
        appState.unlimitedMode=true;
        questionState.hasQuestion=true;
        await session.handleMentalAnswer("42");
        expect(audio.createOscillator).toHaveBeenCalled();
        expect(navigator.vibrate).toHaveBeenCalledWith(50);
        answerMock.gradeAnswer.mockResolvedValue(false);
        await session.handleMentalAnswer("wrong");
        expect(navigator.vibrate).toHaveBeenCalledWith(100);
    });
    it("ends the session when the configured question count is reached",async()=>{
        appState.sessionActive=true;
        appState.unlimitedMode=false;
        appState.maxQuestions=1;
        appState.sessionScore={correct:0,total:0};
        questionState.hasQuestion=true;
        await session.handleMentalAnswer("42");
        expect(appState.sessionActive).toBe(false);
        expect(allNotifications()).toContain("Session finished");
    });
    it("leaves the box untouched when the answer is supplied directly",async()=>{
        appState.sessionActive=true;
        appState.unlimitedMode=true;
        questionState.hasQuestion=true;
        dom.inputs.userAnswer!.value="typed";
        await session.handleMentalAnswer("42");
        expect(dom.inputs.userAnswer!.value).toBe("");
    });
    it("skips only a live question, scoring it and scheduling the next",async()=>{
        vi.useFakeTimers();
        questionState.hasQuestion=false;
        session.skipMentalQuestion();
        questionState.hasQuestion=true;
        appState.sessionActive=false;
        session.skipMentalQuestion();
        appState.sessionActive=true;
        appState.sessionPaused=true;
        session.skipMentalQuestion();
        expect(appState.sessionScore).toEqual({correct:0,total:0});
        appState.sessionPaused=false;
        appState.unlimitedMode=true;
        session.skipMentalQuestion();
        expect(appState.sessionScore).toEqual({correct:0,total:1});
        expect(dom.displays.answerResults!.innerHTML).toContain("Skipped");
        expect(dom.inputs.userAnswer!.disabled).toBe(true);
        await vi.advanceTimersByTimeAsync(settings.autoCheckDelay);
        expect(generator.generateQuestion).toHaveBeenCalled();
    });
    it("ends the session when a skip reaches the question count",async()=>{
        questionState.hasQuestion=true;
        appState.sessionActive=true;
        appState.unlimitedMode=false;
        appState.maxQuestions=1;
        appState.sessionScore={correct:0,total:0};
        session.skipMentalQuestion();
        expect(appState.sessionActive).toBe(false);
    });
    it("pauses and resumes, re-arming a pending question",async()=>{
        vi.useFakeTimers();
        appState.sessionActive=false;
        session.pauseMentalSession();
        appState.sessionActive=true;
        questionState.hasQuestion=true;
        appState.unlimitedMode=true;
        appState.sessionScore={correct:0,total:0};
        await session.handleMentalAnswer("42");
        session.pauseMentalSession();
        expect(appState.sessionPaused).toBe(true);
        expect(dom.inputs.userAnswer!.disabled).toBe(true);
        expect(dom.buttons.pauseSessionBtn!.getAttribute("aria-label")).toBe("Resume");
        await vi.advanceTimersByTimeAsync(10000);
        expect(generator.generateQuestion).not.toHaveBeenCalled();
        session.pauseMentalSession();
        expect(appState.sessionPaused).toBe(false);
        expect(dom.buttons.pauseSessionBtn!.getAttribute("aria-label")).toBe("Pause");
        await vi.advanceTimersByTimeAsync(0);
        expect(generator.generateQuestion).toHaveBeenCalled();
    });
    it("disables the answer box on pause when there is no question",()=>{
        appState.sessionActive=true;
        questionState.hasQuestion=false;
        session.pauseMentalSession();
        expect(dom.inputs.userAnswer!.disabled).toBe(true);
    });
    it("ends a session, restores every control and removes the snapshot",async()=>{
        appState.sessionActive=true;
        appState.sessionScore={correct:2,total:3};
        appState.selectedTopic="add";
        dom.inputs.userAnswer!.value="typing";
        dom.displays.mentalProgressBar!.style.width="50%";
        await session.endMentalSession();
        expect(appState.sessionActive).toBe(false);
        expect(appState.sessionPaused).toBe(false);
        expect(dom.displays.mentalProgressBar!.style.width).toBe("0%");
        expect(dom.displays.statisticsPanel!.classList.contains("hidden")).toBe(true);
        expect(dom.inputs.userAnswer!.disabled).toBe(true);
        expect(dom.inputs.userAnswer!.getAttribute("aria-disabled")).toBe("true");
        expect(dom.inputs.unlimitedToggle!.disabled).toBe(false);
        expect(dom.buttons.checkAnswerButton!.disabled).toBe(true);
        expect(dom.displays.answerResults!.innerHTML).toContain("Session finished");
        expect(dom.buttons.copyAnswerBtn!.classList.contains("hidden")).toBe(true);
        expect(dom.displays.expectedFormatDiv!.textContent).toBe("");
        expect(topicsMock.setTopicFiltersDisabled).toHaveBeenCalledWith(false);
        expect(allNotifications()).toContain("2/3");
        expect(backend.saveScore).toHaveBeenCalled();
        expect(await storage.read("mentalSessionSnapshot")).toBeUndefined();
    });
    it("does nothing when ending a session that is not running",async()=>{
        appState.sessionActive=false;
        await session.endMentalSession();
        expect(dom.displays.answerResults!.innerHTML).not.toContain("Session finished");
    });
    it("saves a session snapshot only while a session is running",async()=>{
        appState.sessionActive=false;
        session.saveSessionSnapshot();
        await new Promise(resolve=>setTimeout(resolve,0));
        expect(await storage.read("mentalSessionSnapshot")).toBeUndefined();
        appState.sessionActive=true;
        appState.selectedTopic="add";
        appState.sessionScore={correct:1,total:2};
        session.saveSessionSnapshot();
        await vi.waitFor(async()=>expect(await storage.read("mentalSessionSnapshot")).toMatchObject({selectedTopic:"add",sessionScore:{correct:1,total:2}}));
    });
    it("restores a recent snapshot, including its unlimited layout and topic",async()=>{
        await storage.write("mentalSessionSnapshot",{
            sessionScore:{correct:3,total:4},timeLeft:20,maxQuestions:5,currentDifficulty:"hard",
            mentalShuffle:false,mentalScope:"simple",unlimitedMode:true,selectedTopic:"add",timestamp:Date.now()
        });
        await session.restoreSessionSnapshot();
        expect(appState.sessionActive).toBe(true);
        expect(appState.sessionPaused).toBe(false);
        expect(appState.unlimitedMode).toBe(true);
        expect(appState.selectedTopic).toBe("add");
        expect(appState.sessionScore).toEqual({correct:3,total:4});
        expect(dom.displays.mentalProgressBar!.classList.contains("hidden")).toBe(true);
        expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(true);
        expect(await storage.read("mentalSessionSnapshot")).toBeUndefined();
    });
    it("shows the progress and timer for a restored limited snapshot",async()=>{
        await storage.write("mentalSessionSnapshot",{
            sessionScore:{correct:1,total:2},timeLeft:20,maxQuestions:5,currentDifficulty:"easy",
            mentalShuffle:true,mentalScope:"simple",unlimitedMode:false,selectedTopic:"add",timestamp:Date.now()
        });
        await session.restoreSessionSnapshot();
        expect(dom.displays.mentalProgressBar!.classList.contains("hidden")).toBe(false);
        expect(dom.displays.timerDisplay!.classList.contains("hidden")).toBe(false);
        expect(appState.mentalShuffle).toBe(true);
        expect(appState.mentalScope).toBe("simple");
        expect(appState.currentDifficulty).toBe("easy");
    });
    it("drops a restored topic the scope does not allow",async()=>{
        await storage.write("mentalSessionSnapshot",{
            sessionScore:{correct:0,total:0},timeLeft:20,maxQuestions:5,currentDifficulty:"easy",
            mentalShuffle:false,mentalScope:"simple",unlimitedMode:false,selectedTopic:"removed_topic",timestamp:Date.now()
        });
        await session.restoreSessionSnapshot();
        expect(appState.selectedTopic).toBeNull();
    });
    it("ignores a snapshot with no timestamp and removes a stale one",async()=>{
        await storage.write("mentalSessionSnapshot",{sessionScore:{correct:0,total:0}});
        await session.restoreSessionSnapshot();
        expect(appState.sessionActive).toBe(false);
        await storage.write("mentalSessionSnapshot",{sessionScore:{correct:0,total:0},timestamp:Date.now()-60*60*1000-1});
        await session.restoreSessionSnapshot();
        expect(appState.sessionActive).toBe(false);
        expect(await storage.read("mentalSessionSnapshot")).toBeUndefined();
    });
    it("survives a storage read that rejects during restore",async()=>{
        vi.mocked(storage.read).mockRejectedValueOnce(new Error("no"));
        await expect(session.restoreSessionSnapshot()).resolves.toBeUndefined();
    });
    it("counts a timer tick down and saves the snapshot as it goes",async()=>{
        vi.useFakeTimers();
        appState.sessionActive=true;
        appState.sessionPaused=false;
        appState.unlimitedMode=false;
        appState.timeLeft=30;
        session.startTimer();
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.timeLeft).toBe(29);
        if(appState.sessionTimer) clearInterval(appState.sessionTimer);
        appState.sessionTimer=null;
        await vi.advanceTimersByTimeAsync(5000);
        expect(await storage.read("mentalSessionSnapshot")).toBeTruthy();
    });
    it("does not tick while paused or unlimited",async()=>{
        vi.useFakeTimers();
        appState.sessionActive=true;
        appState.sessionPaused=true;
        appState.unlimitedMode=false;
        appState.timeLeft=30;
        session.startTimer();
        await vi.advanceTimersByTimeAsync(2000);
        expect(appState.timeLeft).toBe(30);
        appState.sessionPaused=false;
        appState.unlimitedMode=true;
        if(appState.sessionTimer) clearInterval(appState.sessionTimer);
        appState.sessionTimer=null;
        session.startTimer();
        await vi.advanceTimersByTimeAsync(2000);
        expect(appState.timeLeft).toBe(30);
    });
    it("keeps the full time when the clock runs out mid-answer",async()=>{
        vi.useFakeTimers();
        appState.sessionActive=true;
        appState.sessionPaused=false;
        appState.unlimitedMode=false;
        appState.answering=true;
        appState.timeLeft=1;
        session.startTimer();
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.timeLeft).toBe(settings.timer);
        expect(appState.sessionScore).toEqual({correct:0,total:0});
    });
    it("scores a timeout, disables the box and schedules the next question",async()=>{
        vi.useFakeTimers();
        appState.sessionActive=true;
        appState.sessionPaused=false;
        appState.unlimitedMode=false;
        appState.maxQuestions=5;
        appState.timeLeft=1;
        questionState.hasQuestion=true;
        session.startTimer();
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.sessionScore).toEqual({correct:0,total:1});
        expect(questionState.hasQuestion).toBe(false);
        expect(notificationText()).toContain("Time is up!");
        expect(dom.inputs.userAnswer!.disabled).toBe(true);
        await vi.advanceTimersByTimeAsync(settings.autoCheckDelay);
        expect(generator.generateQuestion).toHaveBeenCalled();
    });
    it("ends the session when a timeout reaches the question count",async()=>{
        vi.useFakeTimers();
        appState.sessionActive=true;
        appState.sessionPaused=false;
        appState.unlimitedMode=false;
        appState.maxQuestions=1;
        appState.timeLeft=1;
        session.startTimer();
        await vi.advanceTimersByTimeAsync(1000);
        expect(appState.sessionActive).toBe(false);
    });
    it("saves a score for the selected topic and reports the failure spellings",async()=>{
        appState.selectedTopic=null;
        await session.promptSaveScore();
        expect(notificationText()).toContain("No topic selected");
        appState.selectedTopic="add";
        delete (window as any).__TAURI_INTERNALS__;
        delete (globalThis as any).__TAURI_INTERNALS__;
        await session.promptSaveScore();
        expect(notificationText()).toContain("only available in the desktop app");
        (window as any).__TAURI_INTERNALS__={};
        (globalThis as any).__TAURI_INTERNALS__={};
        appState.sessionScore={correct:3,total:4};
        await session.promptSaveScore();
        expect(backend.saveScore).toHaveBeenCalledWith(expect.objectContaining({topic:"add",score:3,total:4}));
        expect(notificationText()).toContain("Score saved");
        backend.saveScore.mockRejectedValueOnce("plain failure");
        await session.promptSaveScore();
        expect(notificationText()).toContain("plain failure");
        backend.saveScore.mockRejectedValueOnce({message:"object failure"});
        await session.promptSaveScore();
        expect(notificationText()).toContain("object failure");
        backend.saveScore.mockRejectedValueOnce({code:7});
        await session.promptSaveScore();
        expect(notificationText()).toContain("Failed to save score");
    });
    it("explains that the leaderboard is desktop-only in a browser",async()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (globalThis as any).__TAURI_INTERNALS__;
        await session.updateLeaderboard();
        expect(dom.displays.leaderboardContent!.innerHTML).toContain("only available in the desktop app");
    });
    it("renders the leaderboard and lets a score be deleted",async()=>{
        backend.loadScores.mockResolvedValue([
            {id:1,topic:"add",score:3,total:4,difficulty:"easy",date:"2026-01-01"},
            {id:2,topic:"subtract",score:2,total:4,difficulty:"hard",date:"2026-01-02"}
        ]);
        await session.updateLeaderboard();
        expect(dom.displays.leaderboardContent!.innerHTML).toContain("add (easy)");
        expect(dom.session.leaderboardCard!.classList.contains("hidden")).toBe(false);
        let button=dom.displays.leaderboardContent!.querySelector(".delete-score-btn") as HTMLElement;
        clickWith(button);
        await vi.waitFor(()=>expect(backend.deleteScore).toHaveBeenCalledWith(1));
        expect(notificationText()).toContain("Score deleted");
        let empty=dom.displays.leaderboardContent!.querySelector(".leaderboard-item") as HTMLElement;
        clickWith(empty);
        await new Promise(resolve=>setTimeout(resolve,0));
        expect(backend.deleteScore).toHaveBeenCalledTimes(1);
    });
    it("hides the leaderboard card when there are no scores",async()=>{
        backend.loadScores.mockResolvedValue([]);
        dom.session.leaderboardCard!.classList.remove("hidden");
        await session.updateLeaderboard();
        expect(dom.displays.leaderboardContent!.innerHTML).toContain("No scores yet");
        expect(dom.session.leaderboardCard!.classList.contains("hidden")).toBe(true);
    });
    it("reports a leaderboard load failure and does nothing without a content element",async()=>{
        backend.loadScores.mockRejectedValueOnce(new Error("offline"));
        await session.updateLeaderboard();
        expect(dom.displays.leaderboardContent!.innerHTML).toContain("Failed to load scores");
        dom.displays.leaderboardContent!.remove();
        dom.invalidate("leaderboard-content");
        await expect(session.updateLeaderboard()).resolves.toBeUndefined();
    });
    it("reports a failed score deletion without losing the list",async()=>{
        backend.loadScores.mockResolvedValue([{id:5,topic:"add",score:1,total:2,difficulty:"easy",date:"x"}]);
        backend.deleteScore.mockRejectedValueOnce(new Error("no"));
        await session.updateLeaderboard();
        let button=dom.displays.leaderboardContent!.querySelector(".delete-score-btn") as HTMLElement;
        clickWith(button);
        await vi.waitFor(()=>expect(notificationText()).toContain("Failed to delete score"));
    });
});
/**
 * Clicks an element and lets its delegated handler start.
 *
 * @param element - The element to click.
 */
function clickWith(element: HTMLElement): void{
    element.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true}));
}

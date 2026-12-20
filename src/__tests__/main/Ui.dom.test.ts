/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
vi.mock("../../main/Session.js",()=>({handleMcqChoice:vi.fn().mockResolvedValue(undefined)}));
vi.mock("../../main/Answer.js",()=>({checkAnswer:vi.fn().mockResolvedValue(undefined)}));
vi.mock("../../main/Mcq.js",()=>({generateChoicesForCurrentQuestion:vi.fn().mockResolvedValue(undefined)}));
import{loadAppDom}from"./domFixture";
import*as ui from"../../main/Ui.js";
import{dom}from"../../main/core/DomRegistry";
import{appState}from"../../main/core/StateStore";
import{questionState}from"../../main/core/QuestionState";
import{settings}from"../../main/Settings.js";
import * as answer from"../../main/Answer.js";
import * as session from"../../main/Session.js";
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
    vi.clearAllMocks();
    delete (window as any).katex;
});
afterEach(()=>{
    vi.useRealTimers();
    delete (window as any).katex;
});
describe("ui against the real shell",()=>{
    it("marks the pressed mode from the state and the daily button",()=>{
        appState.currentMode="single";
        ui.updateAriaPressed();
        expect(dom.buttons.modeSingleBtn!.getAttribute("aria-pressed")).toBe("true");
        expect(dom.buttons.modeMentalBtn!.getAttribute("aria-pressed")).toBe("false");
        dom.daily.modeDailyBtn!.classList.add("active");
        ui.updateAriaPressed();
        expect(dom.buttons.modeSingleBtn!.getAttribute("aria-pressed")).toBe("false");
        expect(dom.daily.modeDailyBtn!.getAttribute("aria-pressed")).toBe("true");
        appState.currentMode="mental";
        dom.daily.modeDailyBtn!.classList.remove("active");
        ui.updateAriaPressed();
        expect(dom.buttons.modeMentalBtn!.getAttribute("aria-pressed")).toBe("true");
    });
    it("writes and clamps the mental progress bar",()=>{
        appState.maxQuestions=5;
        appState.sessionScore={correct:2,total:2};
        ui.updateProgressBar();
        expect(dom.displays.mentalProgressBar!.getAttribute("aria-valuenow")).toBe("40");
        appState.sessionScore={correct:9,total:9};
        ui.updateProgressBar();
        expect(dom.displays.mentalProgressBar!.getAttribute("aria-valuenow")).toBe("100");
        appState.maxQuestions=0;
        ui.updateProgressBar();
        expect(dom.displays.mentalProgressBar!.getAttribute("aria-valuenow")).toBe("100");
    });
    it("formats the timer and the score",()=>{
        appState.timeLeft=65;
        ui.updateTimerDisplay();
        expect(dom.displays.timerDisplay!.innerHTML).toContain("01:05");
        appState.timeLeft=-5;
        ui.updateTimerDisplay();
        expect(dom.displays.timerDisplay!.innerHTML).toContain("00:00");
        appState.sessionScore={correct:3,total:4};
        ui.updateScoreDisplay();
        expect(dom.displays.scoreDisplay!.innerHTML).toContain("3 / 4");
    });
    it("disables topic pills, mode buttons, difficulty and reads the session button",()=>{
        let pill=document.createElement("button");
        pill.className="topic-pill";
        dom.displays.topicGrid!.appendChild(pill);
        dom.invalidate("topic-grid");
        ui.disableTopicSelection(true);
        expect(pill.disabled).toBe(true);
        expect(pill.getAttribute("aria-disabled")).toBe("true");
        ui.disableTopicSelection(false);
        expect(pill.disabled).toBe(false);
        ui.disableModeButtons(true);
        expect(dom.buttons.modeSingleBtn!.disabled).toBe(true);
        expect(dom.buttons.modeSingleBtn!.classList.contains("disabled")).toBe(true);
        appState.modeButtons.push(null as any);
        ui.disableModeButtons(true);
        appState.modeButtons.pop();
        ui.disableModeButtons(false);
        expect(dom.buttons.modeSingleBtn!.disabled).toBe(false);
        ui.disableDifficulty(true);
        expect(dom.inputs.difficultySelect!.disabled).toBe(true);
        expect(dom.inputs.difficultySelect!.getAttribute("aria-disabled")).toBe("true");
        ui.setSessionButton(true);
        expect(dom.buttons.startSessionBtn!.textContent).toBe("Stop Session");
        expect(dom.buttons.pauseSessionBtn!.classList.contains("hidden")).toBe(false);
        expect(dom.buttons.skipQuestionBtn!.classList.contains("hidden")).toBe(false);
        ui.setSessionButton(false);
        expect(dom.buttons.startSessionBtn!.textContent).toBe("Start Session");
        expect(dom.buttons.pauseSessionBtn!.classList.contains("hidden")).toBe(true);
        expect(dom.buttons.skipQuestionBtn!.classList.contains("hidden")).toBe(true);
        dom.buttons.pauseSessionBtn!.remove();
        dom.buttons.skipQuestionBtn!.remove();
        dom.invalidateAll();
        expect(()=>ui.setSessionButton(true)).not.toThrow();
        expect(()=>ui.setSessionButton(false)).not.toThrow();
    });
    it("does nothing to a session button that is absent",()=>{
        dom.buttons.startSessionBtn!.remove();
        dom.invalidateAll();
        expect(()=>ui.setSessionButton(true)).not.toThrow();
    });
    it("drives the answer and result surfaces from the UI state",()=>{
        ui.updateUIState();
        expect(dom.buttons.generateQuestionButton!.disabled).toBe(true);
        expect(dom.buttons.checkAnswerButton!.disabled).toBe(true);
        expect(dom.buttons.generateQuestionButton!.innerHTML).toContain("Generate Question");
        appState.selectedTopic="add";
        questionState.hasQuestion=true;
        appState.sessionActive=true;
        appState.sessionPaused=false;
        appState.mcqMode=false;
        settings.perfPreview=false;
        ui.updateUIState();
        expect(dom.buttons.generateQuestionButton!.disabled).toBe(false);
        expect(dom.buttons.generateQuestionButton!.innerHTML).toContain("New Question");
        expect(dom.buttons.checkAnswerButton!.disabled).toBe(false);
        expect(document.getElementById("mental-check-answer")!.hasAttribute("disabled")).toBe(false);
        expect(dom.displays.previewDiv!.classList.contains("hidden")).toBe(true);
        appState.sessionPaused=true;
        ui.updateUIState();
        expect(document.getElementById("mental-check-answer")!.hasAttribute("disabled")).toBe(true);
        appState.mcqMode=true;
        ui.updateUIState();
        expect(dom.buttons.checkAnswerButton!.disabled).toBe(true);
        expect(dom.inputs.userAnswer!.classList.contains("hidden")).toBe(true);
        expect(dom.displays.mathToolbar!.classList.contains("hidden")).toBe(true);
        expect(dom.displays.mcqChoicesContainer!.classList.contains("hidden")).toBe(false);
        expect(dom.displays.expectedFormatDiv!.classList.contains("hidden")).toBe(true);
        expect(dom.displays.previewDiv!.classList.contains("hidden")).toBe(true);
        appState.mcqMode=false;
        settings.perfPreview=true;
        ui.updateUIState();
        expect(dom.inputs.userAnswer!.classList.contains("hidden")).toBe(false);
        expect(dom.displays.mathToolbar!.classList.contains("hidden")).toBe(false);
        expect(dom.displays.mcqChoicesContainer!.classList.contains("hidden")).toBe(true);
        expect(dom.displays.expectedFormatDiv!.classList.contains("hidden")).toBe(false);
        expect(dom.displays.previewDiv!.classList.contains("hidden")).toBe(false);
    });
    it("does nothing to the UI state when the question area is absent",()=>{
        dom.buttons.generateQuestionButton!.disabled=false;
        dom.displays.questionArea!.remove();
        dom.invalidate("question-area");
        expect(()=>ui.updateUIState()).not.toThrow();
        expect(dom.buttons.generateQuestionButton!.disabled).toBe(false);
    });
    it("suppresses informational notifications when they are switched off, but not warnings",()=>{
        settings.notifications=false;
        ui.showNotification("hidden","info");
        expect(document.querySelector("#notification-stack .notification")).toBeNull();
        ui.showNotification("shown","warning");
        expect(notificationText()).toBe("shown");
    });
    it("removes a notification after its fade",()=>{
        vi.useFakeTimers();
        ui.showNotification("gone","info");
        expect(document.querySelectorAll(".notification").length).toBe(1);
        vi.advanceTimersByTime(3000);
        expect(document.querySelector(".notification")?.classList.contains("fade-out")).toBe(true);
        vi.advanceTimersByTime(300);
        expect(document.querySelector(".notification")).toBeNull();
    });
    it("renders the LaTeX preview and clears it when the box empties",()=>{
        (window as any).katex={render:(text: string,element: HTMLElement)=>{
            element.textContent="K:"+text;
        }};
        dom.inputs.userAnswer!.value=" x+1 ";
        ui.updatePreview();
        expect(dom.displays.previewDiv!.textContent).toBe("K:x+1");
        expect(dom.displays.previewDiv!.classList.contains("has-content")).toBe(true);
        dom.inputs.userAnswer!.value="";
        ui.updatePreview();
        expect(dom.displays.previewDiv!.innerHTML).toBe("");
        expect(dom.displays.previewDiv!.classList.contains("has-content")).toBe(false);
    });
    it("leaves the preview untouched when KaTeX is absent and shows the message when it throws",()=>{
        dom.inputs.userAnswer!.value="x";
        expect(()=>ui.updatePreview()).not.toThrow();
        expect(dom.displays.previewDiv!.innerHTML).toBe("");
        (window as any).katex={render:()=>{throw new Error("bad tex");}};
        ui.updatePreview();
        expect(dom.displays.previewDiv!.textContent).toBe("bad tex");
        expect(dom.displays.previewDiv!.classList.contains("has-content")).toBe(true);
        (window as any).katex={render:()=>{throw "plain failure";}};
        ui.updatePreview();
        expect(dom.displays.previewDiv!.textContent).toBe("plain failure");
    });
    it("debounces the preview, replacing an earlier pending render",()=>{
        vi.useFakeTimers();
        (window as any).katex={render:vi.fn()};
        dom.inputs.userAnswer!.value="x";
        ui.updatePreviewDebounced();
        ui.updatePreviewDebounced();
        vi.advanceTimersByTime(199);
        expect((window as any).katex.render).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect((window as any).katex.render).toHaveBeenCalledTimes(1);
    });
    it("inserts a symbol at the selection and places the cursor inside a template",()=>{
        let box=dom.inputs.userAnswer!;
        box.value="12";
        box.setSelectionRange(1,1);
        ui.insertSymbol("+");
        expect(box.value).toBe("1+2");
        expect(box.selectionStart).toBe(2);
        box.value="x";
        box.setSelectionRange(1,1);
        ui.insertSymbol("^{}");
        expect(box.value).toBe("x^{}");
        expect(box.selectionStart).toBe(3);
        box.value="x";
        box.setSelectionRange(1,1);
        ui.insertSymbol("\\sqrt[&]{}");
        expect(box.value).toBe("x\\sqrt[&]{}");
        expect(box.selectionStart).toBe(10);
        box.value="x";
        box.setSelectionRange(1,1);
        ui.insertSymbol("\\sqrt[&]");
        expect(box.value).toBe("x\\sqrt[&]");
        expect(box.selectionStart).toBe(8);
    });
    it("leaves insertSymbol alone without an answer box",()=>{
        dom.inputs.userAnswer!.remove();
        dom.invalidateAll();
        expect(()=>ui.insertSymbol("+")).not.toThrow();
    });
    it("copies the graded answer, reporting a missing clipboard and a failed write",async()=>{
        questionState.correctAnswer={correct:"1/2",alternate:"",display:""};
        Object.defineProperty(navigator,"clipboard",{value:undefined,configurable:true});
        ui.copyCorrectAnswer();
        expect(notificationText()).toContain("Clipboard not available");
        let success=vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator,"clipboard",{value:{writeText:success},configurable:true});
        ui.copyCorrectAnswer();
        await vi.waitFor(()=>expect(notificationText()).toContain("Answer copied"));
        let failure=vi.fn().mockRejectedValue(new Error("no"));
        Object.defineProperty(navigator,"clipboard",{value:{writeText:failure},configurable:true});
        ui.copyCorrectAnswer();
        await vi.waitFor(()=>expect(notificationText()).toContain("Failed to copy"));
        expect(success).toHaveBeenCalledTimes(1);
        expect(failure).toHaveBeenCalledTimes(1);
    });
    it("clears and refocuses the answer box",()=>{
        dom.inputs.userAnswer!.value="answer";
        dom.inputs.userAnswer!.disabled=false;
        ui.clearAnswer();
        expect(dom.inputs.userAnswer!.value).toBe("");
        expect(document.activeElement).toBe(dom.inputs.userAnswer);
        dom.inputs.userAnswer!.remove();
        dom.invalidateAll();
        expect(()=>ui.clearAnswer()).not.toThrow();
    });
    it("shows and hides the shortcuts modal",()=>{
        ui.showShortcutsModal();
        expect(dom.modals.shortcutsModal!.classList.contains("show")).toBe(true);
        expect(dom.modals.shortcutsModal!.classList.contains("hidden")).toBe(false);
        ui.hideShortcutsModal();
        expect(dom.modals.shortcutsModal!.classList.contains("hidden")).toBe(true);
        dom.modals.shortcutsModal!.remove();
        dom.invalidateAll();
        expect(()=>ui.showShortcutsModal()).not.toThrow();
        expect(()=>ui.hideShortcutsModal()).not.toThrow();
    });
    it("shows onboarding once and remembers that it was dismissed",()=>{
        ui.showOnboarding();
        expect(dom.modals.onboardingOverlay!.classList.contains("show")).toBe(true);
        ui.hideOnboarding();
        expect(settings.onboardingShown).toBe(true);
        expect(dom.modals.onboardingOverlay!.classList.contains("hidden")).toBe(true);
        ui.hideOnboarding();
        ui.showOnboarding();
        expect(dom.modals.onboardingOverlay!.classList.contains("show")).toBe(false);
        dom.modals.onboardingOverlay!.remove();
        dom.invalidateAll();
        settings.onboardingShown=false;
        expect(()=>ui.showOnboarding()).not.toThrow();
        expect(()=>ui.hideOnboarding()).not.toThrow();
    });
    it("reports accuracy and average time",()=>{
        appState.sessionScore={correct:3,total:4};
        appState.answeredQuestionsCount=0;
        ui.updateStatistics();
        expect(dom.displays.accuracyStat!.textContent).toBe("Accuracy: 75.0%");
        expect(dom.displays.avgTimeStat!.textContent).toBe("Avg: 0.0s");
        appState.answeredQuestionsCount=2;
        appState.totalTimeSpent=8000;
        ui.updateStatistics();
        expect(dom.displays.avgTimeStat!.textContent).toBe("Avg: 4.0s");
        appState.sessionScore={correct:0,total:0};
        ui.updateStatistics();
        expect(dom.displays.accuracyStat!.textContent).toBe("Accuracy: 0.0%");
        dom.displays.accuracyStat!.remove();
        expect(()=>ui.updateStatistics()).not.toThrow();
    });
    it("toggles MCQ mode and regenerates the options when a question is ready",()=>{
        dom.inputs.mcqToggle!.checked=true;
        questionState.hasQuestion=true;
        questionState.correctAnswer={correct:"4",alternate:"",display:"4"};
        settings.perfPreview=false;
        ui.toggleMcqMode();
        expect(appState.mcqMode).toBe(true);
        expect(dom.inputs.userAnswer!.classList.contains("hidden")).toBe(true);
        expect(dom.displays.mcqChoicesContainer!.classList.contains("hidden")).toBe(false);
        expect(mcq.generateChoicesForCurrentQuestion).toHaveBeenCalled();
        dom.inputs.mcqToggle!.checked=false;
        ui.toggleMcqMode();
        expect(appState.mcqMode).toBe(false);
        expect(dom.inputs.userAnswer!.classList.contains("hidden")).toBe(false);
        expect(dom.displays.previewDiv!.classList.contains("hidden")).toBe(true);
        settings.perfPreview=true;
        dom.inputs.mcqToggle!.checked=false;
        ui.toggleMcqMode();
        expect(dom.displays.previewDiv!.classList.contains("hidden")).toBe(false);
    });
    it("does not touch the layout when the current mode is not a practice mode",()=>{
        appState.currentMode="daily" as any;
        appState.mcqMode=false;
        dom.inputs.mcqToggle!.checked=true;
        ui.toggleMcqMode();
        expect(appState.mcqMode).toBe(true);
        expect(dom.inputs.userAnswer!.classList.contains("hidden")).toBe(false);
        appState.currentMode="single";
    });
    it("renders plain, LaTeX and failing KaTeX choices",()=>{
        (window as any).katex={renderToString:vi.fn((text: string)=>text==="bad"?"":"<span class=\"k\">"+text+"</span>")};
        (window as any).katex.renderToString=vi.fn((text: string)=>{
            if(text==="bad") throw new Error("no");
            return "<span class=\"k\">"+text+"</span>";
        });
        questionState.correctAnswer={correct:"a",alternate:"",display:"a"};
        ui.renderMcqChoices(["a","\\frac{1}{2}","bad","plain"]);
        let buttons=Array.from(dom.displays.mcqChoicesContainer!.querySelectorAll("button"));
        expect(buttons).toHaveLength(4);
        expect(buttons[0].textContent).toBe("a");
        expect(buttons[1].innerHTML).toContain("<span");
        expect(buttons[2].textContent).toBe("bad");
        expect(buttons[3].textContent).toBe("plain");
    });
    it("grades a single-mode choice, marks the key and the choice, and ignores a second click",async()=>{
        questionState.correctAnswer={correct:"right",alternate:"",display:"right"};
        ui.renderMcqChoices(["right","wrong"]);
        let buttons=Array.from(dom.displays.mcqChoicesContainer!.querySelectorAll("button"));
        buttons[1].click();
        await vi.waitFor(()=>expect(answer.checkAnswer).toHaveBeenCalledWith("wrong"));
        expect(buttons[0].classList.contains("correct")).toBe(true);
        expect(buttons[1].classList.contains("incorrect")).toBe(true);
        expect(buttons.every(b=>b.disabled)).toBe(true);
        expect(document.activeElement?.id).toBe("question-heading");
        buttons[0].click();
        await new Promise(resolve=>setTimeout(resolve,0));
        expect(answer.checkAnswer).toHaveBeenCalledTimes(1);
    });
    it("grades a mental choice only during a running unpaused session",async()=>{
        appState.currentMode="mental";
        appState.sessionActive=false;
        questionState.correctAnswer={correct:"right",alternate:"",display:"right"};
        ui.renderMcqChoices(["right"]);
        let button=dom.displays.mcqChoicesContainer!.querySelector("button")!;
        button.click();
        await new Promise(resolve=>setTimeout(resolve,0));
        expect(session.handleMcqChoice).not.toHaveBeenCalled();
        appState.sessionActive=true;
        appState.sessionPaused=true;
        button.click();
        await new Promise(resolve=>setTimeout(resolve,0));
        expect(session.handleMcqChoice).not.toHaveBeenCalled();
        appState.sessionPaused=false;
        button.click();
        await vi.waitFor(()=>expect(session.handleMcqChoice).toHaveBeenCalledWith("right"));
        expect(button.classList.contains("correct")).toBe(true);
    });
    it("restores the option set when grading fails",async()=>{
        vi.mocked(answer.checkAnswer).mockRejectedValueOnce(new Error("boom"));
        questionState.correctAnswer={correct:"right",alternate:"",display:"right"};
        ui.renderMcqChoices(["right","wrong"]);
        let buttons=Array.from(dom.displays.mcqChoicesContainer!.querySelectorAll("button"));
        buttons[0].click();
        await vi.waitFor(()=>expect(dom.displays.mcqChoicesContainer!.hasAttribute("data-graded")).toBe(false));
        expect(buttons[0].disabled).toBe(false);
        expect(buttons[0].classList.contains("selected")).toBe(false);
        expect(buttons[1].disabled).toBe(false);
    });
    it("does nothing when there is no choice container",()=>{
        dom.displays.mcqChoicesContainer!.remove();
        dom.invalidateAll();
        expect(()=>ui.renderMcqChoices(["a"])).not.toThrow();
    });
    it("leaves absent read-out containers and answer surfaces untouched",()=>{
        for(let id of ["timer-display","score-display","mental-progress-bar","accuracy-stat","avg-time-stat","preview","answer-box"]){
            document.getElementById(id)!.remove();
        }
        dom.invalidateAll();
        expect(()=>ui.updateTimerDisplay()).not.toThrow();
        expect(()=>ui.updateScoreDisplay()).not.toThrow();
        expect(()=>ui.updateProgressBar()).not.toThrow();
        expect(()=>ui.updateStatistics()).not.toThrow();
        expect(()=>ui.updatePreview()).not.toThrow();
        expect(()=>ui.insertSymbol("+")).not.toThrow();
        expect(()=>ui.clearAnswer()).not.toThrow();
    });
    it("leaves the average time alone when only its own read-out is absent",()=>{
        dom.displays.avgTimeStat!.remove();
        dom.invalidateAll();
        expect(()=>ui.updateStatistics()).not.toThrow();
        expect(dom.displays.accuracyStat!.textContent).toBe("Accuracy: 0%");
    });
    it("writes state and pressed markers without the optional controls",()=>{
        for(let id of ["scope-select","mental-scope-select","shuffle-toggle","mental-shuffle-toggle","autocontinue-toggle","difficulty-select","mcq-toggle","unlimited-toggle","mode-single","mode-mental","mode-daily"]){
            document.getElementById(id)!.remove();
        }
        dom.invalidateAll();
        expect(()=>ui.syncSettingsToState()).not.toThrow();
        expect(()=>ui.updateAriaPressed()).not.toThrow();
        expect(()=>ui.disableDifficulty(true)).not.toThrow();
    });
    it("returns from updateUIState when each required surface is absent",()=>{
        for(let id of ["genQ","check-answer","question-area"]){
            document.getElementById(id)!.remove();
            dom.invalidateAll();
            expect(()=>ui.updateUIState()).not.toThrow();
            loadAppDom();
            dom.invalidateAll();
        }
    });
    it("toggles the MCQ surfaces when their elements are absent",()=>{
        for(let id of ["answer-box","math-toolbar","mcq-choices-container","expected-format","preview"]){
            document.getElementById(id)!.remove();
        }
        dom.invalidateAll();
        dom.inputs.mcqToggle!.checked=true;
        expect(()=>ui.toggleMcqMode()).not.toThrow();
        dom.inputs.mcqToggle!.checked=false;
        expect(()=>ui.toggleMcqMode()).not.toThrow();
        dom.inputs.mcqToggle!.remove();
        dom.invalidateAll();
        expect(()=>ui.toggleMcqMode()).not.toThrow();
        expect(appState.mcqMode).toBe(false);
        appState.selectedTopic="add";
        questionState.hasQuestion=true;
        dom.invalidateAll();
        expect(()=>ui.updateUIState()).not.toThrow();
        appState.mcqMode=true;
        expect(()=>ui.updateUIState()).not.toThrow();
    });
    it("does not copy a missing graded answer",()=>{
        questionState.correctAnswer=null as any;
        expect(()=>ui.copyCorrectAnswer()).not.toThrow();
    });
    it("ignores a second choice once a verdict is in",async()=>{
        questionState.correctAnswer={correct:"right",alternate:"",display:"right"};
        ui.renderMcqChoices(["right","wrong"]);
        let buttons=Array.from(dom.displays.mcqChoicesContainer!.querySelectorAll("button"));
        buttons[0].click();
        await vi.waitFor(()=>expect(answer.checkAnswer).toHaveBeenCalledTimes(1));
        for(let button of buttons){
            button.disabled=false;
            button.removeAttribute("aria-disabled");
        }
        buttons[0].click();
        await new Promise(resolve=>setTimeout(resolve,0));
        expect(answer.checkAnswer).toHaveBeenCalledTimes(1);
    });
    it("falls back to the choice text when KaTeX throws on a LaTeX option",()=>{
        (window as any).katex={renderToString:vi.fn(()=>{throw new Error("no tex");})};
        questionState.correctAnswer={correct:"a",alternate:"",display:"a"};
        let warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
        ui.renderMcqChoices(["\\bad","a"]);
        let buttons=Array.from(dom.displays.mcqChoicesContainer!.querySelectorAll("button"));
        expect(buttons[0].textContent).toBe("\\bad");
        expect(warn).toHaveBeenCalled();
        warn.mockRestore();
    });
    it("reports a failure to regenerate the options",async()=>{
        vi.mocked(mcq.generateChoicesForCurrentQuestion).mockRejectedValueOnce(new Error("no choices"));
        questionState.hasQuestion=true;
        questionState.correctAnswer={correct:"4",alternate:"",display:"4"};
        dom.inputs.mcqToggle!.checked=true;
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        ui.toggleMcqMode();
        await vi.waitFor(()=>expect(error).toHaveBeenCalled());
        error.mockRestore();
    });
    it("reports a grading rejection that happens after the verdict",async()=>{
        questionState.correctAnswer=null as any;
        ui.renderMcqChoices(["right"]);
        let button=dom.displays.mcqChoicesContainer!.querySelector("button")!;
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        button.click();
        await vi.waitFor(()=>expect(error).toHaveBeenCalled());
        error.mockRestore();
    });
    it("still grades when there is no heading to move focus to",async()=>{
        document.getElementById("question-heading")!.remove();
        dom.invalidateAll();
        questionState.correctAnswer={correct:"right",alternate:"",display:"right"};
        ui.renderMcqChoices(["right"]);
        let button=dom.displays.mcqChoicesContainer!.querySelector("button")!;
        button.click();
        await vi.waitFor(()=>expect(answer.checkAnswer).toHaveBeenCalledWith("right"));
        expect(button.classList.contains("correct")).toBe(true);
    });
    it("skips removal when a notification was already detached",()=>{
        vi.useFakeTimers();
        ui.showNotification("detached","warning");
        let notification=document.querySelector(".notification")!;
        notification.remove();
        vi.advanceTimersByTime(3300);
        expect(document.querySelector(".notification")).toBeNull();
    });
    it("takes the MCQ verdict from the answer card's class",async()=>{
        questionState.correctAnswer={correct:"right",alternate:"",display:"right"};
        dom.displays.answerResults!.className="results-display correct";
        ui.renderMcqChoices(["wrong","right"]);
        let first=Array.from(dom.displays.mcqChoicesContainer!.querySelectorAll("button"));
        first[0].click();
        await vi.waitFor(()=>expect(first[0].classList.contains("correct")).toBe(true));
        expect(first[0].classList.contains("incorrect")).toBe(false);
        dom.displays.answerResults!.className="results-display incorrect";
        ui.renderMcqChoices(["right","wrong"]);
        let second=Array.from(dom.displays.mcqChoicesContainer!.querySelectorAll("button"));
        second[0].click();
        await vi.waitFor(()=>expect(second[0].classList.contains("incorrect")).toBe(true));
        expect(second[0].classList.contains("correct")).toBe(false);
    });
});
function notificationText(): string{
    let nodes=document.querySelectorAll("#notification-stack .notification");
    return nodes.length?nodes[nodes.length-1].textContent||"":"";
}

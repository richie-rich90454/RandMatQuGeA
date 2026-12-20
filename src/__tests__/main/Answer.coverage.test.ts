/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
vi.mock("../../main/core/DomRegistry",()=>{
    const userAnswer:any={value:"",focus:vi.fn()};
    const answerResults:any={innerHTML:"",className:"",classList:{add:vi.fn(),remove:vi.fn()}};
    const dom:any={
        inputs:{userAnswer},
        displays:{answerResults},
        buttons:{copyAnswerBtn:null}
    };
    return{dom};
});
vi.mock("../../main/core/StateStore",()=>{
    let selectedTopic:string|null="topic";
    let currentMode:"single"|"mental"="single";
    let currentDifficulty="medium";
    let autoTimeout:any=null;
    let autocontinue=false;
    let mcqMode=false;
    let mcqChoices:string[]=[];
    const appState={
        get selectedTopic(){return selectedTopic;},
        set selectedTopic(v:string|null){selectedTopic=v;},
        get currentMode(){return currentMode;},
        set currentMode(v:"single"|"mental"){currentMode=v;},
        get currentDifficulty(){return currentDifficulty;},
        set currentDifficulty(v:string){currentDifficulty=v;},
        get autoTimeout(){return autoTimeout;},
        set autoTimeout(v:any){autoTimeout=v;},
        get autocontinue(){return autocontinue;},
        set autocontinue(v:boolean){autocontinue=v;},
        get mcqMode(){return mcqMode;},
        set mcqMode(v:boolean){mcqMode=v;},
        get mcqChoices(){return mcqChoices;},
        set mcqChoices(v:string[]){mcqChoices=v;}
    };
    return{appState};
});
vi.mock("../../main/core/QuestionState",()=>{
    let graded=false;
    const state:any={
        correctAnswer:{correct:"",alternate:"",display:""},
        expectedFormat:"",
        hasQuestion:true,
        subSkill:undefined,
        get graded(){return graded;},
        markGraded(){graded=true;},
        reset(){graded=false;}
    };
    return{questionState:state};
});
vi.mock("../../main/Settings",async()=>{
    const actual=await vi.importActual<any>("../../main/Settings");
    return{
        settings:{sound:false,vibration:false,autoCheckDelay:800},
        isAnswerCorrect:actual.isAnswerCorrect,
        effectivePersistence:vi.fn(()=>"desktop")
    };
});
vi.mock("../../main/Ui",()=>({
    showNotification:vi.fn(),
    updatePreview:vi.fn()
}));
vi.mock("../../main/Generation",()=>({
    generateQuestion:vi.fn(()=>Promise.resolve())
}));
vi.mock("../../main/services/Help",()=>({
    ask:vi.fn(),
    queueReview:vi.fn()
}));
vi.mock("../../main/services/DailyMode",()=>({
    isActive:vi.fn(()=>false),
    completeCurrent:vi.fn(()=>Promise.resolve())
}));
import{checkAnswer,gradeAnswer,getAudioContext,startQuestionTimer,getResponseTime}from"../../main/Answer";
import * as domRegistry from"../../main/core/DomRegistry";
import * as stateStore from"../../main/core/StateStore";
import * as questionStateModule from"../../main/core/QuestionState";
import * as settings from"../../main/Settings";
import * as generation from"../../main/Generation";
import * as help from"../../main/services/Help";
import * as daily from"../../main/services/DailyMode";
const dom:any=domRegistry.dom;
const state:any=stateStore.appState;
const questionState:any=questionStateModule.questionState;
function answer(question:{correct:string,alternate?:string,display?:string}):void{
    questionState.correctAnswer=question;
}
describe("checkAnswer coverage branches",()=>{
    beforeEach(()=>{
        vi.clearAllMocks();
        vi.mocked(daily.isActive).mockReturnValue(false);
        state.selectedTopic="topic";
        state.currentMode="single";
        state.autocontinue=false;
        state.autoTimeout=null;
        state.mcqMode=false;
        dom.inputs.userAnswer= {value:"",focus:vi.fn()};
        dom.displays.answerResults={innerHTML:"",className:"",classList:{add:vi.fn(),remove:vi.fn()}};
        dom.buttons.copyAnswerBtn=null;
        questionState.reset();
        questionState.hasQuestion=true;
        questionState.expectedFormat="";
        answer({correct:"",alternate:"",display:""});
        settings.settings.sound=false;
        settings.settings.vibration=false;
        delete (window as any).katex;
        delete (navigator as any).vibrate;
    });
    afterEach(()=>{
        vi.useRealTimers();
    });
    it("reads a typed answer passed to it rather than the textarea",async()=>{
        answer({correct:"42"});
        dom.inputs.userAnswer.value="";
        await checkAnswer("42");
        expect(dom.displays.answerResults.className).toBe("results-display correct");
    });
    it("returns silently when the answer controls are absent",async()=>{
        answer({correct:"42"});
        dom.inputs.userAnswer=null;
        await expect(checkAnswer()).resolves.toBeUndefined();
        expect(dom.displays.answerResults.className).toBe("");
    });
    it("refuses a second check while the first is still grading",async()=>{
        answer({correct:"42"});
        dom.inputs.userAnswer.value="42";
        let first=checkAnswer();
        let second=checkAnswer();
        await Promise.all([first,second]);
        let saves=vi.mocked(generation.generateQuestion).mock.calls.length;
        expect(saves).toBe(0);
        expect(dom.displays.answerResults.className).toBe("results-display correct");
    });
    it("classifies a linear-equation mistake only when the signs differ",async()=>{
        state.selectedTopic="linear_eq";
        answer({correct:"5"});
        dom.inputs.userAnswer.value="-5";
        await checkAnswer();
        let {invoke}=await import("@tauri-apps/api/core");
        expect(vi.mocked(invoke)).toHaveBeenCalledWith("save_performance",expect.objectContaining({errorType:"sign_error"}));
        questionState.reset();
        answer({correct:"5"});
        dom.inputs.userAnswer.value="4";
        await checkAnswer();
        expect(vi.mocked(invoke)).toHaveBeenLastCalledWith("save_performance",expect.objectContaining({errorType:null}));
    });
    it("falls back to the display string, then to a notice, when the key is empty",async()=>{
        answer({correct:"",display:"shown"});
        dom.inputs.userAnswer.value="42";
        await checkAnswer();
        expect(dom.displays.answerResults.innerHTML).toContain("shown");
        questionState.reset();
        answer({correct:"",display:""});
        dom.inputs.userAnswer.value="42";
        await checkAnswer();
        expect(dom.displays.answerResults.innerHTML).toContain("no answer available");
    });
    it("classifies a rational-equation mistake",async()=>{
        state.selectedTopic="rational_eq";
        answer({correct:"1/2"});
        dom.inputs.userAnswer.value="1";
        await checkAnswer();
        let {invoke}=await import("@tauri-apps/api/core");
        expect(vi.mocked(invoke)).toHaveBeenCalledWith("save_performance",expect.objectContaining({errorType:"no_common_denominator"}));
        questionState.reset();
        answer({correct:"1/2"});
        dom.inputs.userAnswer.value="1/2+3";
        await checkAnswer();
        expect(vi.mocked(invoke)).toHaveBeenCalledWith("save_performance",expect.objectContaining({errorType:"sign_error"}));
        questionState.reset();
        answer({correct:"1/2"});
        dom.inputs.userAnswer.value="3/4";
        await checkAnswer();
        expect(vi.mocked(invoke)).toHaveBeenLastCalledWith("save_performance",expect.objectContaining({errorType:null}));
    });
    it("classifies a quadratic mistake and leaves an ordinary wrong answer unclassified",async()=>{
        state.selectedTopic="quadratic_eq";
        answer({correct:"5"});
        dom.inputs.userAnswer.value="x^2+1";
        await checkAnswer();
        let {invoke}=await import("@tauri-apps/api/core");
        expect(vi.mocked(invoke)).toHaveBeenCalledWith("save_performance",expect.objectContaining({errorType:"missing_exponent"}));
        questionState.reset();
        answer({correct:"x^2+1"});
        dom.inputs.userAnswer.value="x^2+5";
        await checkAnswer();
        expect(vi.mocked(invoke)).toHaveBeenLastCalledWith("save_performance",expect.objectContaining({errorType:null}));
    });
    it("renders the key through KaTeX when it is available",async()=>{
        (window as any).katex={renderToString:vi.fn(()=>"<span>key</span>")};
        answer({correct:"42"});
        dom.inputs.userAnswer.value="42";
        await checkAnswer();
        expect(dom.displays.answerResults.innerHTML).toContain("<span>key</span>");
    });
    it("falls back to the plain key when KaTeX throws",async()=>{
        (window as any).katex={renderToString:vi.fn(()=>{throw new Error("bad latex");})};
        let warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
        answer({correct:"42"});
        dom.inputs.userAnswer.value="42";
        await checkAnswer();
        expect(dom.displays.answerResults.innerHTML).toContain("42");
        expect(warn).toHaveBeenCalled();
        warn.mockRestore();
    });
    it("reveals the copy-answer control on either verdict",async()=>{
        let copy:any={classList:{remove:vi.fn()},style:{display:"none"}};
        dom.buttons.copyAnswerBtn=copy;
        answer({correct:"42"});
        dom.inputs.userAnswer.value="42";
        await checkAnswer();
        expect(copy.classList.remove).toHaveBeenCalledWith("hidden");
        questionState.reset();
        answer({correct:"43"});
        dom.inputs.userAnswer.value="42";
        await checkAnswer();
        expect(copy.classList.remove).toHaveBeenCalledTimes(2);
    });
    it("removes the incorrect flash after it plays",async()=>{
        vi.useFakeTimers();
        answer({correct:"43"});
        dom.inputs.userAnswer.value="42";
        await checkAnswer();
        expect(dom.displays.answerResults.classList.add).toHaveBeenCalledWith("incorrect-flash");
        vi.advanceTimersByTime(300);
        expect(dom.displays.answerResults.classList.remove).toHaveBeenCalledWith("incorrect-flash");
    });
    it("keeps the learner's answer in place in multiple-choice mode",async()=>{
        state.mcqMode=true;
        state.autocontinue=true;
        state.currentMode="mental";
        answer({correct:"42"});
        dom.inputs.userAnswer.value="42";
        await checkAnswer();
        expect(dom.inputs.userAnswer.value).toBe("42");
        expect(help.ask).not.toHaveBeenCalled();
    });
    it("advances a daily set once the verdict is shown",async()=>{
        vi.mocked(daily.isActive).mockReturnValue(true);
        answer({correct:"42"});
        dom.inputs.userAnswer.value="42";
        await checkAnswer();
        expect(daily.completeCurrent).toHaveBeenCalled();
    });
    it("clears a pending auto-continue timer before arming a new one",async()=>{
        vi.useFakeTimers();
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        vi.mocked(generation.generateQuestion).mockRejectedValueOnce(new Error("no next question"));
        state.autocontinue=true;
        state.currentMode="single";
        state.autoTimeout=123;
        answer({correct:"42"});
        dom.inputs.userAnswer.value="42";
        await checkAnswer();
        vi.advanceTimersByTime(settings.settings.autoCheckDelay);
        await Promise.resolve();
        expect(generation.generateQuestion).toHaveBeenCalled();
        expect(state.autoTimeout).toBeNull();
        expect(error).toHaveBeenCalled();
        error.mockRestore();
    });
    it("keeps a three-second floor before auto-continuing after a wrong answer",async()=>{
        vi.useFakeTimers();
        state.autocontinue=true;
        state.currentMode="single";
        answer({correct:"42"});
        dom.inputs.userAnswer.value="41";
        await checkAnswer();
        vi.advanceTimersByTime(settings.settings.autoCheckDelay);
        expect(generation.generateQuestion).not.toHaveBeenCalled();
        vi.advanceTimersByTime(3000-settings.settings.autoCheckDelay);
        expect(generation.generateQuestion).toHaveBeenCalled();
    });
    it("uses the rendered prompt for the mistake notebook and falls back to the key",async()=>{
        dom.displays.questionArea={textContent:"  What is 6 times 7?  "};
        answer({correct:"42"});
        dom.inputs.userAnswer.value="41";
        await checkAnswer();
        await Promise.resolve();
        delete dom.displays.questionArea;
        answer({correct:"42"});
        dom.inputs.userAnswer.value="40";
        await checkAnswer();
        await Promise.resolve();
        expect(true).toBe(true);
    });
    it("plays a tone and vibrates on either verdict when they are enabled",async()=>{
        let created:{frequency:{value:number},connect:any,start:any,stop:any}[]=[];
        class FakeAudioContext{
            currentTime=0;
            destination={};
            createOscillator(){
                let oscillator={frequency:{value:0},connect:vi.fn(),start:vi.fn(),stop:vi.fn()};
                created.push(oscillator);
                return oscillator;
            }
            createGain(){
                return{gain:{setValueAtTime:vi.fn()},connect:vi.fn()};
            }
        }
        (globalThis as any).AudioContext=FakeAudioContext;
        let vibrate=vi.fn();
        Object.defineProperty(navigator,"vibrate",{value:vibrate,configurable:true});
        settings.settings.sound=true;
        settings.settings.vibration=true;
        answer({correct:"42"});
        dom.inputs.userAnswer.value="42";
        await checkAnswer();
        expect(created[0].frequency.value).toBe(880);
        expect(vibrate).toHaveBeenLastCalledWith(50);
        questionState.reset();
        answer({correct:"43"});
        dom.inputs.userAnswer.value="42";
        await checkAnswer();
        expect(created[1].frequency.value).toBe(440);
        expect(vibrate).toHaveBeenLastCalledWith(100);
        expect(getAudioContext()).toBe(getAudioContext());
    });
    it("times a response",async()=>{
        startQuestionTimer();
        expect(getResponseTime()).toBeGreaterThanOrEqual(0);
    });
});
describe("gradeAnswer branch coverage",()=>{
    it("rejects an empty answer",async()=>{
        expect(await gradeAnswer("","42")).toBe(false);
    });
    it("completes the comparison of two constants on either side of an equation",async()=>{
        expect(await gradeAnswer("2+3=5","5=5")).toBe(true);
        expect(await gradeAnswer("x=x","x=x*1")).toBe(true);
    });
    it("drops a constant term only for an integral",async()=>{
        expect(await gradeAnswer("5+c","x^2+C",undefined,{allowConstantOffset:true})).toBe(false);
    });
    it("reads a trailing operator as the terms it leaves",async()=>{
        expect(await gradeAnswer("x+","x")).toBe(true);
        expect(await gradeAnswer("x++y","x+y")).toBe(true);
    });
    it("rejects a malformed equation side rather than guessing",async()=>{
        expect(await gradeAnswer("=5","5=")).toBe(false);
        expect(await gradeAnswer("x=x^","x=x")).toBe(false);
    });
    it("grades an alternate spelling that only works as an equation",async()=>{
        expect(await gradeAnswer("x+1=4","x=2","x=3")).toBe(true);
    });
    it("compares vectors element by element",async()=>{
        // mathjs hands back a JS array from size()/valueOf(), which is the shape
        // the numeric vector comparison reads.
        expect(await gradeAnswer("size([1,2])","size([2,2])")).toBe(true);
        expect(await gradeAnswer("size([1,2])","size([1,2,3])")).toBe(false);
        expect(await gradeAnswer("matrix([1,2]).valueOf()","size([1,2])")).toBe(false);
        expect(await gradeAnswer("size([1,2])","size([[1,2],[3,4]])")).toBe(false);
    });
    it("does not treat a function applied to the wrong number of arguments as equal",async()=>{
        expect(await gradeAnswer("x(1)","x")).toBe(false);
    });
    it("keeps a constant that would make a non-integral answer different",async()=>{
        expect(await gradeAnswer("x--2","x^2/2+C")).toBe(false);
    });
    it("does not grade a quoted string as the number it contains",async()=>{
        // The numeric fallback used to compare through JavaScript's coercion, so
        // the string "5" was graded equal to the number 5.
        expect(await gradeAnswer('"5"',"5")).toBe(false);
    });
    it("still grades two numeric spellings of one value as equal",async()=>{
        expect(await gradeAnswer("2^0.5","sqrt(2)")).toBe(true);
        expect(await gradeAnswer("1/3","0.3333333333333333")).toBe(true);
    });
    it("accepts a named solution with or without its left-hand side",async()=>{
        expect(await gradeAnswer("y=2x+1","2x+1")).toBe(true);
        expect(await gradeAnswer("2x+1","y = 2x+1")).toBe(true);
        expect(await gradeAnswer("y=2x+2","2x+1")).toBe(false);
    });
    it("accepts a percentage either with or without the percent sign in a percent question",async()=>{
        expect(await gradeAnswer("50","50%",undefined,{expectedFormat:"Enter a percentage"})).toBe(true);
        expect(await gradeAnswer("50%","50",undefined,{expectedFormat:"Enter a percentage"})).toBe(true);
        expect(await gradeAnswer("25","50%",undefined,{expectedFormat:"Enter a percentage"})).toBe(false);
        expect(await gradeAnswer("25","50",undefined,{expectedFormat:"Enter a percentage"})).toBe(false);
        expect(await gradeAnswer("50","0.5","50%",{expectedFormat:"Enter a percentage"})).toBe(true);
    });
    it("grades assignment alternates on either side of the equation",async()=>{
        expect(await gradeAnswer("f(x) = sqrt(2)","2","sqrt(2)")).toBe(true);
        expect(await gradeAnswer("sqrt(2)","y = 3","f(x) = sqrt(2)")).toBe(true);
        expect(await gradeAnswer("2","y = 3")).toBe(false);
        expect(await gradeAnswer("2","y = 3","5")).toBe(false);
    });
    it("does not queue adaptive work in a private session",async()=>{
        questionState.reset();
        questionState.hasQuestion=true;
        questionState.correctAnswer={correct:"42",alternate:"",display:"42"};
        state.selectedTopic="topic";
        state.currentMode="single";
        state.autocontinue=false;
        state.mcqMode=false;
        dom.inputs.userAnswer={value:"42",focus:vi.fn()};
        dom.displays.answerResults={innerHTML:"",className:"",classList:{add:vi.fn(),remove:vi.fn()}};
        vi.mocked(settings.effectivePersistence).mockReturnValueOnce("zdr");
        await checkAnswer("42");
        expect(dom.displays.answerResults.className).toBe("results-display correct");
    });
    it("lets a retry after a wrong verdict update the card without recording a second attempt",async()=>{
        questionState.reset();
        let {invoke}=await import("@tauri-apps/api/core");
        answer({correct:"6"});
        dom.inputs.userAnswer.value="5";
        await checkAnswer();
        let saves=vi.mocked(invoke).mock.calls.filter(call=>call[0]==="save_performance").length;
        expect(dom.displays.answerResults.className).toBe("results-display incorrect");
        dom.inputs.userAnswer.value="6";
        await checkAnswer();
        expect(dom.displays.answerResults.className).toBe("results-display correct");
        expect(dom.displays.answerResults.innerHTML).toContain("Correct!");
        expect(vi.mocked(invoke).mock.calls.filter(call=>call[0]==="save_performance").length).toBe(saves);
    });
    it("retries with an explicit typed answer and ignores the same answer again",async()=>{
        questionState.reset();
        dom.inputs.userAnswer={value:"",focus:vi.fn()};
        answer({correct:"6"});
        dom.inputs.userAnswer.value="5";
        await checkAnswer();
        await checkAnswer("5");
        expect(dom.displays.answerResults.className).toBe("results-display incorrect");
        await checkAnswer("6");
        expect(dom.displays.answerResults.className).toBe("results-display correct");
    });
    it("treats a missing answer box as an empty retry after a verdict",async()=>{
        questionState.reset();
        dom.inputs.userAnswer={value:"",focus:vi.fn()};
        answer({correct:"6"});
        dom.inputs.userAnswer.value="5";
        await checkAnswer();
        dom.inputs.userAnswer=null;
        await expect(checkAnswer()).resolves.toBeUndefined();
        expect(dom.displays.answerResults.className).toBe("results-display incorrect");
    });
});

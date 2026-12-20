/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const backend=vi.hoisted(()=>({getNextQuestionRecommendation:vi.fn()}));
const generator=vi.hoisted(()=>({generateQuestion:vi.fn()}));
const mcq=vi.hoisted(()=>({generateChoicesForCurrentQuestion:vi.fn().mockResolvedValue(undefined)}));
const saveSettings=vi.hoisted(()=>vi.fn());
const settingsState=vi.hoisted(()=>({adaptive:false,difficulty:"medium"}));
const persistence=vi.hoisted(()=>({value:"desktop"}));
const domState=vi.hoisted(()=>({
    displays:{
        answerResults:{innerHTML:"",className:"",classList:{add:vi.fn(),remove:vi.fn()}},
        questionArea:{innerHTML:""},
        expectedFormatDiv:{textContent:""},
        topicPills:[] as Array<{dataset:{topicId:string},classList:{toggle:unknown}}>,
        mcqChoicesContainer:null as HTMLElement|null
    },
    inputs:{
        userAnswer:{value:"",disabled:false,focus:vi.fn(),removeAttribute:vi.fn()},
        difficultySelect:{value:"medium"} as {value:string}|undefined
    },
    buttons:{
        checkAnswerButton:{disabled:false,setAttribute:vi.fn()},
        copyAnswerBtn:{classList:{add:vi.fn()}} as {classList:{add:unknown}}|undefined
    },
    help:{
        showHintBtn:{disabled:false,textContent:""} as {disabled:boolean,textContent:string}|null,
        showSolutionBtn:null as HTMLElement|null,
        hintPanel:null as HTMLElement|null,
        confidenceRow:null as HTMLElement|null,
        confidenceButtons:[] as HTMLElement[]
    }
}));
const stateVars=vi.hoisted(()=>({
    selectedTopic:null as string|null,
    currentMode:"single" as "single"|"mental",
    currentDifficulty:"medium",
    shuffle:false,
    autoTimeout:null as ReturnType<typeof setTimeout>|null,
    generateDebounceTimeout:null as ReturnType<typeof setTimeout>|null,
    mcqMode:false,
    weakTopicQueue:[] as string[],
    customTopics:[] as string[],
    isGenerating:false,
    userPickedDifficulty:false
}));
vi.mock("../../main/core/DomRegistry",()=>({dom:domState}));
vi.mock("../../main/core/StateStore",()=>({
    appState:{
        get selectedTopic(){return stateVars.selectedTopic;},
        set selectedTopic(v:string|null){stateVars.selectedTopic=v;},
        get currentMode(){return stateVars.currentMode;},
        set currentMode(v:"single"|"mental"){stateVars.currentMode=v;},
        get currentDifficulty(){return stateVars.currentDifficulty;},
        set currentDifficulty(v:string){stateVars.currentDifficulty=v;},
        get shuffle(){return stateVars.shuffle;},
        set shuffle(v:boolean){stateVars.shuffle=v;},
        get autoTimeout(){return stateVars.autoTimeout;},
        set autoTimeout(v:ReturnType<typeof setTimeout>|null){stateVars.autoTimeout=v;},
        get generateDebounceTimeout(){return stateVars.generateDebounceTimeout;},
        set generateDebounceTimeout(v:ReturnType<typeof setTimeout>|null){stateVars.generateDebounceTimeout=v;},
        get mcqMode(){return stateVars.mcqMode;},
        set mcqMode(v:boolean){stateVars.mcqMode=v;},
        get weakTopicQueue(){return stateVars.weakTopicQueue;},
        set weakTopicQueue(v:string[]){stateVars.weakTopicQueue=v;},
        get customTopics(){return stateVars.customTopics;},
        set customTopics(v:string[]){stateVars.customTopics=v;},
        get isGenerating(){return stateVars.isGenerating;},
        set isGenerating(v:boolean){stateVars.isGenerating=v;},
        get userPickedDifficulty(){return stateVars.userPickedDifficulty;},
        set userPickedDifficulty(v:boolean){stateVars.userPickedDifficulty=v;}
    }
}));
vi.mock("../../main/core/QuestionState",()=>({
    questionState:{
        get correctAnswer(){return(window as any).correctAnswer;},
        set correctAnswer(v:any){(window as any).correctAnswer=v;},
        get expectedFormat(){return(window as any).expectedFormat;},
        set expectedFormat(v:any){(window as any).expectedFormat=v;},
        get hasQuestion(){return(window as any).hasQuestion;},
        set hasQuestion(v:any){(window as any).hasQuestion=v;}
    }
}));
const renderer=vi.hoisted(()=>({render:vi.fn(),typeset:vi.fn()}));
vi.mock("../../main/core/QuestionRenderer",()=>({renderer}));
const ui=vi.hoisted(()=>({showNotification:vi.fn(),updatePreview:vi.fn(),updateUIState:vi.fn()}));
vi.mock("../../main/Ui.js",()=>({
    showNotification:ui.showNotification,
    updatePreview:ui.updatePreview,
    updateUIState:ui.updateUIState
}));
const topics=vi.hoisted(()=>({
    pickRandomTopic:vi.fn((()=>"add") as ()=>string|null),
    selectTopic:vi.fn()
}));
vi.mock("../../main/Topics.js",()=>({
    pickRandomTopic:topics.pickRandomTopic,
    selectTopic:topics.selectTopic
}));
vi.mock("../../main/QuestionGenerator.js",()=>({generateQuestion:generator.generateQuestion}));
vi.mock("../../main/Mcq.js",()=>({generateChoicesForCurrentQuestion:mcq.generateChoicesForCurrentQuestion}));
vi.mock("../../main/Settings.js",()=>({
    get settings(){return settingsState;},
    effectivePersistence:()=>persistence.value,
    saveSettings:saveSettings
}));
vi.mock("../../main/services/Backend.js",()=>({
    getNextQuestionRecommendation:backend.getNextQuestionRecommendation
}));
const startQuestionTimer=vi.hoisted(()=>vi.fn());
vi.mock("../../main/Answer.js",()=>({startQuestionTimer}));
import{debounceGenerate,generateQuestion}from"../../main/Generation.js";
import{showNotification}from"../../main/Ui.js";
import{generateQuestion as callGenerator}from"../../main/QuestionGenerator.js";
import{generateChoicesForCurrentQuestion}from"../../main/Mcq.js";
beforeEach(()=>{
    stateVars.selectedTopic=null;
    stateVars.currentMode="single";
    stateVars.currentDifficulty="medium";
    stateVars.shuffle=false;
    stateVars.autoTimeout=null;
    stateVars.generateDebounceTimeout=null;
    stateVars.mcqMode=false;
    stateVars.weakTopicQueue=[];
    stateVars.customTopics=[];
    stateVars.isGenerating=false;
    stateVars.userPickedDifficulty=false;
    settingsState.adaptive=false;
    settingsState.difficulty="medium";
    persistence.value="desktop";
    domState.displays.answerResults={innerHTML:"",className:"",classList:{add:vi.fn(),remove:vi.fn()}};
    domState.displays.questionArea={innerHTML:""};
    domState.displays.expectedFormatDiv={textContent:""};
    domState.displays.topicPills=[];
    let choices=document.createElement("div");
    domState.displays.mcqChoicesContainer=choices;
    domState.inputs.userAnswer={value:"",disabled:false,focus:vi.fn(),removeAttribute:vi.fn()};
    domState.inputs.difficultySelect={value:"medium"};
    domState.buttons.checkAnswerButton={disabled:false,setAttribute:vi.fn()};
    domState.buttons.copyAnswerBtn={classList:{add:vi.fn()}};
    (window as any).hasQuestion=false;
    (window as any).correctAnswer={correct:"42",alternate:"42",display:"42"};
    (window as any).expectedFormat="";
    vi.clearAllMocks();
    backend.getNextQuestionRecommendation.mockResolvedValue({difficulty:"medium",weak_topic:null});
    topics.pickRandomTopic.mockReturnValue("add");
    topics.selectTopic.mockImplementation((id: string)=>{stateVars.selectedTopic=id;});
    mcq.generateChoicesForCurrentQuestion.mockResolvedValue(undefined);
    generator.generateQuestion.mockReset();
    generator.generateQuestion.mockImplementation(async()=>{
        (window as any).correctAnswer={correct:"42",alternate:"42",display:"42"};
        (window as any).expectedFormat="";
        return{latex:"42",correct:"42"};
    });
});
afterEach(()=>{
    vi.useRealTimers();
    if(stateVars.autoTimeout) clearTimeout(stateVars.autoTimeout);
    if(stateVars.generateDebounceTimeout) clearTimeout(stateVars.generateDebounceTimeout);
});
describe("debounceGenerate",()=>{
    it("generates once the delay has passed and forgets its handle",async()=>{
        vi.useFakeTimers();
        stateVars.selectedTopic="add";
        debounceGenerate();
        expect(stateVars.generateDebounceTimeout).not.toBeNull();
        await vi.advanceTimersByTimeAsync(150);
        expect(callGenerator).toHaveBeenCalledWith("add","medium");
        expect(stateVars.generateDebounceTimeout).toBeNull();
    });
    it("logs a generation that fails from the debounce",async()=>{
        vi.useFakeTimers();
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        stateVars.selectedTopic=null;
        stateVars.weakTopicQueue=["add"];
        topics.selectTopic.mockImplementationOnce(()=>{throw new Error("topics");});
        debounceGenerate();
        await vi.advanceTimersByTimeAsync(150);
        expect(error).toHaveBeenCalledWith("generateQuestion failed:",expect.any(Error));
        expect(stateVars.generateDebounceTimeout).toBeNull();
    });
});
describe("generateQuestion topic sources",()=>{
    it("returns while another generation is running",async()=>{
        stateVars.selectedTopic="add";
        stateVars.isGenerating=true;
        await generateQuestion("add");
        expect(callGenerator).not.toHaveBeenCalled();
        expect(stateVars.isGenerating).toBe(true);
    });
    it("takes the next topic off the weak-topic queue",async()=>{
        stateVars.selectedTopic=null;
        stateVars.weakTopicQueue=["add"];
        await generateQuestion();
        expect(topics.selectTopic).toHaveBeenCalledWith("add");
        expect(callGenerator).toHaveBeenCalledWith("add","medium");
        expect(stateVars.weakTopicQueue).toEqual([]);
    });
    it("treats an empty explicit topic as no topic at all",async()=>{
        stateVars.selectedTopic="add";
        await generateQuestion("");
        expect(callGenerator).toHaveBeenCalledWith("add","medium");
    });
    it("selects a different explicit topic and leaves the same one alone",async()=>{
        stateVars.selectedTopic="subtract";
        await generateQuestion("add");
        expect(topics.selectTopic).toHaveBeenCalledWith("add");
        expect(callGenerator).toHaveBeenCalledWith("add","medium");
        vi.clearAllMocks();
        stateVars.selectedTopic="add";
        await generateQuestion("add");
        expect(topics.selectTopic).not.toHaveBeenCalled();
        expect(callGenerator).toHaveBeenCalledWith("add","medium");
    });
    it("explains a shuffle with nothing to pick",async()=>{
        stateVars.selectedTopic="add";
        stateVars.shuffle=true;
        stateVars.currentMode="single";
        topics.pickRandomTopic.mockReturnValue(null);
        await generateQuestion();
        expect(showNotification).toHaveBeenCalledWith("No topics available in current scope","warning");
        expect(callGenerator).not.toHaveBeenCalled();
    });
    it("marks the shuffled topic's pill without searching the document",async()=>{
        let chosen={dataset:{topicId:"add"},classList:{toggle:vi.fn()}};
        stateVars.shuffle=true;
        domState.displays.topicPills=[chosen];
        await generateQuestion();
        expect(chosen.classList.toggle).toHaveBeenCalledWith("active",true);
    });
});
describe("generateQuestion guards",()=>{
    it("returns when the question surfaces are gone",async()=>{
        stateVars.selectedTopic="add";
        (domState.displays as any).answerResults=null;
        await generateQuestion();
        expect(callGenerator).not.toHaveBeenCalled();
    });
    it("clears a pending auto-check first",async()=>{
        vi.useFakeTimers();
        stateVars.selectedTopic="add";
        stateVars.autoTimeout=setTimeout(()=>{},10000);
        await generateQuestion();
        expect(stateVars.autoTimeout).toBeNull();
    });
    it("hides the copy button when there is one, and copes without it",async()=>{
        stateVars.selectedTopic="add";
        await generateQuestion();
        expect(domState.buttons.copyAnswerBtn!.classList.add).toHaveBeenCalledWith("hidden");
        domState.buttons.copyAnswerBtn=undefined;
        await generateQuestion();
        expect(callGenerator).toHaveBeenCalledTimes(2);
    });
    it("writes the expected format only when the shell has the label and the format exists",async()=>{
        stateVars.selectedTopic="add";
        generator.generateQuestion.mockImplementationOnce(async()=>{
            (window as any).correctAnswer={correct:"42",alternate:"42",display:"42"};
            (window as any).expectedFormat="decimal";
        });
        await generateQuestion();
        expect(domState.displays.expectedFormatDiv.textContent).toBe("Expected format: decimal");
        generator.generateQuestion.mockImplementationOnce(async()=>{
            (window as any).correctAnswer={correct:"42",alternate:"42",display:"42"};
            (window as any).expectedFormat="";
        });
        await generateQuestion();
        expect(domState.displays.expectedFormatDiv.textContent).toBe("");
        (domState.displays as any).expectedFormatDiv=null;
        await generateQuestion();
        expect(ui.updateUIState).toHaveBeenCalled();
    });
});
describe("generateQuestion seeded generation",()=>{
    it("passes a supplied source to the generator and tolerates no dto",async()=>{
        stateVars.selectedTopic="add";
        let rng=()=>0.5;
        generator.generateQuestion.mockImplementationOnce(async()=>{
            (window as any).correctAnswer={correct:"42",alternate:"42",display:"42"};
            return undefined;
        });
        await generateQuestion("add",rng);
        expect(callGenerator).toHaveBeenCalledWith("add","medium",rng);
        expect((window as any).hasQuestion).toBe(true);
    });
    it("keeps the dto when the generator returns one",async()=>{
        stateVars.selectedTopic="add";
        let rng=()=>0.5;
        let dto={latex:"1+1",correct:"2"};
        generator.generateQuestion.mockResolvedValueOnce(dto as any);
        await generateQuestion("add",rng);
        expect(callGenerator).toHaveBeenCalledWith("add","medium",rng);
    });
    it("focuses the first choice in mcq mode",async()=>{
        stateVars.selectedTopic="add";
        stateVars.mcqMode=true;
        let button=document.createElement("button");
        let focus=vi.spyOn(button,"focus");
        domState.displays.mcqChoicesContainer!.appendChild(button);
        await generateQuestion("add");
        expect(generateChoicesForCurrentQuestion).toHaveBeenCalled();
        expect(focus).toHaveBeenCalled();
    });
});
describe("adaptive recommendation",()=>{
    beforeEach(()=>{
        settingsState.adaptive=true;
    });
    it("moves the difficulty to the one the recommendation names",async()=>{
        stateVars.selectedTopic="add";
        stateVars.currentDifficulty="medium";
        domState.inputs.difficultySelect={value:"medium"};
        backend.getNextQuestionRecommendation.mockResolvedValue({difficulty:"hard",weak_topic:null});
        await generateQuestion();
        expect(stateVars.currentDifficulty).toBe("hard");
        expect(domState.inputs.difficultySelect.value).toBe("hard");
        expect(settingsState.difficulty).toBe("hard");
        expect(saveSettings).toHaveBeenCalled();
        expect(showNotification).toHaveBeenCalledWith("Difficulty adjusted to hard based on your performance","info");
    });
    it("adjusts without a difficulty control on the page",async()=>{
        stateVars.selectedTopic="add";
        domState.inputs.difficultySelect=undefined;
        backend.getNextQuestionRecommendation.mockResolvedValue({difficulty:"easy",weak_topic:null});
        await generateQuestion();
        expect(stateVars.currentDifficulty).toBe("easy");
        expect(callGenerator).toHaveBeenCalledWith("add","easy");
    });
    it("leaves the difficulty when the recommendation names the current one",async()=>{
        stateVars.selectedTopic="add";
        backend.getNextQuestionRecommendation.mockResolvedValue({difficulty:"medium",weak_topic:null});
        await generateQuestion();
        expect(showNotification).not.toHaveBeenCalled();
        expect(saveSettings).not.toHaveBeenCalled();
    });
    it("ignores a recommendation with no difficulty and clears the manual pick",async()=>{
        stateVars.selectedTopic="add";
        stateVars.userPickedDifficulty=true;
        backend.getNextQuestionRecommendation.mockResolvedValue({difficulty:"",weak_topic:null});
        await generateQuestion();
        expect(stateVars.currentDifficulty).toBe("medium");
        expect(stateVars.userPickedDifficulty).toBe(false);
    });
    it("does not consult the scheduler in a private session",async()=>{
        stateVars.selectedTopic="add";
        persistence.value="zdr";
        await generateQuestion();
        expect(backend.getNextQuestionRecommendation).not.toHaveBeenCalled();
        expect(callGenerator).toHaveBeenCalled();
    });
    it("does not consult the scheduler when the preference is off",async()=>{
        settingsState.adaptive=false;
        stateVars.selectedTopic="add";
        await generateQuestion();
        expect(backend.getNextQuestionRecommendation).not.toHaveBeenCalled();
    });
});

describe("custom practice sets",()=>{
    it("draws from the active custom topic set and syncs the pill",async()=>{
        stateVars.selectedTopic=null;
        stateVars.shuffle=false;
        stateVars.customTopics=["mult","divid"];
        let toggle=vi.fn();
        domState.displays.topicPills=[{dataset:{topicId:"mult"},classList:{toggle}}];
        await generateQuestion();
        expect(["mult","divid"]).toContain(stateVars.selectedTopic);
        expect(toggle).toHaveBeenCalledWith("active",stateVars.selectedTopic==="mult");
    });
    it("reports an empty custom topic instead of selecting nothing",async()=>{
        stateVars.selectedTopic=null;
        stateVars.customTopics=[""];
        await generateQuestion();
        expect(stateVars.selectedTopic).toBeNull();
    });
});

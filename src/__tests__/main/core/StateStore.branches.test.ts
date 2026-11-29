/** @vitest-environment jsdom */
import{describe,it,expect,beforeEach}from"vitest";
import{AppState}from"../../../main/core/StateStore.js";
describe("the timer and setting accessors",()=>{
    let state:AppState;
    beforeEach(()=>{
        state=new AppState();
    });
    it("stores the session timer and the mental next-question timeout",()=>{
        state.sessionTimer=7 as unknown as ReturnType<typeof setInterval>;
        expect(state.sessionTimer).toBe(7);
        state.sessionTimer=null;
        expect(state.sessionTimer).toBeNull();
        state.mentalNextQuestionTimeout=9 as unknown as ReturnType<typeof setTimeout>;
        expect(state.mentalNextQuestionTimeout).toBe(9);
        state.mentalNextQuestionTimeout=null;
        expect(state.mentalNextQuestionTimeout).toBeNull();
    });
    it("stores every pending timeout",()=>{
        state.autoTimeout=1 as unknown as ReturnType<typeof setTimeout>;
        state.generateDebounceTimeout=2 as unknown as ReturnType<typeof setTimeout>;
        state.previewTimeout=3 as unknown as ReturnType<typeof setTimeout>;
        expect(state.autoTimeout).toBe(1);
        expect(state.generateDebounceTimeout).toBe(2);
        expect(state.previewTimeout).toBe(3);
        state.autoTimeout=null;
        state.generateDebounceTimeout=null;
        state.previewTimeout=null;
        expect(state.autoTimeout).toBeNull();
        expect(state.generateDebounceTimeout).toBeNull();
        expect(state.previewTimeout).toBeNull();
    });
    it("stores the study settings and the view category",()=>{
        state.mentalScope="advanced";
        state.topicCategory="Algebra";
        state.mentalShuffle=true;
        state.currentQuestionStartTime=123;
        state.userPickedDifficulty=true;
        state.autocontinue=true;
        state.scope="calculus";
        state.shuffle=true;
        expect(state.mentalScope).toBe("advanced");
        expect(state.topicCategory).toBe("Algebra");
        expect(state.mentalShuffle).toBe(true);
        expect(state.currentQuestionStartTime).toBe(123);
        expect(state.userPickedDifficulty).toBe(true);
        expect(state.autocontinue).toBe(true);
        expect(state.scope).toBe("calculus");
        expect(state.shuffle).toBe(true);
        state.currentQuestionStartTime=null;
        expect(state.currentQuestionStartTime).toBeNull();
    });
    it("accepts a mode-button list",()=>{
        let buttons=[null,null] as (HTMLButtonElement|null)[];
        state.modeButtons=buttons;
        expect(state.modeButtons).toBe(buttons);
    });
});
describe("the derived predicates",()=>{
    let state:AppState;
    beforeEach(()=>{
        state=new AppState();
    });
    it("treats null and empty as no selection, and a name as a selection",()=>{
        expect(state.hasSelectedTopic).toBe(false);
        state.selectedTopic="";
        expect(state.hasSelectedTopic).toBe(false);
        state.selectedTopic="linear_eq";
        expect(state.hasSelectedTopic).toBe(true);
    });
    it("reports the mode both as a union and as booleans",()=>{
        expect(state.isSingleMode).toBe(true);
        expect(state.isMentalMode).toBe(false);
        state.currentMode="mental";
        expect(state.isMentalMode).toBe(true);
        expect(state.isSingleMode).toBe(false);
    });
    it("reports activity and pause separately",()=>{
        expect(state.isSessionActive).toBe(false);
        expect(state.isPaused).toBe(false);
        state.sessionActive=true;
        state.sessionPaused=true;
        expect(state.isSessionActive).toBe(true);
        expect(state.isPaused).toBe(true);
    });
    it("reports unlimited mode and weak topics",()=>{
        expect(state.isUnlimitedMode).toBe(false);
        expect(state.hasWeakTopics).toBe(false);
        state.unlimitedMode=true;
        state.addWeakTopic("linear_eq");
        expect(state.unlimitedMode).toBe(true);
        expect(state.isUnlimitedMode).toBe(true);
        expect(state.hasWeakTopics).toBe(true);
    });
});
describe("the score views",()=>{
    let state:AppState;
    beforeEach(()=>{
        state=new AppState();
    });
    it("reports zero for an empty session rather than dividing by zero",()=>{
        expect(state.sessionScoreRatio).toBe(0);
        expect(state.getScorePercentage()).toBe(0);
        expect(state.scoreDisplayText).toBe("0/0");
    });
    it("reports the ratio, a rounded percentage and the display text",()=>{
        state.sessionScore={correct:2,total:3};
        expect(state.sessionScoreRatio).toBeCloseTo(2/3);
        expect(state.getScorePercentage()).toBe(67);
        expect(state.scoreDisplayText).toBe("2/3");
    });
    it("counts answers and correct answers",()=>{
        state.incrementAnsweredCount();
        state.incrementAnsweredCount();
        state.incrementSessionScore(true);
        state.incrementSessionScore(false);
        expect(state.answeredQuestionsCount).toBe(2);
        expect(state.sessionScore).toEqual({correct:1,total:2});
    });
});
describe("the weak-topic queue",()=>{
    it("queues a topic once and dequeues it in order",()=>{
        let state=new AppState();
        state.addWeakTopic("a");
        state.addWeakTopic("b");
        state.addWeakTopic("a");
        expect(state.getWeakTopicCount()).toBe(2);
        expect(state.dequeueWeakTopic()).toBe("a");
        expect(state.dequeueWeakTopic()).toBe("b");
        expect(state.dequeueWeakTopic()).toBeUndefined();
    });
});
describe("the display strings",()=>{
    let state:AppState;
    beforeEach(()=>{
        state=new AppState();
    });
    it("names the mode",()=>{
        expect(state.getModeDisplayText()).toBe("Single Practice");
        state.currentMode="mental";
        expect(state.getModeDisplayText()).toBe("Mental Math");
    });
    it("formats elapsed time with padded seconds",()=>{
        expect(state.getTimeDisplayText()).toBe("0:00");
        state.totalTimeSpent=65;
        expect(state.getTimeDisplayText()).toBe("1:05");
        state.totalTimeSpent=600;
        expect(state.getTimeDisplayText()).toBe("10:00");
    });
});
describe("reset",()=>{
    it("clears every field the reset owns",()=>{
        let state=new AppState();
        state.selectedTopic="a";
        state.currentMode="mental";
        state.sessionActive=true;
        state.sessionPaused=true;
        state.sessionScore={correct:3,total:4};
        state.timeLeft=10;
        state.maxQuestions=8;
        state.currentDifficulty="hard";
        state.mentalScope="advanced";
        state.mentalShuffle=true;
        state.totalTimeSpent=99;
        state.answeredQuestionsCount=7;
        state.currentQuestionStartTime=123;
        state.mcqMode=true;
        state.mcqChoices=["a"];
        state.userPickedDifficulty=true;
        state.answering=true;
        state.isGenerating=true;
        state.weakTopicQueue=["a"];
        state.reset();
        expect(state.selectedTopic).toBeNull();
        expect(state.currentMode).toBe("single");
        expect(state.sessionActive).toBe(false);
        expect(state.sessionPaused).toBe(false);
        expect(state.sessionScore).toEqual({correct:0,total:0});
        expect(state.timeLeft).toBe(30);
        expect(state.maxQuestions).toBe(5);
        expect(state.currentDifficulty).toBe("medium");
        expect(state.mentalScope).toBe("simple");
        expect(state.mentalShuffle).toBe(false);
        expect(state.totalTimeSpent).toBe(0);
        expect(state.answeredQuestionsCount).toBe(0);
        expect(state.currentQuestionStartTime).toBeNull();
        expect(state.mcqMode).toBe(false);
        expect(state.mcqChoices).toEqual([]);
        expect(state.userPickedDifficulty).toBe(false);
        expect(state.answering).toBe(false);
        expect(state.isGenerating).toBe(false);
        expect(state.weakTopicQueue).toEqual([]);
        expect(state.hasWeakTopics).toBe(false);
        expect(state.getTimeDisplayText()).toBe("0:00");
    });
});

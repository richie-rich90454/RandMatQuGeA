/** @vitest-environment jsdom */
import{describe,it,expect,beforeEach}from"vitest";
import{QuestionState}from"../../../main/core/QuestionState.js";
beforeEach(()=>{
    delete (window as unknown as Record<string,unknown>).correctAnswer;
});
describe("the sub-skill and confidence",()=>{
    it("stores and clears the procedure the question practiced",()=>{
        let state=new QuestionState();
        expect(state.subSkill).toBeUndefined();
        state.subSkill="two_step";
        expect(state.subSkill).toBe("two_step");
        state.subSkill=undefined;
        expect(state.subSkill).toBeUndefined();
    });
    it("stores and clears the reported confidence",()=>{
        let state=new QuestionState();
        expect(state.confidence).toBeUndefined();
        state.confidence="high";
        expect(state.confidence).toBe("high");
        state.confidence=undefined;
        expect(state.confidence).toBeUndefined();
    });
});
describe("the graded verdict belongs to one question",()=>{
    it("is ungraded until marked, and ungraded again once the answer changes",()=>{
        let state=new QuestionState();
        state.correctAnswer={correct:"4",alternate:"",display:""};
        expect(state.graded).toBe(false);
        state.markGraded();
        expect(state.graded).toBe(true);
        state.correctAnswer={correct:"5",alternate:"",display:""};
        expect(state.graded).toBe(false);
    });
    it("does not inherit a verdict from a key that no longer matches",()=>{
        let state=new QuestionState();
        state.correctAnswer={correct:"4",alternate:"",display:""};
        state.markGraded();
        state.correctAnswer={correct:"4",alternate:"",display:""};
        expect(state.graded).toBe(false);
    });
});
describe("the answer views",()=>{
    it("reports whether an answer, its display form and its alternatives exist",()=>{
        let state=new QuestionState();
        expect(state.hasCorrectAnswer).toBe(false);
        expect(state.correctAnswerText).toBe("");
        state.correctAnswer={correct:"0.5",alternate:"1/2",display:"one half"};
        expect(state.hasCorrectAnswer).toBe(true);
        expect(state.correctAnswerText).toBe("0.5");
        expect(state.displayText).toBe("one half");
        expect(state.alternateText).toBe("1/2");
    });
    it("falls back to the key when the display form is absent, and to empty for no alternative",()=>{
        let state=new QuestionState();
        state.correctAnswer={correct:"7",display:""};
        expect(state.displayText).toBe("7");
        expect(state.alternateText).toBe("");
    });
    it("reports the choices and their count only when there are any",()=>{
        let state=new QuestionState();
        expect(state.hasChoices).toBe(false);
        expect(state.choiceCount).toBe(0);
        expect(state.choices).toEqual([]);
        state.correctAnswer={correct:"4",choices:[]};
        expect(state.hasChoices).toBe(false);
        state.correctAnswer={correct:"4",choices:["1","2","3","4"]};
        expect(state.hasChoices).toBe(true);
        expect(state.choiceCount).toBe(4);
        expect(state.choices).toEqual(["1","2","3","4"]);
    });
});
describe("the compatibility getters",()=>{
    it("report the format and whether a question is on screen",()=>{
        let state=new QuestionState();
        state.expectedFormat="Enter a number";
        state.hasQuestion=true;
        expect(state.getExpectedFormat()).toBe("Enter a number");
        expect(state.getHasQuestion()).toBe(true);
    });
});
describe("reset",()=>{
    it("clears the sub-skill, confidence and verdict as well as the answer",()=>{
        let state=new QuestionState();
        state.correctAnswer={correct:"4",choices:["4","5"]};
        state.expectedFormat="Enter a number";
        state.hasQuestion=true;
        state.subSkill="two_step";
        state.confidence="low";
        state.markGraded();
        state.reset();
        expect(state.subSkill).toBeUndefined();
        expect(state.confidence).toBeUndefined();
        expect(state.graded).toBe(false);
        expect(state.choices).toEqual([]);
        expect(state.expectedFormat).toBe("");
        expect(state.hasQuestion).toBe(false);
        expect(window.correctAnswer).toEqual({correct:"",alternate:"",display:""});
        expect(window.expectedFormat).toBe("");
        expect(window.hasQuestion).toBe(false);
    });
});

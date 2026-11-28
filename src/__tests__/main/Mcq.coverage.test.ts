/** @vitest-environment jsdom */
import{describe,it,expect,vi,afterEach}from"vitest";
vi.mock("../../main/core/StateStore",()=>{
    let mcqMode=false;
    const appState={
        get mcqMode(){return mcqMode;},
        set mcqMode(v:boolean){mcqMode=v;},
        mcqChoices:[] as string[]
    };
    return{appState};
});
vi.mock("../../main/core/QuestionState",()=>({
    questionState:{
        get correctAnswer(){return(window as any).correctAnswer;}
    }
}));
vi.mock("../../main/Settings.js",()=>({
    settings:{mcqChoicesCount:4}
}));
vi.mock("../../main/Ui.js",()=>({
    renderMcqChoices:vi.fn()
}));
import{buildChoiceSet,generateDistractors,generateChoicesForCurrentQuestion}from"../../main/Mcq.js";
import{latexToPlain,isFiniteNumberText,sameNumericValue}from"../../main/AnswerFormat";
import * as stateStore from"../../main/core/StateStore";
const state:any=stateStore.appState;
function sameValue(a:string,b:string):boolean{
    let plainA=latexToPlain(a).replace(/\s+/g,"");
    let plainB=latexToPlain(b).replace(/\s+/g,"");
    if(isFiniteNumberText(plainA)&&isFiniteNumberText(plainB)) return sameNumericValue(plainA,plainB);
    return plainA.toLowerCase()===plainB.toLowerCase();
}
function expectKeyOnce(options:string[],correct:string):void{
    expect(options).toContain(correct);
    expect(options.filter(o=>sameValue(o,correct))).toHaveLength(1);
}
const UNUSABLE=/NaN|Infinity|null|\?\?/;
describe("unusable supplied options",()=>{
    it("drops every form a learner could never be offered",()=>{
        const supplied:any[]=[5,"","   ","NaN","Infinity","-Infinity","null","-0.00","abcNaNdef","Infinityx",0,null];
        const options=buildChoiceSet("x",supplied,()=>0);
        expect(options.filter(o=>UNUSABLE.test(o))).toEqual([]);
        expect(options.filter(o=>typeof o!=="string")).toEqual([]);
        expect(options.every(o=>o.trim()!=="")).toBe(true);
        expectKeyOnce(options,"x");
    });
    it("drops a repeated supplied option and keeps the first",()=>{
        const options=buildChoiceSet("x",["a","a","b"],()=>0);
        expect(options.filter(o=>o==="a")).toHaveLength(1);
        expect(options).toContain("b");
        expectKeyOnce(options,"x");
    });
    it("drops a supplied option that is the key as a number or as LaTeX",()=>{
        expect(buildChoiceSet("0.5",["\\frac{1}{2}","2","3"],()=>0)).not.toContain("\\frac{1}{2}");
        expect(buildChoiceSet("1/2",["0.5","2","3"],()=>0)).not.toContain("0.5");
    });
});
describe("multiple-of-pi identity",()=>{
    it("reads the coefficient spellings of a pi multiple",()=>{
        const options=buildChoiceSet("1",["\\pi","-\\pi","\\frac{2\\pi}{4}","\\frac{\\pi}{2}"],()=>0);
        expectKeyOnce(options,"1");
        expect(options).toContain("\\pi");
    });
    it("treats two spellings of one pi multiple as one option",()=>{
        const options=buildChoiceSet("\\frac{\\pi}{2}",["\\frac{\\pi}{2}","\\frac{90\\pi}{180}","\\frac{\\pi}{3}"],()=>0);
        expect(options).not.toContain("\\frac{90\\pi}{180}");
        expect(options.filter(o=>o==="\\frac{\\pi}{2}")).toHaveLength(1);
    });
    it("gives up on a pi multiple it cannot evaluate",()=>{
        const huge="\\frac{"+"9".repeat(400)+"\\pi}{2}";
        const options=buildChoiceSet("1",["\\frac{\\pi}{0}",huge,"2","3"],()=>0);
        expectKeyOnce(options,"1");
    });
});
describe("numeric distractors",()=>{
    it("skips candidates outside the finite range and duplicates after rounding",()=>{
        const huge=buildChoiceSet("1.7976931348623157e308",[],()=>0);
        expectKeyOnce(huge,"1.7976931348623157e308");
        const rounded=buildChoiceSet("0.01",[],()=>0,10);
        expect(rounded.length).toBeGreaterThan(3);
        expect(rounded.length).toBeLessThanOrEqual(10);
        expectKeyOnce(rounded,"0.01");
        expect(new Set(rounded.map(o=>latexToPlain(o).replace(/\s+/g,""))).size).toBe(rounded.length);
    });
    it("stops filling a set the supplied options already filled",()=>{
        const options=buildChoiceSet("42",["1","2","3","4"],()=>0);
        expect(options).toHaveLength(4);
        expectKeyOnce(options,"42");
    });
});
describe("structured distractors",()=>{
    it("perturbs a coordinate without parentheses",()=>{
        const options=buildChoiceSet("3, 4",[],()=>0);
        expectKeyOnce(options,"3, 4");
        expect(options.some(o=>o==="4, 4")).toBe(true);
    });
    it("offers the opposite word for a sign answer",()=>{
        for(let key of ["positive","negative"]){
            const options=buildChoiceSet(key,[],()=>0);
            expectKeyOnce(options,key);
            expect(options.some(o=>o.toLowerCase()===(key==="positive"?"negative":"positive"))).toBe(true);
        }
    });
    it("offers genuine alternatives for convergence",()=>{
        for(let key of ["converges","diverges","convergent","divergent"]){
            const options=buildChoiceSet(key,[],()=>0);
            expectKeyOnce(options,key);
        }
    });
    it("offers genuine alternatives for parity",()=>{
        for(let key of ["even","odd","neither"]){
            const options=buildChoiceSet(key,[],()=>0);
            expectKeyOnce(options,key);
        }
    });
    it("offers genuine alternatives for monotonicity",()=>{
        for(let key of ["increasing","decreasing"]){
            const options=buildChoiceSet(key,[],()=>0);
            expectKeyOnce(options,key);
        }
    });
});
describe("fraction distractors",()=>{
    it("builds plain and LaTeX spellings and skips a negative denominator step",()=>{
        for(let key of ["1/-2","\\pi/-2","\\frac{1}{2}","1/2"]){
            const options=buildChoiceSet(key,[],()=>0);
            expectKeyOnce(options,key);
        }
    });
    it("reads every coefficient spelling of a pi fraction and renders its neighbours",()=>{
        for(let key of ["\\frac{\\pi}{2}","\\frac{-\\pi}{2}","\\frac{2\\pi}{4}","pi/3"]){
            const options=buildChoiceSet(key,[],()=>0);
            expectKeyOnce(options,key);
        }
    });
    it("gives up on a pi coefficient that is too large to render",()=>{
        const huge="\\frac{"+"9".repeat(400)+"\\pi}{2}";
        const options=buildChoiceSet(huge,[],()=>0);
        expectKeyOnce(options,huge);
        expect(options).toHaveLength(1);
    });
    it("leaves an answer with no fraction structure alone",()=>{
        const options=buildChoiceSet("x/2",[],()=>0);
        expect(options).toEqual(["x/2"]);
    });
    it("refuses a fraction whose denominator is zero or not finite",()=>{
        expect(buildChoiceSet("1/0",[],()=>0)).toEqual(["1/0"]);
        expect(buildChoiceSet("1/"+"9".repeat(400),[],()=>0)).toEqual(["1/"+"9".repeat(400)]);
    });
});
describe("the generated set for the current question",()=>{
    afterEach(()=>{
        state.mcqMode=false;
        (window as any).correctAnswer=undefined;
        document.getElementById("mcq-choices-container")?.remove();
    });
    it("names the missing key inside the choice container",async()=>{
        state.mcqMode=true;
        (window as any).correctAnswer={correct:""};
        let container=document.createElement("div");
        container.id="mcq-choices-container";
        document.body.appendChild(container);
        await generateChoicesForCurrentQuestion();
        expect(container.innerHTML).toContain("No correct answer available");
    });
    it("builds and renders a set for a present key",async()=>{
        state.mcqMode=true;
        (window as any).correctAnswer={correct:"42"};
        await generateDistractors("42",4);
        await generateChoicesForCurrentQuestion(()=>0);
        expect(state.mcqChoices).toContain("42");
        expect(state.mcqChoices).toHaveLength(4);
    });
});

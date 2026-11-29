import{describe,it,expect}from"vitest";
import{buildHintLadder,buildSolution}from"../../../modules/shared/Hints";
describe("hint shape descriptions",()=>{
    it("describes a fraction as a fraction, not a generic number",()=>{
        let ladder=buildHintLadder({latex:"",correct:"3/4"});
        expect(ladder).not.toBeNull();
        let text=(ladder?.rungs||[]).join(" ");
        expect(text).toContain("fraction");
        expect(text).not.toContain("a single number, not a fraction");
    });
    it("describes an empty key as the expected answer",()=>{
        let text=buildHintLadder({latex:"",correct:""})!.rungs.join(" ");
        expect(text).toContain("the expected answer");
    });
    it("describes zero, a large value and a very small value",()=>{
        expect(buildHintLadder({latex:"",correct:"0"})!.rungs.join(" ")).toContain("equal to zero");
        expect(buildHintLadder({latex:"",correct:"1500"})!.rungs.join(" ")).toContain("at least four digits");
        expect(buildHintLadder({latex:"",correct:"0.001"})!.rungs.join(" ")).toContain("very small number");
    });
    it("describes a plain number as a single number",()=>{
        let text=buildHintLadder({latex:"",correct:"5"})!.rungs.join(" ");
        expect(text).toContain("a single number, not a fraction");
    });
    it("describes a written fraction, an equation, a word and an expression",()=>{
        expect(buildHintLadder({latex:"",correct:"\\frac{1}{2}"})!.rungs.join(" ")).toContain("a single fraction");
        expect(buildHintLadder({latex:"",correct:"/2"})!.rungs.join(" ")).toContain("a single fraction");
        expect(buildHintLadder({latex:"",correct:"x = 3"})!.rungs.join(" ")).toContain("an equation");
        expect(buildHintLadder({latex:"",correct:"slope"})!.rungs.join(" ")).toContain("a word or short phrase");
        expect(buildHintLadder({latex:"",correct:"well-known"})!.rungs.join(" ")).toContain("an expression");
        expect(buildHintLadder({latex:"",correct:"2x+1"})!.rungs.join(" ")).toContain("an expression");
    });
    it("keeps the generator's own ladder rather than building a worse one",()=>{
        let hints={rungs:["first"],concede:"the answer"};
        expect(buildHintLadder({latex:"",correct:"5",hints})).toBe(hints);
    });
    it("states the expected format without the instruction or the trailing period",()=>{
        let text=buildHintLadder({latex:"",correct:"5",expectedFormat:"Enter a single number."})!.rungs[0];
        expect(text).toBe("What the answer should look like: a single number.");
    });
    it("names the misconception without the trailing period",()=>{
        let text=buildHintLadder({latex:"",correct:"5",misconception:"You added the coefficients."})!.rungs.join(" ");
        expect(text).toContain("A common wrong turn here is You added the coefficients, so check");
    });
    it("always concedes the answer",()=>{
        let ladder=buildHintLadder({latex:"",correct:"x = 3"})!;
        expect(ladder.concede).toBe("The answer is x = 3. Work backwards from it to see which step you missed.");
    });
});
describe("worked solutions",()=>{
    it("keeps the generator's own solution",()=>{
        let solution=["step one","step two"];
        expect(buildSolution({latex:"",correct:"x",solution})).toBe(solution);
    });
    it("has nothing to show for a numeric answer",()=>{
        expect(buildSolution({latex:"",correct:"2"})).toBeNull();
        expect(buildSolution({latex:"",correct:"3/4"})).toBeNull();
    });
    it("treats a blank key as not numeric and still shows the scaffold",()=>{
        expect(buildSolution({latex:"q",correct:" "})).toEqual(["Question: q","Answer:  "]);
    });
    it("builds steps from the question and its declared format",()=>{
        expect(buildSolution({latex:"\\[x+1=3\\]",correct:"x=2",expectedFormat:"Enter an equation."})).toEqual(["Question: x+1=3","Answer format: an equation.","Answer: x=2"]);
    });
    it("falls back to the scaffold when the generator's solution is empty",()=>{
        expect(buildSolution({latex:"\\[y\\]",correct:"y",solution:[]})).toEqual(["Question: y","Answer: y"]);
    });
    it("removes every math delimiter so the question reads as a sentence",()=>{
        let steps=buildSolution({latex:"\\[\\text{km}\\] \\(a\\) $$b$$ $c$ d<br>e<br/>f {g}  h",correct:"x"})!;
        expect(steps[0]).toBe("Question: km a b c d e f g h");
    });
});

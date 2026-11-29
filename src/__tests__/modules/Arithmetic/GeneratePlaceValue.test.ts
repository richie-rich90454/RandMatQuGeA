/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generatePlaceValue}from"../../../modules/Arithmetic/GeneratePlaceValue.js";
import{branchRng,scripted,constant,expectOptions,expectMcq}from"../shared/ScriptRng";
let branches=["digit_value","expanded_form","round_to_place","compare_by_place"];
describe("generatePlaceValue branch selection",()=>{
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generatePlaceValue("medium", branchRng(index, branches.length));
            expect(dto.subskill).toBe(branches[index]);
            expectOptions(dto);
        });
    }
});
describe("generatePlaceValue digit_value",()=>{
    it("replaces a zero digit in the asked place",()=>{
        let dto=generatePlaceValue("easy", scripted([0.01, 0.5, 0.01, 0.01, 0.01, 0.01, 0.9], 0.01));
        expect(dto.subskill).toBe("digit_value");
        let digit=Number(/value of the digit \\\( (\d) \\\)/.exec(dto.latex)?.[1]);
        expect(Number(dto.correct)).toBe(digit);
        expect(digit).toBeGreaterThan(0);
        expect(dto.latex).toContain("\\( ones \\) place");
        expectMcq(dto);
    });
    it("reads a non-zero digit from the tens place",()=>{
        let dto=generatePlaceValue("easy", scripted([0.01, 0.5, 0.5, 0.5, 0.5, 0.3]));
        expect(dto.subskill).toBe("digit_value");
        expect(dto.correct).toBe("50");
        expect(dto.latex).toContain("\\( tens \\) place");
        expectMcq(dto);
    });
    it("reads the units digit, where there is no lower place",()=>{
        let dto=generatePlaceValue("hard", scripted([0.01, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.0]));
        expect(dto.subskill).toBe("digit_value");
        expect(dto.correct).toBe("5");
        expectMcq(dto);
    });
});
describe("generatePlaceValue expanded_form",()=>{
    it("writes every non-zero place as a term",()=>{
        let dto=generatePlaceValue("medium", branchRng(1, 4, [0.5, 0.5, 0.5, 0.5, 0.5]));
        expect(dto.subskill).toBe("expanded_form");
        expect(dto.correct).toBe("50000 + 5000 + 500 + 50 + 5");
        expectOptions(dto);
    });
    it("writes a single term when every lower digit was replaced by zero",()=>{
        let dto=generatePlaceValue("medium", scripted([0.26, 0.5, 0.01, 0.01, 0.01, 0.01], 0.01));
        expect(dto.subskill).toBe("expanded_form");
        expect(dto.correct).toBe("50000");
        expect(dto.solution?.[1]).toContain("50000 = 50000");
        expectOptions(dto);
    });
    it("uses the easy digit count and the hard digit count",()=>{
        expect(generatePlaceValue("easy", branchRng(1, 4, [0.5, 0.5, 0.5, 0.5])).latex).toContain("5,555");
        expect(generatePlaceValue("hard", branchRng(1, 4, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5])).latex).toContain("555,555");
    });
});
describe("generatePlaceValue round_to_place",()=>{
    it("rounds up when the dropped part is at least half the place",()=>{
        let dto=generatePlaceValue("medium", scripted([0.51, 0.5, 0.6, 0.6, 0.6, 0.6, 0.01]));
        expect(dto.subskill).toBe("round_to_place");
        expect(dto.correct).toBe("56670");
        expect(dto.solution?.[1]).toContain("at or above half");
        expectMcq(dto);
    });
    it("rounds down when the dropped part is below half the place",()=>{
        let dto=generatePlaceValue("medium", scripted([0.51, 0.5, 0.5, 0.5, 0.5, 0.2, 0.01]));
        expect(dto.correct).toBe("55550");
        expect(dto.solution?.[1]).toContain("below half");
        expectMcq(dto);
    });
    it("rounds to the hundreds in a hard question",()=>{
        let dto=generatePlaceValue("hard", scripted([0.63, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
        expect(dto.subskill).toBe("round_to_place");
        expect(dto.latex).toContain("hundreds");
        expectMcq(dto);
    });
});
describe("generatePlaceValue compare_by_place",()=>{
    it("redraws duplicate candidates until the attempt budget is spent",()=>{
        let dto=generatePlaceValue("medium", scripted([0.76, 0.5, 0.5, 0.5], 0.5));
        expect(dto.subskill).toBe("compare_by_place");
        expect(dto.correct).toBe("5532");
        expectMcq(dto);
    });
    it("offers four distinct numbers below the greatest",()=>{
        let dto=generatePlaceValue("medium", scripted([0.76, 0.5, 0.5, 0.1, 0.3, 0.6, 0.8], 0.9));
        expect(dto.subskill).toBe("compare_by_place");
        let printed=dto.latex.split("greatest? ")[1] as string;
        let values=printed.replace(/\.$/,"").split(", ").map(Number);
        expect(values).toHaveLength(4);
        expect(Math.max(...values)).toBe(Number(dto.correct));
        expect(values).toContain(5532);
        expectMcq(dto);
    });
    it("uses the hard upper bound for the compared unit",()=>{
        let dto=generatePlaceValue("hard", scripted([0.76, 0.5, 0.9, 0.1, 0.3, 0.6], 0.8));
        expect(dto.subskill).toBe("compare_by_place");
        expectMcq(dto);
    });
});
describe("generatePlaceValue determinism",()=>{
    it("returns the same question for the same stream",()=>{
        let first=generatePlaceValue("medium", scripted([0.1, 0.2, 0.3]));
        let second=generatePlaceValue("medium", scripted([0.1, 0.2, 0.3]));
        expect(first).toEqual(second);
    });
    it("returns a question for a constant stream",()=>{
        expectMcq(generatePlaceValue("hard", constant(0.5)));
    });
});

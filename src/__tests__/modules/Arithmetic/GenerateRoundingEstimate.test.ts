/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generateRoundingEstimate}from"../../../modules/Arithmetic/GenerateRoundingEstimate.js";
import{branchRng,scripted,constant,expectMcq}from"../shared/ScriptRng";
const DIFFICULTIES=["easy","medium","hard"] as const;
let branches=["round_half_up","round_half_even","significant_figures","estimate_a_range"];
describe("generateRoundingEstimate branch selection",()=>{
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generateRoundingEstimate("medium", branchRng(index, branches.length));
            expect(dto.subskill).toBe(branches[index]);
            expectMcq(dto);
        });
    }
});
describe("generateRoundingEstimate round_half_up",()=>{
    it("rounds a whole number ending in five up",()=>{
        let dto=generateRoundingEstimate("medium", branchRng(0, 4, [0.1, 0.0]));
        expect(dto.correct).toBe("4");
        expect(dto.latex).toContain("nearest \\( whole number \\)");
        expect(dto.solution?.[1]).toContain("half-up");
        expectMcq(dto);
    });
    it("rounds a tenth ending in five up",()=>{
        let dto=generateRoundingEstimate("medium", branchRng(0, 4, [0.9, 0.0]));
        expect(dto.correct).toBe("0.4");
        expect(dto.latex).toContain("nearest \\( tenth \\)");
        expectMcq(dto);
    });
    it("names an even lower neighbour for the half-even comparison",()=>{
        let dto=generateRoundingEstimate("medium", branchRng(0, 4, [0.1, 0.9]));
        expect(dto.correct).toBe("91");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" unit range",()=>{
            expectMcq(generateRoundingEstimate(difficulty, branchRng(0, 4, [0.2, 0.2])));
        });
    }
});
describe("generateRoundingEstimate round_half_even",()=>{
    it("keeps an even lower neighbour",()=>{
        let dto=generateRoundingEstimate("medium", branchRng(1, 4, [0.1, 0.9]));
        expect(dto.correct).toBe("90");
        expect(dto.latex).toContain("half-to-even");
        expectMcq(dto);
    });
    it("moves to the even upper neighbour",()=>{
        let dto=generateRoundingEstimate("medium", branchRng(1, 4, [0.1, 0.0]));
        expect(dto.correct).toBe("4");
        expect(dto.solution?.[1]).toContain("even one");
        expectMcq(dto);
    });
    it("rounds a tenth with half-to-even",()=>{
        let dto=generateRoundingEstimate("medium", branchRng(1, 4, [0.9, 0.9]));
        expect(dto.correct).toBe("9.0");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" unit range",()=>{
            expectMcq(generateRoundingEstimate(difficulty, branchRng(1, 4, [0.2, 0.2])));
        });
    }
});
describe("generateRoundingEstimate significant_figures",()=>{
    it("keeps two figures without a carry",()=>{
        let dto=generateRoundingEstimate("easy", scripted([0.625, 0.0, 0.9, 0.2, 0.0]));
        expect(dto.correct).toBe("1.9");
        expect(dto.latex).toContain("\\( 2 \\) significant figures");
        expectMcq(dto);
    });
    it("carries into the last kept figure",()=>{
        let dto=generateRoundingEstimate("easy", scripted([0.625, 0.0, 0.9, 0.9, 0.0]));
        expect(dto.correct).toBe("2");
        expectMcq(dto);
    });
    it("carries through every kept figure",()=>{
        let dto=generateRoundingEstimate("easy", scripted([0.625, 0.99, 0.99, 0.99, 0.99]));
        expect(dto.correct).toBe("10");
        expect(dto.latex).toContain("9.999");
        expectMcq(dto);
    });
    it("drops a plus-one option that runs past the last digit",()=>{
        let dto=generateRoundingEstimate("easy", scripted([0.625, 0.0, 0.9, 0.2, 0.0]));
        expect(dto.correct).toBe("1.9");
        expect(dto.choices).not.toContain("2.0");
    });
    it("drops a minus-one option that runs below the last digit",()=>{
        let dto=generateRoundingEstimate("easy", scripted([0.625, 0.0, 0.0, 0.2, 0.0]));
        expect(dto.correct).toBe("1");
        expect(dto.choices).not.toContain("0.9");
    });
    it("handles a negative decimal-point position",()=>{
        let dto=generateRoundingEstimate("medium", scripted([0.625, 0.0, 0.1, 0.2, 0.3, 0.4, 0.0]));
        expect(dto.subskill).toBe("significant_figures");
        expect(dto.latex).toContain("Round \\( 0.0");
        expectMcq(dto);
    });
    it("handles a point position at the end of the kept digits",()=>{
        let dto=generateRoundingEstimate("medium", scripted([0.625, 0.0, 0.1, 0.2, 0.3, 0.4, 0.9]));
        expect(dto.subskill).toBe("significant_figures");
        expectMcq(dto);
    });
    it("keeps three figures at medium",()=>{
        expect(generateRoundingEstimate("medium", branchRng(2, 4, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5])).latex).toContain("\\( 3 \\) significant figures");
    });
    it("keeps four figures at hard",()=>{
        expect(generateRoundingEstimate("hard", branchRng(2, 4, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5])).latex).toContain("\\( 4 \\) significant figures");
    });
});
describe("generateRoundingEstimate estimate_a_range",()=>{
    for(let difficulty of DIFFICULTIES){
        it("rounds each term before adding at "+difficulty,()=>{
            let dto=generateRoundingEstimate(difficulty, branchRng(3, 4, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
            expect(dto.subskill).toBe("estimate_a_range");
            expect(dto.latex).toContain("nearest hundred");
            expectMcq(dto);
        });
    }
    it("keys the sum of the rounded terms",()=>{
        let dto=generateRoundingEstimate("medium", branchRng(3, 4, [0.2, 0.4, 0.3, 0.6, 0.8, 0.1]));
        let parts=[...dto.latex.matchAll(/\\\( (\d[\d,]*) \\\)/g)].map(match=>Number((match[1] as string).replace(/,/g, "")));
        expect(parts).toHaveLength(3);
        let expected=parts.reduce((sum, part)=>sum+Math.round(part/100)*100, 0);
        expect(Number(dto.correct)).toBe(expected);
    });
});
describe("generateRoundingEstimate determinism",()=>{
    it("returns the same question for the same stream",()=>{
        let first=generateRoundingEstimate("medium", scripted([0.1, 0.2, 0.3]));
        let second=generateRoundingEstimate("medium", scripted([0.1, 0.2, 0.3]));
        expect(first).toEqual(second);
    });
    it("returns a question for a constant stream",()=>{
        expectMcq(generateRoundingEstimate("hard", constant(0.5)));
    });
});

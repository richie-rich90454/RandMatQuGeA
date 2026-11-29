/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generateNegativeNumbers}from"../../../modules/Arithmetic/GenerateNegativeNumbers.js";
import{branchRng,scripted,constant,expectMcq}from"../shared/ScriptRng";
const DIFFICULTIES=["easy","medium","hard"] as const;
describe("generateNegativeNumbers branch selection",()=>{
    let branches=["number_line","opposite_values","add_signed","subtract_signed","multiply_signed","divide_signed"];
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generateNegativeNumbers("medium", branchRng(index, branches.length));
            expect(dto.subskill).toBe(branches[index]);
            expectMcq(dto);
        });
    }
});
describe("generateNegativeNumbers number_line",()=>{
    for(let difficulty of DIFFICULTIES){
        it("moves left from a marked point at "+difficulty,()=>{
            let dto=generateNegativeNumbers(difficulty, branchRng(0, 6, [0.5, 0.5]));
            expect(dto.subskill).toBe("number_line");
            let start=Number(/has \\\( (-?\d+) \\\)/.exec(dto.latex)?.[1]);
            let moves=Number(/is \\\( (\d+) \\\) units to the left/.exec(dto.latex)?.[1]);
            expect(Number(dto.correct)).toBe(start-moves);
            expectMcq(dto);
        });
    }
});
describe("generateNegativeNumbers opposite_values",()=>{
    it("negates a positive value",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(1, 6, [0.9, 0.9]));
        let value=Number(/opposite of \\\( (\d+) \\\)/.exec(dto.latex)?.[1]);
        expect(Number(dto.correct)).toBe(-value);
        expect(dto.solution?.[0]).toContain("positive side");
        expectMcq(dto);
    });
    it("negates a negative value",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(1, 6, [0.9, 0.1]));
        let value=Number(/opposite of \\\( -(\d+) \\\)/.exec(dto.latex)?.[1]);
        expect(Number(dto.correct)).toBe(value);
        expect(dto.solution?.[0]).toContain("negative side");
        expectMcq(dto);
    });
});
describe("generateNegativeNumbers add_signed",()=>{
    it("adds a negative first term and keeps its sign",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(2, 6, [0.6, 0.1, 0.1]));
        expect(dto.subskill).toBe("add_signed");
        expect(dto.correct.startsWith("-")).toBe(true);
        expectMcq(dto);
    });
    it("adds a negative first term and keeps the positive second sign",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(2, 6, [0.1, 0.9, 0.1]));
        expect(dto.correct.startsWith("-")).toBe(false);
        expectMcq(dto);
    });
    it("adds a positive first term and keeps the positive sign",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(2, 6, [0.9, 0.1, 0.9]));
        expect(dto.correct.startsWith("-")).toBe(false);
        expectMcq(dto);
    });
    it("adds a positive first term and keeps the negative second sign",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(2, 6, [0.1, 0.9, 0.9]));
        expect(dto.correct.startsWith("-")).toBe(true);
        expectMcq(dto);
    });
    it("redraws equal magnitudes and falls back after the attempt budget",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(2, 6, [0.5, 0.5, 0.5]));
        expect(dto.subskill).toBe("add_signed");
        expectMcq(dto);
    });
});
describe("generateNegativeNumbers subtract_signed",()=>{
    it("subtracts a positive",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(3, 6, [0.6, 0.1, 0.1]));
        expect(dto.solution?.[1]).toContain("Subtracting a positive");
        expectMcq(dto);
    });
    it("subtracts a negative",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(3, 6, [0.6, 0.1, 0.9]));
        expect(dto.solution?.[1]).toContain("Subtracting a negative");
        expectMcq(dto);
    });
    it("redraws equal magnitudes and falls back after the attempt budget",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(3, 6, [0.5, 0.5, 0.5]));
        expect(dto.subskill).toBe("subtract_signed");
        expectMcq(dto);
    });
});
describe("generateNegativeNumbers multiply_signed",()=>{
    it("multiplies two factors of unlike sign to a negative product",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(4, 6, [0.5, 0.5, 0.1]));
        expect(dto.correct.startsWith("-")).toBe(true);
        expect(dto.solution?.[1]).toContain("signs differ");
        expectMcq(dto);
    });
    it("keeps the product negative whichever factor carries the minus",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(4, 6, [0.5, 0.5, 0.9]));
        let latex=dto.latex;
        let a=Number(/What is \\\( (-?\d+) \\times/.exec(latex)?.[1]);
        let b=Number(/\\times (-?\d+) \\\)/.exec(latex)?.[1]);
        expect(a*b).toBeLessThan(0);
        expect(dto.correct.startsWith("-")).toBe(true);
        expect(dto.solution?.[1]).toContain("signs differ");
        expectMcq(dto);
    });
});
describe("generateNegativeNumbers divide_signed",()=>{
    it("divides by a positive divisor",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(5, 6, [0.5, 0.5, 0.9]));
        expect(dto.subskill).toBe("divide_signed");
        expect(dto.correct.startsWith("-")).toBe(false);
        expectMcq(dto);
    });
    it("divides a negative dividend by a negative divisor to a positive quotient",()=>{
        let dto=generateNegativeNumbers("medium", branchRng(5, 6, [0.5, 0.5, 0.1]));
        expect(dto.correct.startsWith("-")).toBe(false);
        expect(dto.solution?.[0]).toContain("magnitude");
        expectMcq(dto);
    });
});
describe("generateNegativeNumbers difficulty bounds",()=>{
    it("uses the easy magnitude bound",()=>{
        let dto=generateNegativeNumbers("easy", branchRng(0, 6, [0.99, 0.99]));
        let marked=Number(/has \\\( (-?\d+) \\\)/.exec(dto.latex)?.[1]);
        expect(Math.abs(marked)).toBeLessThanOrEqual(10);
        expectMcq(dto);
    });
    it("uses the hard magnitude bound and the hard quotient range",()=>{
        let dto=generateNegativeNumbers("hard", branchRng(5, 6, [0.99, 0.99, 0.9]));
        expect(dto.subskill).toBe("divide_signed");
        expectMcq(dto);
    });
    it("falls back to the medium bound for an unknown difficulty",()=>{
        let dto=generateNegativeNumbers("impossible", branchRng(0, 6, [0.5, 0.5]));
        expect(dto.subskill).toBe("number_line");
        expectMcq(dto);
    });
});
describe("generateNegativeNumbers determinism",()=>{
    it("returns the same question for the same scripted stream",()=>{
        let first=generateNegativeNumbers("medium", scripted([0.2, 0.4, 0.6, 0.8]));
        let second=generateNegativeNumbers("medium", scripted([0.2, 0.4, 0.6, 0.8]));
        expect(first).toEqual(second);
    });
    it("returns a constant-rng question without hanging",()=>{
        expect(()=>generateNegativeNumbers("hard", constant(0.5))).not.toThrow();
    });
});

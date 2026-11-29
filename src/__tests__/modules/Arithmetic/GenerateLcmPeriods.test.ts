/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generateLcmPeriods}from"../../../modules/Arithmetic/GenerateLcmPeriods.js";
import{branchRng,scripted,constant,expectMcq}from"../shared/ScriptRng";
const DIFFICULTIES=["easy","medium","hard"] as const;
let branches=["lcm_of_two","lcm_of_three","common_schedule","lcm_and_gcd_word"];
describe("generateLcmPeriods branch selection",()=>{
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generateLcmPeriods("medium", scripted([(index+0.5)/4, 0.1, 0.0, 0.9, 0.5]));
            expect(dto.subskill).toBe(branches[index]);
            expectMcq(dto);
        });
    }
});
describe("generateLcmPeriods lcm_of_two",()=>{
    it("raises a repeated draw and takes the least common multiple",()=>{
        let dto=generateLcmPeriods("medium", branchRng(0, 4, [0.5, 0.5]));
        expect(dto.correct).toBe("1056");
        expect(dto.latex).toContain("least common multiple of \\( 32 \\) and \\( 33 \\)");
        expectMcq(dto);
    });
    it("uses two distinct numbers when they differ",()=>{
        let dto=generateLcmPeriods("medium", branchRng(0, 4, [0.0, 0.5]));
        expect(dto.latex).toContain("\\( 4 \\) and \\( 32 \\)");
        expect(dto.correct).toBe("32");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" value range",()=>{
            expectMcq(generateLcmPeriods(difficulty, branchRng(0, 4, [0.9, 0.2])));
        });
    }
});
describe("generateLcmPeriods lcm_of_three",()=>{
    it("chains two least common multiples",()=>{
        let dto=generateLcmPeriods("medium", branchRng(1, 4, [0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("23");
        expect(dto.latex).toContain("least common multiple of \\( 23 \\), \\( 23 \\) and \\( 23 \\)");
        expectMcq(dto);
    });
    it("chains distinct values",()=>{
        let dto=generateLcmPeriods("medium", branchRng(1, 4, [0.0, 0.5, 0.9]));
        expect(dto.correct).toBe("897");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" value range",()=>{
            expectMcq(generateLcmPeriods(difficulty, branchRng(1, 4, [0.9, 0.2, 0.5])));
        });
    }
});
describe("generateLcmPeriods common_schedule",()=>{
    it("raises a repeated draw and takes the least common multiple",()=>{
        let dto=generateLcmPeriods("medium", branchRng(2, 4, [0.5, 0.5]));
        expect(dto.correct).toBe("156");
        expect(dto.latex).toContain("One siren sounds every \\( 12 \\) minutes and another every \\( 13 \\) minutes");
        expectMcq(dto);
    });
    it("uses two distinct periods when they differ",()=>{
        let dto=generateLcmPeriods("medium", branchRng(2, 4, [0.0, 0.5]));
        expect(dto.correct).toBe("12");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" period range",()=>{
            expectMcq(generateLcmPeriods(difficulty, branchRng(2, 4, [0.9, 0.2])));
        });
    }
});
describe("generateLcmPeriods lcm_and_gcd_word",()=>{
    it("asks for the shortest ribbon and keys the least common multiple",()=>{
        let dto=generateLcmPeriods("medium", scripted([0.875, 0.1, 0.5, 0.0, 0.7]));
        expect(dto.correct).toBe("84");
        expect(dto.latex).toContain("shortest length");
        expect(dto.solution?.[2]).toContain("least common multiple");
        expectMcq(dto);
    });
    it("asks for the largest square and keys the greatest common divisor",()=>{
        let dto=generateLcmPeriods("medium", scripted([0.875, 0.9, 0.5, 0.0, 0.7]));
        expect(dto.correct).toBe("6");
        expect(dto.latex).toContain("largest side length");
        expect(dto.solution?.[2]).toContain("common factor");
        expectMcq(dto);
    });
    it("redraws a pair that is not coprime and a pair that is too close",()=>{
        let dto=generateLcmPeriods("medium", scripted([0.875, 0.1, 0.5, 0.0, 0.25, 0.5, 0.0, 0.9]));
        expect(dto.correct).toBe("108");
        expect(dto.latex).toContain("\\( 12 \\) cm or into pieces of length \\( 54 \\) cm");
        expectMcq(dto);
    });
    it("falls back after the attempt budget when every pair is rejected",()=>{
        let dto=generateLcmPeriods("medium", scripted([0.875], 0.5));
        expect(dto.correct).toBe("2");
        expect(dto.latex).toContain("\\( 8 \\) cm and a ribbon of \\( 14 \\) cm");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" common factor",()=>{
            expectMcq(generateLcmPeriods(difficulty, scripted([0.875, 0.1, 0.9, 0.0, 0.7])));
        });
    }
});
describe("generateLcmPeriods determinism",()=>{
    it("returns the same question for the same stream",()=>{
        let first=generateLcmPeriods("medium", scripted([0.1, 0.2, 0.3]));
        let second=generateLcmPeriods("medium", scripted([0.1, 0.2, 0.3]));
        expect(first).toEqual(second);
    });
    it("returns a question for a constant stream",()=>{
        expectMcq(generateLcmPeriods("hard", constant(0.5)));
    });
});

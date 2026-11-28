/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generatePowersOfTen}from"../../../modules/Arithmetic/GeneratePowersOfTen.js";
import{branchRng,scripted,constant,expectMcq}from"../shared/ScriptRng";
const DIFFICULTIES=["easy","medium","hard"] as const;
let branches=["multiply_by_power","divide_by_power","order_of_magnitude","decimal_shift"];
describe("generatePowersOfTen branch selection",()=>{
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generatePowersOfTen("medium", branchRng(index, branches.length));
            expect(dto.subskill).toBe(branches[index]);
            expectMcq(dto);
        });
    }
});
describe("generatePowersOfTen multiply_by_power",()=>{
    it("multiplies a one-decimal mantissa by a power of ten",()=>{
        let dto=generatePowersOfTen("easy", branchRng(0, 4, [0.0, 0.0]));
        expect(dto.correct).toBe("110");
        expect(dto.latex).toContain("\\times 10^{2}");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" exponent range",()=>{
            expectMcq(generatePowersOfTen(difficulty, branchRng(0, 4, [0.5, 0.99])));
        });
    }
    it("puts the correct product first",()=>{
        let dto=generatePowersOfTen("hard", branchRng(0, 4, [0.99, 0.99]));
        expect(dto.choices?.[0]).toBe(dto.correct);
        expect(Number(dto.correct)).toBeGreaterThan(0);
    });
});
describe("generatePowersOfTen divide_by_power",()=>{
    it("divides by a power of ten",()=>{
        let dto=generatePowersOfTen("medium", branchRng(1, 4, [0.5, 0.2]));
        expect(dto.correct).toBe("102");
        expect(dto.latex).toContain("\\div 10^{1}");
        expectMcq(dto);
    });
    it("divides a hard quotient up to the hard bound",()=>{
        let dto=generatePowersOfTen("hard", branchRng(1, 4, [0.99, 0.99]));
        expect(Number(dto.correct)).toBeGreaterThan(0);
        expectMcq(dto);
    });
    it("divides an easy quotient within the easy bound",()=>{
        let dto=generatePowersOfTen("easy", branchRng(1, 4, [0.99, 0.0]));
        expect(Number(dto.correct)).toBeLessThanOrEqual(200);
        expectMcq(dto);
    });
});
describe("generatePowersOfTen order_of_magnitude",()=>{
    it("rounds below the leading block up to the next power",()=>{
        let dto=generatePowersOfTen("medium", branchRng(2, 4, [0.5, 0.5, 0.1, 0.5]));
        expect(dto.correct).toBe("10000");
        expect(dto.latex).toContain("7,800");
        expectMcq(dto);
    });
    it("rounds above the leading block up to the next power",()=>{
        let dto=generatePowersOfTen("medium", branchRng(2, 4, [0.5, 0.5, 0.9, 0.5]));
        expect(dto.correct).toBe("10000");
        expect(dto.latex).toContain("8,200");
        expectMcq(dto);
    });
    it("allows an offset of zero",()=>{
        let dto=generatePowersOfTen("medium", branchRng(2, 4, [0.5, 0.5, 0.5, 0.0]));
        expect(dto.correct).toBe("10000");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" power range",()=>{
            expectMcq(generatePowersOfTen(difficulty, branchRng(2, 4, [0.5, 0.5, 0.5, 0.5])));
        });
    }
});
describe("generatePowersOfTen decimal_shift",()=>{
    it("moves the point one place left",()=>{
        let dto=generatePowersOfTen("medium", branchRng(3, 4, [0.5, 0.01]));
        expect(dto.correct).toBe("5.5");
        expect(dto.latex).toContain("10^{-1}");
        expectMcq(dto);
    });
    it("pads with a leading zero when the point runs off the front",()=>{
        let dto=generatePowersOfTen("medium", branchRng(3, 4, [0.5, 0.4]));
        expect(dto.correct).toBe("0.55");
        expectMcq(dto);
    });
    it("moves the point as far as the hard range allows",()=>{
        let dto=generatePowersOfTen("hard", branchRng(3, 4, [0.5, 0.99]));
        expect(dto.correct).toBe("0.0055");
        expect(dto.latex).toContain("10^{-4}");
        expect(dto.expectedFormat).toContain("decimal");
        expectMcq(dto);
    });
    it("covers the zero-shift wrong answer",()=>{
        let dto=generatePowersOfTen("easy", branchRng(3, 4, [0.5, 0.0]));
        expect(dto.subskill).toBe("decimal_shift");
        expect(dto.choices).toContain("55");
        expectMcq(dto);
    });
});
describe("generatePowersOfTen determinism",()=>{
    it("returns the same question for the same stream",()=>{
        let first=generatePowersOfTen("medium", scripted([0.1, 0.2, 0.3]));
        let second=generatePowersOfTen("medium", scripted([0.1, 0.2, 0.3]));
        expect(first).toEqual(second);
    });
    it("returns a question for a constant stream",()=>{
        expectMcq(generatePowersOfTen("hard", constant(0.5)));
    });
});

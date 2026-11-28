/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generateLongDivision}from"../../../modules/Arithmetic/GenerateLongDivision.js";
import{branchRng,scripted,constant,expectMcq}from"../shared/ScriptRng";
const DIFFICULTIES=["easy","medium","hard"] as const;
let branches=["with_remainder","exact_division","estimate_first","check_by_multiplying"];
describe("generateLongDivision branch selection",()=>{
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generateLongDivision("medium", branchRng(index, branches.length));
            expect(dto.subskill).toBe(branches[index]);
            expectMcq(dto);
        });
    }
});
describe("generateLongDivision with_remainder",()=>{
    for(let difficulty of DIFFICULTIES){
        it("asks for a remainder at "+difficulty,()=>{
            let dto=generateLongDivision(difficulty, branchRng(0, 4, [0.5, 0.5, 0.5]));
            expect(dto.subskill).toBe("with_remainder");
            expect(dto.latex).toContain("remainder");
            expectMcq(dto);
        });
    }
    it("agrees with the division printed in the prompt",()=>{
        let dto=generateLongDivision("medium", branchRng(0, 4, [0.5, 0.5, 0.5]));
        let match=/divided by \\\( (\d+) \\\)\?/.exec(dto.latex) as RegExpExecArray;
        let divisor=Number(match[1]);
        let dividend=Number(/(\d[\d,]*) \\\) is divided/.exec(dto.latex)?.[1].replace(/,/g, ""));
        expect(Number(dto.correct)).toBe(dividend%divisor);
    });
});
describe("generateLongDivision exact_division",()=>{
    for(let difficulty of DIFFICULTIES){
        it("asks for an exact quotient at "+difficulty,()=>{
            let dto=generateLongDivision(difficulty, branchRng(1, 4, [0.5, 0.5]));
            expect(dto.subskill).toBe("exact_division");
            expect(dto.latex).toContain("quotient");
            expectMcq(dto);
        });
    }
    it("agrees with the division printed in the prompt",()=>{
        let dto=generateLongDivision("hard", branchRng(1, 4, [0.5, 0.5]));
        let divisor=Number(/divided by \\\( (\d+) \\\)\?/.exec(dto.latex)?.[1]);
        let dividend=Number(/(\d[\d,]*) \\\) is divided/.exec(dto.latex)?.[1].replace(/,/g, ""));
        expect(Number(dto.correct)).toBe(dividend/divisor);
    });
});
describe("generateLongDivision estimate_first",()=>{
    for(let difficulty of DIFFICULTIES){
        it("names both roundings at "+difficulty,()=>{
            let dto=generateLongDivision(difficulty, branchRng(2, 4, [0.5, 0.5, 0.1, 0.5, 0.9, 0.5]));
            expect(dto.subskill).toBe("estimate_first");
            expect(dto.latex).toContain("nearest hundred");
            expectMcq(dto);
        });
    }
    it("keys the division of the rounded numbers",()=>{
        let dto=generateLongDivision("medium", branchRng(2, 4, [0.5, 0.5, 0.1, 0.5, 0.9, 0.5]));
        let divisor=Number(/how many times \\\( (\d+) \\\) goes into/.exec(dto.latex)?.[1]);
        let dividend=Number(/into \\\( (\d[\d,]*) \\\)/.exec(dto.latex)?.[1].replace(/,/g, ""));
        let roundedDividend=Math.round(dividend/100)*100;
        let roundedDivisor=Math.round(divisor/10)*10;
        expect(Number(dto.correct)).toBe(roundedDividend/roundedDivisor);
    });
    it("rounds the dividend up and the divisor down",()=>{
        let dto=generateLongDivision("medium", branchRng(2, 4, [0.5, 0.9, 0.9, 0.9, 0.9, 0.9]));
        expect(Number(dto.correct)).toBeGreaterThan(0);
        expectMcq(dto);
    });
    it("rounds a negative dividend and a negative divisor offset",()=>{
        let dto=generateLongDivision("medium", branchRng(2, 4, [0.5, 0.5, 0.1, 0.5, 0.1, 0.5]));
        expect(dto.subskill).toBe("estimate_first");
        expect(dto.latex).toContain("\\( 37 \\)");
        expect(dto.latex).toContain("2,375");
        expectMcq(dto);
    });
});
describe("generateLongDivision check_by_multiplying",()=>{
    for(let difficulty of DIFFICULTIES){
        it("asks for the quotient in a check at "+difficulty,()=>{
            let dto=generateLongDivision(difficulty, branchRng(3, 4, [0.5, 0.5, 0.5]));
            expect(dto.subskill).toBe("check_by_multiplying");
            expect(dto.latex).toContain("check");
            expectMcq(dto);
        });
    }
    it("keys the quotient after removing the remainder",()=>{
        let dto=generateLongDivision("medium", branchRng(3, 4, [0.5, 0.5, 0.5]));
        let divisor=Number(/by \\\( (\d+) \\\) leaves/.exec(dto.latex)?.[1]);
        let dividend=Number(/Dividing \\\( (\d[\d,]*) \\\)/.exec(dto.latex)?.[1].replace(/,/g, ""));
        let remainder=Number(/remainder of \\\( (\d+) \\\)/.exec(dto.latex)?.[1]);
        expect(Number(dto.correct)).toBe((dividend-remainder)/divisor);
    });
});
describe("generateLongDivision determinism",()=>{
    it("returns the same question for the same stream",()=>{
        let first=generateLongDivision("medium", scripted([0.1, 0.2, 0.3, 0.4]));
        let second=generateLongDivision("medium", scripted([0.1, 0.2, 0.3, 0.4]));
        expect(first).toEqual(second);
    });
    it("returns a question for a constant stream",()=>{
        let dto=generateLongDivision("hard", constant(0.5));
        expectMcq(dto);
    });
});

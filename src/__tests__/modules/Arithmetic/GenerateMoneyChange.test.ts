/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generateMoneyChange}from"../../../modules/Arithmetic/GenerateMoneyChange.js";
import{branchRng,scripted,constant,expectMcq}from"../shared/ScriptRng";
const DIFFICULTIES=["easy","medium","hard"] as const;
let branches=["total_a_cost","change_due","unit_price","split_a_bill"];
describe("generateMoneyChange branch selection",()=>{
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generateMoneyChange("medium", branchRng(index, branches.length));
            expect(dto.subskill).toBe(branches[index]);
            expectMcq(dto);
        });
    }
});
describe("generateMoneyChange total_a_cost",()=>{
    it("totals three lines in cents",()=>{
        let dto=generateMoneyChange("easy", branchRng(0, 4, [0.0, 0.0, 0.0, 0.0, 0.0, 0.0]));
        expect(dto.correct).toBe("0.89");
        expect(dto.latex).toContain("How much does Ali pay");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" price range",()=>{
            expectMcq(generateMoneyChange(difficulty, branchRng(0, 4, [0.9, 0.9, 0.9, 0.5, 0.5, 0.5])));
        });
    }
});
describe("generateMoneyChange change_due",()=>{
    it("subtracts the cost from the note",()=>{
        let dto=generateMoneyChange("medium", branchRng(1, 4, [0.5, 0.5]));
        expect(dto.correct).toBe("9.72");
        expect(dto.latex).toContain("How much change");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" cost and note range",()=>{
            expectMcq(generateMoneyChange(difficulty, branchRng(1, 4, [0.9, 0.9])));
        });
    }
    it("keeps the change positive for the smallest easy cost",()=>{
        let dto=generateMoneyChange("easy", branchRng(1, 4, [0.0, 0.0]));
        expect(Number(dto.correct)).toBeGreaterThanOrEqual(2);
    });
});
describe("generateMoneyChange unit_price",()=>{
    it("divides the total by the count",()=>{
        let dto=generateMoneyChange("medium", branchRng(2, 4, [0.5, 0.5]));
        expect(dto.correct).toBe("3.08");
        expect(dto.latex).toContain("price of one jar");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" count and unit range",()=>{
            expectMcq(generateMoneyChange(difficulty, branchRng(2, 4, [0.9, 0.9])));
        });
    }
});
describe("generateMoneyChange split_a_bill",()=>{
    it("splits the bill equally",()=>{
        let dto=generateMoneyChange("medium", branchRng(3, 4, [0.5, 0.5]));
        expect(dto.correct).toBe("7.60");
        expect(dto.latex).toContain("split equally");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" people and share range",()=>{
            expectMcq(generateMoneyChange(difficulty, branchRng(3, 4, [0.9, 0.9])));
        });
    }
});
describe("generateMoneyChange determinism",()=>{
    it("returns the same question for the same stream",()=>{
        let first=generateMoneyChange("medium", scripted([0.1, 0.2, 0.3]));
        let second=generateMoneyChange("medium", scripted([0.1, 0.2, 0.3]));
        expect(first).toEqual(second);
    });
    it("returns a question for a constant stream",()=>{
        expectMcq(generateMoneyChange("hard", constant(0.5)));
    });
});

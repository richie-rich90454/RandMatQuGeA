import{describe,it,expect}from"vitest";
import{generateStrategyComputation}from"../../../modules/MentalMathematics/GenerateStrategyComputation";
import{strategy}from"../../../main/mental/Strategies";
import{seededRng}from"../../../main/core/Rng";
import{branchRng, constant}from"../shared/ScriptRng";
import{binaryValue}from"./MentalCheck";
let branchSubskills=["near_100", "doubling_halving", "make_ten", "x5_x25_x50"];
describe("generateStrategyComputation branch selection",()=>{
    for(let index=0; index<branchSubskills.length; index++){
        it(`selects the ${branchSubskills[index]} template`,()=>{
            let dto=generateStrategyComputation("medium", branchRng(index, 4));
            expect(dto.subskill).toBe(branchSubskills[index]);
            expect(Number(dto.correct)).toBe(binaryValue(dto.latex));
        });
    }
});
describe("generateStrategyComputation answers",()=>{
    for(let difficulty of ["easy", "medium", "hard"]){
        it(`recomputes the printed expression at ${difficulty}`,()=>{
            for(let seed=1; seed<=50; seed++){
                let dto=generateStrategyComputation(difficulty, seededRng(seed));
                expect(Number(dto.correct)).toBe(binaryValue(dto.latex));
                expect(dto.solution?.[0]).toMatch(/^Strategies: /);
                expect(dto.solution?.[0]).toContain(" and ");
            }
        });
    }
    it("names the primary strategy in the first solution line",()=>{
        let dto=generateStrategyComputation("medium", branchRng(0, 4));
        expect(dto.solution?.[0]).toContain(strategy("near_100")?.label);
    });
    it("survives a constant random source",()=>{
        expect(Number(generateStrategyComputation("hard", constant(0.5)).correct)).toBeGreaterThan(0);
    });
    it("is deterministic for a fixed seed",()=>{
        expect(generateStrategyComputation("medium", seededRng(3))).toEqual(generateStrategyComputation("medium", seededRng(3)));
    });
});

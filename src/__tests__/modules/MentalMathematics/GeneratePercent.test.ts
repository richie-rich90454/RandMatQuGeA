import{describe,it,expect}from"vitest";
import{generatePercent}from"../../../modules/MentalMathematics/GeneratePercent";
import{seededRng}from"../../../main/core/Rng";
import{branchRng} from"../shared/ScriptRng";
import{percentParts}from"./MentalCheck";
let branchSubskills=["percent_anchors", "benchmark_fractions", "percent_anchors"];
describe("generatePercent branch selection",()=>{
    for(let index=0; index<branchSubskills.length; index++){
        it(`selects the template ${index} and keys it exactly`,()=>{
            let dto=generatePercent("medium", branchRng(index, 3));
            expect(dto.subskill).toBe(branchSubskills[index]);
            let[percent, base]=percentParts(dto.latex);
            expect(Number.isInteger(percent*base/100)).toBe(true);
            expect(Number(dto.correct)).toBe(percent*base/100);
        });
    }
});
describe("generatePercent answers",()=>{
    for(let difficulty of ["easy", "medium", "hard"]){
        it(`recomputes every percent exactly at ${difficulty}`,()=>{
            for(let seed=1; seed<=50; seed++){
                let dto=generatePercent(difficulty, seededRng(seed));
                let[percent, base]=percentParts(dto.latex);
                expect(Number.isInteger(percent*base/100)).toBe(true);
                expect(Number(dto.correct)).toBe(percent*base/100);
            }
        });
    }
    it("uses a benchmark fraction for the benchmark branch",()=>{
        for(let seed=1; seed<=40; seed++){
            let dto=generatePercent("medium", branchRng(1, 3, [seed/41]));
            let[percent]=percentParts(dto.latex);
            expect([20, 25, 40, 50, 75]).toContain(percent);
        }
    });
    it("uses the anchor form for the anchor branch",()=>{
        let dto=generatePercent("medium", branchRng(0, 3));
        let[percent, base]=percentParts(dto.latex);
        expect(percent%5).toBe(0);
        expect(base%20).toBe(0);
    });
    it("is deterministic for a fixed seed",()=>{
        expect(generatePercent("medium", seededRng(13))).toEqual(generatePercent("medium", seededRng(13)));
    });
});

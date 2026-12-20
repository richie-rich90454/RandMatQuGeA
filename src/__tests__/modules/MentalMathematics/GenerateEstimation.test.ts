import{describe,it,expect} from"vitest";
import{generateEstimation}from"../../../modules/MentalMathematics/GenerateEstimation";
import{seededRng}from"../../../main/core/Rng";
import{branchRng}from"../shared/ScriptRng";
import{binaryParts}from"./MentalCheck";
import type{QuestionDto}from"../../../types/global";
let modeNames=["closest", "range", "over_under", "order_of_magnitude"];
/**
 * Recomputes the mode's answer from the operands the prompt prints.
 */
function expectedAnswer(dto: QuestionDto, mode: string): string{
    let[a, , b]=binaryParts(dto.latex);
    if (mode==="over_under"){
        let exact=a*b;
        let estimate=Math.round(exact/10)*10;
        if (estimate===exact) estimate+=10;
        let direction=exact>estimate?"over":"under";
        return direction+" by "+Math.abs(exact-estimate);
    }
    let exact=a+b;
    if (mode==="closest") return String(Math.round(exact/100)*100);
    if (mode==="range") return Math.floor(exact/100)*100+" to "+(Math.floor(exact/100)*100+100);
    return String(Math.pow(10, Math.floor(Math.log10(exact))));
}
describe("generateEstimation branch selection",()=>{
    for(let index=0; index<modeNames.length; index++){
        it(`selects ${modeNames[index]} and keys it exactly`,()=>{
            let dto=generateEstimation("medium", branchRng(index, 4));
            expect(dto.subskill).toBe(modeNames[index]);
            expect(dto.correct).toBe(expectedAnswer(dto, modeNames[index]));
        });
    }
});
describe("generateEstimation answers",()=>{
    it("recomputes every mode across seeds",()=>{
        for(let difficulty of ["medium", "hard"]){
            for(let seed=1; seed<=50; seed++){
                let dto=generateEstimation(difficulty, seededRng(seed));
                expect(dto.correct).toBe(expectedAnswer(dto, dto.subskill as string));
            }
        }
    });
    it("offers a bounded interval whose upper bound is a hundred above the lower",()=>{
        for(let seed=1; seed<=50; seed++){
            let dto=generateEstimation("hard", branchRng(1, 4, [seed/50]));
            let match=dto.correct.match(/^(\d+) to (\d+)$/);
            expect(match).not.toBeNull();
            expect(Number(match?.[2])-Number(match?.[1])).toBe(100);
        }
    });
    it("uses the difficulty to change the closest option set",()=>{
        let differs=false;
        for(let seed=1; seed<=60; seed++){
            let easy=generateEstimation("easy", branchRng(0, 4, [seed/60]));
            let hard=generateEstimation("hard", branchRng(0, 4, [seed/60]));
            if (JSON.stringify(easy.choices)!==JSON.stringify(hard.choices)) differs=true;
        }
        expect(differs).toBe(true);
    });
    it("is deterministic for a fixed seed",()=>{
        expect(generateEstimation("medium", seededRng(9))).toEqual(generateEstimation("medium", seededRng(9)));
    });
});

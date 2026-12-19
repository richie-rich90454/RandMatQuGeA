/**
 * @vitest-environment jsdom
 */
import{describe,it,expect}from"vitest";
import{generatePowerSeriesOperations}from"../../../modules/Calculus/GeneratePowerSeriesOperations";
import{seededRng}from"../../../main/core/Rng";
import type{QuestionDto}from"../../../types/global";
function seq(...values: number[]): () => number{
    let index=0;
    return ()=>{
        let value=values[Math.min(index, values.length-1)];
        index++;
        return value;
    };
}
function expectContract(dto: QuestionDto): void{
    expect(dto.choices).toHaveLength(4);
    expect(dto.choices![0]).toBe(dto.correct);
    expect(new Set(dto.choices!).size).toBe(4);
    expect(dto.choices!.filter(option=>option===dto.correct)).toHaveLength(1);
    expect(dto.expectedFormat).toBeTruthy();
    expect(dto.hints!.rungs).toHaveLength(3);
    expect(dto.hints!.concede).toBe("The answer is "+dto.correct+".");
    expect(dto.solution!.length).toBeGreaterThanOrEqual(3);
    expect(dto.misconception).toBeTruthy();
}
describe("generatePowerSeriesOperations",()=>{
    it("is deterministic for a seed",()=>{
        expect(generatePowerSeriesOperations("medium", seededRng(42))).toEqual(generatePowerSeriesOperations("medium", seededRng(42)));
    });
    it("reaches every branch",()=>{
        let selectors=[0, 0.4, 0.8];
        let seen:string[]=[];
        for(let selector of selectors){
            let dto=generatePowerSeriesOperations("medium", seq(selector));
            expectContract(dto);
            seen.push(dto.subskill as string);
        }
        expect(new Set(seen)).toEqual(new Set(["differentiate_term_by_term", "integrate_term_by_term", "radius_preserved"]));
    });
    it("reads the differentiated coefficient as k plus one",()=>{
        let dto=generatePowerSeriesOperations("medium", seq(0));
        expect(dto.subskill).toBe("differentiate_term_by_term");
        expectContract(dto);
        let k=Number(dto.latex.match(/x\^\{(\d+)\}/)![1]);
        expect(dto.correct).toBe(String(k+1));
    });
    it("reads the integrated coefficient as one over k",()=>{
        let dto=generatePowerSeriesOperations("medium", seq(0.4));
        expect(dto.subskill).toBe("integrate_term_by_term");
        expectContract(dto);
        let k=Number(dto.latex.match(/x\^\{(\d+)\}/)![1]);
        expect(dto.correct).toBe(`1/${k}`);
    });
    it("keeps the radius of convergence after differentiation",()=>{
        let dto=generatePowerSeriesOperations("medium", seq(0.8));
        expect(dto.subskill).toBe("radius_preserved");
        expectContract(dto);
        let a=Number(dto.latex.match(/\\frac\{x\^\{n\}\}\{(\d+)\^\{n\}\}/)![1]);
        expect(dto.correct).toBe(String(a));
    });
    it("changes its range with difficulty",()=>{
        let easy=generatePowerSeriesOperations("easy", seq(0.4));
        let hard=generatePowerSeriesOperations("hard", seq(0.4));
        expect(hard.latex).not.toBe(easy.latex);
    });
});

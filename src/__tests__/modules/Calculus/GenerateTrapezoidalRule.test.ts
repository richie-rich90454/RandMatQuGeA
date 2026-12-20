/**
 * @vitest-environment jsdom
 */
import{describe,it,expect}from"vitest";
import{generateTrapezoidalRule}from"../../../modules/Calculus/GenerateTrapezoidalRule";
import{seededRng}from"../../../main/core/Rng";
import{roundTo}from"../../../modules/shared/Numeric";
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
    expect(dto.choices!.every(option=>Number.isFinite(Number(option)))).toBe(true);
    expect(dto.hints!.rungs).toHaveLength(3);
    expect(dto.hints!.concede).toBe("The answer is "+dto.correct+".");
    expect(dto.solution!.length).toBeGreaterThanOrEqual(3);
    expect(dto.misconception).toBeTruthy();
}
describe("generateTrapezoidalRule",()=>{
    it("is deterministic for a seed",()=>{
        expect(generateTrapezoidalRule("medium", seededRng(42))).toEqual(generateTrapezoidalRule("medium", seededRng(42)));
    });
    it("uses the injected rng rather than the global source",()=>{
        let calls=0;
        let rng=()=>{
            calls++;
            return 0.1;
        };
        generateTrapezoidalRule("medium", rng);
        expect(calls).toBeGreaterThan(0);
    });
    it("reaches every branch",()=>{
        let selectors=[0, 0.4, 0.8];
        let seen:string[]=[];
        for(let selector of selectors){
            let dto=generateTrapezoidalRule("medium", seq(selector));
            expectContract(dto);
            seen.push(dto.subskill as string);
        }
        expect(new Set(seen)).toEqual(new Set(["trapezoidal_sum", "error_estimate", "from_table"]));
    });
    it("computes the trapezoidal sum from the printed interval and subinterval count",()=>{
        let dto=generateTrapezoidalRule("medium", seq(0));
        expect(dto.subskill).toBe("trapezoidal_sum");
        expectContract(dto);
        let n=Number(dto.latex.match(/n = (\d+)/)![1]);
        let bounds=dto.latex.match(/\\int_\{(-?\d+)\}\^\{(-?\d+)\}/)!;
        let a=Number(bounds[1]);
        let b=Number(bounds[2]);
        let dx=(b-a)/n;
        let heights:number[]=[];
        for(let i=0; i<=n; i++) heights.push((a+i*dx)*(a+i*dx));
        let middle=0;
        for(let i=1; i<n; i++) middle+=heights[i];
        let trapezoid=(dx/2)*(heights[0]+2*middle+heights[n]);
        expect(Number(dto.correct)).toBe(roundTo(trapezoid, 2));
    });
    it("computes the overestimate as the trapezoid minus the exact integral",()=>{
        let dto=generateTrapezoidalRule("medium", seq(0.4));
        expect(dto.subskill).toBe("error_estimate");
        expectContract(dto);
        let n=Number(dto.latex.match(/n = (\d+)/)![1]);
        let bounds=dto.latex.match(/on \\\( \[(-?\d+), (-?\d+)\] \\\)/)!;
        let a=Number(bounds[1]);
        let b=Number(bounds[2]);
        let dx=(b-a)/n;
        let heights:number[]=[];
        for(let i=0; i<=n; i++) heights.push((a+i*dx)*(a+i*dx));
        let middle=0;
        for(let i=1; i<n; i++) middle+=heights[i];
        let trapezoid=(dx/2)*(heights[0]+2*middle+heights[n]);
        let integral=(b*b*b-a*a*a)/3;
        expect(Number(dto.correct)).toBe(roundTo(trapezoid-integral, 2));
    });
    it("computes the estimate from the printed table of values",()=>{
        let dto=generateTrapezoidalRule("medium", seq(0.8));
        expect(dto.subskill).toBe("from_table");
        expectContract(dto);
        let pairs:[number, number][]=[];
        let pattern=/f\((\d+)\) = (\d+)/g;
        let match=pattern.exec(dto.latex);
        while(match){
            pairs.push([Number(match[1]), Number(match[2])]);
            match=pattern.exec(dto.latex);
        }
        expect(pairs).toHaveLength(4);
        let dx=pairs[1][0]-pairs[0][0];
        let bracket=pairs[0][1]+2*pairs[1][1]+2*pairs[2][1]+pairs[3][1];
        expect(Number(dto.correct)).toBe(roundTo((dx/2)*bracket, 2));
    });
    it("changes its range with difficulty",()=>{
        let easy=generateTrapezoidalRule("easy", seq(0.9));
        let hard=generateTrapezoidalRule("hard", seq(0.9));
        expect(hard.latex).not.toBe(easy.latex);
    });
});

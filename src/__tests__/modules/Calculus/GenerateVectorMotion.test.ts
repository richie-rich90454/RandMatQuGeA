/**
 * @vitest-environment jsdom
 */
import{describe,it,expect}from"vitest";
import{generateVectorMotion}from"../../../modules/Calculus/GenerateVectorMotion";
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
    expect(dto.expectedFormat).toBeTruthy();
    expect(dto.hints!.rungs).toHaveLength(3);
    expect(dto.hints!.concede).toBe("The answer is "+dto.correct+".");
    expect(dto.solution!.length).toBeGreaterThanOrEqual(3);
    expect(dto.misconception).toBeTruthy();
}
describe("generateVectorMotion",()=>{
    it("is deterministic for a seed",()=>{
        expect(generateVectorMotion("medium", seededRng(42))).toEqual(generateVectorMotion("medium", seededRng(42)));
    });
    it("reaches every branch",()=>{
        let selectors=[0, 0.3, 0.6, 0.9];
        let seen:string[]=[];
        for(let selector of selectors){
            let dto=generateVectorMotion("medium", seq(selector));
            expectContract(dto);
            seen.push(dto.subskill as string);
        }
        expect(new Set(seen)).toEqual(new Set(["velocity_vector", "speed", "acceleration_vector", "position_from_velocity"]));
    });
    it("differentiates position to velocity",()=>{
        let dto=generateVectorMotion("medium", seq(0));
        expect(dto.subskill).toBe("velocity_vector");
        expectContract(dto);
        let components=dto.latex.match(/\\langle (\d+)t, (\d+)t\^\{2\} \\rangle/)!;
        let a=Number(components[1]);
        let b=Number(components[2]);
        let t=Number(dto.latex.match(/t = (\d+)/)![1]);
        expect(dto.correct).toBe(`<${a}, ${2*b*t}>`);
    });
    it("takes the magnitude of velocity for speed",()=>{
        let dto=generateVectorMotion("medium", seq(0.3));
        expect(dto.subskill).toBe("speed");
        expectContract(dto);
        let components=dto.latex.match(/\\langle (\d+)t, (\d+)t\^\{2\} \\rangle/)!;
        let p=Number(components[1]);
        let q=Number(components[2]);
        let t=Number(dto.latex.match(/t = (\d+)/)![1]);
        let vy=2*q*t;
        expect(dto.correct).toBe(String(roundTo(Math.sqrt(p*p+vy*vy), 2)));
    });
    it("differentiates twice for acceleration",()=>{
        let dto=generateVectorMotion("medium", seq(0.6));
        expect(dto.subskill).toBe("acceleration_vector");
        expectContract(dto);
        let components=dto.latex.match(/\\langle (\d+)t\^\{2\}, (\d+)t\^\{3\} \\rangle/)!;
        let a=Number(components[1]);
        let b=Number(components[2]);
        let t=Number(dto.latex.match(/t = (\d+)/)![1]);
        expect(dto.correct).toBe(`<${2*a}, ${6*b*t}>`);
    });
    it("integrates velocity and adds the initial position",()=>{
        let dto=generateVectorMotion("medium", seq(0.9));
        expect(dto.subskill).toBe("position_from_velocity");
        expectContract(dto);
        let velocity=dto.latex.match(/\\mathbf\{v\}\(t\) = \\langle (\d+), (\d+)t \\rangle/)!;
        let a=Number(velocity[1]);
        let b=Number(velocity[2]);
        let initial=dto.latex.match(/\\mathbf\{r\}\(0\) = \\langle (\d+), (\d+) \\rangle/)!;
        let c=Number(initial[1]);
        let d=Number(initial[2]);
        let t=Number(dto.latex.match(/t = (\d+)/)![1]);
        expect(dto.correct).toBe(`<${c+a*t}, ${d+(b/2)*t*t}>`);
    });
    it("changes its range with difficulty",()=>{
        let easy=generateVectorMotion("easy", seq(0.9));
        let hard=generateVectorMotion("hard", seq(0.9));
        expect(hard.latex).not.toBe(easy.latex);
    });
});

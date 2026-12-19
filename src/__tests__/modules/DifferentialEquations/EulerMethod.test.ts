import{describe,it,expect}from"vitest";
import Fraction from "fraction.js";
import{generateEulerMethod}from"../../../modules/DifferentialEquations/EulerMethod";
import{seededRng}from"../../../main/core/Rng";
import type{QuestionDto}from"../../../types/global";

const DIFFICULTIES=["easy","medium","hard"];

function slopeOf(dto: QuestionDto): {ax: number, ay: number}{
    let text=dto.latex.match(/\\frac\{dy\}\{dx\}=(.+?) \\\)/)![1];
    if (text==="x+y") return {ax:1, ay:1};
    if (text==="2x-y") return {ax:2, ay:-1};
    return {ax:1, ay:2};
}

function independentEuler(dto: QuestionDto): number{
    let h=Number(dto.latex.match(/h=([\d.]+)/)![1]);
    let steps=Number(dto.latex.match(/taking (\d+) steps/)![1]);
    let initial=dto.latex.match(/y\((\d+)\)=(\d+)/)!;
    let {ax, ay}=slopeOf(dto);
    let x=new Fraction(initial[1]);
    let y=new Fraction(initial[2]);
    let step=new Fraction(String(h));
    for(let i=0; i<steps; i++){
        let slope=new Fraction(ax).mul(x).add(new Fraction(ay).mul(y));
        y=y.add(step.mul(slope));
        x=x.add(step);
    }
    return y.valueOf();
}

describe("generateEulerMethod determinism",()=>{
    it("reproduces the same question for the same seed",()=>{
        expect(generateEulerMethod("medium", seededRng(51))).toEqual(generateEulerMethod("medium", seededRng(51)));
    });
    it("changes the question for a different seed",()=>{
        let questions=new Set<string>();
        for(let seed=1; seed<=10; seed++) questions.add(JSON.stringify(generateEulerMethod("hard", seededRng(seed))));
        expect(questions.size).toBeGreaterThan(1);
    });
});

describe("generateEulerMethod answer verification",()=>{
    for(let difficulty of DIFFICULTIES){
        it(`the printed value is the Euler iterate at ${difficulty}`,()=>{
            for(let seed=1; seed<=8; seed++){
                let dto=generateEulerMethod(difficulty, seededRng(seed));
                expect(dto.subskill).toBe("euler_steps");
                expect(dto.correct).toMatch(/^-?\d+\.\d{4}$/);
                expect(Number(dto.correct)).toBeCloseTo(independentEuler(dto), 9);
                let target=dto.latex.match(/y\(([\d.]+)\)/)![1];
                let steps=Number(dto.latex.match(/taking (\d+) steps/)![1]);
                let h=Number(dto.latex.match(/h=([\d.]+)/)![1]);
                let x0=Number(dto.latex.match(/y\((\d+)\)=/)![1]);
                expect(Number(target)).toBeCloseTo(x0+steps*h, 9);
            }
        });
    }
});

describe("generateEulerMethod contract",()=>{
    it("fills the DTO",()=>{
        let dto=generateEulerMethod("medium", seededRng(3));
        expect(dto.choices).toHaveLength(4);
        expect(dto.choices![0]).toBe(dto.correct);
        expect(new Set(dto.choices).size).toBe(4);
        expect(dto.expectedFormat).toBeTruthy();
        expect(dto.hints?.rungs).toHaveLength(3);
        expect(dto.hints?.concede).toContain(dto.correct);
        expect(dto.solution!.length).toBeGreaterThan(0);
        expect(dto.misconception!.length).toBeGreaterThan(0);
    });
});

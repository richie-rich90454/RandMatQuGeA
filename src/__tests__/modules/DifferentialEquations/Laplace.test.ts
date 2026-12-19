import{describe,it,expect}from"vitest";
import{generateLaplace}from"../../../modules/DifferentialEquations/Laplace";
import{seededRng}from"../../../main/core/Rng";
import{branchRng, deLatexToMath, derivativeOf, evaluateAt, integrate}from"./deTestUtils";
import type{QuestionDto}from"../../../types/global";

const BRANCHES=["forward_transform","inverse_transform","first_order_ivp","second_order_ivp"];
const DIFFICULTIES=["easy","medium","hard"];

function generate(branch: number, difficulty: string, seed: number): QuestionDto{
    return generateLaplace(difficulty, branchRng(branch, BRANCHES.length, seed));
}

describe("generateLaplace determinism",()=>{
    it("reproduces the same question for the same seed",()=>{
        expect(generateLaplace("medium", seededRng(71))).toEqual(generateLaplace("medium", seededRng(71)));
    });
    it("changes the question for a different seed",()=>{
        let questions=new Set<string>();
        for(let seed=1; seed<=10; seed++) questions.add(JSON.stringify(generateLaplace("hard", seededRng(seed))));
        expect(questions.size).toBeGreaterThan(1);
    });
});

describe("generateLaplace answer verification",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        for(let difficulty of DIFFICULTIES){
            it(`${BRANCHES[branch]} at ${difficulty} is correct`,()=>{
                let dto=generate(branch, difficulty, 19);
                expect(dto.subskill).toBe(BRANCHES[branch]);
                if (BRANCHES[branch]==="forward_transform"){
                    let fLatex=dto.latex.match(/f\(t\)=(.+?) \\\)/)![1];
                    let fExpr=deLatexToMath(fLatex);
                    let FExpr=deLatexToMath(dto.correct);
                    let f=(t: number): number=>evaluateAt(fExpr, {t});
                    for(let s of [6, 8]){
                        let numeric=integrate(t=>Math.exp(-s*t)*f(t), 12);
                        expect(numeric).toBeCloseTo(evaluateAt(FExpr, {s}), 4);
                    }
                }
                else if (BRANCHES[branch]==="inverse_transform"){
                    let FLatex=dto.latex.match(/F\(s\)=(.+?) \\\)/)![1];
                    let FExpr=deLatexToMath(FLatex);
                    let fExpr=deLatexToMath(dto.correct);
                    let f=(t: number): number=>evaluateAt(fExpr, {t});
                    for(let s of [10, 12]){
                        let numeric=integrate(t=>Math.exp(-s*t)*f(t), 12);
                        expect(numeric).toBeCloseTo(evaluateAt(FExpr, {s}), 4);
                    }
                }
                else if (BRANCHES[branch]==="first_order_ivp"){
                    let a=Number(dto.latex.match(/y'\+(\d+)y=0/)![1]);
                    let y0=Number(dto.latex.match(/y\(0\)=(\d+)/)![1]);
                    let y=deLatexToMath(dto.correct);
                    let dy=derivativeOf(y, "t");
                    expect(evaluateAt(y, {t:0})).toBeCloseTo(y0, 9);
                    for(let t of [0.3, 1.2]){
                        let scope={t};
                        expect(evaluateAt(dy, scope)+a*evaluateAt(y, scope)).toBeCloseTo(0, 8);
                    }
                }
                else{
                    let k=Math.sqrt(Number(dto.latex.match(/y''\+(\d+)y=0/)![1]));
                    let y0=Number(dto.latex.match(/y\(0\)=(\d+)/)![1]);
                    let v0=Number(dto.latex.match(/y'\(0\)=(-?\d+)/)![1]);
                    let y=deLatexToMath(dto.correct);
                    let dy=derivativeOf(y, "t");
                    let ddy=derivativeOf(y, "t", 2);
                    expect(evaluateAt(y, {t:0})).toBeCloseTo(y0, 9);
                    expect(evaluateAt(dy, {t:0})).toBeCloseTo(v0, 9);
                    for(let t of [0.3, 1.2]){
                        let scope={t};
                        expect(evaluateAt(ddy, scope)+k*k*evaluateAt(y, scope)).toBeCloseTo(0, 8);
                    }
                }
            });
        }
    }
});

describe("generateLaplace contract",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        it(`${BRANCHES[branch]} fills the DTO`,()=>{
            let dto=generate(branch, "medium", 5);
            expect(dto.choices).toHaveLength(4);
            expect(dto.choices![0]).toBe(dto.correct);
            expect(new Set(dto.choices).size).toBe(4);
            expect(dto.expectedFormat).toBeTruthy();
            expect(dto.hints?.rungs).toHaveLength(3);
            expect(dto.hints?.concede).toContain(dto.correct);
            expect(dto.solution!.length).toBeGreaterThan(0);
            expect(dto.misconception!.length).toBeGreaterThan(0);
        });
    }
});

import{describe,it,expect}from"vitest";
import{generateSeparable}from"../../../modules/DifferentialEquations/Separable";
import{seededRng}from"../../../main/core/Rng";
import{branchRng, deLatexToMath, derivativeOf, evaluateAt}from"./deTestUtils";
import type{QuestionDto}from"../../../types/global";

const BRANCHES=["general_exponential","particular_exponential","general_quadratic"];
const DIFFICULTIES=["easy","medium","hard"];

function generate(branch: number, difficulty: string, seed: number): QuestionDto{
    return generateSeparable(difficulty, branchRng(branch, BRANCHES.length, seed));
}

describe("generateSeparable determinism",()=>{
    it("reproduces the same question for the same seed",()=>{
        expect(generateSeparable("medium", seededRng(7))).toEqual(generateSeparable("medium", seededRng(7)));
    });
    it("changes the question for a different seed",()=>{
        expect(generateSeparable("hard", seededRng(7))).not.toEqual(generateSeparable("hard", seededRng(99)));
    });
});

describe("generateSeparable answer verification",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        for(let difficulty of DIFFICULTIES){
            it(`${BRANCHES[branch]} at ${difficulty} satisfies the printed equation`,()=>{
                let dto=generate(branch, difficulty, 3);
                expect(dto.subskill).toBe(BRANCHES[branch]);
                let yExpr=deLatexToMath(dto.correct);
                let dyExpr=derivativeOf(yExpr, "x");
                if (BRANCHES[branch]==="general_quadratic"){
                    let coefficient=Number(dto.latex.match(/\\frac\{dy\}\{dx\}=(\d+)x y/)![1]);
                    for(let x of [0.3, 1.1]){
                        let scope={x, C:1.7};
                        let y=evaluateAt(yExpr, scope);
                        expect(evaluateAt(dyExpr, scope)).toBeCloseTo(coefficient*x*y, 9);
                    }
                }
                else{
                    let k=Number(dto.latex.match(/\\frac\{dy\}\{dx\}=(\d+)y/)![1]);
                    for(let x of [0.3, 1.1]){
                        let scope={x, C:1.7};
                        let y=evaluateAt(yExpr, scope);
                        expect(evaluateAt(dyExpr, scope)).toBeCloseTo(k*y, 9);
                    }
                }
                if (BRANCHES[branch]==="particular_exponential"){
                    let y0=Number(dto.latex.match(/y\(0\)=(\d+)/)![1]);
                    expect(evaluateAt(yExpr, {x:0})).toBeCloseTo(y0, 9);
                }
            });
        }
    }
});

describe("generateSeparable contract",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        it(`${BRANCHES[branch]} fills the DTO`,()=>{
            let dto=generate(branch, "medium", 5);
            expect(dto.latex.length).toBeGreaterThan(0);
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

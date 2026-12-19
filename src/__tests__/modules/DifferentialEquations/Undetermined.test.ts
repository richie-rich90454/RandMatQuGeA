import{describe,it,expect}from"vitest";
import{generateUndetermined}from"../../../modules/DifferentialEquations/Undetermined";
import{seededRng}from"../../../main/core/Rng";
import{branchRng, deLatexToMath, derivativeOf, evaluateAt}from"./deTestUtils";
import type{QuestionDto}from"../../../types/global";

const BRANCHES=["polynomial_forcing","exponential_forcing","resonant_forcing","trigonometric_forcing"];
const DIFFICULTIES=["easy","medium","hard"];

function generate(branch: number, difficulty: string, seed: number): QuestionDto{
    return generateUndetermined(difficulty, branchRng(branch, BRANCHES.length, seed));
}

function coefficient(token: string): number{
    if (token==="+") return 1;
    if (token==="-") return -1;
    return Number(token);
}

function parseEquation(dto: QuestionDto): {b: number, c: number, forcing: string}{
    let equation=dto.latex.match(/\\\( (.*?) \\\)/)![1];
    let split=equation.indexOf("=");
    let left=equation.slice(0, split);
    let forcing=equation.slice(split+1);
    let first=left.match(/([+-]\d*)y'/);
    let b=first?coefficient(first[1]):0;
    let after=left.replace(/([+-]\d*)y'/, "");
    let second=after.match(/([+-]\d*)y/);
    let c=second?coefficient(second[1]):0;
    return {b, c, forcing};
}

describe("generateUndetermined determinism",()=>{
    it("reproduces the same question for the same seed",()=>{
        expect(generateUndetermined("medium", seededRng(31))).toEqual(generateUndetermined("medium", seededRng(31)));
    });
    it("changes the question for a different seed",()=>{
        expect(generateUndetermined("hard", seededRng(31))).not.toEqual(generateUndetermined("hard", seededRng(32)));
    });
});

describe("generateUndetermined answer verification",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        for(let difficulty of DIFFICULTIES){
            it(`${BRANCHES[branch]} at ${difficulty} satisfies the printed equation`,()=>{
                let dto=generate(branch, difficulty, 13);
                expect(dto.subskill).toBe(BRANCHES[branch]);
                let {b, c, forcing}=parseEquation(dto);
                let y=deLatexToMath(dto.correct);
                let dy=derivativeOf(y, "x");
                let ddy=derivativeOf(y, "x", 2);
                let g=deLatexToMath(forcing);
                for(let x of [0.35, 1.2]){
                    let scope={x, C_1:0.6, C_2:-0.9};
                    let residual=evaluateAt(ddy, scope)+b*evaluateAt(dy, scope)+c*evaluateAt(y, scope)-evaluateAt(g, scope);
                    expect(residual).toBeCloseTo(0, 7);
                }
            });
        }
    }
});

describe("generateUndetermined contract",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        it(`${BRANCHES[branch]} fills the DTO`,()=>{
            let dto=generate(branch, "hard", 3);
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

import{describe,it,expect}from"vitest";
import{generateSecondHomogeneous}from"../../../modules/DifferentialEquations/SecondHomogeneous";
import{seededRng}from"../../../main/core/Rng";
import{branchRng, deLatexToMath, derivativeOf, evaluateAt}from"./deTestUtils";
import type{QuestionDto}from"../../../types/global";

const BRANCHES=["distinct_real_roots","repeated_root","complex_roots"];
const DIFFICULTIES=["easy","medium","hard"];

function generate(branch: number, difficulty: string, seed: number): QuestionDto{
    return generateSecondHomogeneous(difficulty, branchRng(branch, BRANCHES.length, seed));
}

function coefficient(token: string): number{
    if (token==="+") return 1;
    if (token==="-") return -1;
    return Number(token);
}

function equationCoefficients(dto: QuestionDto): {b: number, c: number}{
    let rest=dto.latex.match(/y''(.*)=0/)![1];
    let first=rest.match(/([+-]\d*)y'/);
    let b=first?coefficient(first[1]):0;
    let after=rest.replace(/([+-]\d*)y'/, "");
    let second=after.match(/([+-]\d*)y/);
    let c=second?coefficient(second[1]):0;
    return {b, c};
}

describe("generateSecondHomogeneous determinism",()=>{
    it("reproduces the same question for the same seed",()=>{
        expect(generateSecondHomogeneous("medium", seededRng(21))).toEqual(generateSecondHomogeneous("medium", seededRng(21)));
    });
    it("changes the question for a different seed",()=>{
        expect(generateSecondHomogeneous("hard", seededRng(21))).not.toEqual(generateSecondHomogeneous("hard", seededRng(22)));
    });
});

describe("generateSecondHomogeneous answer verification",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        for(let difficulty of DIFFICULTIES){
            it(`${BRANCHES[branch]} at ${difficulty} solves the printed equation`,()=>{
                let dto=generate(branch, difficulty, 6);
                expect(dto.subskill).toBe(BRANCHES[branch]);
                let {b, c}=equationCoefficients(dto);
                let y=deLatexToMath(dto.correct);
                let dy=derivativeOf(y, "x");
                let ddy=derivativeOf(y, "x", 2);
                for(let x of [0.4, 1.3]){
                    let scope={x, C_1:0.7, C_2:-1.2};
                    let residual=evaluateAt(ddy, scope)+b*evaluateAt(dy, scope)+c*evaluateAt(y, scope);
                    expect(residual).toBeCloseTo(0, 8);
                }
            });
        }
    }
});

describe("generateSecondHomogeneous contract",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        it(`${BRANCHES[branch]} fills the DTO`,()=>{
            let dto=generate(branch, "easy", 8);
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

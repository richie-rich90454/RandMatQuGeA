import{describe,it,expect}from"vitest";
import{generateLinearFirst}from"../../../modules/DifferentialEquations/LinearFirst";
import{seededRng}from"../../../main/core/Rng";
import{branchRng, deLatexToMath, derivativeOf, evaluateAt}from"./deTestUtils";
import type{QuestionDto}from"../../../types/global";

const BRANCHES=["constant_forcing","polynomial_forcing","exponential_forcing","particular_constant"];
const DIFFICULTIES=["easy","medium","hard"];

function generate(branch: number, difficulty: string, seed: number): QuestionDto{
    return generateLinearFirst(difficulty, branchRng(branch, BRANCHES.length, seed));
}

function coefficientOfY(dto: QuestionDto): number{
    let match=dto.latex.match(/y'\+(\d*)y/);
    let digits=match![1];
    return digits===""?1:Number(digits);
}

describe("generateLinearFirst determinism",()=>{
    it("reproduces the same question for the same seed",()=>{
        expect(generateLinearFirst("medium", seededRng(11))).toEqual(generateLinearFirst("medium", seededRng(11)));
    });
    it("changes the question for a different seed",()=>{
        expect(generateLinearFirst("easy", seededRng(11))).not.toEqual(generateLinearFirst("easy", seededRng(12)));
    });
});

describe("generateLinearFirst answer verification",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        for(let difficulty of DIFFICULTIES){
            it(`${BRANCHES[branch]} at ${difficulty} satisfies the printed equation`,()=>{
                let dto=generate(branch, difficulty, 4);
                expect(dto.subskill).toBe(BRANCHES[branch]);
                let a=coefficientOfY(dto);
                let q="";
                if (BRANCHES[branch]==="polynomial_forcing"){
                    let match=dto.latex.match(/y'\+y=(\d+)x\+(\d+)/)!;
                    q=`${match[1]}*x+${match[2]}`;
                }
                else if (BRANCHES[branch]==="exponential_forcing"){
                    let match=dto.latex.match(/y'\+\d*y=(\d+)e\^\{(\d+)x\}/)!;
                    q=`${match[1]}*e^(${match[2]}*x)`;
                }
                else{
                    let match=dto.latex.match(/y'\+\d*y=(\d+)\s*\\\)/)!;
                    q=match[1];
                }
                let yExpr=deLatexToMath(dto.correct);
                let dyExpr=derivativeOf(yExpr, "x");
                for(let x of [0.2, 0.9]){
                    let scope={x, C:1.3};
                    let y=evaluateAt(yExpr, scope);
                    let dy=evaluateAt(dyExpr, scope);
                    expect(dy+a*y).toBeCloseTo(evaluateAt(q, {x}), 9);
                }
                if (BRANCHES[branch]==="particular_constant"){
                    let y0=Number(dto.latex.match(/y\(0\)=(\d+)/)![1]);
                    expect(evaluateAt(yExpr, {x:0})).toBeCloseTo(y0, 9);
                }
            });
        }
    }
});

describe("generateLinearFirst contract",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        it(`${BRANCHES[branch]} fills the DTO`,()=>{
            let dto=generate(branch, "hard", 9);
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

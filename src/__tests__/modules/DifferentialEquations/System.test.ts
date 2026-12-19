import{describe,it,expect}from"vitest";
import{generateSystem}from"../../../modules/DifferentialEquations/System";
import{seededRng}from"../../../main/core/Rng";
import{branchRng}from"./deTestUtils";
import type{QuestionDto}from"../../../types/global";

const BRANCHES=["distinct_real_eigenvalues","repeated_eigenvalue","complex_eigenvalues"];
const DIFFICULTIES=["easy","medium","hard"];

function generate(branch: number, difficulty: string, seed: number): QuestionDto{
    return generateSystem(difficulty, branchRng(branch, BRANCHES.length, seed));
}

function matrixOf(dto: QuestionDto): {a: number, b: number, c: number, d: number}{
    let match=dto.latex.match(/begin\{pmatrix\}(-?\d+)&(-?\d+)\\\\(-?\d+)&(-?\d+)\\end/)!;
    return {a:Number(match[1]), b:Number(match[2]), c:Number(match[3]), d:Number(match[4])};
}

describe("generateSystem determinism",()=>{
    it("reproduces the same question for the same seed",()=>{
        expect(generateSystem("medium", seededRng(41))).toEqual(generateSystem("medium", seededRng(41)));
    });
    it("changes the question for a different seed",()=>{
        expect(generateSystem("easy", seededRng(41))).not.toEqual(generateSystem("easy", seededRng(42)));
    });
});

describe("generateSystem answer verification",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        for(let difficulty of DIFFICULTIES){
            it(`${BRANCHES[branch]} at ${difficulty} names the eigenvalues of the printed matrix`,()=>{
                let dto=generate(branch, difficulty, 17);
                expect(dto.subskill).toBe(BRANCHES[branch]);
                let {a, b, c, d}=matrixOf(dto);
                let trace=a+d;
                let determinant=a*d-b*c;
                if (BRANCHES[branch]==="distinct_real_eigenvalues"){
                    let match=dto.correct.match(/\\lambda_1=(-?\d+),\\ \\lambda_2=(-?\d+)/)!;
                    let l1=Number(match[1]);
                    let l2=Number(match[2]);
                    expect(l1).not.toBe(l2);
                    for(let lambda of [l1, l2]){
                        expect(lambda*lambda-trace*lambda+determinant).toBeCloseTo(0, 9);
                    }
                }
                else if (BRANCHES[branch]==="repeated_eigenvalue"){
                    let lambda=Number(dto.correct.match(/\\lambda=(-?\d+)/)![1]);
                    expect(trace*trace-4*determinant).toBeCloseTo(0, 9);
                    expect(lambda).toBeCloseTo(trace/2, 9);
                }
                else{
                    let match=dto.correct.match(/\\lambda=(-?\d+)\\pm (i|\d+i)/)!;
                    let alpha=Number(match[1]);
                    let beta=match[2]==="i"?1:Number(match[2].replace("i", ""));
                    expect(trace).toBeCloseTo(2*alpha, 9);
                    expect(determinant).toBeCloseTo(alpha*alpha+beta*beta, 9);
                    expect(trace*trace-4*determinant).toBeLessThan(0);
                }
            });
        }
    }
});

describe("generateSystem contract",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        it(`${BRANCHES[branch]} fills the DTO`,()=>{
            let dto=generate(branch, "medium", 2);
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

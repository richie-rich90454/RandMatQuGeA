import{describe,it,expect}from"vitest";
import{generateLogistic}from"../../../modules/DifferentialEquations/Logistic";
import{seededRng}from"../../../main/core/Rng";
import{branchRng}from"./deTestUtils";
import type{QuestionDto}from"../../../types/global";

const BRANCHES=["solve_ivp","carrying_capacity","fastest_growth","equilibria"];
const DIFFICULTIES=["easy","medium","hard"];

function generate(branch: number, difficulty: string, seed: number): QuestionDto{
    return generateLogistic(difficulty, branchRng(branch, BRANCHES.length, seed));
}

function capacityOf(dto: QuestionDto): number{
    return Number(dto.latex.match(/1-\\frac\{P\}\{(\d+)\}/)![1]);
}

describe("generateLogistic determinism",()=>{
    it("reproduces the same question for the same seed",()=>{
        expect(generateLogistic("medium", seededRng(61))).toEqual(generateLogistic("medium", seededRng(61)));
    });
    it("changes the question for a different seed",()=>{
        expect(generateLogistic("hard", seededRng(61))).not.toEqual(generateLogistic("hard", seededRng(62)));
    });
});

describe("generateLogistic answer verification",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        for(let difficulty of DIFFICULTIES){
            it(`${BRANCHES[branch]} at ${difficulty} is consistent with the printed equation`,()=>{
                let dto=generate(branch, difficulty, 23);
                expect(dto.subskill).toBe(BRANCHES[branch]);
                let capacity=capacityOf(dto);
                let rate=Number(dto.latex.match(/=(\d+)P\(/)![1]);
                if (BRANCHES[branch]==="solve_ivp"){
                    let match=dto.correct.match(/\\frac\{(\d+)\}\{1\+(\d*)e\^\{-(\d+)t\}\}/)!;
                    expect(Number(match[1])).toBe(capacity);
                    let constant=match[2]===""?1:Number(match[2]);
                    expect(Number(match[3])).toBe(rate);
                    let initial=Number(dto.latex.match(/P\(0\)=(\d+)/)![1]);
                    let population=(t: number): number=>capacity/(1+constant*Math.exp(-rate*t));
                    expect(population(0)).toBeCloseTo(initial, 9);
                    for(let t of [0.3, 1.4]){
                        let numeric=(population(t+1e-6)-population(t-1e-6))/2e-6;
                        expect(numeric).toBeCloseTo(rate*population(t)*(1-population(t)/capacity), 5);
                    }
                }
                else if (BRANCHES[branch]==="carrying_capacity"){
                    expect(dto.correct).toBe(String(capacity));
                }
                else if (BRANCHES[branch]==="fastest_growth"){
                    expect(dto.correct).toBe(String(capacity/2));
                }
                else{
                    expect(dto.correct).toBe(`P=0,\\ P=${capacity}`);
                }
            });
        }
    }
});

describe("generateLogistic contract",()=>{
    for(let branch=0; branch<BRANCHES.length; branch++){
        it(`${BRANCHES[branch]} fills the DTO`,()=>{
            let dto=generate(branch, "medium", 7);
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

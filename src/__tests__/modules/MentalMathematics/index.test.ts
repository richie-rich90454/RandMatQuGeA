import{describe,it,expect}from"vitest";
import*as mental from"../../../modules/MentalMathematics/index";
import{seededRng}from"../../../main/core/Rng";
import type{QuestionDto}from"../../../types/global";
type Generator=(difficulty?: string, rng?: ()=>number)=>QuestionDto;
let generators: [string, Generator][]=[
    ["generateFactDrill", mental.generateFactDrill],
    ["generateStrategyComputation", mental.generateStrategyComputation],
    ["generateEstimation", mental.generateEstimation],
    ["generateNumberTalk", mental.generateNumberTalk],
    ["generatePercent", mental.generatePercent],
    ["generateSquares", mental.generateSquares]
];
describe("MentalMathematics index exports",()=>{
    it("re-exports all six generators as functions",()=>{
        for(let[name, generator]of generators){
            expect(typeof generator, name).toBe("function");
        }
    });
    it("each exported generator returns a populated question",()=>{
        for(let[name, generator]of generators){
            let dto=generator("medium", seededRng(11));
            expect(dto.latex.length, name).toBeGreaterThan(0);
            expect(dto.correct.length, name).toBeGreaterThan(0);
            expect(dto.choices, name).toHaveLength(4);
        }
    });
});

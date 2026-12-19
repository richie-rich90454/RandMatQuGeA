import{describe,it,expect}from"vitest";
import{generateFactDrill}from"../../../modules/MentalMathematics/GenerateFactDrill";
import{generateStrategyComputation}from"../../../modules/MentalMathematics/GenerateStrategyComputation";
import{generateEstimation}from"../../../modules/MentalMathematics/GenerateEstimation";
import{generateNumberTalk}from"../../../modules/MentalMathematics/GenerateNumberTalk";
import{generatePercent}from"../../../modules/MentalMathematics/GeneratePercent";
import{generateSquares}from"../../../modules/MentalMathematics/GenerateSquares";
import{allStrategies}from"../../../main/mental/Strategies";
import{seededRng}from"../../../main/core/Rng";
import type{QuestionDto}from"../../../types/global";
type Generator=(difficulty?: string, rng?: ()=>number)=>QuestionDto;
let generators: [string, Generator][]=[
    ["mental_facts", generateFactDrill],
    ["mental_strategies", generateStrategyComputation],
    ["mental_estimation", generateEstimation],
    ["mental_number_talk", generateNumberTalk],
    ["mental_percent", generatePercent],
    ["mental_squares", generateSquares]
];
let difficulties=["easy", "medium", "hard"];
let allowedSubskills=new Set<string>([
    ...allStrategies().map(item=>item.id),
    "problem_string",
    "closest",
    "range",
    "over_under",
    "order_of_magnitude"
]);
/**
 * The identity an option is compared by, so two spellings of one number count
 * as one option rather than as two.
 */
function optionKey(option: string): string{
    let value=Number(option);
    if (Number.isFinite(value)) return "n:"+value;
    return "t:"+option.trim().toLowerCase();
}
describe("the MentalMathematics option and hint contract",()=>{
    for(let[name, generate]of generators){
        it(`${name} offers four distinct options with one correct and a three-rung ladder`,()=>{
            for(let difficulty of difficulties){
                for(let seed=1; seed<=25; seed++){
                    let dto=generate(difficulty, seededRng(seed));
                    let choices=dto.choices as string[];
                    expect(choices, name).toHaveLength(4);
                    expect(choices[0], name).toBe(dto.correct);
                    expect(new Set(choices.map(optionKey)).size, name).toBe(4);
                    expect(dto.hints?.rungs, name).toHaveLength(3);
                    expect(dto.hints?.concede, name).toContain(dto.correct);
                    expect(allowedSubskills.has(dto.subskill as string), name+" "+dto.subskill).toBe(true);
                    expect(dto.solution?.length, name).toBeGreaterThan(0);
                }
            }
        });
    }
    for(let[name, generate]of generators){
        it(`${name} is deterministic for a fixed seed`,()=>{
            let first=generate("medium", seededRng(2024));
            let second=generate("medium", seededRng(2024));
            expect(first, name).toEqual(second);
        });
    }
});

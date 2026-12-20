import{describe,it,expect}from"vitest";
import{generateSeparable}from"../../../modules/DifferentialEquations/Separable";
import{generateLinearFirst}from"../../../modules/DifferentialEquations/LinearFirst";
import{generateSecondHomogeneous}from"../../../modules/DifferentialEquations/SecondHomogeneous";
import{generateUndetermined}from"../../../modules/DifferentialEquations/Undetermined";
import{generateLaplace}from"../../../modules/DifferentialEquations/Laplace";
import{generateSystem}from"../../../modules/DifferentialEquations/System";
import{generateEulerMethod}from"../../../modules/DifferentialEquations/EulerMethod";
import{generateLogistic}from"../../../modules/DifferentialEquations/Logistic";
import{seededRng}from"../../../main/core/Rng";
import{validateMcq, MCQ_CODES}from"../../oracle/Mcq";
import type{QuestionDto}from"../../../types/global";

const GENERATORS: [string, (difficulty?: string, rng?: ()=>number)=>QuestionDto][]=[
    ["de_separable", generateSeparable],
    ["de_linear_first", generateLinearFirst],
    ["de_second_homogeneous", generateSecondHomogeneous],
    ["de_undetermined", generateUndetermined],
    ["de_laplace", generateLaplace],
    ["de_system", generateSystem],
    ["de_euler_method", generateEulerMethod],
    ["de_logistic", generateLogistic]
];

const DIFFICULTIES=["easy","medium","hard"];
const SEEDS=30;

async function gatedFindings(dto: QuestionDto): Promise<string[]>{
    let findings=await validateMcq(dto);
    return findings.filter(f=>f.code!==MCQ_CODES.correctNotFirst).map(f=>f.code+": "+f.message);
}

describe("the Differential Equations option sets",()=>{
    for(let [topicId, generate] of GENERATORS){
        it(`${topicId} offers four options with one correct at every difficulty`,async()=>{
            let failures:string[]=[];
            for(let difficulty of DIFFICULTIES){
                for(let seed=1; seed<=SEEDS; seed++){
                    let dto=generate(difficulty, seededRng(seed));
                    expect(dto.choices![0]).toBe(dto.correct);
                    let findings=await gatedFindings(dto);
                    if (findings.length>0) failures.push(topicId+"/"+difficulty+"/seed"+seed+": "+findings.join(" | "));
                }
            }
            expect(failures).toEqual([]);
        }, 180000);
    }
});

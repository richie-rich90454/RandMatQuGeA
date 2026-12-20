import{describe,it,expect}from"vitest";
import{seededRng}from"../../../main/core/Rng";
import{validateMcq, MCQ_CODES}from"../../oracle/Mcq";
import type{QuestionDto}from"../../../types/global";
import{generateMvcPartial}from"../../../modules/MultivariableCalculus/GeneratePartialDerivatives";
import{generateMvcGradient}from"../../../modules/MultivariableCalculus/GenerateGradient";
import{generateMvcLagrange}from"../../../modules/MultivariableCalculus/GenerateLagrange";
import{generateMvcDoubleIntegral}from"../../../modules/MultivariableCalculus/GenerateDoubleIntegral";
import{generateMvcPolarIntegral}from"../../../modules/MultivariableCalculus/GeneratePolarIntegral";
import{generateMvcTripleIntegral}from"../../../modules/MultivariableCalculus/GenerateTripleIntegral";
import{generateMvcJacobian}from"../../../modules/MultivariableCalculus/GenerateJacobian";
import{generateMvcLineIntegral}from"../../../modules/MultivariableCalculus/GenerateLineIntegral";
import{generateMvcGreen}from"../../../modules/MultivariableCalculus/GenerateGreen";
import{generateMvcSurfaceIntegral}from"../../../modules/MultivariableCalculus/GenerateSurfaceIntegral";
import{generateMvcStokesDivergence}from"../../../modules/MultivariableCalculus/GenerateStokesDivergence";

const GENERATORS: [string, (difficulty?: string, rng?: ()=>number)=>QuestionDto][]=[
    ["mvc_partial", generateMvcPartial],
    ["mvc_gradient", generateMvcGradient],
    ["mvc_lagrange", generateMvcLagrange],
    ["mvc_double_integral", generateMvcDoubleIntegral],
    ["mvc_polar_integral", generateMvcPolarIntegral],
    ["mvc_triple_integral", generateMvcTripleIntegral],
    ["mvc_jacobian", generateMvcJacobian],
    ["mvc_line_integral", generateMvcLineIntegral],
    ["mvc_green", generateMvcGreen],
    ["mvc_surface_integral", generateMvcSurfaceIntegral],
    ["mvc_stokes_divergence", generateMvcStokesDivergence]
];

describe("the Multivariable generators' option sets survive the oracle gate",()=>{
    for(let [topicId, generate] of GENERATORS){
        it(`${topicId} offers four options with exactly one correct`,async()=>{
            let failures: string[]=[];
            for(let difficulty of ["easy","medium","hard"]){
                for(let seed=1; seed<=12; seed++){
                    let dto=generate(difficulty, seededRng(seed));
                    let findings=(await validateMcq(dto))
                        .filter(f=>f.code!==MCQ_CODES.correctNotFirst)
                        .map(f=>f.code+": "+f.message);
                    if(findings.length>0) failures.push(topicId+"/"+difficulty+"/seed"+seed+": "+findings.join(" | "));
                }
            }
            expect(failures).toEqual([]);
        }, 120000);
    }
});

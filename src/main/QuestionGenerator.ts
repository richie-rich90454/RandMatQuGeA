import{topicRegistry}from"./services/TopicRegistry";
import{renderer}from"./core/QuestionRenderer";
import{errorHandler}from"./core/ErrorHandler";
import type{RngFn,QuestionDto}from"../types/global";
import"../modules/Algebra/RegisterTopics";
import"../modules/Arithmetic/RegisterTopics";
import"../modules/Calculus/RegisterTopics";
import"../modules/DifferentialEquations/RegisterTopics";
import"../modules/DiscreteMathematics/RegisterTopics";
import"../modules/Geometry/RegisterTopics";
import"../modules/LinearAlgebra/RegisterTopics";
import"../modules/MentalMathematics/RegisterTopics";
import"../modules/MultivariableCalculus/RegisterTopics";
import"../modules/Statistics/RegisterTopics";
import"../modules/Trigonometry/RegisterTopics";
type GeneratorFn=(difficulty?: string, rng?: RngFn)=>QuestionDto;
let moduleCache: Map<string, Record<string, GeneratorFn>>=new Map();
async function loadModule(scope: string): Promise<Record<string, GeneratorFn>>{
    if(moduleCache.has(scope)){
        return moduleCache.get(scope)!;
    }
    let mod: Record<string, GeneratorFn>;
    switch(scope){
        case"algebra":
            mod=await import("../modules/Algebra/index") as unknown as Record<string, GeneratorFn>;
            break;
        case"arithmetic":
            mod=await import("../modules/Arithmetic/index") as unknown as Record<string, GeneratorFn>;
            break;
        case"calculus":
            mod=await import("../modules/Calculus/index") as unknown as Record<string, GeneratorFn>;
            break;
        case"diffeq":
            mod=await import("../modules/DifferentialEquations/index") as unknown as Record<string, GeneratorFn>;
            break;
        case"discrete":
            mod=await import("../modules/DiscreteMathematics/index") as unknown as Record<string, GeneratorFn>;
            break;
        case"geometry":
            mod=await import("../modules/Geometry/index") as unknown as Record<string, GeneratorFn>;
            break;
        case"linearAlgebra":
            mod=await import("../modules/LinearAlgebra/index") as unknown as Record<string, GeneratorFn>;
            break;
        case"mental":
            mod=await import("../modules/MentalMathematics/index") as unknown as Record<string, GeneratorFn>;
            break;
        case"multivariable":
            mod=await import("../modules/MultivariableCalculus/index") as unknown as Record<string, GeneratorFn>;
            break;
        case"statistics":
            mod=await import("../modules/Statistics/index") as unknown as Record<string, GeneratorFn>;
            break;
        case"trigonometry":
            mod=await import("../modules/Trigonometry/index") as unknown as Record<string, GeneratorFn>;
            break;
        default:
            mod=await import("../modules/Algebra/index") as unknown as Record<string, GeneratorFn>;
    }
    moduleCache.set(scope,mod);
    return mod;
}
/** Whether a value is a usable non-empty string. */
function isNonEmptyString(value: unknown): value is string{
    return typeof value==="string"&&value.trim().length>0;
}
/**
 * Whether a key is a real answer rather than a missing value that leaked into the
 * DTO. A symbolic key is allowed, because "undefined" is a real trigonometry
 * answer; what is rejected is the non-finite spelling a failed computation leaves.
 *
 * @param value - The key.
 * @returns True when the key can be graded and rendered.
 */
function isUsableAnswer(value: string): boolean{
    let lower=value.trim().toLowerCase();
    if (lower==="nan"||lower==="infinity"||lower==="-infinity"||lower==="null"||lower==="??"||lower==="n/a") return false;
    return value.indexOf("NaN")<0&&value.indexOf("Infinity")<0;
}
function isQuestionDto(value: unknown): value is QuestionDto{
    if(value===null||typeof value!=="object"||Array.isArray(value)) return false;
    let dto=value as Partial<QuestionDto>;
    if(!isNonEmptyString(dto.latex)) return false;
    if(!isNonEmptyString(dto.correct)||!isUsableAnswer(dto.correct)) return false;
    if(dto.alternate!==undefined&&typeof dto.alternate!=="string") return false;
    if(dto.display!==undefined&&typeof dto.display!=="string") return false;
    if(dto.expectedFormat!==undefined&&typeof dto.expectedFormat!=="string") return false;
    if(dto.choices!==undefined){
        if(!Array.isArray(dto.choices)) return false;
        for(let choice of dto.choices){
            if(!isNonEmptyString(choice)) return false;
        }
    }
    return true;
}
export async function generateQuestion(topicId: string,difficulty: string,rng?: RngFn): Promise<QuestionDto|void>{
    const entry=topicRegistry.getTopic(topicId);
    if(!entry){
        throw new Error("Unknown topic: "+topicId);
    }
    const mod=await loadModule(entry.scope);
    const generator=mod[entry.fn];
    if(!generator){
        throw new Error("Generator function not found: "+entry.fn);
    }
    const result=await errorHandler.wrapAsync(async()=>generator(difficulty,rng));
    if(result&&isQuestionDto(result)){
        renderer.applyQuestionDto(result);
        return result;
    }
    return;
}
export async function generateQuestionDto(topicId: string,difficulty: string,rng?: RngFn): Promise<QuestionDto>{
    const entry=topicRegistry.getTopic(topicId);
    if(!entry){
        throw new Error("Unknown topic: "+topicId);
    }
    const mod=await loadModule(entry.scope);
    const generator=mod[entry.fn];
    if(!generator){
        throw new Error("Generator function not found: "+entry.fn);
    }
    let result: QuestionDto|void;
    try{
        result=await generator(difficulty,rng);
    }
    catch(err){
        console.error("Generator failed for "+topicId+":",err);
        throw err;
    }
    if(!result||!isQuestionDto(result)){
        throw new Error("Generator did not return a QuestionDto: "+topicId);
    }
    return result;
}
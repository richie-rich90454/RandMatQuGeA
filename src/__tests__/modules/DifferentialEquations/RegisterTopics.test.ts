import{describe,it,expect}from"vitest";
import"../../../modules/DifferentialEquations/RegisterTopics";
import{topicRegistry}from"../../../main/services/TopicRegistry";
import*as barrel from"../../../modules/DifferentialEquations/index";

const TOPICS: [string, string][]=[
    ["de_separable", "generateSeparable"],
    ["de_linear_first", "generateLinearFirst"],
    ["de_second_homogeneous", "generateSecondHomogeneous"],
    ["de_undetermined", "generateUndetermined"],
    ["de_laplace", "generateLaplace"],
    ["de_system", "generateSystem"],
    ["de_euler_method", "generateEulerMethod"],
    ["de_logistic", "generateLogistic"]
];

describe("DifferentialEquations topic registration",()=>{
    it("registers every differential equations topic under the diffeq scope",()=>{
        for(let [id, fn] of TOPICS){
            expect(topicRegistry.hasTopic(id)).toBe(true);
            expect(topicRegistry.getTopic(id)?.scope).toBe("diffeq");
            expect(topicRegistry.getTopic(id)?.fn).toBe(fn);
        }
    });
    it("exports every generator from the barrel",()=>{
        for(let [, fn] of TOPICS){
            expect(typeof (barrel as Record<string, unknown>)[fn]).toBe("function");
        }
    });
});

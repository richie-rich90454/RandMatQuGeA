import{describe,it,expect}from"vitest";
import"../../../modules/MultivariableCalculus/RegisterTopics";
import{topicRegistry}from"../../../main/services/TopicRegistry";
import * as multivariable from"../../../modules/MultivariableCalculus/index";

/** Each topic id, its generator export, and the topic it belongs to. */
const TOPICS: [string, string][]=[
    ["mvc_partial", "generateMvcPartial"],
    ["mvc_gradient", "generateMvcGradient"],
    ["mvc_lagrange", "generateMvcLagrange"],
    ["mvc_double_integral", "generateMvcDoubleIntegral"],
    ["mvc_polar_integral", "generateMvcPolarIntegral"],
    ["mvc_triple_integral", "generateMvcTripleIntegral"],
    ["mvc_jacobian", "generateMvcJacobian"],
    ["mvc_line_integral", "generateMvcLineIntegral"],
    ["mvc_green", "generateMvcGreen"],
    ["mvc_surface_integral", "generateMvcSurfaceIntegral"],
    ["mvc_stokes_divergence", "generateMvcStokesDivergence"]
];

describe("Multivariable Calculus topic registration",()=>{
    it("registers every multivariable topic under the multivariable scope",()=>{
        let barrel: Record<string, unknown>=multivariable;
        for(let [id, fn] of TOPICS){
            expect(topicRegistry.getTopic(id)?.scope).toBe("multivariable");
            expect(topicRegistry.getTopic(id)?.fn).toBe(fn);
            expect(typeof barrel[fn]).toBe("function");
        }
        expect(topicRegistry.getTopicIdsByScope("multivariable")).toHaveLength(TOPICS.length);
    });
});

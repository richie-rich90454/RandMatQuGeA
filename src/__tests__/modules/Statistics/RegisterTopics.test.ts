import{describe,it,expect}from"vitest";
import"../../../modules/Statistics/RegisterTopics";
import{topicRegistry}from"../../../main/services/TopicRegistry";
import* as statistics from"../../../modules/Statistics/index";

/** Each topic id, its generator export, and the topic it belongs to. */
const TOPICS: [string, string][]=[
    ["stat_describe", "generateDescribe"],
    ["stat_bivariate", "generateBivariate"],
    ["stat_sampling", "generateSampling"],
    ["stat_prob", "generateProbabilityRules"],
    ["stat_random_vars", "generateRandomVars"],
    ["stat_sampling_dist", "generateSamplingDist"],
    ["stat_normal", "generateNormal"],
    ["stat_confidence", "generateConfidence"],
    ["stat_hypothesis", "generateHypothesis"],
    ["stat_chisquare", "generateChiSquare"],
    ["stat_regression_inference", "generateRegressionInference"]
];

describe("Statistics topic registration",()=>{
    it("registers every statistics topic under the statistics scope",()=>{
        let barrel: Record<string, unknown>=statistics;
        for(let [id, fn] of TOPICS){
            expect(topicRegistry.getTopic(id)?.scope).toBe("statistics");
            expect(topicRegistry.getTopic(id)?.fn).toBe(fn);
            expect(typeof barrel[fn]).toBe("function");
        }
        expect(topicRegistry.getTopicIdsByScope("statistics")).toHaveLength(TOPICS.length);
    });
});

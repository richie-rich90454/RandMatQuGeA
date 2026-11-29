import{describe,it,expect}from"vitest";
import"../../../modules/LinearAlgebra/RegisterTopics";
import{topicRegistry}from"../../../main/services/TopicRegistry";

describe("LinearAlgebra topic registration",()=>{
    it("registers every linear algebra topic under the linearAlgebra scope",()=>{
        expect(topicRegistry.hasTopic("mtrx")).toBe(true);
        expect(topicRegistry.getTopic("mtrx")?.scope).toBe("linearAlgebra");
        expect(topicRegistry.getTopic("mtrx")?.fn).toBe("generateMatrix");
        expect(topicRegistry.getTopicIdsByScope("linearAlgebra").length).toBeGreaterThanOrEqual(20);
    });
});

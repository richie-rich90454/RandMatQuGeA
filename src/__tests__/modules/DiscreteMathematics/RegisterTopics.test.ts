import{describe,it,expect}from"vitest";
import"../../../modules/DiscreteMathematics/RegisterTopics";
import{topicRegistry}from"../../../main/services/TopicRegistry";

describe("DiscreteMathematics topic registration",()=>{
    it("registers every discrete mathematics topic under the discrete scope",()=>{
        expect(topicRegistry.hasTopic("perm")).toBe(true);
        expect(topicRegistry.getTopic("perm")?.scope).toBe("discrete");
        expect(topicRegistry.getTopic("perm")?.fn).toBe("generatePermutation");
        expect(topicRegistry.getTopicIdsByScope("discrete").length).toBeGreaterThanOrEqual(20);
    });
});

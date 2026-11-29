import{describe,it,expect}from"vitest";
import"../../../modules/Geometry/RegisterTopics";
import{topicRegistry}from"../../../main/services/TopicRegistry";

describe("Geometry topic registration",()=>{
    it("registers every geometry topic under the geometry scope",()=>{
        expect(topicRegistry.hasTopic("area_circle")).toBe(true);
        expect(topicRegistry.hasTopic("circle_geometry")).toBe(true);
        expect(topicRegistry.hasTopic("volume_solids")).toBe(true);
        expect(topicRegistry.getTopic("area_circle")?.scope).toBe("geometry");
        expect(topicRegistry.getTopic("area_circle")?.fn).toBe("generateAreaCircle");
        expect(topicRegistry.getTopicIdsByScope("geometry").length).toBeGreaterThanOrEqual(24);
    });
});

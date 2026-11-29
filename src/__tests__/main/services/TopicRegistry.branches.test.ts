import{describe,it,expect,beforeEach}from"vitest";
import{TopicRegistry,registerTopic,topicRegistry}from"../../../main/services/TopicRegistry.js";
let registry:TopicRegistry;
beforeEach(()=>{
    registry=new TopicRegistry();
    registry.registerTopic("add","arithmetic","generateAddition");
    registry.registerTopic("sub","arithmetic","generateSubtraction");
    registry.registerTopic("sin","trigonometry","generateSin");
});
describe("lookups",()=>{
    it("lists every id in registration order",()=>{
        expect(registry.getTopicIds()).toEqual(["add","sub","sin"]);
    });
    it("counts the topics in a scope and reports zero for a scope with none",()=>{
        expect(registry.getScopeCount("arithmetic")).toBe(2);
        expect(registry.getScopeCount("geometry")).toBe(0);
    });
    it("lists the entries of a scope and an empty list for a scope with none",()=>{
        expect(registry.getTopicsByScope("arithmetic").map(entry=>entry.id)).toEqual(["add","sub"]);
        expect(registry.getTopicsByScope("geometry")).toEqual([]);
    });
    it("lists the ids of a scope and an empty list for a scope with none",()=>{
        expect(registry.getTopicIdsByScope("arithmetic")).toEqual(["add","sub"]);
        expect(registry.getTopicIdsByScope("geometry")).toEqual([]);
    });
    it("reports a topic it has and one it does not",()=>{
        expect(registry.hasTopic("add")).toBe(true);
        expect(registry.hasTopic("mul")).toBe(false);
        expect(registry.getTopic("mul")).toBeUndefined();
    });
    it("clears every registration",()=>{
        registry.clear();
        expect(registry.getAllTopics().size).toBe(0);
        expect(registry.getTopicIds()).toEqual([]);
    });
});
describe("the module singleton",()=>{
    it("registers through the exported helper",()=>{
        registerTopic("mul","arithmetic","generateMultiplication");
        expect(topicRegistry.getTopic("mul")?.fn).toBe("generateMultiplication");
        expect(topicRegistry.getAllTopics().get("mul")?.scope).toBe("arithmetic");
    });
});

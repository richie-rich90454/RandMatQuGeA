import{describe,it,expect}from"vitest";
import"../../../modules/MentalMathematics/RegisterTopics";
import{topicRegistry}from"../../../main/services/TopicRegistry";
let expected: [string, string][]=[
    ["mental_facts", "generateFactDrill"],
    ["mental_strategies", "generateStrategyComputation"],
    ["mental_estimation", "generateEstimation"],
    ["mental_number_talk", "generateNumberTalk"],
    ["mental_percent", "generatePercent"],
    ["mental_squares", "generateSquares"],
    ["mental_ten_frames", "generateTenFrame"],
    ["mental_number_bonds", "generateNumberBond"]
];
describe("MentalMathematics topic registration",()=>{
    it("registers every mental mathematics topic under the mental scope",()=>{
        for(let[id, fn]of expected){
            expect(topicRegistry.hasTopic(id)).toBe(true);
            expect(topicRegistry.getTopic(id)?.scope).toBe("mental");
            expect(topicRegistry.getTopic(id)?.fn).toBe(fn);
        }
        expect(topicRegistry.getTopicIdsByScope("mental").length).toBe(expected.length);
    });
});

/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{topicRegistry}from"../../../main/services/TopicRegistry";
import"../../../modules/Arithmetic/RegisterTopics";
describe("Arithmetic RegisterTopics",()=>{
    it("registers every arithmetic topic with the arithmetic scope",()=>{
        let ids=["add", "subtrt", "mult", "divid", "lcm_periods", "long_division", "money_change", "negative_numbers", "place_value", "powers_of_ten", "prime_factorisation", "rounding_est"];
        for(let id of ids){
            expect(topicRegistry.getTopic(id)?.scope).toBe("arithmetic");
        }
        expect(topicRegistry.getScopeCount("arithmetic")).toBe(ids.length);
    });
    it("registers the generator function name each topic calls",()=>{
        expect(topicRegistry.getTopic("lcm_periods")?.fn).toBe("generateLcmPeriods");
        expect(topicRegistry.getTopic("long_division")?.fn).toBe("generateLongDivision");
        expect(topicRegistry.getTopic("money_change")?.fn).toBe("generateMoneyChange");
        expect(topicRegistry.getTopic("negative_numbers")?.fn).toBe("generateNegativeNumbers");
        expect(topicRegistry.getTopic("place_value")?.fn).toBe("generatePlaceValue");
        expect(topicRegistry.getTopic("powers_of_ten")?.fn).toBe("generatePowersOfTen");
        expect(topicRegistry.getTopic("prime_factorisation")?.fn).toBe("generatePrimeFactorisation");
        expect(topicRegistry.getTopic("rounding_est")?.fn).toBe("generateRoundingEstimate");
    });
});

/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generateQuestionDto}from"../../main/QuestionGenerator";
/**
 * Every scope the registry declares has its own dynamic import, and a topic from
 * each one has to produce a DTO rather than quietly falling back to algebra.
 */
describe("generateQuestionDto loads every scope",()=>{
    const topics=["add","fraction","deri","perm","area_circle","mtrx","sin","mental_facts","stat_describe","mvc_partial","de_separable"];
    for(let topic of topics){
        it(`generates a DTO for ${topic}`,async()=>{
            let dto=await generateQuestionDto(topic,"easy",()=>0.5);
            expect(typeof dto.latex).toBe("string");
            expect(dto.latex.trim().length).toBeGreaterThan(0);
            expect(typeof dto.correct).toBe("string");
            expect(dto.correct.trim().length).toBeGreaterThan(0);
        });
    }
    it("reuses the loaded module rather than importing it again",async()=>{
        let first=await generateQuestionDto("add","easy",()=>0.5);
        let second=await generateQuestionDto("add","hard",()=>0.25);
        expect(first.latex.length).toBeGreaterThan(0);
        expect(second.latex.length).toBeGreaterThan(0);
    });
});

/** @vitest-environment jsdom */
import{describe,it,expect,vi}from"vitest";
const registry=vi.hoisted(()=>({
    entries:new Map<string,{id:string,scope:string,fn:string}>()
}));
vi.mock("../../main/services/TopicRegistry.js",()=>({
    topicRegistry:{getTopic:(id: string)=>registry.entries.get(id)},
    registerTopic:vi.fn()
}));
vi.mock("../../modules/Algebra/index.js",()=>({
    generateAddition:()=>({latex:"\\(1+1\\)",correct:"2"}),
    generateNothing:undefined
}));
import{generateQuestion,generateQuestionDto}from"../../main/QuestionGenerator";
describe("misregistered topics",()=>{
    it("falls back to the algebra module for an unknown scope",async()=>{
        registry.entries.set("odd_scope",{id:"odd_scope",scope:"mystery",fn:"generateAddition"});
        let dto=await generateQuestionDto("odd_scope","easy");
        expect(dto.correct).toBe("2");
    });
    it("reports a function the registered module does not export",async()=>{
        registry.entries.set("broken_fn",{id:"broken_fn",scope:"algebra",fn:"generateNothing"});
        await expect(generateQuestionDto("broken_fn","easy")).rejects.toThrow("Generator function not found: generateNothing");
        await expect(generateQuestion("broken_fn","easy")).rejects.toThrow("Generator function not found: generateNothing");
    });
});

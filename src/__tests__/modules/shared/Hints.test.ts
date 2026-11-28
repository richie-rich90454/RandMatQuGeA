import{describe,it,expect}from"vitest";
import{buildHintLadder}from"../../../modules/shared/Hints";
describe("hint shape descriptions",()=>{
    it("describes a fraction as a fraction, not a generic number",()=>{
        let ladder=buildHintLadder({latex:"",correct:"3/4"});
        expect(ladder).not.toBeNull();
        let text=(ladder?.rungs||[]).join(" ");
        expect(text).toContain("fraction");
        expect(text).not.toContain("a single number, not a fraction");
    });
});

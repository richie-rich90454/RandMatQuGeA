/** @vitest-environment jsdom */
import{describe,it,expect,vi}from"vitest";
vi.mock("mathjs",()=>{
    throw new Error("mathjs chunk failed to load");
});
vi.mock("../../main/Ui",()=>({
    showNotification:vi.fn(),
    updatePreview:vi.fn()
}));
import{checkAnswer}from"../../main/Answer";
import * as ui from"../../main/Ui";
describe("checkAnswer when the math engine cannot load",()=>{
    it("tells the learner rather than grading",async()=>{
        await checkAnswer("42");
        expect(ui.showNotification).toHaveBeenCalledWith("Math engine failed to load. Please reload the app.","warning");
    });
});

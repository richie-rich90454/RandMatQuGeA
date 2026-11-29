import{describe,it,expect,vi,beforeEach}from"vitest";
vi.mock("@tauri-apps/api/core",()=>({invoke:vi.fn()}));
import{invoke}from"@tauri-apps/api/core";
import{getNextQuestionRecommendation,saveAttempt,saveSkillSchedule,deletePerformanceRecord,clearPerformance,resetAllData}from"../../../main/services/Backend.js";
beforeEach(()=>{
    vi.mocked(invoke).mockReset();
    vi.mocked(invoke).mockResolvedValue(null);
});
describe("the recommendation command",()=>{
    it("passes no current topic as null, which is what the backend's Option expects",async()=>{
        vi.mocked(invoke).mockResolvedValue({difficulty:"medium",weak_topic:null});
        await getNextQuestionRecommendation(null,"medium");
        expect(invoke).toHaveBeenCalledWith("get_next_question_recommendation",{
            currentTopic:null,
            currentDifficulty:"medium"
        });
    });
    it("passes a current topic through unchanged",async()=>{
        vi.mocked(invoke).mockResolvedValue({difficulty:"easy",weak_topic:null});
        await getNextQuestionRecommendation("linear_eq","hard");
        expect(invoke).toHaveBeenCalledWith("get_next_question_recommendation",{
            currentTopic:"linear_eq",
            currentDifficulty:"hard"
        });
    });
});
describe("the write commands",()=>{
    it("sends an attempt with the difficulty and error type it was given",async()=>{
        vi.mocked(invoke).mockResolvedValue(1);
        await saveAttempt("linear_eq","two_step","hard",false,4200,"high","sign",1700000000000);
        expect(invoke).toHaveBeenCalledWith("save_attempt",{
            topicId:"linear_eq",
            subSkill:"two_step",
            difficulty:"hard",
            correct:false,
            responseMs:4200,
            confidence:"high",
            errorType:"sign",
            answeredAt:1700000000000
        });
    });
    it("sends the schedule rows the backend struct names",async()=>{
        await saveSkillSchedule([{
            topicId:"linear_eq",
            subSkill:"two_step",
            stability:4.5,
            difficulty:6,
            lastReview:1700000000000,
            due:1700600000000,
            reviews:3,
            correctReviews:2,
            aoa:0.25
        }]);
        expect(invoke).toHaveBeenCalledWith("save_skill_schedule",{skills:[expect.objectContaining({
            topicId:"linear_eq",
            subSkill:"two_step",
            correctReviews:2
        })]});
    });
    it("names the erase and reset commands the backend registers",async()=>{
        await deletePerformanceRecord("linear_eq","easy");
        await clearPerformance();
        await resetAllData();
        expect(invoke).toHaveBeenNthCalledWith(1,"delete_performance_record",{topicId:"linear_eq",difficulty:"easy"});
        expect(invoke).toHaveBeenNthCalledWith(2,"clear_performance");
        expect(invoke).toHaveBeenNthCalledWith(3,"reset_all_data");
    });
});

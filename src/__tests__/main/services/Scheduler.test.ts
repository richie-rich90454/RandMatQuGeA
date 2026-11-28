import{describe,it,expect}from"vitest";
import{
    applyReview,
    correctedTarget,
    decide,
    intervalFor,
    newSkillState,
    retrievability,
    selectNext
}from"../../../main/services/Scheduler.js";
import type{SkillState,ScheduleDecision}from"../../../main/services/Scheduler.js";
const DAY=86400000;
function state(overrides: Partial<SkillState>={}):SkillState{
    return{stability:1,difficulty:5,reviews:1,correctReviews:0,aoa:0,...overrides};
}
function decision(overrides: Partial<ScheduleDecision>={}):ScheduleDecision{
    return{topicId:"t",due:0,priority:1,intervalDays:1,reason:"r",...overrides};
}
describe("retrievability",()=>{
    it("is zero for a memory that has no stability left",()=>{
        expect(retrievability(0,5)).toBe(0);
        expect(retrievability(-1,5)).toBe(0);
    });
    it("is one on the day of review",()=>{
        expect(retrievability(2,0)).toBe(1);
        expect(retrievability(2,-1)).toBe(1);
    });
    it("follows the forgetting curve for elapsed time",()=>{
        expect(retrievability(1,1)).toBeCloseTo(0.9);
        expect(retrievability(2,1)).toBeGreaterThan(retrievability(1,1));
    });
});
describe("intervalFor",()=>{
    it("falls back to one day for a missing stability",()=>{
        expect(intervalFor(0)).toBe(1);
        expect(intervalFor(-2)).toBe(1);
    });
    it("falls back to one day for an impossible target",()=>{
        expect(intervalFor(10,0)).toBe(1);
        expect(intervalFor(10,-0.5)).toBe(1);
        expect(intervalFor(10,1)).toBe(1);
        expect(intervalFor(10,1.5)).toBe(1);
    });
    it("returns the stability when the target is the default",()=>{
        expect(intervalFor(10)).toBeCloseTo(10);
    });
    it("never returns less than one day",()=>{
        expect(intervalFor(0.4,0.97)).toBe(1);
    });
    it("never returns more than a year",()=>{
        expect(intervalFor(365,0.75)).toBe(365);
        expect(intervalFor(365,0.5)).toBe(365);
    });
});
describe("applyReview",()=>{
    it("starts a new skill from a correct first answer",()=>{
        let at=1700000000000;
        let next=applyReview(undefined,{topicId:"t",correct:true,at});
        expect(next.reviews).toBe(1);
        expect(next.correctReviews).toBe(1);
        expect(next.lastReview).toBe(at);
        expect(next.due).toBeGreaterThan(at);
        expect(next.stability).toBeGreaterThan(1);
        expect(next.difficulty).toBeLessThan(5);
    });
    it("starts a new skill from a wrong first answer",()=>{
        let next=applyReview(undefined,{topicId:"t",correct:false,at:1});
        expect(next.stability).toBe(0.4);
        expect(next.difficulty).toBe(5.9);
    });
    it("uses the current time when the outcome omits one",()=>{
        let before=Date.now();
        let next=applyReview(undefined,{topicId:"t",correct:true});
        expect(next.lastReview).toBeGreaterThanOrEqual(before);
    });
    it("grows a reviewed skill and schedules it from its last review",()=>{
        let before=state({stability:2,lastReview:1000});
        let next=applyReview(before,{topicId:"t",correct:true,at:1000+DAY});
        expect(next.stability).toBeGreaterThan(before.stability);
        expect(next.due).toBe(1000+DAY+intervalFor(next.stability)*DAY);
        expect(before.stability).toBe(2);
    });
    it("schedules from now when a reviewed skill has no last review",()=>{
        let now=5000;
        let next=applyReview(state({reviews:2,lastReview:undefined}),{topicId:"t",correct:true,at:now});
        expect(next.lastReview).toBe(now);
        expect(next.due).toBe(now+intervalFor(next.stability)*DAY);
    });
    it("caps a success at the maximum stability",()=>{
        let next=applyReview(state({stability:365,lastReview:1}),{topicId:"t",correct:true,at:2});
        expect(next.stability).toBe(365);
    });
    it("keeps a success at the one-day floor",()=>{
        let next=applyReview(state({stability:0.4,lastReview:1}),{topicId:"t",correct:true,at:2});
        expect(next.stability).toBeGreaterThanOrEqual(1);
    });
    it("shrinks a reviewed skill after a lapse, more so when it was barely retrievable",()=>{
        let fresh=applyReview(state({stability:10,lastReview:1}),{topicId:"t",correct:false,at:1+DAY});
        let stale=applyReview(state({stability:10,lastReview:1}),{topicId:"t",correct:false,at:1+100*DAY});
        expect(fresh.stability).toBeLessThan(10);
        expect(stale.stability).toBeLessThan(fresh.stability);
        expect(stale.stability).toBeGreaterThanOrEqual(0.4);
    });
    it("clamps difficulty at both ends",()=>{
        let tooHard=applyReview(state({difficulty:9.5}),{topicId:"t",correct:false,at:1});
        let tooEasy=applyReview(state({difficulty:1.2}),{topicId:"t",correct:true,at:1});
        expect(tooHard.difficulty).toBe(10);
        expect(tooEasy.difficulty).toBe(1);
    });
    it("moves the confidence record toward the gap after a correct answer",()=>{
        let next=applyReview(undefined,{topicId:"t",correct:true,confidence:"low",at:1});
        expect(next.aoa).toBeLessThan(0);
    });
    it("moves the confidence record toward the gap after a wrong answer",()=>{
        let next=applyReview(undefined,{topicId:"t",correct:false,confidence:"high",at:1});
        expect(next.aoa).toBeGreaterThan(0);
    });
    it("averages the confidence record over the review history",()=>{
        let first=applyReview(undefined,{topicId:"t",correct:false,confidence:"medium",at:1});
        let second=applyReview(first,{topicId:"t",correct:false,confidence:"medium",at:2});
        expect(second.aoa).toBeCloseTo(0.75);
    });
    it("leaves the confidence record alone when no confidence was reported",()=>{
        let next=applyReview(state({aoa:0.3}),{topicId:"t",correct:true,at:1});
        expect(next.aoa).toBe(0.3);
    });
});
describe("correctedTarget",()=>{
    it("aims at the documented target for a learner whose confidence matches the outcome",()=>{
        expect(correctedTarget(state({aoa:0}))).toBeCloseTo(0.9);
    });
    it("shortens the interval for an overconfident learner, within the correction floor",()=>{
        expect(correctedTarget(state({aoa:0.1}))).toBeCloseTo(0.92);
        expect(correctedTarget(state({aoa:10}))).toBeCloseTo(0.95);
    });
    it("lengthens the interval for an underconfident learner, within the correction ceiling",()=>{
        expect(correctedTarget(state({aoa:-0.1}))).toBeCloseTo(0.88);
        expect(correctedTarget(state({aoa:-10}))).toBeCloseTo(0.75);
    });
});
describe("decide",()=>{
    it("makes an unseen skill due immediately and urgent",()=>{
        expect(decide(undefined,"t",undefined)).toEqual({
            topicId:"t",
            subSkill:undefined,
            due:0,
            priority:1,
            intervalDays:0,
            reason:"Not practiced yet"
        });
    });
    it("treats a state with no reviews as unseen",()=>{
        expect(decide(state({reviews:0}),"t","s").reason).toBe("Not practiced yet");
    });
    it("schedules from the last review",()=>{
        let now=10*DAY;
        let result=decide(state({stability:10,lastReview:now-DAY,correctReviews:1}),"t",undefined,now);
        expect(result.due).toBe(now-DAY+result.intervalDays*DAY);
        expect(result.due).toBeGreaterThan(now);
        expect(result.reason).toBeTruthy();
    });
    it("schedules from now when the state has no last review",()=>{
        let now=10*DAY;
        let result=decide(state({stability:10,lastReview:undefined,correctReviews:1}),"t",undefined,now);
        expect(result.due).toBe(now);
    });
    it("raises priority for an overconfident learner",()=>{
        let now=DAY;
        let base=decide(state({stability:10,lastReview:now,correctReviews:1,aoa:0}),"t",undefined,now);
        let boosted=decide(state({stability:10,lastReview:now,correctReviews:1,aoa:0.5}),"t",undefined,now);
        expect(boosted.priority).toBeGreaterThan(base.priority);
    });
    it("lowers priority for an underconfident learner",()=>{
        let now=DAY;
        let base=decide(state({stability:10,lastReview:now,correctReviews:1,aoa:0}),"t",undefined,now);
        let lowered=decide(state({stability:10,lastReview:now,correctReviews:1,aoa:-0.5}),"t",undefined,now);
        expect(lowered.priority).toBeLessThan(base.priority);
    });
    it("rewards a skill that has been mostly wrong",()=>{
        let now=DAY;
        let perfect=decide(state({stability:10,lastReview:now,correctReviews:4,reviews:4}),"t",undefined,now);
        let weak=decide(state({stability:10,lastReview:now,correctReviews:1,reviews:4}),"t",undefined,now);
        expect(weak.priority).toBeGreaterThan(perfect.priority);
    });
    it("explains an overconfident record",()=>{
        let result=decide(state({lastReview:0,correctReviews:3,reviews:4,aoa:0.3}),"t",undefined,DAY);
        expect(result.reason).toContain("often more certain");
    });
    it("explains an underconfident record",()=>{
        let result=decide(state({lastReview:0,correctReviews:3,reviews:4,aoa:-0.3}),"t",undefined,DAY);
        expect(result.reason).toContain("usually doubted it");
    });
    it("explains a perfect record and a mixed one",()=>{
        let perfect=decide(state({lastReview:0,correctReviews:2,reviews:2}),"t",undefined,DAY);
        let mixed=decide(state({lastReview:0,correctReviews:1,reviews:2}),"t",undefined,DAY);
        expect(perfect.reason).toContain("Correct every time");
        expect(mixed.reason).toContain("50% correct");
    });
});
describe("selectNext",()=>{
    it("returns nothing for a non-positive count",()=>{
        let candidates=[decision()];
        expect(selectNext(candidates,0)).toEqual([]);
        expect(selectNext(candidates,-2)).toEqual([]);
    });
    it("returns the whole list when the count exceeds it",()=>{
        let candidates=[decision({topicId:"a"}),decision({topicId:"b"})];
        expect(selectNext(candidates,9).map(item=>item.topicId)).toEqual(["a","b"]);
    });
    it("orders by priority, then by due date, then by input position",()=>{
        let candidates=[
            decision({topicId:"late",priority:1,due:20}),
            decision({topicId:"soon",priority:1,due:10}),
            decision({topicId:"most",priority:2,due:30}),
            decision({topicId:"tie",priority:1,due:10})
        ];
        expect(selectNext(candidates,4).map(item=>item.topicId)).toEqual(["most","soon","tie","late"]);
    });
    it("does not mutate the candidates",()=>{
        let candidates=[decision({topicId:"a",priority:1}),decision({topicId:"b",priority:2})];
        let original=candidates.map(item=>item.topicId);
        selectNext(candidates,2);
        expect(candidates.map(item=>item.topicId)).toEqual(original);
    });
});
describe("newSkillState",()=>{
    it("starts unreviewed at the default difficulty",()=>{
        expect(newSkillState()).toEqual({stability:1,difficulty:5,reviews:0,correctReviews:0,aoa:0});
    });
});

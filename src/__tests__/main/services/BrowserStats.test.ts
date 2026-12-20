import{describe,it,expect}from"vitest";
import{topicAccuracies,recommendDifficulty,byWeakness,weakestTopic}from"../../../main/services/BrowserStats.js";
import type{SkillState}from"../../../main/services/Scheduler.js";
function skill(reviews: number,correctReviews: number): SkillState{
    return{stability:1,difficulty:5,reviews,correctReviews,aoa:0};
}
describe("topicAccuracies",()=>{
    it("sums a topic's own entry and its sub-skills into one row",()=>{
        let rows=topicAccuracies([
            {key:"add",state:skill(2,2)},
            {key:"add/with_regroup",state:skill(3,1)},
            {key:"mult",state:skill(5,5)}
        ]);
        let add=rows.find(row=>row.topicId==="add")!;
        expect(add).toEqual({topicId:"add",attempts:5,correct:3,accuracy:3/5});
        expect(rows.find(row=>row.topicId==="mult")!.accuracy).toBe(1);
    });
    it("leaves out a skill that has never been reviewed",()=>{
        expect(topicAccuracies([{key:"add",state:skill(0,0)}])).toEqual([]);
    });
    it("returns nothing for an empty schedule",()=>{
        expect(topicAccuracies([])).toEqual([]);
    });
});
describe("recommendDifficulty",()=>{
    it("moves up as accuracy rises",()=>{
        expect(recommendDifficulty(0.49)).toBe("easy");
        expect(recommendDifficulty(0.5)).toBe("medium");
        expect(recommendDifficulty(0.79)).toBe("medium");
        expect(recommendDifficulty(0.8)).toBe("hard");
    });
    it("treats a missing measurement as medium",()=>{
        expect(recommendDifficulty(NaN)).toBe("medium");
        expect(recommendDifficulty(Infinity)).toBe("medium");
    });
});
describe("byWeakness",()=>{
    it("orders by accuracy, then by evidence, then by id",()=>{
        let rows=[
            {topicId:"b",attempts:4,correct:2,accuracy:0.5},
            {topicId:"a",attempts:2,correct:1,accuracy:0.5},
            {topicId:"c",attempts:1,correct:1,accuracy:1},
            {topicId:"z",attempts:2,correct:2,accuracy:1}
        ];
        expect(byWeakness(rows).map(row=>row.topicId)).toEqual(["b","a","z","c"]);
    });
    it("keeps two identical rows in a stable order",()=>{
        let rows=[
            {topicId:"a",attempts:1,correct:0,accuracy:0},
            {topicId:"a",attempts:1,correct:0,accuracy:0}
        ];
        expect(byWeakness(rows)).toHaveLength(2);
    });
    it("compares ids in both directions and treats equal rows as equal",()=>{
        let same=(id:string)=>({topicId:id,attempts:1,correct:0,accuracy:0});
        expect(byWeakness([same("b"),same("a")]).map(row=>row.topicId)).toEqual(["a","b"]);
        expect(byWeakness([same("a"),same("b")]).map(row=>row.topicId)).toEqual(["a","b"]);
        expect(byWeakness([same("a"),same("a")]).map(row=>row.topicId)).toEqual(["a","a"]);
    });
    it("does not reorder the caller's array",()=>{
        let rows=[
            {topicId:"b",attempts:1,correct:1,accuracy:1},
            {topicId:"a",attempts:1,correct:0,accuracy:0}
        ];
        byWeakness(rows);
        expect(rows.map(row=>row.topicId)).toEqual(["b","a"]);
    });
});
describe("weakestTopic",()=>{
    it("names the weakest reviewed topic",()=>{
        expect(weakestTopic([
            {topicId:"add",attempts:4,correct:4,accuracy:1},
            {topicId:"mult",attempts:4,correct:1,accuracy:0.25}
        ])).toBe("mult");
    });
    it("names nothing when nothing has been reviewed",()=>{
        expect(weakestTopic([])).toBeNull();
    });
});

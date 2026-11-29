import{describe,it,expect}from"vitest";
import{buildDaily,DAILY_SIZE,localDate,seedForDate,seedForSlot,dailyProgress,streakAfter}from"../../../main/services/DailyChallenge.js";

/** Every registered topic id, in the order a caller with a full scope would pass them. */
function everyTopic(count:number=204):string[]{
    return Array.from({length:count},(_,index)=>"topic_"+String(index).padStart(3,"0"));
}

describe("buildDaily",()=>{
    it("builds ten distinct questions from every topic",()=>{
        let challenge=buildDaily("2026-11-28",everyTopic());
        expect(challenge.slots).toHaveLength(DAILY_SIZE);
        let topics=new Set(challenge.slots.map(slot=>slot.topicId));
        expect(topics.size).toBe(DAILY_SIZE);
        for(let slot of challenge.slots){
            expect(everyTopic()).toContain(slot.topicId);
        }
    });
    it("fixes the same three easy, four medium and three hard mix every day",()=>{
        for(let date of ["2026-01-01","2026-06-15","2027-12-31"]){
            let challenge=buildDaily(date,everyTopic());
            let counts={easy:0,medium:0,hard:0};
            for(let slot of challenge.slots) counts[slot.difficulty]++;
            expect(counts).toEqual({easy:3,medium:4,hard:3});
        }
    });
    it("produces the same set from the same date whatever order the topics arrive in",()=>{
        let ordered=everyTopic();
        let reversed=ordered.slice().reverse();
        expect(buildDaily("2026-11-28",ordered)).toEqual(buildDaily("2026-11-28",reversed));
    });
    it("draws from the whole curriculum rather than the learner's scope",()=>{
        // The old builder took the topics in scope and the scheduler's queue. The
        // date and the topic list are now the whole input, so the set reaches a
        // topic no small scope would have offered.
        let challenge=buildDaily("2026-11-28",everyTopic());
        expect(challenge.slots.some(slot=>Number(slot.topicId.slice("topic_".length))>=100)).toBe(true);
    });
    it("produces a different set on a different date",()=>{
        let first=buildDaily("2026-11-28",everyTopic());
        let second=buildDaily("2026-11-29",everyTopic());
        expect(second.seed).not.toBe(first.seed);
        expect(second.slots.map(slot=>slot.topicId)).not.toEqual(first.slots.map(slot=>slot.topicId));
    });
    it("derives each slot's seed from the date seed and the slot alone",()=>{
        let seed=seedForDate("2026-11-28");
        let challenge=buildDaily("2026-11-28",everyTopic());
        for(let index=0;index<challenge.slots.length;index++){
            expect(challenge.slots[index].seed).toBe(seedForSlot(seed,index));
        }
        let seeds=new Set(challenge.slots.map(slot=>slot.seed));
        expect(seeds.size).toBe(challenge.slots.length);
        expect(seedForSlot(seed,0)).toBe(seedForSlot(seed,0));
        expect(seedForSlot(seed,0)).not.toBe(seedForSlot(seed,1));
    });
    it("never repeats a topic when fewer topics exist than slots",()=>{
        let challenge=buildDaily("2026-11-28",["only_topic"]);
        expect(challenge.slots).toHaveLength(1);
        expect(challenge.slots[0].topicId).toBe("only_topic");
    });
});

describe("progress",()=>{
    it("reports the answered share of the set",()=>{
        let challenge=buildDaily("2026-11-28",everyTopic());
        expect(dailyProgress(challenge,0)).toBe(0);
        expect(dailyProgress(challenge,5)).toBe(0.5);
        expect(dailyProgress(challenge,10)).toBe(1);
        expect(dailyProgress(challenge,11)).toBe(1);
    });
});

describe("streakAfter",()=>{
    let challenge=buildDaily("2026-11-28",everyTopic());
    let at=new Date("2026-11-28T12:00:00").getTime();
    it("counts today once the whole set is answered",()=>{
        expect(streakAfter(challenge,10,[],at)).toEqual({streak:1,completedToday:true});
    });
    it("does not count a day that was only partly answered",()=>{
        expect(streakAfter(challenge,9,[],at)).toEqual({streak:0,completedToday:false});
    });
    it("continues a run of consecutive days",()=>{
        let state=streakAfter(challenge,10,["2026-11-26","2026-11-27"],at);
        expect(state.streak).toBe(3);
        expect(state.completedToday).toBe(true);
    });
    it("breaks the run at a missed day",()=>{
        let state=streakAfter(challenge,10,["2026-11-24","2026-11-26"],at);
        expect(state.streak).toBe(1);
    });
    it("does not count today from yesterday's record alone",()=>{
        let state=streakAfter(challenge,0,["2026-11-27"],at);
        expect(state.streak).toBe(0);
        expect(state.completedToday).toBe(false);
    });
});

describe("localDate",()=>{
    it("uses the local calendar day rather than UTC",()=>{
        expect(localDate(new Date(2026,10,28,23,30).getTime())).toBe("2026-11-28");
    });
});

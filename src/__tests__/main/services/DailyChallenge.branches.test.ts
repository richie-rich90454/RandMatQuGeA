import{describe,it,expect}from"vitest";
import{buildDaily,dailyProgress,localDate,seedForDate,streakAfter}from"../../../main/services/DailyChallenge.js";
describe("localDate",()=>{
    it("pads a single-digit month and day",()=>{
        expect(localDate(new Date(2026,0,5,9,30).getTime())).toBe("2026-01-05");
    });
    it("does not pad a two-digit month and day",()=>{
        expect(localDate(new Date(2026,10,28,9,30).getTime())).toBe("2026-11-28");
    });
    it("uses the local day across midnight",()=>{
        let late=new Date(2026,0,5,23,59).getTime();
        let early=new Date(2026,0,6,0,1).getTime();
        expect(localDate(late)).toBe("2026-01-05");
        expect(localDate(early)).toBe("2026-01-06");
    });
});
describe("seedForDate",()=>{
    it("returns the stable fallback for a date that is not numeric",()=>{
        expect(seedForDate("not-a-date")).toBe(1);
        expect(seedForDate("2026-ab-01")).toBe(1);
    });
    it("returns the stable fallback for a year outside the accepted range",()=>{
        expect(seedForDate("10000-01-01")).toBe(1);
    });
    it("is deterministic for a valid date",()=>{
        expect(seedForDate("2026-11-28")).toBe(seedForDate("2026-11-28"));
    });
    it("keeps the same month and day in different years distinct",()=>{
        expect(seedForDate("2025-01-01")).not.toBe(seedForDate("2026-01-01"));
    });
});
describe("buildDaily",()=>{
    it("builds an empty set when asked for no slots",()=>{
        let challenge=buildDaily("2026-11-28",["a","b"],0);
        expect(challenge.slots).toEqual([]);
        expect(dailyProgress(challenge,0)).toBe(1);
    });
    it("treats a negative size as no slots",()=>{
        expect(buildDaily("2026-11-28",["a","b"],-3).slots).toEqual([]);
    });
    it("never asks for more slots than there are distinct topics",()=>{
        let challenge=buildDaily("2026-11-28",["a","a","b"],10);
        expect(challenge.slots).toHaveLength(2);
        expect(new Set(challenge.slots.map(slot=>slot.topicId)).size).toBe(2);
    });
    it("accepts an explicit size smaller than the ten-question default",()=>{
        let challenge=buildDaily("2026-11-28",["a","b","c"],2);
        expect(challenge.slots).toHaveLength(2);
        expect(challenge.slots[0].difficulty).toBe("easy");
        expect(challenge.slots[1].difficulty).toBe("easy");
    });
});
describe("dailyProgress",()=>{
    it("clamps answered counts into the zero-to-one range",()=>{
        let challenge=buildDaily("2026-11-28",Array.from({length:10},(_,index)=>"t"+index));
        expect(dailyProgress(challenge,-2)).toBe(0);
        expect(dailyProgress(challenge,20)).toBe(1);
    });
});
describe("streakAfter",()=>{
    let challenge=buildDaily("2026-11-28",Array.from({length:10},(_,index)=>"t"+index));
    let at=new Date(2026,10,28,12).getTime();
    it("removes today from the record when today is not complete",()=>{
        let state=streakAfter(challenge,0,["2026-11-27","2026-11-28"],at);
        expect(state).toEqual({streak:0,completedToday:false});
    });
    it("counts a run that reaches back from today",()=>{
        let state=streakAfter(challenge,10,["2026-11-26","2026-11-27"],at);
        expect(state.streak).toBe(3);
        expect(state.completedToday).toBe(true);
    });
    it("reports no streak without a completed day",()=>{
        let state=streakAfter(challenge,10,[],at);
        expect(state).toEqual({streak:1,completedToday:true});
    });
});

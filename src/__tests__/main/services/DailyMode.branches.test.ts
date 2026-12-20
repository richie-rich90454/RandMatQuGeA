/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const h=vi.hoisted(()=>({
    date:"2026-11-28",
    topics:Array.from({length:12},(_,index)=>"t"+String(index).padStart(2,"0")),
    generated:[] as Array<{topic: string}>,
    notifications:[] as string[],
    stored:new Map<string,unknown>(),
    usable:true,
    dom:null as unknown,
    state:{currentMode:"single",currentDifficulty:"medium"}
}));
vi.mock("../../../main/services/DailyChallenge.js",async(importOriginal)=>{
    let actual=await importOriginal<typeof import("../../../main/services/DailyChallenge.js")>();
    return{...actual,localDate:()=>h.date};
});
vi.mock("../../../main/core/DomRegistry",()=>({dom:{
    get buttons(){return (h.dom as Record<string,unknown>).buttons;},
    get daily(){return (h.dom as Record<string,unknown>).daily;}
}}));
vi.mock("../../../main/core/StateStore.js",()=>({appState:h.state}));
vi.mock("../../../main/Ui.js",()=>({
    showNotification:vi.fn((text:string)=>{h.notifications.push(text);})
}));
vi.mock("../../../main/Generation.js",()=>({
    generateQuestion:vi.fn(async(topic?:string)=>{h.generated.push({topic:topic??""});})
}));
vi.mock("../../../main/Topics.js",()=>({
    allTopics:vi.fn(()=>h.topics.map(id=>({id,name:id,icon:"",category:"Test"}))),
    selectTopic:vi.fn()
}));
vi.mock("../../../main/services/Storage.js",()=>({
    read:vi.fn(async(key:string)=>h.stored.get(key)),
    write:vi.fn(async(key:string,value:unknown)=>{h.stored.set(key,value);}),
    isPersistenceUsable:vi.fn(()=>h.usable)
}));
type DailyMode=typeof import("../../../main/services/DailyMode.js");
import{buildDaily}from"../../../main/services/DailyChallenge.js";
let daily:DailyMode;
function element(tag="div"):HTMLElement{
    return document.createElement(tag);
}
function buildDom():void{
    let single=element("button");
    single.id="mode-single";
    let mental=element("button");
    mental.id="mode-mental";
    let dailyButton=element("button");
    dailyButton.id="mode-daily";
    let summary=element();
    summary.id="daily-summary";
    let progress=element();
    progress.id="daily-progress";
    let fill=element();
    fill.id="daily-progress-fill";
    let text=element();
    text.id="daily-summary-text";
    let start=element("button");
    start.id="daily-start";
    let streak=element();
    streak.id="daily-streak";
    let count=element();
    count.id="daily-streak-count";
    h.dom={
        buttons:{
            modeSingleBtn:single,
            modeMentalBtn:mental
        },
        daily:{
            modeDailyBtn:dailyButton,
            dailySummary:summary,
            dailyProgress:progress,
            dailyProgressFill:fill,
            dailySummaryText:text,
            dailyStartBtn:start,
            dailyStreak:streak,
            dailyStreakCount:count
        }
    };
}
function dailyDom(){
    return (h.dom as {daily: Record<string,HTMLElement>}).daily;
}
function buttons(){
    return (h.dom as {buttons: Record<string,HTMLElement>}).buttons;
}
async function boot():Promise<void>{
    vi.resetModules();
    daily=await import("../../../main/services/DailyMode.js");
}
beforeEach(async()=>{
    h.date="2026-11-28";
    h.topics=Array.from({length:12},(_,index)=>"t"+String(index).padStart(2,"0"));
    h.generated=[];
    h.notifications=[];
    h.stored=new Map();
    h.usable=true;
    h.state.currentMode="single";
    h.state.currentDifficulty="medium";
    buildDom();
    await boot();
});
afterEach(()=>{
    vi.clearAllMocks();
});
describe("before the mode is entered",()=>{
    it("reports no progress and says the day has no set",async()=>{
        await daily.next();
        expect(daily.progress()).toBe(0);
        expect(h.notifications).toContain("Today's set has no questions.");
        await daily.completeCurrent();
        daily.leave();
        expect(daily.isActive()).toBe(false);
    });
});
describe("entering and leaving",()=>{
    it("draws the first slot, marks the mode and restores it on leave",async()=>{
        await daily.enter();
        expect(daily.isActive()).toBe(true);
        expect(h.generated).toHaveLength(1);
        expect(h.state.currentMode).toBe("single");
        expect(dailyDom().dailySummary.classList.contains("hidden")).toBe(false);
        expect(buttons().modeSingleBtn.classList.contains("active")).toBe(false);
        expect(buttons().modeSingleBtn.getAttribute("aria-pressed")).toBe("false");
        expect(buttons().modeMentalBtn.classList.contains("active")).toBe(false);
        expect(dailyDom().modeDailyBtn.classList.contains("active")).toBe(true);
        expect(dailyDom().modeDailyBtn.getAttribute("aria-pressed")).toBe("true");
        daily.leave();
        expect(daily.isActive()).toBe(false);
        expect(h.state.currentMode).toBe("single");
        expect(dailyDom().dailySummary.classList.contains("hidden")).toBe(true);
        expect(buttons().modeSingleBtn.classList.contains("active")).toBe(true);
        expect(dailyDom().modeDailyBtn.classList.contains("active")).toBe(false);
    });
    it("remembers the mode the learner came from, but not while already in the daily mode",async()=>{
        daily.rememberMode("mental");
        await daily.enter();
        daily.rememberMode("single");
        daily.leave();
        expect(h.state.currentMode).toBe("mental");
    });
    it("marks the mental button when leaving from the mental mode",()=>{
        h.state.currentMode="mental";
        daily.leave();
        expect(buttons().modeMentalBtn.classList.contains("active")).toBe(true);
        expect(buttons().modeMentalBtn.getAttribute("aria-pressed")).toBe("true");
        expect(buttons().modeSingleBtn.classList.contains("active")).toBe(false);
    });
    it("works when every mode button is absent",async()=>{
        let modeButtons=dailyDom() as unknown as Record<string, HTMLElement|null>;
        modeButtons.modeSingleBtn=null;
        modeButtons.modeMentalBtn=null;
        modeButtons.modeDailyBtn=null;
        await expect(daily.enter()).resolves.toBeUndefined();
        expect(()=>daily.leave()).not.toThrow();
    });
    it("says so when the registered curriculum is empty",async()=>{
        h.topics=[];
        await daily.enter();
        expect(h.notifications).toContain("Today's set has no questions.");
        expect(daily.progress()).toBe(1);
    });
});
describe("the summary",()=>{
    it("survives every summary element being absent",async()=>{
        let summary=dailyDom() as unknown as Record<string, HTMLElement|null>;
        summary.dailyProgress=null;
        summary.dailyProgressFill=null;
        summary.dailySummaryText=null;
        summary.dailyStreak=null;
        summary.dailyStreakCount=null;
        await expect(daily.enter()).resolves.toBeUndefined();
        expect(h.generated).toHaveLength(1);
    });
    it("hides the streak where no record can be kept",async()=>{
        h.usable=false;
        await daily.enter();
        expect(dailyDom().dailyStreak.classList.contains("hidden")).toBe(true);
        expect(dailyDom().dailySummaryText.textContent).toContain("0 of 10 done");
    });
    it("works in a private session without a summary text element",async()=>{
        h.usable=false;
        let summary=dailyDom() as unknown as Record<string, HTMLElement|null>;
        summary.dailySummaryText=null;
        await expect(daily.enter()).resolves.toBeUndefined();
        expect(dailyDom().dailyStreak.classList.contains("hidden")).toBe(true);
    });
    it("shows a streak longer than one day",async()=>{
        h.stored.set("dailyProgress",{date:h.date,answered:[0,1,2,3,4,5,6,7,8,9]});
        h.stored.set("dailyCompleted",[dayKey(1)]);
        await daily.loadCompleted();
        await daily.enter();
        expect(dailyDom().dailySummaryText.textContent).toContain("2 day streak");
        expect(dailyDom().dailyStreakCount.textContent).toBe("2");
        expect(dailyDom().dailyStreak.classList.contains("hidden")).toBe(false);
    });
    it("shows no streak suffix for a first day",async()=>{
        await daily.loadCompleted();
        await daily.enter();
        expect(dailyDom().dailySummaryText.textContent).toBe("0 of 10 done");
    });
    it("treats a stored non-list as no completed days",async()=>{
        h.stored.set("dailyCompleted","not a list");
        await daily.loadCompleted();
        await daily.enter();
        expect(dailyDom().dailySummaryText.textContent).not.toContain("streak");
    });
    it("updates the progress bar as slots are answered",async()=>{
        await daily.enter();
        expect(dailyDom().dailyProgress.getAttribute("aria-valuenow")).toBe("0");
        await daily.completeCurrent();
        expect(daily.progress()).toBeCloseTo(0.1);
        expect(dailyDom().dailyProgress.getAttribute("aria-valuenow")).toBe("10");
        expect(dailyDom().dailyProgressFill.style.width).toBe("10%");
    });
});
describe("resuming",()=>{
    it("fills a gap from the start rather than treating the furthest answer as the end",async()=>{
        h.stored.set("dailyProgress",{date:h.date,answered:[9,8,7,6,5,4,3,2,1]});
        await daily.enter();
        expect(h.generated[0].topic).toBe(dailySlots()[0].topicId);
    });
    it("fills an earlier gap even when later slots are already answered",async()=>{
        h.stored.set("dailyProgress",{date:h.date,answered:[0,1,2,3,4,5,6,7,9]});
        await daily.enter();
        expect(h.generated[0].topic).toBe(dailySlots()[8].topicId);
    });
    it("resumes at the slot after the furthest answer when there is no earlier gap",async()=>{
        h.stored.set("dailyProgress",{date:h.date,answered:[0,1,2]});
        await daily.enter();
        expect(h.generated[0].topic).toBe(dailySlots()[3].topicId);
    });
    it("finds a missing first slot even when every later slot is answered",async()=>{
        h.stored.set("dailyProgress",{date:h.date,answered:[1,2,3,4,5,6,7,8,9]});
        await daily.enter();
        expect(h.generated[0].topic).toBe(dailySlots()[0].topicId);
    });
    it("fills a gap below the last answered slot and then finishes the day",async()=>{
        h.stored.set("dailyProgress",{date:h.date,answered:[0,1,2,3,4,5,6,8,9]});
        await daily.enter();
        expect(h.generated[0].topic).toBe(dailySlots()[7].topicId);
        await daily.completeCurrent();
        expect(h.notifications).toContain("Today's set is complete.");
    });
    it("records a completed day once, even when the set is entered again",async()=>{
        h.stored.set("dailyProgress",{date:h.date,answered:[0,1,2,3,4,5,6,7,8,9]});
        await daily.enter();
        await daily.leave();
        await daily.enter();
        let completed=h.stored.get("dailyCompleted") as string[];
        expect(completed).toEqual([h.date]);
    });
    it("starts a fresh set when the date rolls over",async()=>{
        await daily.enter();
        h.date="2026-11-29";
        daily.leave();
        await daily.enter();
        expect(h.generated[1].topic).toBe(dailySlots()[0].topicId);
        expect(daily.progress()).toBe(0);
    });
});
function dailySlots(){
    return buildDaily(h.date,h.topics).slots;
}
function dayKey(offset:number):string{
    let date=new Date();
    date.setDate(date.getDate()-offset);
    return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
}
describe("practicing a past date",()=>{
    it("loads that day's set in memory and says it does not count toward today's streak",async()=>{
        h.stored.set("dailyCompleted",[dayKey(1)]);
        await daily.loadCompleted();
        let past="2026-11-20";
        await daily.enterDate(past);
        expect(daily.isActive()).toBe(true);
        expect(h.generated).toHaveLength(1);
        expect(h.generated[0].topic).toBe(buildDaily(past,h.topics).slots[0].topicId);
        expect(daily.progress()).toBe(0);
        expect(dailyDom().dailySummaryText.textContent).toContain(past);
        expect(dailyDom().dailySummaryText.textContent).toContain("0 of 10 done");
        expect(dailyDom().dailySummaryText.textContent).toContain("does not count toward today's streak");
        expect(dailyDom().dailyStreak.classList.contains("hidden")).toBe(true);
        expect(h.stored.get("dailyProgress")).toBeUndefined();
        expect(h.stored.get("dailyCompleted")).toEqual([dayKey(1)]);
    });
    it("answers in memory without writing progress or completing the day",async()=>{
        let past="2026-11-20";
        await daily.enterDate(past);
        await daily.completeCurrent();
        expect(daily.progress()).toBeCloseTo(0.1);
        expect(dailyDom().dailySummaryText.textContent).toContain("1 of 10 done");
        expect(h.generated[1].topic).toBe(buildDaily(past,h.topics).slots[1].topicId);
        for(let index=0;index<9;index++) await daily.completeCurrent();
        expect(daily.progress()).toBe(1);
        expect(h.stored.get("dailyProgress")).toBeUndefined();
        expect(h.stored.get("dailyCompleted")).toBeUndefined();
        expect(h.notifications).toContain("Practice set for "+past+" is complete.");
        expect(dailyDom().dailySummaryText.textContent).toContain(past);
        expect(dailyDom().dailySummaryText.textContent).toContain("does not count toward today's streak");
        expect(dailyDom().dailyStreak.classList.contains("hidden")).toBe(true);
    });
    it("keeps today's progress and completed days untouched while a past set is finished",async()=>{
        h.stored.set("dailyProgress",{date:h.date,answered:[0,1]});
        h.stored.set("dailyCompleted",[dayKey(1)]);
        await daily.loadCompleted();
        await daily.enter();
        let beforeProgress=h.stored.get("dailyProgress");
        let beforeCompleted=h.stored.get("dailyCompleted");
        await daily.enterDate("2026-11-20");
        for(let index=0;index<10;index++) await daily.completeCurrent();
        expect(h.stored.get("dailyProgress")).toBe(beforeProgress);
        expect(h.stored.get("dailyCompleted")).toEqual(beforeCompleted);
        await daily.enter();
        expect(daily.progress()).toBeCloseTo(0.2);
        expect(h.generated[h.generated.length-1].topic).toBe(dailySlots()[2].topicId);
    });
    it("leaves to the previous mode and returns to today through enter()",async()=>{
        daily.rememberMode("mental");
        await daily.enterDate("2026-11-20");
        daily.leave();
        expect(daily.isActive()).toBe(false);
        expect(h.state.currentMode).toBe("mental");
        expect(dailyDom().dailySummary.classList.contains("hidden")).toBe(true);
        await daily.enter();
        expect(daily.isActive()).toBe(true);
        expect(h.generated[h.generated.length-1].topic).toBe(dailySlots()[0].topicId);
        expect(dailyDom().dailySummaryText.textContent).toBe("0 of 10 done");
        expect(dailyDom().dailyStreak.classList.contains("hidden")).toBe(false);
    });
    it("starts a past date fresh even when it was already active",async()=>{
        await daily.enterDate("2026-11-20");
        await daily.completeCurrent();
        expect(daily.progress()).toBeCloseTo(0.1);
        await daily.enterDate("2026-11-20");
        expect(daily.progress()).toBe(0);
        expect(dailyDom().dailySummaryText.textContent).toContain("0 of 10 done");
    });
    it("hides the streak and works without a summary text element",async()=>{
        let summary=dailyDom() as unknown as Record<string,HTMLElement|null>;
        summary.dailySummaryText=null;
        await expect(daily.enterDate("2026-11-20")).resolves.toBeUndefined();
        expect(dailyDom().dailyStreak.classList.contains("hidden")).toBe(true);
    });
    it("resumes today's stored progress after a refresh instead of the past answers",async()=>{
        h.stored.set("dailyProgress",{date:h.date,answered:[0,1]});
        await daily.enterDate("2026-11-20");
        await daily.completeCurrent();
        await daily.completeCurrent();
        vi.resetModules();
        daily=await import("../../../main/services/DailyMode.js");
        await daily.enter();
        expect(daily.progress()).toBeCloseTo(0.2);
        expect(h.generated[h.generated.length-1].topic).toBe(dailySlots()[2].topicId);
    });
});
describe("choosing a date",()=>{
    it("recognizes real past and today dates and rejects future or malformed ones",()=>{
        expect(daily.isPastOrTodayDate(h.date)).toBe(true);
        expect(daily.isPastOrTodayDate(h.date, Date.now())).toBe(true);
        expect(daily.isPastOrTodayDate("2024-02-29")).toBe(true);
        expect(daily.isPastOrTodayDate("2026-11-29")).toBe(false);
        expect(daily.isPastOrTodayDate("2026-02-30")).toBe(false);
        expect(daily.isPastOrTodayDate("2026-13-01")).toBe(false);
        expect(daily.isPastOrTodayDate("2026-00-10")).toBe(false);
        expect(daily.isPastOrTodayDate("2026-04-31")).toBe(false);
        expect(daily.isPastOrTodayDate("2026-11-00")).toBe(false);
        expect(daily.isPastOrTodayDate("2026-1-5")).toBe(false);
        expect(daily.isPastOrTodayDate("not-a-date")).toBe(false);
    });
    it("ignores malformed input without changing the mode",async()=>{
        await daily.enterDate("not-a-date");
        await daily.enterDate("2026-1-5");
        await daily.enterDate("");
        expect(daily.isActive()).toBe(false);
        expect(h.generated).toHaveLength(0);
        expect(h.notifications).toHaveLength(0);
        expect(h.state.currentMode).toBe("single");
    });
    it("rejects a future date with a warning",async()=>{
        await daily.enterDate("2026-11-29");
        expect(daily.isActive()).toBe(false);
        expect(h.generated).toHaveLength(0);
        expect(h.notifications).toContain("Choose a valid date that is today or earlier.");
    });
    it("rejects a date that is not on the calendar with a warning",async()=>{
        await daily.enterDate("2026-02-30");
        expect(daily.isActive()).toBe(false);
        expect(h.generated).toHaveLength(0);
        expect(h.notifications).toContain("Choose a valid date that is today or earlier.");
    });
    it("delegates today to the normal daily flow and resumes stored progress",async()=>{
        h.stored.set("dailyProgress",{date:h.date,answered:[0,1]});
        h.stored.set("dailyCompleted",[dayKey(1)]);
        await daily.loadCompleted();
        await daily.enterDate(h.date);
        expect(daily.progress()).toBeCloseTo(0.2);
        expect(h.generated[0].topic).toBe(dailySlots()[2].topicId);
        expect(dailyDom().dailySummaryText.textContent).toContain("2 of 10 done");
        expect(dailyDom().dailyStreak.classList.contains("hidden")).toBe(false);
        expect(h.stored.get("dailyProgress")).toEqual({date:h.date,answered:[0,1]});
    });
    it("returns to today's set and streak when today is chosen after a past date",async()=>{
        await daily.enterDate("2026-11-20");
        await daily.completeCurrent();
        await daily.enterDate(h.date);
        expect(daily.progress()).toBe(0);
        expect(h.generated[h.generated.length-1].topic).toBe(dailySlots()[0].topicId);
        expect(dailyDom().dailySummaryText.textContent).toBe("0 of 10 done");
        expect(dailyDom().dailyStreak.classList.contains("hidden")).toBe(false);
        expect(h.stored.get("dailyProgress")).toEqual({date:h.date,answered:[]});
        expect(h.stored.get("dailyCompleted")).toBeUndefined();
    });
});

/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const harness=vi.hoisted(()=>({
    date:"2026-11-28",
    topics:Array.from({length:24},(_,index)=>"t"+String(index).padStart(2,"0")),
    generated:[] as Array<{topic: string;rng: unknown}>,
    notifications:[] as string[]
}));
vi.mock("../../../main/services/DailyChallenge.js",async(importOriginal)=>{
    let actual=await importOriginal<typeof import("../../../main/services/DailyChallenge.js")>();
    return{...actual, localDate:()=>harness.date};
});
vi.mock("../../../main/core/DomRegistry",()=>{
    const make=()=>document.createElement("div");
    const dailySummary=make();
    const dailyProgress=make();
    const dailyProgressFill=make();
    const dailySummaryText={textContent:""};
    const dailyStreak=make();
    const dailyStreakCount={textContent:""};
    const dom={
        daily:{
            modeDailyBtn:null,
            dailySummary,
            dailyProgress,
            dailyProgressFill,
            dailySummaryText,
            dailyStreak,
            dailyStreakCount,
            dailyStartBtn:null
        },
        inputs:{},
        buttons:{},
        modals:{},
        get appWindow(){return null;}
    };
    return{dom};
});
vi.mock("../../../main/core/StateStore",()=>({
    appState:{currentMode:"single",currentDifficulty:"medium",scope:"simple",mentalScope:"simple"}
}));
vi.mock("../../../main/Ui.js",()=>({
    showNotification:vi.fn((text:string)=>{harness.notifications.push(text);})
}));
vi.mock("../../../main/Generation.js",()=>({
    generateQuestion:vi.fn((topic?:string,rng?:()=>number)=>{
        harness.generated.push({topic:topic??"",rng});
        return Promise.resolve();
    })
}));
vi.mock("../../../main/Topics.js",()=>({
    allTopics:vi.fn(()=>harness.topics.map(id=>({id,name:id,icon:"",category:"Test"}))),
    selectTopic:vi.fn()
}));
import*as domRegistry from"../../../main/core/DomRegistry";
import{appState}from"../../../main/core/StateStore.js";
import{buildDaily}from"../../../main/services/DailyChallenge.js";
let dom:any=(domRegistry as unknown as{dom:unknown}).dom;
let storage:typeof import("../../../main/services/Storage.js");
let dailyMode:typeof import("../../../main/services/DailyMode.js");
let savedTauri:unknown;
async function boot():Promise<void>{
    vi.resetModules();
    storage=await import("../../../main/services/Storage.js");
    storage.setPersistenceMode("indexed");
    dailyMode=await import("../../../main/services/DailyMode.js");
}
beforeEach(async()=>{
    savedTauri=(globalThis as Record<string, unknown>).__TAURI_INTERNALS__;
    harness.date="2026-11-28";
    harness.generated=[];
    harness.notifications=[];
    dom.daily.dailyStreak.hidden=true;
    dom.daily.dailyStreak.classList.add("hidden");
    dom.daily.dailySummaryText.textContent="";
    dom.daily.dailyStreakCount.textContent="";
    await boot();
});
afterEach(()=>{
    (globalThis as Record<string, unknown>).__TAURI_INTERNALS__=savedTauri;
    vi.resetModules();
});
function expectedSet(date:string=harness.date){
    return buildDaily(date,harness.topics);
}
describe("dailyMode",()=>{
    it("asks each slot's question from that slot's own seed",async()=>{
        await dailyMode.enter();
        let set=expectedSet();
        expect(harness.generated).toHaveLength(1);
        expect(harness.generated[0].topic).toBe(set.slots[0].topicId);
        // The slot hands the generator a seeded source, not the global one.
        expect(typeof harness.generated[0].rng).toBe("function");
    });
    it("asks the same set whatever scope the learner has selected",async()=>{
        await dailyMode.enter();
        let set=expectedSet();
        let scope=appState.scope;
        let mentalScope=appState.mentalScope;
        appState.scope="geometry";
        appState.mentalScope="calculus";
        dailyMode.leave();
        await dailyMode.enter();
        expect(harness.generated[1].topic).toBe(set.slots[0].topicId);
        appState.scope=scope;
        appState.mentalScope=mentalScope;
    });
    it("keeps progress when the learner leaves and comes back",async()=>{
        await dailyMode.enter();
        await dailyMode.completeCurrent();
        expect(harness.generated[1].topic).toBe(expectedSet().slots[1].topicId);
        dailyMode.leave();
        expect(dailyMode.isActive()).toBe(false);
        await dailyMode.enter();
        // Re-entering resumes at the next unanswered slot rather than restarting.
        expect(harness.generated[2].topic).toBe(expectedSet().slots[1].topicId);
    });
    it("resumes at the slot after the furthest answered, not after the count of answers",async()=>{
        await storage.write("dailyProgress",{date:harness.date,answered:[0,2]});
        dailyMode=await import("../../../main/services/DailyMode.js");
        await dailyMode.enter();
        expect(harness.generated[0].topic).toBe(expectedSet().slots[3].topicId);
    });
    it("starts a new set when the date rolls over",async()=>{
        await dailyMode.enter();
        await dailyMode.completeCurrent();
        harness.date="2026-11-29";
        dailyMode.leave();
        await dailyMode.enter();
        let next=expectedSet("2026-11-29");
        expect(next.slots[0].topicId).not.toBe(expectedSet("2026-11-28").slots[0].topicId);
        expect(harness.generated[2].topic).toBe(next.slots[0].topicId);
        expect(typeof harness.generated[2].rng).toBe("function");
        expect(dailyMode.progress()).toBe(0);
    });
    it("completes the day only when every slot has been answered",async()=>{
        await storage.write("dailyProgress",{date:harness.date,answered:[0,1,2,3,4,5,6,7,8]});
        dailyMode=await import("../../../main/services/DailyMode.js");
        await dailyMode.enter();
        expect(harness.generated[0].topic).toBe(expectedSet().slots[9].topicId);
        expect(await storage.read("dailyCompleted")).toBeUndefined();
        await dailyMode.completeCurrent();
        let completed=await storage.read<string[]>("dailyCompleted");
        expect(completed).toContain(harness.date);
        expect(harness.notifications.some(text=>text.includes("complete"))).toBe(true);
    });
    it("does not complete a day with an unanswered slot",async()=>{
        await storage.write("dailyProgress",{date:harness.date,answered:[0,1]});
        dailyMode=await import("../../../main/services/DailyMode.js");
        await dailyMode.enter();
        expect(await storage.read("dailyCompleted")).toBeUndefined();
        expect(harness.notifications.some(text=>text.includes("complete"))).toBe(false);
    });
});
describe("the streak badge",()=>{
    it("is hidden in a private session, which cannot keep a streak",async()=>{
        storage.setPersistenceMode("zdr");
        await dailyMode.enter();
        expect(dom.daily.dailyStreak.classList.contains("hidden")).toBe(true);
    });
    it("is shown in a browser that keeps its record, without needing the desktop shell",async()=>{
        delete (globalThis as Record<string, unknown>).__TAURI_INTERNALS__;
        storage.setPersistenceMode("indexed");
        await dailyMode.enter();
        expect(dom.daily.dailyStreak.classList.contains("hidden")).toBe(false);
    });
    it("is shown on the desktop",async()=>{
        storage.setPersistenceMode("desktop");
        await dailyMode.enter();
        expect(dom.daily.dailyStreak.classList.contains("hidden")).toBe(false);
    });
    it("leaves the daily set itself working in a private session",async()=>{
        storage.setPersistenceMode("zdr");
        await dailyMode.enter();
        expect(dom.daily.dailySummaryText.textContent).toContain("done");
        expect(harness.generated).toHaveLength(1);
    });
});

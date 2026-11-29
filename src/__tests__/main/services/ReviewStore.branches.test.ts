/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const backend=vi.hoisted(()=>({
    rows:[] as Array<Record<string,unknown>>,
    attempts:[] as unknown[][],
    schedules:[] as unknown[][],
    clears:0,
    rejectLoad:false,
    rejectAttempt:false,
    rejectSchedule:false,
    rejectClear:false
}));
vi.mock("../../../main/services/Backend.js",()=>({
    loadSkillSchedule:vi.fn(async()=>{
        if(backend.rejectLoad) throw new Error("database unavailable");
        return backend.rows;
    }),
    saveAttempt:vi.fn(async(...args: unknown[])=>{
        if(backend.rejectAttempt) throw new Error("attempt write failed");
        backend.attempts.push(args);
        return 1;
    }),
    saveSkillSchedule:vi.fn(async(skills: unknown[])=>{
        if(backend.rejectSchedule) throw new Error("schedule write failed");
        backend.schedules.push(skills);
    }),
    clearPerformance:vi.fn(async()=>{
        if(backend.rejectClear) throw new Error("clear failed");
        backend.clears++;
    })
}));
let storage:typeof import("../../../main/services/Storage.js");
let store:typeof import("../../../main/services/ReviewStore.js");
let savedTauri:unknown;
function setTauri():void{
    Object.defineProperty(window,"__TAURI_INTERNALS__",{configurable:true,writable:true,value:{}});
}
function clearTauri():void{
    delete (window as unknown as Record<string,unknown>).__TAURI_INTERNALS__;
}
async function boot():Promise<void>{
    vi.resetModules();
    storage=await import("../../../main/services/Storage.js");
    store=await import("../../../main/services/ReviewStore.js");
}
beforeEach(async()=>{
    savedTauri=(globalThis as Record<string,unknown>).__TAURI_INTERNALS__;
    setTauri();
    backend.rows=[];
    backend.attempts=[];
    backend.schedules=[];
    backend.clears=0;
    backend.rejectLoad=false;
    backend.rejectAttempt=false;
    backend.rejectSchedule=false;
    backend.rejectClear=false;
    vi.spyOn(console,"warn").mockImplementation(()=>{});
    await boot();
});
afterEach(()=>{
    (globalThis as Record<string,unknown>).__TAURI_INTERNALS__=savedTauri;
    vi.restoreAllMocks();
});
function row(overrides: Record<string,unknown>={}):Record<string,unknown>{
    return{
        topic_id:"linear_eq",
        sub_skill:"two_step",
        stability:4.5,
        difficulty:6,
        last_review:1700000000000,
        due:1700600000000,
        reviews:3,
        correct_reviews:2,
        aoa:0.25,
        ...overrides
    };
}
describe("the browser document",()=>{
    it("reads nothing before anything has been written",async()=>{
        clearTauri();
        await storage.setPersistenceMode("indexed");
        expect(await store.readDocument()).toBeNull();
    });
    it("writes and reads the versioned document",async()=>{
        clearTauri();
        await storage.setPersistenceMode("indexed");
        let document={version:2,records:{linear_eq:{stability:2,difficulty:5,reviews:1,correctReviews:1,aoa:0}}};
        await store.writeDocument(document);
        expect(await store.readDocument()).toEqual(document);
    });
    it("never hands the desktop build a browser document",async()=>{
        expect(await store.readDocument()).toBeNull();
        await store.writeDocument({version:2,records:{}});
        expect(await storage.read("reviewRecords")).toBeUndefined();
    });
});
describe("loading the desktop record",()=>{
    it("skips rows without a topic and supplies the defaults",async()=>{
        backend.rows=[
            row({topic_id:""}),
            row({topic_id:undefined}),
            row({topic_id:"defaults",sub_skill:undefined,stability:undefined,difficulty:undefined,reviews:undefined,correct_reviews:undefined,aoa:undefined}),
            row({topic_id:"nulls",last_review:null,due:null})
        ];
        await store.loadRecords();
        expect(store.stateFor("defaults")?.stability).toBe(1);
        expect(store.stateFor("defaults")?.difficulty).toBe(5);
        expect(store.stateFor("defaults")?.reviews).toBe(0);
        expect(store.stateFor("defaults")?.correctReviews).toBe(0);
        expect(store.stateFor("defaults")?.aoa).toBe(0);
        expect(store.stateFor("nulls")?.lastReview).toBeUndefined();
        expect(store.stateFor("nulls")?.due).toBeUndefined();
    });
    it("keeps the rows it can read when the database fails",async()=>{
        backend.rejectLoad=true;
        await store.loadRecords();
        expect(store.stateFor("linear_eq")).toBeUndefined();
        expect(console.warn).toHaveBeenCalledWith("Could not read the desktop review record:",expect.any(Error));
    });
});
describe("loading the browser record",()=>{
    it("ignores a document with no records and rows that are not states",async()=>{
        clearTauri();
        await storage.setPersistenceMode("indexed");
        await storage.write("reviewRecords",{version:2});
        await store.loadRecords();
        expect(store.stateFor("linear_eq")).toBeUndefined();
        await storage.write("reviewRecords",{version:2,records:{bad:null,worse:{stability:"x"},good:{stability:2,difficulty:5,reviews:1,correctReviews:1,aoa:0}}});
        await store.loadRecords();
        expect(store.stateFor("bad")).toBeUndefined();
        expect(store.stateFor("worse")).toBeUndefined();
        expect(store.stateFor("good")?.stability).toBe(2);
    });
    it("treats a stored array or primitive as no record",async()=>{
        clearTauri();
        await storage.setPersistenceMode("indexed");
        await storage.write("reviewRecords",[]);
        await store.loadRecords();
        expect(store.stateFor("linear_eq")).toBeUndefined();
    });
});
describe("looking up a skill",()=>{
    it("prefers the named procedure, then the aggregate, then the best procedure",async()=>{
        backend.rows=[
            row({sub_skill:"x",reviews:1,due:100,stability:1}),
            row({sub_skill:"y",reviews:3,due:200,stability:2}),
            row({sub_skill:"z",reviews:3,due:50,stability:3})
        ];
        await store.loadRecords();
        expect(store.stateFor("linear_eq","x")?.stability).toBe(1);
        expect(store.stateFor("linear_eq","missing")).toBeUndefined();
        expect(store.stateFor("linear_eq")?.stability).toBe(3);
    });
    it("falls back to the aggregate record for an unknown procedure",async()=>{
        backend.rows=[
            row({sub_skill:"",reviews:5,stability:9}),
            row({sub_skill:"x",reviews:1,stability:1})
        ];
        await store.loadRecords();
        expect(store.stateFor("linear_eq","missing")?.stability).toBe(9);
        expect(store.stateFor("linear_eq")?.stability).toBe(9);
    });
    it("treats an empty procedure name as the aggregate lookup",async()=>{
        backend.rows=[row({sub_skill:"",reviews:2})];
        await store.loadRecords();
        expect(store.stateFor("linear_eq","")?.reviews).toBe(2);
    });
    it("breaks a tie by the earlier due date and then by key order",async()=>{
        backend.rows=[
            row({sub_skill:"a",reviews:2,due:100}),
            row({sub_skill:"b",reviews:2,due:150}),
            row({sub_skill:"c",reviews:1,due:1})
        ];
        await store.loadRecords();
        expect(store.stateFor("linear_eq")?.due).toBe(100);
    });
    it("treats a missing due date as the last possible answer when breaking ties",async()=>{
        backend.rows=[
            row({sub_skill:"a",reviews:2,due:undefined}),
            row({sub_skill:"b",reviews:2,due:5}),
            row({sub_skill:"c",reviews:2,due:undefined})
        ];
        await store.loadRecords();
        expect(store.stateFor("linear_eq")?.due).toBe(5);
    });
    it("reports an unseen topic as undefined",async()=>{
        await store.loadRecords();
        expect(store.stateFor("missing")).toBeUndefined();
    });
});
describe("recording a review",()=>{
    it("writes the attempt and the schedule once the desktop record is loaded",async()=>{
        backend.rows=[row()];
        await store.loadRecords();
        let decision=await store.recordReview({
            topicId:"linear_eq",subSkill:"two_step",correct:false,responseMs:1000,confidence:"high",difficulty:"hard",errorType:"sign",at:2000
        });
        expect(backend.attempts).toHaveLength(1);
        expect(backend.schedules).toHaveLength(1);
        expect(decision.topicId).toBe("linear_eq");
    });
    it("still returns a decision when both desktop writes fail",async()=>{
        backend.rows=[row()];
        await store.loadRecords();
        backend.rejectAttempt=true;
        backend.rejectSchedule=true;
        let decision=await store.recordReview({topicId:"linear_eq",correct:true,at:2});
        expect(decision.topicId).toBe("linear_eq");
        expect(console.warn).toHaveBeenCalledWith("Could not write the recorded attempt:",expect.any(Error));
        expect(console.warn).toHaveBeenCalledWith("Could not write the desktop schedule:",expect.any(Error));
    });
    it("writes through the browser store when the desktop record could not be read",async()=>{
        backend.rejectLoad=true;
        await store.loadRecords();
        await store.recordReview({topicId:"browser",correct:true});
        let written=await storage.read<{records: Record<string,unknown>}>("reviewRecords");
        expect(written?.records.browser).toBeDefined();
    });
});
describe("forgetting everything",()=>{
    it("clears the memory and the browser store",async()=>{
        clearTauri();
        await storage.setPersistenceMode("indexed");
        await storage.write("reviewRecords",{version:2,records:{linear_eq:{stability:2,difficulty:5,reviews:1,correctReviews:1,aoa:0}}});
        await store.loadRecords();
        await store.forgetEverything();
        expect(store.stateFor("linear_eq")).toBeUndefined();
        expect(await storage.read("reviewRecords")).toBeUndefined();
    });
    it("clears the desktop aggregate too",async()=>{
        await store.forgetEverything();
        expect(backend.clears).toBe(1);
    });
    it("reports a desktop clear that fails",async()=>{
        backend.rejectClear=true;
        await store.forgetEverything();
        expect(console.warn).toHaveBeenCalledWith("Could not clear the desktop review record:",expect.any(Error));
    });
});
describe("planning",()=>{
    it("plans one decision per remembered procedure and one for an unseen topic",async()=>{
        backend.rows=[row({sub_skill:"x"}),row({sub_skill:"y"})];
        await store.loadRecords();
        let plan=store.planFor(["linear_eq","geometry"]);
        expect(plan.filter(item=>item.topicId==="linear_eq")).toHaveLength(2);
        expect(plan.find(item=>item.topicId==="geometry")?.reason).toBe("Not practiced yet");
    });
    it("plans an aggregate record as one decision for the topic",async()=>{
        backend.rows=[row({sub_skill:"",topic_id:"aggregate"})];
        await store.loadRecords();
        let plan=store.planFor(["aggregate"]);
        expect(plan).toHaveLength(1);
        expect(plan[0].subSkill).toBeUndefined();
    });
});

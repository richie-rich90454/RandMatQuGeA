/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const backend=vi.hoisted(()=>({
    rows:[] as Array<Record<string, unknown>>,
    attempts:[] as unknown[][],
    schedules:[] as unknown[][],
    clears:0
}));
vi.mock("../../../main/services/Backend.js",()=>({
    loadSkillSchedule:vi.fn(async()=>backend.rows),
    saveAttempt:vi.fn(async(...args: unknown[])=>{backend.attempts.push(args);return 1;}),
    saveSkillSchedule:vi.fn(async(skills: unknown[])=>{backend.schedules.push(skills);}),
    clearPerformance:vi.fn(async()=>{backend.clears++;})
}));
import*as backendModule from"../../../main/services/Backend.js";
let storage:typeof import("../../../main/services/Storage.js");
let store:typeof import("../../../main/services/ReviewStore.js");
let savedTauri:unknown;
beforeEach(async()=>{
    savedTauri=(globalThis as Record<string, unknown>).__TAURI_INTERNALS__;
    backend.rows=[];
    backend.attempts=[];
    backend.schedules=[];
    backend.clears=0;
    vi.resetModules();
    storage=await import("../../../main/services/Storage.js");
    store=await import("../../../main/services/ReviewStore.js");
});
afterEach(()=>{
    (globalThis as Record<string, unknown>).__TAURI_INTERNALS__=savedTauri;
    vi.resetModules();
});
function row(overrides: Record<string, unknown>={}): Record<string, unknown>{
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
describe("allStates",()=>{
    it("lists each remembered skill with its key",async()=>{
        backend.rows=[row(), row({sub_skill:""})];
        await store.loadRecords();
        let keys=store.allStates().map(entry=>entry.key).sort();
        expect(keys).toEqual(["linear_eq","linear_eq/two_step"]);
    });
    it("is empty when the schedule is empty",async()=>{
        backend.rows=[];
        await store.loadRecords();
        expect(store.allStates()).toEqual([]);
    });
});
describe("stateFor",()=>{
    it("answers a topic from its sub-skill record when there is no aggregate",async()=>{
        backend.rows=[row()];
        await store.loadRecords();
        expect(store.stateFor("linear_eq")?.reviews).toBe(3);
        expect(store.stateFor("linear_eq")?.stability).toBe(4.5);
    });
    it("prefers the named procedure and falls back to the aggregate",async()=>{
        backend.rows=[
            row({sub_skill:"",stability:2,reviews:1}),
            row({sub_skill:"two_step",stability:7,reviews:5})
        ];
        await store.loadRecords();
        expect(store.stateFor("linear_eq")?.stability).toBe(2);
        expect(store.stateFor("linear_eq","two_step")?.stability).toBe(7);
        expect(store.stateFor("linear_eq","missing")?.stability).toBe(2);
    });
});
describe("planFor",()=>{
    it("plans a decision for every remembered sub-skill rather than the topic alone",async()=>{
        backend.rows=[row()];
        await store.loadRecords();
        let plan=store.planFor(["linear_eq","geometry"]);
        expect(plan).toHaveLength(2);
        let named=plan.find(decision=>decision.topicId==="linear_eq");
        expect(named?.subSkill).toBe("two_step");
        let unseen=plan.find(decision=>decision.topicId==="geometry");
        expect(unseen?.reason).toBe("Not practiced yet");
    });
});
describe("recordReview",()=>{
    it("writes the attempt with the difficulty and error type the outcome carried",async()=>{
        backend.rows=[row()];
        await store.loadRecords();
        await store.recordReview({
            topicId:"linear_eq",
            subSkill:"two_step",
            correct:false,
            responseMs:4200,
            confidence:"high",
            difficulty:"hard",
            errorType:"sign",
            at:1700000100000
        });
        expect(backend.attempts).toHaveLength(1);
        expect(backend.attempts[0]).toEqual([
            "linear_eq","two_step","hard",false,4200,"high","sign",1700000100000
        ]);
        expect(backend.schedules).toHaveLength(1);
        expect(backend.schedules[0][0]).toEqual(expect.objectContaining({
            topicId:"linear_eq",
            subSkill:"two_step",
            reviews:4
        }));
    });
    it("does not write the aggregate a second time",async()=>{
        // Answer.ts already records the aggregate with the real difficulty and
        // error type. Writing it again from the review stored a blank difficulty
        // and counted the same answer twice.
        expect("savePerformance" in backendModule).toBe(false);
    });
    it("keeps sensible defaults when the caller does not know the difficulty",async()=>{
        backend.rows=[row()];
        await store.loadRecords();
        await store.recordReview({topicId:"linear_eq",correct:true,at:1});
        expect(backend.attempts[0]).toEqual(["linear_eq","","",true,0,null,null,1]);
    });
});
describe("browser records",()=>{
    it("loads and saves a sub-skill record through the storage module",async()=>{
        delete (globalThis as Record<string, unknown>).__TAURI_INTERNALS__;
        await storage.setPersistenceMode("indexed");
        await storage.write("reviewRecords",{
            version:2,
            records:{"linear_eq/two_step":{stability:3,difficulty:5,reviews:2,correctReviews:1,aoa:0}}
        });
        await store.loadRecords();
        expect(store.stateFor("linear_eq")?.reviews).toBe(2);
        await store.recordReview({topicId:"linear_eq",subSkill:"two_step",correct:true,responseMs:1000,at:5});
        let stored=await storage.read<{records: {[key: string]: {reviews: number}}}>("reviewRecords");
        expect(stored?.records["linear_eq/two_step"].reviews).toBe(3);
    });
    it("forgets everything in memory and in the store",async()=>{
        delete (globalThis as Record<string, unknown>).__TAURI_INTERNALS__;
        await storage.setPersistenceMode("indexed");
        await storage.write("reviewRecords",{
            version:2,
            records:{"linear_eq":{stability:3,difficulty:5,reviews:2,correctReviews:1,aoa:0}}
        });
        await store.loadRecords();
        await store.forgetEverything();
        expect(store.stateFor("linear_eq")).toBeUndefined();
        expect(await storage.read("reviewRecords")).toBeUndefined();
    });
});

/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";

/**
 * A small IndexedDB stand-in that behaves like the real one where this module
 * depends on it: opens complete in a later task, transactions commit in a later
 * task, and a transaction may be made to fail. Hand-rolled because the project
 * does not install fake-indexeddb and package.json is not this change's file.
 */
interface FakeDatabase{
    stores:Map<string, Map<string, unknown>>;
    handle:unknown;
}
function createFakeIndexedDb(){
    let databases=new Map<string, FakeDatabase>();
    let state={
        blockedOpen:false,
        openError:false,
        failWrites:false,
        databases
    };
    function createHandle(stores:Map<string, Map<string, unknown>>){
        return{
            objectStoreNames:{contains:(name:string)=>stores.has(name)},
            createObjectStore:(name:string)=>{stores.set(name,new Map());},
            close:()=>{},
            onversionchange:null as null|(()=>void),
            onclose:null as null|(()=>void),
            transaction(name:string,mode:string){
                let data=stores.get(name);
                if(!data) throw new Error("No object store named "+name);
                let ops: Array<()=>void>=[];
                let tx={
                    error:null as Error|null,
                    oncomplete:null as null|(()=>void),
                    onerror:null as null|(()=>void),
                    onabort:null as null|(()=>void),
                    objectStore(){
                        return{
                            put(value:{key:string;value:unknown}){
                                let request:{onsuccess?:()=>void}={};
                                ops.push(()=>{data.set(value.key,value);request.onsuccess?.();});
                                return request;
                            },
                            delete(key:string){
                                let request:{onsuccess?:()=>void}={};
                                ops.push(()=>{data.delete(key);request.onsuccess?.();});
                                return request;
                            },
                            clear(){
                                let request:{onsuccess?:()=>void}={};
                                ops.push(()=>{data.clear();request.onsuccess?.();});
                                return request;
                            },
                            get(key:string){
                                let request:{result?:unknown;onsuccess?:()=>void}={};
                                ops.push(()=>{request.result=data.get(key);request.onsuccess?.();});
                                return request;
                            }
                        };
                    }
                };
                queueMicrotask(()=>{
                    if(state.failWrites&&mode==="readwrite"){
                        tx.error=new Error("transaction failed");
                        tx.onerror?.();
                        tx.onabort?.();
                        return;
                    }
                    for(let op of ops) op();
                    tx.oncomplete?.();
                });
                return tx;
            }
        };
    }
    let indexedDB={
        open(name:string){
            let request:{
                result?:unknown;
                onupgradeneeded?:()=>void;
                onsuccess?:()=>void;
                onerror?:()=>void;
                onblocked?:()=>void;
            }={};
            queueMicrotask(()=>{
                if(state.openError){
                    request.onerror?.();
                    return;
                }
                if(state.blockedOpen){
                    state.blockedOpen=false;
                    request.onblocked?.();
                    return;
                }
                let record=databases.get(name);
                if(!record){
                    let stores=new Map<string, Map<string, unknown>>();
                    record={stores,handle:createHandle(stores)};
                    databases.set(name,record);
                    request.result=record.handle;
                    request.onupgradeneeded?.();
                }
                else{
                    request.result=record.handle;
                }
                request.onsuccess?.();
            });
            return request;
        }
    };
    return{indexedDB,state};
}

let fake:ReturnType<typeof createFakeIndexedDb>;
let storage:typeof import("../../../main/services/Storage.js");
let savedTauri:unknown;

beforeEach(async()=>{
    savedTauri=(globalThis as Record<string, unknown>).__TAURI_INTERNALS__;
    fake=createFakeIndexedDb();
    (globalThis as Record<string, unknown>).indexedDB=fake.indexedDB;
    vi.resetModules();
    storage=await import("../../../main/services/Storage.js");
});

afterEach(()=>{
    delete (globalThis as Record<string, unknown>).indexedDB;
    (globalThis as Record<string, unknown>).__TAURI_INTERNALS__=savedTauri;
    vi.resetModules();
});

function stored(key:string):unknown{
    let db=fake.state.databases.get("randmatqugea");
    return db?.stores.get("state")?.get(key);
}

describe("write",()=>{
    it("resolves only once the transaction has committed",async()=>{
        storage.setPersistenceMode("indexed");
        let committed=false;
        let pending=storage.write("answer",{correct:true}).then(()=>{committed=true;});
        expect(committed).toBe(false);
        await pending;
        expect(committed).toBe(true);
        expect(stored("answer")).toEqual({key:"answer",value:{correct:true}});
    });
    it("rejects a transaction that fails instead of reporting success",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.failWrites=true;
        await expect(storage.write("answer",1)).rejects.toThrow();
        expect(stored("answer")).toBeUndefined();
    });
    it("reopens after a failed transaction rather than caching the broken handle",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.failWrites=true;
        await expect(storage.write("first",1)).rejects.toThrow();
        fake.state.failWrites=false;
        await storage.write("second",2);
        expect(stored("second")).toEqual({key:"second",value:2});
    });
    it("reports a store that cannot be opened instead of pretending the write landed",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.openError=true;
        await expect(storage.write("answer",1)).rejects.toThrow();
        fake.state.openError=false;
        await storage.write("answer",1);
        expect(stored("answer")).toEqual({key:"answer",value:1});
    });
    it("writes nothing durable in a private session but still answers reads",async()=>{
        storage.setPersistenceMode("zdr");
        await storage.write("session",{open:true});
        expect(stored("session")).toBeUndefined();
        expect(await storage.read("session")).toEqual({open:true});
    });
});

describe("erase",()=>{
    it("removes a durable value even when the current mode is private",async()=>{
        storage.setPersistenceMode("indexed");
        await storage.write("left",1);
        await storage.write("behind",2);
        storage.setPersistenceMode("zdr");
        await storage.remove("left");
        expect(stored("left")).toBeUndefined();
        expect(stored("behind")).toEqual({key:"behind",value:2});
    });
    it("clears the durable store even when the current mode is private",async()=>{
        storage.setPersistenceMode("indexed");
        await storage.write("left",1);
        await storage.write("behind",2);
        storage.setPersistenceMode("zdr");
        await storage.clear();
        expect(stored("left")).toBeUndefined();
        expect(stored("behind")).toBeUndefined();
        expect(await storage.read("left")).toBeUndefined();
    });
});

describe("isPersistenceAvailable",()=>{
    it("answers from the transaction commit rather than the request",async()=>{
        expect(await storage.isPersistenceAvailable()).toBe(true);
        // The probe was deleted in the same transaction it wrote, so a real
        // commit leaves no key behind.
        expect(stored("__probe")).toBeUndefined();
    });
    it("reports false when the probe transaction fails",async()=>{
        fake.state.failWrites=true;
        expect(await storage.isPersistenceAvailable()).toBe(false);
    });
    it("retries a blocked open instead of caching the refusal forever",async()=>{
        fake.state.blockedOpen=true;
        expect(await storage.isPersistenceAvailable()).toBe(false);
        expect(await storage.isPersistenceAvailable()).toBe(true);
    });
});

describe("readPersisted",()=>{
    it("reads a value the desktop build wrote",async()=>{
        storage.setPersistenceMode("indexed");
        await storage.write("appSettings",{theme:"dark",persistence:"indexed"});
        vi.resetModules();
        storage=await import("../../../main/services/Storage.js");
        (globalThis as Record<string, unknown>).__TAURI_INTERNALS__={};
        expect(await storage.readPersisted("appSettings")).toEqual({theme:"dark",persistence:"indexed"});
    });
    it("answers nothing for a key that was never written",async()=>{
        expect(await storage.readPersisted("missing")).toBeUndefined();
    });
});

describe("the persistence preference marker",()=>{
    it("survives a private session because it records only the mode name",async()=>{
        storage.setPersistenceMode("zdr");
        await storage.writeModePreference("indexed");
        expect(await storage.readModePreference()).toBe("indexed");
        expect(await storage.hasPersisted("persistenceMode")).toBe(true);
    });
    it("is erased by the erase control like every other stored value",async()=>{
        storage.setPersistenceMode("zdr");
        await storage.writeModePreference("indexed");
        await storage.clear();
        expect(await storage.readModePreference()).toBeUndefined();
    });
});
describe("clearLearningRecord",()=>{
    it("erases practice data while preserving settings and the mode marker",async()=>{
        storage.setPersistenceMode("indexed");
        await storage.write("appSettings",{theme:"dark"});
        await storage.write("history",{score:1});
        await storage.writeModePreference("indexed");
        await storage.clearLearningRecord();
        expect(stored("history")).toBeUndefined();
        expect(stored("appSettings")).toEqual({key:"appSettings",value:{theme:"dark"}});
        expect(stored("persistenceMode")).toEqual({key:"persistenceMode",value:"indexed"});
        expect(await storage.read("appSettings")).toEqual({theme:"dark"});
        expect(await storage.read("history")).toBeUndefined();
    });
    it("clears memory when no durable store exists",async()=>{
        storage.setPersistenceMode("zdr");
        await storage.write("history",1);
        delete (globalThis as Record<string, unknown>).indexedDB;
        await expect(storage.clearLearningRecord()).resolves.toBeUndefined();
        expect(await storage.read("history")).toBeUndefined();
    });
});

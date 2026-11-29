/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
function createFakeIndexedDb(){
    let databases=new Map<string,{stores:Map<string,Map<string,unknown>>;handle:Record<string,unknown>}>();
    let state={
        throwOpen:false,
        openError:false,
        openErrorThenBlocked:false,
        blockedOpen:false,
        throwTransaction:false,
        throwObjectStore:false,
        failWrites:false,
        failReads:false,
        abortWithoutError:false,
        addThrows:false,
        closeThrows:false,
        fireUpgradeOnExisting:false
    };
    function createHandle(stores:Map<string,Map<string,unknown>>){
        let handle:Record<string,unknown>={
            objectStoreNames:{contains:(name:string)=>stores.has(name)},
            createObjectStore:(name:string)=>{stores.set(name,new Map());},
            close:()=>{
                if(state.closeThrows) throw new Error("close failed");
            },
            onversionchange:null,
            onclose:null,
            transaction(name:string,mode:string){
                if(state.throwTransaction) throw new Error("transaction refused");
                let data=stores.get(name);
                if(!data) throw new Error("no object store named "+name);
                let ops:Array<()=>void>=[];
                let failed=false;
                let tx:Record<string,unknown>={
                    error:null,
                    oncomplete:null,
                    onerror:null,
                    onabort:null,
                    objectStore(){
                        if(state.throwObjectStore) throw new Error("object store refused");
                        return{
                            put(value:{key:string;value:unknown}){
                                if(state.addThrows) throw new Error("add failed");
                                let request:{onsuccess?:()=>void}={};
                                ops.push(()=>{
                                    if(state.abortWithoutError&&mode==="readwrite"){
                                        failed=true;
                                        (tx.onerror as (()=>void)|null)?.();
                                        (tx.onabort as (()=>void)|null)?.();
                                        return;
                                    }
                                    if(state.failWrites&&mode==="readwrite"){
                                        failed=true;
                                        (tx.error as unknown)=new Error("transaction failed");
                                        (tx.onerror as (()=>void)|null)?.();
                                        (tx.onabort as (()=>void)|null)?.();
                                        return;
                                    }
                                    data.set(value.key,value);
                                    request.onsuccess?.();
                                });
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
                                let request:{result?:unknown;onsuccess?:()=>void;onerror?:()=>void}={};
                                ops.push(()=>{
                                    if(state.failReads){
                                        request.onerror?.();
                                        return;
                                    }
                                    request.result=data.get(key);
                                    request.onsuccess?.();
                                });
                                return request;
                            }
                        };
                    }
                };
                queueMicrotask(()=>{
                    for(let op of ops){
                        try{
                            op();
                        }
                        catch{
                            failed=true;
                            break;
                        }
                    }
                    if(failed){
                        (tx.onerror as (()=>void)|null)?.();
                        (tx.onabort as (()=>void)|null)?.();
                        return;
                    }
                    (tx.oncomplete as (()=>void)|null)?.();
                });
                return tx;
            }
        };
        return handle;
    }
    let indexedDB={
        open(name:string){
            if(state.throwOpen) throw new Error("open refused");
            let request:{result?:unknown;onupgradeneeded?:()=>void;onsuccess?:()=>void;onerror?:()=>void;onblocked?:()=>void}={};
            queueMicrotask(()=>{
                if(state.openError){
                    request.onerror?.();
                    return;
                }
                if(state.openErrorThenBlocked){
                    state.openErrorThenBlocked=false;
                    request.onerror?.();
                    request.onblocked?.();
                    return;
                }
                if(state.blockedOpen){
                    state.blockedOpen=false;
                    request.onblocked?.();
                    return;
                }
                let record=databases.get(name);
                if(!record){
                    let stores=new Map<string,Map<string,unknown>>();
                    record={stores,handle:createHandle(stores)};
                    databases.set(name,record);
                    request.result=record.handle;
                    request.onupgradeneeded?.();
                }
                else{
                    request.result=record.handle;
                    if(state.fireUpgradeOnExisting) request.onupgradeneeded?.();
                }
                request.onsuccess?.();
            });
            return request;
        }
    };
    return{indexedDB,state,databases};
}
let fake:ReturnType<typeof createFakeIndexedDb>;
let storage:typeof import("../../../main/services/Storage.js");
let savedIndexedDb:unknown;
async function boot():Promise<void>{
    vi.resetModules();
    storage=await import("../../../main/services/Storage.js");
}
function handle():Record<string,unknown>{
    return fake.databases.get("randmatqugea")!.handle;
}
function stored(key:string):unknown{
    return fake.databases.get("randmatqugea")?.stores.get("state")?.get(key);
}
function dropIndexedDb():void{
    delete (globalThis as Record<string,unknown>).indexedDB;
}
function restoreIndexedDb():void{
    (globalThis as Record<string,unknown>).indexedDB=fake.indexedDB;
}
beforeEach(async()=>{
    savedIndexedDb=(globalThis as Record<string,unknown>).indexedDB;
    fake=createFakeIndexedDb();
    restoreIndexedDb();
    localStorage.clear();
    vi.spyOn(console,"warn").mockImplementation(()=>{});
    await boot();
});
afterEach(()=>{
    if(savedIndexedDb===undefined) dropIndexedDb();
    else (globalThis as Record<string,unknown>).indexedDB=savedIndexedDb;
    localStorage.clear();
    vi.restoreAllMocks();
    vi.resetModules();
});
describe("isPersistenceAvailable",()=>{
    it("answers from a committed probe",async()=>{
        expect(await storage.isPersistenceAvailable()).toBe(true);
        expect(stored("__probe")).toBeUndefined();
    });
    it("reports false without IndexedDB at all",async()=>{
        dropIndexedDb();
        expect(await storage.isPersistenceAvailable()).toBe(false);
    });
    it("reports false when the probe transaction is refused",async()=>{
        fake.state.failWrites=true;
        expect(await storage.isPersistenceAvailable()).toBe(false);
    });
    it("reports false when the transaction cannot be created",async()=>{
        fake.state.throwTransaction=true;
        expect(await storage.isPersistenceAvailable()).toBe(false);
    });
    it("reports false when the store is missing",async()=>{
        fake.state.throwObjectStore=true;
        expect(await storage.isPersistenceAvailable()).toBe(false);
    });
    it("reports false for a blocked open and true after a retry",async()=>{
        fake.state.blockedOpen=true;
        expect(await storage.isPersistenceAvailable()).toBe(false);
        expect(await storage.isPersistenceAvailable()).toBe(true);
    });
    it("reports false for a failed open and retries afterwards",async()=>{
        fake.state.openError=true;
        expect(await storage.isPersistenceAvailable()).toBe(false);
        fake.state.openError=false;
        expect(await storage.isPersistenceAvailable()).toBe(true);
    });
    it("survives an open that reports a failure and then a block",async()=>{
        fake.state.openErrorThenBlocked=true;
        expect(await storage.isPersistenceAvailable()).toBe(false);
        expect(await storage.isPersistenceAvailable()).toBe(true);
    });
    it("reports false when open throws",async()=>{
        fake.state.throwOpen=true;
        expect(await storage.isPersistenceAvailable()).toBe(false);
    });
});
describe("write",()=>{
    it("commits a value and keeps it in memory",async()=>{
        storage.setPersistenceMode("indexed");
        await storage.write("answer",{correct:true});
        expect(stored("answer")).toEqual({key:"answer",value:{correct:true}});
        expect(await storage.read("answer")).toEqual({correct:true});
    });
    it("writes nothing durable in a private session",async()=>{
        await storage.write("session",1);
        expect(stored("session")).toBeUndefined();
        expect(await storage.read("session")).toBe(1);
    });
    it("is memory-only when the runtime has no IndexedDB",async()=>{
        dropIndexedDb();
        storage.setPersistenceMode("indexed");
        await expect(storage.write("key",1)).resolves.toBeUndefined();
        expect(await storage.read("key")).toBe(1);
    });
    it("reports a store that cannot be opened",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.openError=true;
        await expect(storage.write("key",1)).rejects.toThrow("could not be opened");
    });
    it("reports a refused transaction",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.throwTransaction=true;
        await expect(storage.write("key",1)).rejects.toThrow("transaction refused");
    });
    it("reports a refused object store",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.throwObjectStore=true;
        await expect(storage.write("key",1)).rejects.toThrow("object store refused");
    });
    it("reports a write that throws while being added",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.addThrows=true;
        await expect(storage.write("key",1)).rejects.toThrow("add failed");
    });
    it("reports a transaction that fails and reopens afterwards",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.failWrites=true;
        await expect(storage.write("first",1)).rejects.toThrow("transaction failed");
        fake.state.failWrites=false;
        await storage.write("second",2);
        expect(stored("second")).toEqual({key:"second",value:2});
    });
    it("still reports the transaction error when closing the handle also fails",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.failWrites=true;
        fake.state.closeThrows=true;
        await expect(storage.write("key",1)).rejects.toThrow("transaction failed");
    });
    it("supplies a message when a refused transaction carries no error",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.abortWithoutError=true;
        await expect(storage.write("key",1)).rejects.toThrow("The durable write was refused");
    });
    it("erases nothing durable when the runtime has no IndexedDB",async()=>{
        dropIndexedDb();
        await expect(storage.remove("key")).resolves.toBeUndefined();
        await expect(storage.clear()).resolves.toBeUndefined();
    });
});
describe("read",()=>{
    it("reads a durable value into a fresh session and then from memory",async()=>{
        storage.setPersistenceMode("indexed");
        await storage.write("saved",{value:7});
        await boot();
        storage.setPersistenceMode("indexed");
        expect(await storage.read("saved")).toEqual({value:7});
        fake.state.failReads=true;
        expect(await storage.read("saved")).toEqual({value:7});
    });
    it("answers nothing for a missing key",async()=>{
        storage.setPersistenceMode("indexed");
        expect(await storage.read("missing")).toBeUndefined();
    });
    it("answers nothing in a private session without a memory copy",async()=>{
        expect(await storage.read("missing")).toBeUndefined();
    });
    it("answers nothing when the read request fails",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.failReads=true;
        expect(await storage.read("missing")).toBeUndefined();
    });
    it("answers nothing when the transaction cannot be created",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.throwTransaction=true;
        expect(await storage.read("missing")).toBeUndefined();
    });
    it("answers nothing when the database cannot be opened",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.openError=true;
        expect(await storage.read("missing")).toBeUndefined();
    });
    it("answers nothing when opening throws",async()=>{
        storage.setPersistenceMode("indexed");
        fake.state.throwOpen=true;
        expect(await storage.read("missing")).toBeUndefined();
    });
});
describe("readPersisted",()=>{
    it("reads a value whatever the current mode is",async()=>{
        storage.setPersistenceMode("indexed");
        await storage.write("settings",{persistence:"indexed"});
        await boot();
        expect(await storage.readPersisted("settings")).toEqual({persistence:"indexed"});
    });
    it("answers nothing for a missing key",async()=>{
        expect(await storage.readPersisted("missing")).toBeUndefined();
    });
    it("answers nothing when the read request fails",async()=>{
        fake.state.failReads=true;
        expect(await storage.readPersisted("missing")).toBeUndefined();
    });
    it("answers nothing when the transaction cannot be created",async()=>{
        fake.state.throwTransaction=true;
        expect(await storage.readPersisted("missing")).toBeUndefined();
    });
    it("answers nothing when the database cannot be opened or does not exist",async()=>{
        fake.state.openError=true;
        expect(await storage.readPersisted("missing")).toBeUndefined();
        dropIndexedDb();
        expect(await storage.readPersisted("missing")).toBeUndefined();
    });
});
describe("hasPersisted",()=>{
    it("reports a value without loading it into memory",async()=>{
        storage.setPersistenceMode("indexed");
        await storage.write("kept",1);
        await boot();
        storage.setPersistenceMode("indexed");
        expect(await storage.hasPersisted("kept")).toBe(true);
        expect(await storage.read("kept")).toBe(1);
    });
    it("reports false for a missing value, no store, or a failed read",async()=>{
        expect(await storage.hasPersisted("missing")).toBe(false);
        dropIndexedDb();
        expect(await storage.hasPersisted("missing")).toBe(false);
        restoreIndexedDb();
        fake.state.failReads=true;
        expect(await storage.hasPersisted("missing")).toBe(false);
        fake.state.failReads=false;
        fake.state.throwTransaction=true;
        expect(await storage.hasPersisted("missing")).toBe(false);
        fake.state.throwTransaction=false;
        fake.state.openError=true;
        expect(await storage.hasPersisted("missing")).toBe(false);
    });
    it("reports false when opening throws",async()=>{
        fake.state.throwOpen=true;
        expect(await storage.hasPersisted("missing")).toBe(false);
    });
});
describe("the persistence preference marker",()=>{
    it("writes and reads a valid mode",async()=>{
        await storage.writeModePreference("indexed");
        expect(stored("persistenceMode")).toEqual({key:"persistenceMode",value:"indexed"});
        expect(await storage.readModePreference()).toBe("indexed");
    });
    it("writes nothing without a store",async()=>{
        dropIndexedDb();
        await expect(storage.writeModePreference("zdr")).resolves.toBeUndefined();
    });
    it("writes nothing when the database cannot be opened",async()=>{
        fake.state.openError=true;
        await expect(storage.writeModePreference("desktop")).resolves.toBeUndefined();
    });
    it("reports a marker that cannot be committed without rejecting",async()=>{
        fake.state.failWrites=true;
        await expect(storage.writeModePreference("indexed")).resolves.toBeUndefined();
        expect(console.warn).toHaveBeenCalledWith("Could not record the persistence choice:",expect.any(Error));
    });
    it("answers undefined for an invalid recorded mode",async()=>{
        storage.setPersistenceMode("indexed");
        await storage.write("persistenceMode","sometimes");
        expect(await storage.readModePreference()).toBeUndefined();
    });
    it("accepts every documented mode",async()=>{
        for(let mode of ["desktop","indexed","zdr"] as const){
            await storage.writeModePreference(mode);
            expect(await storage.readModePreference()).toBe(mode);
        }
    });
});
describe("the mode predicates",()=>{
    it("reports whether state is durable at all",()=>{
        expect(storage.getPersistenceMode()).toBe("zdr");
        expect(storage.isPersistent()).toBe(false);
        storage.setPersistenceMode("indexed");
        expect(storage.isPersistent()).toBe(true);
        storage.setPersistenceMode("desktop");
        expect(storage.isPersistent()).toBe(true);
    });
    it("reports whether history can be kept",()=>{
        expect(storage.isPersistenceUsable()).toBe(false);
        storage.setPersistenceMode("indexed");
        expect(storage.isPersistenceUsable()).toBe(true);
        storage.setPersistenceMode("desktop");
        expect(storage.isPersistenceUsable()).toBe(true);
    });
    it("reports whether a durable write is possible here",async()=>{
        storage.setPersistenceMode("desktop");
        expect(await storage.isPersistenceUsableHere()).toBe(true);
        storage.setPersistenceMode("zdr");
        expect(await storage.isPersistenceUsableHere()).toBe(false);
        storage.setPersistenceMode("indexed");
        expect(await storage.isPersistenceUsableHere()).toBe(true);
        fake.state.failWrites=true;
        expect(await storage.isPersistenceUsableHere()).toBe(false);
    });
});
describe("migrating from localStorage",()=>{
    it("carries a JSON value into the store and removes it from localStorage",async()=>{
        storage.setPersistenceMode("indexed");
        localStorage.setItem("settings","{\"theme\":\"dark\"}");
        localStorage.setItem("history","[1,2,3]");
        expect(await storage.migrateFromLocalStorage(["settings","history","absent"])).toBe(2);
        expect(await storage.read("settings")).toEqual({theme:"dark"});
        expect(stored("history")).toEqual({key:"history",value:[1,2,3]});
        expect(localStorage.getItem("settings")).toBeNull();
    });
    it("moves rather than overwrites a value already in the session",async()=>{
        storage.setPersistenceMode("zdr");
        await storage.write("settings",{theme:"light"});
        localStorage.setItem("settings","{\"theme\":\"dark\"}");
        expect(await storage.migrateFromLocalStorage(["settings"])).toBe(1);
        expect(await storage.read("settings")).toEqual({theme:"dark"});
        expect(localStorage.getItem("settings")).toBeNull();
    });
    it("drops a value that is not JSON and still removes it",async()=>{
        localStorage.setItem("broken","not json");
        expect(await storage.migrateFromLocalStorage(["broken"])).toBe(0);
        expect(localStorage.getItem("broken")).toBeNull();
    });
    it("skips a key that is absent and survives a locked-down localStorage",async()=>{
        expect(await storage.migrateFromLocalStorage(["absent"])).toBe(0);
        let values=new Map<string,string>([["first","1"],["second","2"]]);
        let getItem=vi.fn((key:string)=>{
            if(key==="first") throw new Error("denied");
            return values.get(key)??null;
        });
        let removeItem=vi.fn((key:string)=>{
            if(key==="second") throw new Error("denied");
            values.delete(key);
        });
        vi.stubGlobal("localStorage",{getItem,removeItem,setItem:vi.fn(),clear:vi.fn()});
        expect(await storage.migrateFromLocalStorage(["first","second"])).toBe(1);
        expect(getItem).toHaveBeenCalled();
        expect(removeItem).toHaveBeenCalled();
    });
});
describe("the open handle lifecycle",()=>{
    it("reopens after the schema is upgraded elsewhere",async()=>{
        storage.setPersistenceMode("indexed");
        await storage.write("first",1);
        let versionChange=handle().onversionchange as ()=>void;
        versionChange();
        versionChange();
        fake.state.fireUpgradeOnExisting=true;
        await storage.write("second",2);
        expect(stored("second")).toEqual({key:"second",value:2});
    });
    it("reopens after the connection closes",async()=>{
        storage.setPersistenceMode("indexed");
        await storage.write("first",1);
        let close=handle().onclose as ()=>void;
        close();
        close();
        await storage.write("second",2);
        expect(stored("second")).toEqual({key:"second",value:2});
    });
});

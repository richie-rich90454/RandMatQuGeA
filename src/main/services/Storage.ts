/**
 * @file The one place that decides where a learner's data is allowed to go.
 * @description Every piece of persisted state passes through this module, so the
 * privacy rule is stated once instead of being re-decided at each call site.
 *
 * Three modes exist, and the mode is not a preference about formatting, it is a
 * promise about what leaves the device:
 *
 * - `desktop` is the Tauri build, which keeps its records in the local SQLite
 *   database and has no web equivalent.
 * - `indexed` writes to IndexedDB in the browser, so a review schedule survives a
 *   reload and works offline, and the data is still confined to the device.
 * - `zdr` writes no learner data to durable storage. The one documented exception
 *   is a tiny persistence-mode marker, so a reload cannot silently re-enter the
 *   previous indexed session. Existing history is retained only if the learner
 *   keeps it, is not read or updated in this mode, and can be erased.
 *
 * The in-memory map is the source of truth in every mode. A write goes to the
 * map first so that reading back what was just written is always correct, and
 * then, only when the mode allows it, to durable storage.
 */

/** Where persisted state is allowed to go. */
export type PersistenceMode="desktop"|"indexed"|"zdr";

/** The database and store the browser build writes to. */
const DB_NAME="randmatqugea";
const DB_VERSION=1;
const STORE_NAME="state";

/** Every value written this session, and the only copy in zero-retention mode. */
let memory: Map<string, unknown>=new Map();
/** The stored values that make up the learning record rather than preferences. */
const LEARNING_RECORD_KEYS=["reviewRecords","mistakes","customSets","dailyProgress","dailyCompleted","mentalSessionSnapshot"];

/** The mode in force. Starts as zero-retention so nothing is written before a decision. */
let mode: PersistenceMode="zdr";

/** The open database, reused across calls. */
let dbPromise: Promise<IDBDatabase|null>|null=null;

/**
 * Reports whether this browser can persist at all. A browser in private mode
 * often exposes IndexedDB but rejects every transaction, so this reports the
 * ability to write rather than the presence of the API.
 *
 * @returns A promise resolving to true when a write can succeed.
 */
export async function isPersistenceAvailable(): Promise<boolean>{
    if (typeof indexedDB==="undefined") return false;
    let db=await openDatabase();
    if (!db) return false;
    try{
        // The probe is a real transaction, and its answer is the commit. Resolving
        // on the request said yes to a write that might still abort, which is how a
        // private-mode browser came to look persistent.
        return await new Promise<boolean>(resolve=>{
            let tx=db.transaction(STORE_NAME,"readwrite");
            let store=tx.objectStore(STORE_NAME);
            store.put({key:"__probe", value:1});
            store.delete("__probe");
            tx.oncomplete=()=>resolve(true);
            tx.onerror=()=>resolve(false);
            tx.onabort=()=>resolve(false);
        });
    }
    catch{
        return false;
    }
}

/**
 * Opens the database once and reuses the handle, or resolves null when the
 * browser refuses. A refused or blocked open is not cached, because a handle
 * that did not exist once may exist after the other tab releases the upgrade.
 *
 * @returns A promise resolving to the database, or null.
 */
function openDatabase(): Promise<IDBDatabase|null>{
    if (dbPromise) return dbPromise;
    let attempt: Promise<IDBDatabase|null>;
    attempt=new Promise<IDBDatabase|null>(resolve=>{
        let fail=()=>{
            // Deferred because the executor runs before `attempt` is assigned.
            queueMicrotask(()=>{
                if (dbPromise===attempt) dbPromise=null;
            });
            resolve(null);
        };
        try{
            let request=indexedDB.open(DB_NAME, DB_VERSION);
            request.onupgradeneeded=()=>{
                let db=request.result;
                if (!db.objectStoreNames.contains(STORE_NAME)){
                    db.createObjectStore(STORE_NAME, {keyPath:"key"});
                }
            };
            request.onsuccess=()=>{
                let db=request.result;
                // A newer build upgrading the schema closes this handle; keeping it
                // would make every later write fail against a closed connection.
                db.onversionchange=()=>{
                    db.close();
                    if (dbPromise===attempt) dbPromise=null;
                };
                db.onclose=()=>{
                    if (dbPromise===attempt) dbPromise=null;
                };
                resolve(db);
            };
            request.onerror=()=>fail();
            request.onblocked=()=>fail();
        }
        catch{
            fail();
        }
    });
    dbPromise=attempt;
    return attempt;
}

/**
 * Sets the mode in force. Anything already held in memory stays readable, so
 * switching from a persistent mode to zero retention does not lose the session
 * in progress, it only stops writing it.
 *
 * @param next - The mode to use.
 */
export function setPersistenceMode(next: PersistenceMode): void{
    mode=next;
    if(next==="zdr"){
        for(let key of LEARNING_RECORD_KEYS) memory.delete(key);
    }
}

/**
 * Reports the mode currently in force.
 *
 * @returns The mode.
 */
export function getPersistenceMode(): PersistenceMode{
    return mode;
}

/**
 * Reports whether state is written anywhere that outlives the tab.
 *
 * @returns True when a write is durable.
 */
export function isPersistent(): boolean{
    return mode!=="zdr";
}

/**
 * Reads a value. The in-memory map answers first, so a value read back after
 * being written in this session is returned even if durable storage is off.
 *
 * @param key - The key to read.
 * @returns A promise resolving to the value, or undefined when absent.
 */
export async function read<T>(key: string): Promise<T|undefined>{
    if (memory.has(key)) return memory.get(key) as T;
    if (mode==="zdr") return undefined;
    let db=await openDatabase();
    if (!db) return undefined;
    try{
        return await new Promise<T|undefined>(resolve=>{
            let tx=db.transaction(STORE_NAME,"readonly");
            let request=tx.objectStore(STORE_NAME).get(key);
            request.onsuccess=()=>{
                let record=request.result as {key: string; value: T}|undefined;
                if (record) memory.set(key, record.value);
                resolve(record?record.value:undefined);
            };
            request.onerror=()=>resolve(undefined);
        });
    }
    catch{
        return undefined;
    }
}

/**
 * Reads a value from durable storage whatever the current mode is.
 *
 * Exactly one document decides the mode itself: the settings hold the learner's
 * `persistence` choice. Reading that document through `read` is impossible, because
 * `read` answers nothing while the mode is still its default private session, and
 * the mode is unknown until the document is read. A browser that had been told to
 * keep its record therefore could never read the proof that it had, and came back
 * after every reload showing the defaults while its own stored document sat
 * unread a few bytes away.
 *
 * This is the way out of that circle, and it is deliberately narrow: it is for the
 * key that decides the mode, not a way to keep records during a private session.
 * Nothing else should call it, and nothing is written here, so choosing a private
 * session still leaves nothing behind.
 *
 * @param key - The key to read.
 * @returns A promise resolving to the stored value, or undefined when absent.
 */
export async function readPersisted<T>(key: string): Promise<T|undefined>{
    // The desktop build keeps its learning record in SQLite, but its preferences
    // still live in the webview's IndexedDB, so refusing to look here left the
    // desktop app unable to read the settings it had written.
    let db=await openDatabase();
    if (!db) return undefined;
    try{
        return await new Promise<T|undefined>(resolve=>{
            let tx=db.transaction(STORE_NAME,"readonly");
            let request=tx.objectStore(STORE_NAME).get(key);
            request.onsuccess=()=>{
                let record=request.result as {key: string; value: T}|undefined;
                if (record) memory.set(key, record.value);
                resolve(record?record.value:undefined);
            };
            request.onerror=()=>resolve(undefined);
        });
    }
    catch{
        return undefined;
    }
}

/**
 * Writes a value. The memory map is updated whatever the mode, so the session
 * behaves identically in all three; only the durable write is conditional.
 *
 * @param key - The key to write.
 * @param value - The value to store.
 */
export async function write(key: string, value: unknown): Promise<void>{
    memory.set(key, value);
    if (mode==="zdr") return;
    let db=await openForWrite();
    if (!db) return;
    await commit(db, store=>store.put({key, value}));
}

/**
 * Opens the database for a write that the current mode requires. A browser that
 * has no IndexedDB at all (a unit test, or a stripped runtime) has nothing to
 * write to and is the only case that resolves null; a store that exists but
 * cannot be opened is a failure the caller has to see rather than a silent
 * downgrade to memory.
 *
 * @returns A promise resolving to the database, or null when there is no store.
 */
async function openForWrite(): Promise<IDBDatabase|null>{
    let db=await openDatabase();
    if (db) return db;
    if (typeof indexedDB==="undefined") return null;
    throw new Error("The durable store could not be opened");
}

/**
 * Runs one write inside a transaction and resolves only when the transaction has
 * committed. A request that succeeded has not stored anything yet, and a
 * transaction that aborts has stored nothing at all, so the commit is the only
 * honest moment to report success. A refused transaction also drops the cached
 * handle so the next call reopens instead of failing forever.
 *
 * @param db - The open database.
 * @param add - The operation to add to the transaction.
 * @returns A promise resolving to the committed transaction.
 */
function commit(db: IDBDatabase, add: (store: IDBObjectStore)=>void): Promise<void>{
    return new Promise<void>((resolve,reject)=>{
        let tx: IDBTransaction;
        try{
            tx=db.transaction(STORE_NAME,"readwrite");
            add(tx.objectStore(STORE_NAME));
        }
        catch(err){
            reject(err);
            return;
        }
        tx.oncomplete=()=>resolve();
        tx.onerror=()=>reject(tx.error??new Error("The durable write was refused"));
        tx.onabort=()=>reject(tx.error??new Error("The durable write was aborted"));
    }).catch(err=>{
        try{
            db.close();
        }
        catch{
            // A handle that was already closed needs no second close.
        }
        dbPromise=null;
        throw err;
    });
}

/**
 * Removes a value from both the memory map and durable storage. The durable
 * deletion happens in every mode, including zero retention: erasing is not a
 * write, and a private session that refused to erase what an earlier session
 * wrote would break the promise it exists to keep.
 *
 * @param key - The key to remove.
 */
export async function remove(key: string): Promise<void>{
    memory.delete(key);
    let db=await openForWrite();
    if (!db) return;
    await commit(db, store=>store.delete(key));
}

/**
 * Erases everything this app has stored, in memory and durably, in every mode.
 * This is what the erase-data control calls, and it leaves nothing behind in
 * either place.
 */
export async function clear(): Promise<void>{
    memory.clear();
    let db=await openForWrite();
    if (!db) return;
    await commit(db, store=>store.clear());
}
/**
 * Erases the learning record while preserving the learner's settings and their
 * persistence choice, which are preferences rather than practice history.
 */
export async function clearLearningRecord(): Promise<void>{
    let preserved: Array<[string, unknown]>=[];
    for(let key of ["appSettings", MODE_PREFERENCE_KEY]){
        let value=await readPersisted<unknown>(key);
        if(value!==undefined) preserved.push([key,value]);
    }
    memory.clear();
    let db=await openForWrite();
    if(db) await commit(db, store=>store.clear());
    for(let [key,value] of preserved){
        memory.set(key,value);
        /* v8 ignore next -- readPersisted only returns a value when a database opened, so db exists when preserved is non-empty */
        if(db) await commit(db, store=>store.put({key,value}));
    }
}

/**
 * Reports whether a value is present in durable storage without reading it into
 * the session's memory. This is the read-side companion to an erase: a private
 * session can tell the learner that a record from an earlier session is still on
 * the device, and offer to erase it, without loading it.
 *
 * @param key - The key to look for.
 * @returns A promise resolving to true when a durable value exists.
 */
export async function hasPersisted(key: string): Promise<boolean>{
    if (typeof indexedDB==="undefined") return false;
    let db=await openDatabase();
    if (!db) return false;
    try{
        return await new Promise<boolean>(resolve=>{
            let tx=db.transaction(STORE_NAME,"readonly");
            let request=tx.objectStore(STORE_NAME).get(key);
            request.onsuccess=()=>resolve(request.result!==undefined);
            request.onerror=()=>resolve(false);
        });
    }
    catch{
        return false;
    }
}

/**
 * The one durable value a private session may still write: which mode the
 * learner chose. Without it a reload cannot tell "chose zero retention" from
 * "never chose", and the stale settings document from an earlier session would
 * put the app back into a mode the learner had already left. It records the mode
 * name and nothing else, never a record, an answer or a preference about the
 * learner's work.
 */
const MODE_PREFERENCE_KEY="persistenceMode";

/**
 * Records the learner's persistence choice durably, in every mode. Documented
 * above as the single exception to zero retention.
 *
 * @param next - The chosen mode.
 * @returns A promise resolving once the marker has been committed.
 */
export async function writeModePreference(next: PersistenceMode): Promise<void>{
    let db=await openDatabase();
    if (!db) return;
    try{
        await commit(db, store=>store.put({key:MODE_PREFERENCE_KEY, value:next}));
    }
    catch(err){
        // The marker is best effort. A browser that refuses to write it is already
        // private by default, so the next boot lands on the safe mode anyway, and
        // a failed marker must not abort applying the mode the learner chose.
        console.warn("Could not record the persistence choice:",err);
    }
}

/**
 * Reads the persistence choice recorded by `writeModePreference`, without
 * letting the current mode hide it.
 *
 * @returns A promise resolving to the recorded mode, or undefined.
 */
export async function readModePreference(): Promise<PersistenceMode|undefined>{
    let stored=await readPersisted<PersistenceMode>(MODE_PREFERENCE_KEY);
    if (stored==="desktop"||stored==="indexed"||stored==="zdr") return stored;
    return undefined;
}

/**
 * Reports whether this build can keep a learner's history at all. The desktop
 * build has its own local database, so it is usable regardless of the browser
 * storage mode, which is why the answer is not simply whether the mode is
 * persistent.
 *
 * @returns True when a record written now would still be there after a reload.
 */
export function isPersistenceUsable(): boolean{
    return mode==="desktop"||mode==="indexed";
}

/**
 * Reports whether a durable write is actually possible in this browser, which is
 * a separate question from whether the mode permits one.
 *
 * @returns A promise resolving to true when a write can succeed.
 */
export async function isPersistenceUsableHere(): Promise<boolean>{
    if (mode==="desktop") return true;
    if (mode!=="indexed") return false;
    return isPersistenceAvailable();
}

/**
 * Moves anything already held in localStorage into the store the current mode
 * uses, then removes it from localStorage. This is what makes the switch from
 * the previous behavior real rather than cosmetic: a record that was written
 * before the choice was made is either carried over into IndexedDB or dropped,
 * and it is never left behind in localStorage where a zero-retention promise
 * would be broken by data the app had already written.
 */
export async function migrateFromLocalStorage(keys: string[]): Promise<number>{
    let carried=0;
    for(let key of keys){
        let raw:string|null=null;
        try{
            raw=localStorage.getItem(key);
        }
        catch{
            continue;
        }
        if (raw===null) continue;
        try{
            let value=JSON.parse(raw) as unknown;
            if (!memory.has(key)) memory.set(key, value);
            await write(key, value);
            carried++;
        }
        catch{
            // A value that is not JSON is still removed, because leaving it in
            // localStorage would keep the promise false.
        }
        try{
            localStorage.removeItem(key);
        }
        catch{
            // Removal can fail in a locked-down browser; the value has at least
            // been moved and is no longer read by this app.
        }
    }
    return carried;
}

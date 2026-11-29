import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const event=vi.hoisted(()=>({unlisten:vi.fn()}));
vi.mock("@tauri-apps/api/event",()=>({listen:vi.fn()}));
import{listen}from"@tauri-apps/api/event";
import{initGlobalShortcuts}from"../../../main/services/GlobalShortcuts.js";
let savedTauri:unknown;
beforeEach(()=>{
    savedTauri=(globalThis as Record<string,unknown>).__TAURI_INTERNALS__;
    (globalThis as Record<string,unknown>).__TAURI_INTERNALS__={};
    vi.mocked(listen).mockReset();
    event.unlisten.mockReset();
    vi.spyOn(console,"error").mockImplementation(()=>{});
});
afterEach(()=>{
    (globalThis as Record<string,unknown>).__TAURI_INTERNALS__=savedTauri;
    vi.restoreAllMocks();
});
describe("global shortcuts",()=>{
    it("returns a no-op outside the desktop runtime",async()=>{
        delete (globalThis as Record<string,unknown>).__TAURI_INTERNALS__;
        let stop=await initGlobalShortcuts(()=>{});
        expect(typeof stop).toBe("function");
        expect(stop()).toBeUndefined();
        expect(listen).not.toHaveBeenCalled();
    });
    it("hands the backend event to the caller",async()=>{
        let onGenerate=vi.fn();
        vi.mocked(listen).mockImplementation(async(_event,handler)=>{
            handler({event:"global-generate"} as never);
            return event.unlisten;
        });
        let stop=await initGlobalShortcuts(onGenerate);
        expect(listen).toHaveBeenCalledWith("global-generate",expect.any(Function));
        expect(onGenerate).toHaveBeenCalledTimes(1);
        expect(stop).toBe(event.unlisten);
    });
    it("returns a no-op when the backend cannot listen",async()=>{
        vi.mocked(listen).mockRejectedValue(new Error("no event bridge"));
        let stop=await initGlobalShortcuts(()=>{});
        expect(typeof stop).toBe("function");
        expect(stop()).toBeUndefined();
        expect(console.error).toHaveBeenCalledWith(
            "Could not listen for the global generate shortcut:",
            expect.any(Error)
        );
    });
});

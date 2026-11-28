/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
vi.mock("../../main/Ui.js",()=>({showNotification:vi.fn()}));
vi.mock("../../main/Topics.js",()=>({
    allTopics:vi.fn(()=>[{id:"linear_eq",name:"Linear Equations"}]),
    topicName:vi.fn((id:string)=>id==="linear_eq"?"Linear Equations":id),
    scopeIds:vi.fn(()=>["linear_eq"])
}));
vi.mock("../../main/Session.js",()=>({updateLeaderboard:vi.fn()}));
vi.mock("@tauri-apps/api/core",()=>({invoke:vi.fn()}));
vi.mock("@tauri-apps/plugin-dialog",()=>({save:vi.fn(),open:vi.fn()}));
import{invoke}from"@tauri-apps/api/core";
import{open,save}from"@tauri-apps/plugin-dialog";
import{showNotification}from"../../main/Ui.js";
import{openDataModal,initDataModal,exportRecord,importRecord}from"../../main/DataManagement.js";
import * as storage from"../../main/services/Storage.js";
import * as session from"../../main/Session.js";
import{dom}from"../../main/core/DomRegistry.js";
/** A record as the desktop reads it back out of the database. */
function desktopRecord(overrides: Record<string, unknown>={}): Record<string, unknown>{
    return{
        app:"randmatqugea",
        version:1,
        exported_at:1700000000000,
        review:null,
        stats:[],
        attempts:[],
        skills:[],
        ...overrides
    };
}
function recordFor(): Record<string, number>{
    return{stability:2.5,difficulty:5,reviews:2,correctReviews:1,aoa:0} as any as Record<string, number>;
}
function useBrowserBuild(): ()=>void{
    let saved=(globalThis as Record<string, unknown>).__TAURI_INTERNALS__;
    delete (globalThis as Record<string, unknown>).__TAURI_INTERNALS__;
    delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
    return ()=>{
        (globalThis as Record<string, unknown>).__TAURI_INTERNALS__=saved;
        (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__=saved;
    };
}
type PickerMode="text"|"cancel"|"nofile"|"error"|"nonstring";
/**
 * Answers the browser's file picker with the chosen shape. A picker cannot be
 * driven from a test, so the click it makes is turned into the event a real one
 * would eventually fire.
 */
function answerFilePicker(mode:PickerMode,text:string=""): ()=>void{
    let file=new File([text],"record.json",{type:"application/json"});
    let createSpy=vi.spyOn(document,"createElement").mockImplementation(((tag:string)=>{
        let el=document.createElementNS("http://www.w3.org/1999/xhtml",tag) as HTMLElement;
        if(tag==="input"){
            let input=el as HTMLInputElement;
            input.type="file";
            Object.defineProperty(input,"files",{value:mode==="nofile"?[]:[file],configurable:true,writable:true});
        }
        return el;
    }) as unknown as typeof document.createElement);
    let clickSpy=vi.spyOn(HTMLInputElement.prototype,"click").mockImplementation(function(this:HTMLInputElement){
        if(mode==="cancel"){
            this.dispatchEvent(new Event("cancel"));
            return;
        }
        this.dispatchEvent(new Event("change"));
    });
    return ()=>{
        clickSpy.mockRestore();
        createSpy.mockRestore();
    };
}
function stubBrokenReader(mode:"error"|"nonstring"): void{
    class BrokenReader{
        result:any=mode==="nonstring"?null:"text";
        error=new Error("unreadable");
        onload:(()=>void)|null=null;
        onerror:(()=>void)|null=null;
        readAsText(){
            if(mode==="error") this.onerror?.();
            else this.onload?.();
        }
    }
    vi.stubGlobal("FileReader",BrokenReader);
}
beforeEach(async()=>{
    dom.invalidate("data-modal");
    dom.invalidate("data-list");
    vi.mocked(invoke).mockReset();
    vi.mocked(open).mockReset();
    vi.mocked(showNotification).mockReset();
    vi.mocked(session.updateLeaderboard).mockReset();
    vi.mocked(invoke).mockResolvedValue([]);
    vi.spyOn(console,"error").mockImplementation(()=>{});
});
afterEach(async()=>{
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML="";
    dom.invalidate("data-modal");
    dom.invalidate("data-list");
    await storage.setPersistenceMode("desktop");
    await storage.clear();
});
describe("what a browser refuses to import",()=>{
    let stopPicker:()=>void;
    let restoreDesktop:()=>void;
    beforeEach(async()=>{
        await storage.setPersistenceMode("indexed");
        await storage.clear();
        restoreDesktop=useBrowserBuild();
        stopPicker=answerFilePicker("text","");
    });
    afterEach(()=>{
        stopPicker();
        restoreDesktop();
    });
    async function importText(text:string):Promise<void>{
        stopPicker();
        stopPicker=answerFilePicker("text",text);
        await importRecord("merge");
    }
    it("refuses a JSON value that is not an object",async()=>{
        await importText("null");
        expect(vi.mocked(showNotification).mock.calls[0][0]).toContain("not a learning record");
        await importText("42");
        expect(vi.mocked(showNotification).mock.calls[1][0]).toContain("not a learning record");
    });
    it("refuses a document with no export time",async()=>{
        await importText(JSON.stringify(desktopRecord({exported_at:undefined})));
        expect(vi.mocked(showNotification).mock.calls[0][0]).toContain("not a learning record");
    });
    it("refuses a document whose tables are not arrays",async()=>{
        await importText(JSON.stringify(desktopRecord({attempts:{}})));
        await importText(JSON.stringify(desktopRecord({skills:{}})));
        await importText(JSON.stringify(desktopRecord({stats:{}})));
        expect(vi.mocked(showNotification).mock.calls).toHaveLength(3);
    });
    it("refuses a record key that is dangerous, too deep or malformed",async()=>{
        let proto=JSON.parse('{"__proto__":{"stability":1,"difficulty":5,"reviews":1,"correctReviews":1,"aoa":0}}');
        for(let records of [proto,{"a/b/c":recordFor()},{"/x":recordFor()},{"Bad/x":recordFor()},{"linear_eq/Bad":recordFor()}]){
            await importText(JSON.stringify(desktopRecord({review:{version:2,records}})));
        }
        expect(vi.mocked(showNotification).mock.calls[0][0]).toContain("invalid record key");
        expect(vi.mocked(showNotification).mock.calls[4][0]).toContain("invalid record key");
        expect(await storage.read("reviewRecords")).toBeUndefined();
    });
    it("accepts a record key whose sub-skill is empty",async()=>{
        await importText(JSON.stringify(desktopRecord({review:{version:2,records:{"linear_eq/":recordFor()}}})));
        let stored=await storage.read<{records:{[key:string]:unknown}}>("reviewRecords");
        expect(Object.keys(stored!.records)).toEqual(["linear_eq/"]);
    });
    it("skips empty skill entries and carries a desktop schedule into the browser record",async()=>{
        await importText(JSON.stringify(desktopRecord({
            skills:[
                null,
                5,
                {},
                {topicId:"linear_eq",stability:4.5,difficulty:6,last_review:null,due:null,reviews:3,correct_reviews:2,aoa:0.25},
                {topic_id:"geometry",topicId:"ignored",sub_skill:"",stability:1,difficulty:5,lastReview:null,reviews:1,correctReviews:0,aoa:0},
                {topicId:"algebra",stability:1,difficulty:5,reviews:5,aoa:0}
            ]
        })));
        expect(vi.mocked(showNotification).mock.calls[0][0]).toContain("Imported 3 remembered skills");
        let stored=await storage.read<{records:{[key:string]:{reviews:number,correctReviews:number}}}>("reviewRecords");
        expect(Object.keys(stored!.records).sort()).toEqual(["algebra","geometry","linear_eq"]);
        expect(stored!.records["linear_eq"].reviews).toBe(3);
        expect(stored!.records["algebra"].correctReviews).toBe(5);
    });
    it("refuses a skill whose topic id or sub-skill is not an identifier",async()=>{
        let skills=[
            {topic_id:5,stability:1,difficulty:5,reviews:1,correctReviews:1,aoa:0},
            {topic_id:"constructor",stability:1,difficulty:5,reviews:1,correctReviews:1,aoa:0},
            {topic_id:"a".repeat(65),stability:1,difficulty:5,reviews:1,correctReviews:1,aoa:0},
            {topic_id:" bad",stability:1,difficulty:5,reviews:1,correctReviews:1,aoa:0},
            {topic_id:"Bad",stability:1,difficulty:5,reviews:1,correctReviews:1,aoa:0},
            {topic_id:"linear_eq",sub_skill:"Bad",stability:1,difficulty:5,reviews:1,correctReviews:1,aoa:0}
        ];
        for(let skill of skills){
            await importText(JSON.stringify(desktopRecord({skills:[skill]})));
        }
        expect(vi.mocked(showNotification).mock.calls).toHaveLength(6);
        expect(vi.mocked(showNotification).mock.calls[5][0]).toContain("invalid topic id");
        expect(await storage.read("reviewRecords")).toBeUndefined();
    });
    it("skips a review record that is not an object",async()=>{
        await importText(JSON.stringify(desktopRecord({
            review:{version:2,records:{linear_eq:null,geometry:5}}
        })));
        expect(vi.mocked(showNotification).mock.calls[0][0]).toContain("Imported 0 remembered skills");
        let stored=await storage.read<{records:{[key:string]:unknown}}>("reviewRecords");
        expect(stored!.records).toEqual({});
    });
});
describe("browser export and picker outcomes",()=>{
    let restoreDesktop:()=>void;
    let stopPicker:()=>void;
    beforeEach(async()=>{
        await storage.setPersistenceMode("indexed");
        await storage.clear();
        restoreDesktop=useBrowserBuild();
        stopPicker=answerFilePicker("text","");
    });
    afterEach(()=>{
        stopPicker();
        restoreDesktop();
    });
    it("downloads the browser record and revokes the blob URL",async()=>{
        await storage.write("reviewRecords",{version:2,records:{linear_eq:{stability:1,difficulty:5,reviews:1,correctReviews:1,aoa:0}}});
        let url=vi.fn(()=>"blob:record");
        let revoke=vi.fn();
        Object.defineProperty(URL,"createObjectURL",{value:url,configurable:true});
        Object.defineProperty(URL,"revokeObjectURL",{value:revoke,configurable:true});
        let click=vi.spyOn(HTMLAnchorElement.prototype,"click").mockImplementation(()=>{});
        await exportRecord();
        expect(url).toHaveBeenCalled();
        expect(click).toHaveBeenCalled();
        expect(revoke).toHaveBeenCalledWith("blob:record");
        expect(vi.mocked(showNotification).mock.calls[0][0]).toContain("exported");
        click.mockRestore();
    });
    it("reports a browser export that fails without an Error object",async()=>{
        Object.defineProperty(URL,"createObjectURL",{value:vi.fn(()=>{throw "boom";}),configurable:true});
        await exportRecord();
        expect(vi.mocked(showNotification).mock.calls[0][0]).toContain("boom");
        expect(vi.mocked(showNotification).mock.calls[0][1]).toBe("warning");
    });
    it("does nothing when the picker is dismissed",async()=>{
        stopPicker();
        stopPicker=answerFilePicker("cancel");
        await importRecord("merge");
        expect(vi.mocked(showNotification)).not.toHaveBeenCalled();
    });
    it("does nothing when the picker returns no file",async()=>{
        stopPicker();
        stopPicker=answerFilePicker("nofile");
        await importRecord("merge");
        expect(vi.mocked(showNotification)).not.toHaveBeenCalled();
    });
    it("does nothing when the chosen file cannot be read",async()=>{
        stubBrokenReader("error");
        await importRecord("merge");
        expect(vi.mocked(showNotification)).not.toHaveBeenCalled();
    });
    it("does nothing when the reader returns something other than text",async()=>{
        stubBrokenReader("nonstring");
        await importRecord("merge");
        expect(vi.mocked(showNotification)).not.toHaveBeenCalled();
    });
});
describe("desktop paths and their errors",()=>{
    it("takes the first path when the dialog yields an array",async()=>{
        vi.mocked(open).mockResolvedValue(["C:/a.json","C:/b.json"] as any);
        vi.mocked(invoke).mockImplementation((cmd:string)=>{
            if(cmd==="import_learning_record") return Promise.resolve({mode:"merge",attempts:0,skills:0});
            return Promise.resolve([]);
        });
        await importRecord("merge");
        expect(invoke).toHaveBeenCalledWith("import_learning_record",{path:"C:/a.json",mode:"merge"});
    });
    it("ignores a dialog result whose first entry is not a path",async()=>{
        vi.mocked(open).mockResolvedValue([5] as any);
        await importRecord("merge");
        expect(invoke).not.toHaveBeenCalled();
    });
    it("reports an import failure that is not an Error object",async()=>{
        vi.mocked(open).mockResolvedValue("C:/a.json");
        vi.mocked(invoke).mockRejectedValue("boom");
        await importRecord("merge");
        expect(vi.mocked(showNotification).mock.calls[0][0]).toBe("Import failed: boom");
    });
    it("reports a load failure from the aggregate command with either error shape",async()=>{
        let modal=document.createElement("div");
        modal.id="data-modal";
        let dataList=document.createElement("div");
        dataList.id="data-list";
        document.body.appendChild(modal);
        document.body.appendChild(dataList);
        vi.mocked(invoke).mockRejectedValueOnce(new Error("stats down"));
        await openDataModal();
        expect(dataList.textContent).toContain("stats down");
        vi.mocked(invoke).mockRejectedValueOnce("plain failure");
        await openDataModal();
        expect(dataList.textContent).toContain("plain failure");
        modal.remove();
        dataList.remove();
    });
    it("reports a delete failure that is not an Error object",async()=>{
        vi.mocked(invoke).mockResolvedValueOnce([{topic_id:"add",difficulty:"easy",accuracy:0.8,attempts:5}]);
        let dataList=document.createElement("div");
        dataList.id="data-list";
        let modal=document.createElement("div");
        modal.id="data-modal";
        document.body.appendChild(modal);
        document.body.appendChild(dataList);
        vi.spyOn(window,"confirm").mockReturnValue(true);
        await openDataModal();
        vi.mocked(invoke).mockRejectedValue("boom");
        (dataList.querySelector(".delete-record") as HTMLElement).click();
        await new Promise<void>((resolve)=>setTimeout(resolve,0));
        expect(dataList.textContent).toContain("boom");
        modal.remove();
        dataList.remove();
    });
});
describe("deleting and resetting the whole record",()=>{
    function mountControls(){
        let modal=document.createElement("div");
        modal.id="data-modal";
        let dataList=document.createElement("div");
        dataList.id="data-list";
        let del=document.createElement("button");
        del.id="delete-all-btn";
        let reset=document.createElement("button");
        reset.id="reset-all-btn";
        let close=document.createElement("button");
        close.id="data-close";
        let refresh=document.createElement("button");
        refresh.id="data-refresh";
        document.body.append(modal,dataList,del,reset,close,refresh);
        return{modal,dataList,del,reset,close,refresh};
    }
    it("erases a browser record through storage and reloads the list",async()=>{
        let restoreDesktop=useBrowserBuild();
        try{
            await storage.setPersistenceMode("indexed");
            await storage.clear();
            await storage.write("reviewRecords",{version:2,records:{linear_eq:{stability:1,difficulty:5,reviews:1,correctReviews:1,aoa:0}}});
            let controls=mountControls();
            vi.spyOn(window,"confirm").mockReturnValue(true);
            await openDataModal();
            (controls.del as HTMLButtonElement).click();
            await vi.waitFor(()=>expect(vi.mocked(showNotification).mock.calls.some(c=>String(c[0]).includes("All performance data deleted"))).toBe(true));
            expect(await storage.read("reviewRecords")).toBeUndefined();
            expect(session.updateLeaderboard).toHaveBeenCalled();
            controls.modal.remove();controls.dataList.remove();controls.del.remove();controls.reset.remove();controls.close.remove();controls.refresh.remove();
        }
        finally{
            restoreDesktop();
        }
    });
    it("erases the full desktop record for delete-all",async()=>{
        let controls=mountControls();
        vi.spyOn(window,"confirm").mockReturnValue(true);
        await openDataModal();
        (controls.del as HTMLButtonElement).click();
        await vi.waitFor(()=>expect(invoke).toHaveBeenCalledWith("clear_performance"));
        await vi.waitFor(()=>expect(session.updateLeaderboard).toHaveBeenCalled());
        controls.modal.remove();controls.dataList.remove();controls.del.remove();controls.reset.remove();controls.close.remove();controls.refresh.remove();
    });
    it("resets a browser record through storage",async()=>{
        let restoreDesktop=useBrowserBuild();
        try{
            await storage.setPersistenceMode("indexed");
            await storage.clear();
            let controls=mountControls();
            vi.spyOn(window,"confirm").mockReturnValue(true);
            await openDataModal();
            (controls.reset as HTMLButtonElement).click();
            await vi.waitFor(()=>expect(vi.mocked(showNotification).mock.calls.some(c=>String(c[0]).includes("All data has been reset"))).toBe(true));
            expect(session.updateLeaderboard).toHaveBeenCalled();
            controls.modal.remove();controls.dataList.remove();controls.del.remove();controls.reset.remove();controls.close.remove();controls.refresh.remove();
        }
        finally{
            restoreDesktop();
        }
    });
    it("reports a delete-all failure that is not an Error object",async()=>{
        let controls=mountControls();
        vi.spyOn(window,"confirm").mockReturnValue(true);
        await openDataModal();
        vi.mocked(invoke).mockRejectedValue("boom");
        (controls.del as HTMLButtonElement).click();
        await vi.waitFor(()=>expect(controls.dataList.textContent).toContain("boom"));
        controls.modal.remove();controls.dataList.remove();controls.del.remove();controls.reset.remove();controls.close.remove();controls.refresh.remove();
    });
    it("reports a delete-all failure carried by an Error object",async()=>{
        let controls=mountControls();
        vi.spyOn(window,"confirm").mockReturnValue(true);
        await openDataModal();
        vi.mocked(invoke).mockRejectedValue(new Error("db locked"));
        (controls.del as HTMLButtonElement).click();
        await vi.waitFor(()=>expect(controls.dataList.textContent).toContain("db locked"));
        controls.modal.remove();controls.dataList.remove();controls.del.remove();controls.reset.remove();controls.close.remove();controls.refresh.remove();
    });
    it("reports a reset failure that is not an Error object",async()=>{
        let controls=mountControls();
        vi.spyOn(window,"confirm").mockReturnValue(true);
        await openDataModal();
        vi.mocked(invoke).mockRejectedValue("boom");
        (controls.reset as HTMLButtonElement).click();
        await vi.waitFor(()=>expect(controls.dataList.textContent).toContain("boom"));
        controls.modal.remove();controls.dataList.remove();controls.del.remove();controls.reset.remove();controls.close.remove();controls.refresh.remove();
    });
    it("reports a reset failure carried by an Error object",async()=>{
        let controls=mountControls();
        vi.spyOn(window,"confirm").mockReturnValue(true);
        await openDataModal();
        vi.mocked(invoke).mockRejectedValue(new Error("db locked"));
        (controls.reset as HTMLButtonElement).click();
        await vi.waitFor(()=>expect(controls.dataList.textContent).toContain("db locked"));
        controls.modal.remove();controls.dataList.remove();controls.del.remove();controls.reset.remove();controls.close.remove();controls.refresh.remove();
    });
    it("survives a failure after the list itself is gone",async()=>{
        let controls=mountControls();
        vi.spyOn(window,"confirm").mockReturnValue(true);
        await openDataModal();
        controls.dataList.remove();
        dom.invalidate("data-list");
        await openDataModal();
        vi.mocked(invoke).mockRejectedValue("boom");
        (controls.del as HTMLButtonElement).click();
        await new Promise<void>((resolve)=>setTimeout(resolve,0));
        (controls.reset as HTMLButtonElement).click();
        await new Promise<void>((resolve)=>setTimeout(resolve,0));
        controls.modal.remove();controls.del.remove();controls.reset.remove();controls.close.remove();controls.refresh.remove();
    });
    it("closes and refreshes from the modal controls",async()=>{
        let controls=mountControls();
        initDataModal();
        await openDataModal();
        controls.close.click();
        expect(controls.modal.classList.contains("hidden")).toBe(true);
        vi.mocked(invoke).mockClear();
        controls.refresh.click();
        await vi.waitFor(()=>expect(invoke).toHaveBeenCalledWith("get_performance_stats",{difficulty:null,days:null}));
        controls.modal.remove();controls.dataList.remove();controls.del.remove();controls.reset.remove();controls.close.remove();controls.refresh.remove();
    });
    it("runs an export from the wired control",async()=>{
        let modal=document.createElement("div");
        modal.id="data-modal";
        let dataList=document.createElement("div");
        dataList.id="data-list";
        let exportBtn=document.createElement("button");
        exportBtn.id="export-data-btn";
        document.body.append(modal,dataList,exportBtn);
        const {save}=await import("@tauri-apps/plugin-dialog");
        vi.mocked(save).mockResolvedValue(null);
        await openDataModal();
        (exportBtn as HTMLButtonElement).click();
        await vi.waitFor(()=>expect(save).toHaveBeenCalled());
        modal.remove();dataList.remove();exportBtn.remove();
    });
});
describe("wired controls whose own reporting fails",()=>{
    function mountControls(){
        let modal=document.createElement("div");
        modal.id="data-modal";
        let dataList=document.createElement("div");
        dataList.id="data-list";
        let exportBtn=document.createElement("button");
        exportBtn.id="export-data-btn";
        let importBtn=document.createElement("button");
        importBtn.id="import-data-btn";
        document.body.append(modal,dataList,exportBtn,importBtn);
        return{modal,dataList,exportBtn,importBtn};
    }
    it("logs an export whose notification itself throws",async()=>{
        let controls=mountControls();
        vi.mocked(save).mockResolvedValue("C:/out.json");
        vi.mocked(invoke).mockImplementation((cmd:string)=>cmd==="export_learning_record"?Promise.reject(new Error("write failed")):Promise.resolve([]));
        await openDataModal();
        vi.mocked(showNotification).mockImplementationOnce(()=>{throw new Error("ui down");});
        controls.exportBtn.click();
        await vi.waitFor(()=>expect(vi.mocked(console.error).mock.calls.some(c=>String(c[0]).includes("exportRecord failed"))).toBe(true));
        controls.modal.remove();controls.dataList.remove();controls.exportBtn.remove();controls.importBtn.remove();
    });
    it("logs an import whose notification itself throws",async()=>{
        let controls=mountControls();
        vi.mocked(open).mockResolvedValue("C:/in.json");
        vi.mocked(invoke).mockImplementation((cmd:string)=>cmd==="import_learning_record"?Promise.reject(new Error("bad file")):Promise.resolve([]));
        await openDataModal();
        vi.mocked(showNotification).mockImplementationOnce(()=>{throw new Error("ui down");});
        controls.importBtn.click();
        await vi.waitFor(()=>expect(vi.mocked(console.error).mock.calls.some(c=>String(c[0]).includes("importRecord failed"))).toBe(true));
        controls.modal.remove();controls.dataList.remove();controls.exportBtn.remove();controls.importBtn.remove();
    });
    it("logs a delete whose confirmation itself throws",async()=>{
        vi.mocked(invoke).mockResolvedValue([{topic_id:"add",difficulty:"easy",accuracy:0.8,attempts:5}]);
        let modal=document.createElement("div");
        modal.id="data-modal";
        let dataList=document.createElement("div");
        dataList.id="data-list";
        document.body.append(modal,dataList);
        await openDataModal();
        vi.spyOn(window,"confirm").mockImplementation(()=>{throw new Error("blocked");});
        (dataList.querySelector(".delete-record") as HTMLElement).click();
        await vi.waitFor(()=>expect(vi.mocked(console.error).mock.calls.some(c=>String(c[0]).includes("deleteRecord failed"))).toBe(true));
        modal.remove();dataList.remove();
    });
});
describe("browser record erasure edge cases",()=>{
    let restoreDesktop:()=>void;
    beforeEach(async()=>{
        await storage.setPersistenceMode("indexed");
        await storage.clear();
        restoreDesktop=useBrowserBuild();
    });
    afterEach(()=>{
        restoreDesktop();
    });
    function mountList(){
        let dataList=document.createElement("div");
        dataList.id="data-list";
        let modal=document.createElement("div");
        modal.id="data-modal";
        document.body.append(modal,dataList);
        return{modal,dataList};
    }
    it("does nothing when the record vanished before the click",async()=>{
        await storage.write("reviewRecords",{version:2,records:{"linear_eq/two_step":{stability:1,difficulty:5,reviews:2,correctReviews:1,aoa:0}}});
        let {modal,dataList}=mountList();
        vi.spyOn(window,"confirm").mockReturnValue(true);
        await openDataModal();
        await storage.clear();
        (dataList.querySelector(".delete-record") as HTMLElement).click();
        await vi.waitFor(()=>expect(vi.mocked(showNotification).mock.calls.some(c=>String(c[0]).includes("Deleted"))).toBe(true));
        expect(await storage.read("reviewRecords")).toBeUndefined();
        modal.remove();dataList.remove();
    });
    it("does nothing when the clicked row's key is already gone",async()=>{
        await storage.write("reviewRecords",{version:2,records:{
            "linear_eq/two_step":{stability:1,difficulty:5,reviews:2,correctReviews:1,aoa:0},
            geometry:{stability:1,difficulty:5,reviews:0,correctReviews:0,aoa:0}
        }});
        let {modal,dataList}=mountList();
        vi.spyOn(window,"confirm").mockReturnValue(true);
        await openDataModal();
        await storage.write("reviewRecords",{version:2,records:{geometry:{stability:1,difficulty:5,reviews:0,correctReviews:0,aoa:0}}});
        let row=dataList.querySelector('[data-topic="linear_eq"]') as HTMLElement;
        row.click();
        await vi.waitFor(()=>expect(vi.mocked(showNotification).mock.calls.some(c=>String(c[0]).includes("Deleted"))).toBe(true));
        let stored=await storage.read<{records:{[key:string]:unknown}}>("reviewRecords");
        expect(Object.keys(stored!.records)).toEqual(["geometry"]);
        modal.remove();dataList.remove();
    });
    it("erases a topic-level record with zero attempts under the all difficulty",async()=>{
        await storage.write("reviewRecords",{version:2,records:{geometry:{stability:1,difficulty:5,reviews:0,correctReviews:0,aoa:0}}});
        let {modal,dataList}=mountList();
        vi.spyOn(window,"confirm").mockReturnValue(true);
        await openDataModal();
        expect(dataList.textContent).toContain("0.0%");
        (dataList.querySelector(".delete-record") as HTMLElement).click();
        await vi.waitFor(()=>expect(vi.mocked(showNotification).mock.calls.some(c=>String(c[0]).includes("Deleted"))).toBe(true));
        let stored=await storage.read<{records:{[key:string]:unknown}}>("reviewRecords");
        expect(stored!.records).toEqual({});
        modal.remove();dataList.remove();
    });
});

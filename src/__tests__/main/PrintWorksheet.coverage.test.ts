/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const gen=vi.hoisted(()=>({generateQuestionDto:vi.fn()}));
const backend=vi.hoisted(()=>({
    generateWorksheetSeed:vi.fn(),
    exportWorksheetPdf:vi.fn(),
    saveFileDialog:vi.fn()
}));
const topicsMock=vi.hoisted(()=>({
    scopeIds:vi.fn(),
    allTopics:vi.fn(),
    topicName:vi.fn()
}));
vi.mock("../../main/QuestionGenerator.js",()=>({generateQuestionDto:gen.generateQuestionDto}));
vi.mock("../../main/services/Backend.js",()=>({
    generateWorksheetSeed:backend.generateWorksheetSeed,
    exportWorksheetPdf:backend.exportWorksheetPdf,
    saveFileDialog:backend.saveFileDialog
}));
vi.mock("../../main/Topics.js",()=>({
    scopeIds:topicsMock.scopeIds,
    allTopics:topicsMock.allTopics,
    topicName:topicsMock.topicName
}));
vi.mock("../../main/Ui.js",()=>({showNotification:vi.fn()}));
import{initPrintModal,renderKatexInElement}from"../../main/PrintWorksheet.js";
import{showNotification}from"../../main/Ui.js";
interface ModalOptions{
    preview?:boolean;
    seed?:boolean;
    copySeed?:boolean;
    exportBtn?:boolean;
    close?:boolean;
    generate?:boolean;
    checkboxes?:boolean;
}
function buildModal(opts:ModalOptions={}):void{
    let parts:string[]=[
        '<div id="print-modal" class="modal hidden">',
        '<select id="print-question-count"><option value="10" selected>10</option></select>',
        '<select id="print-topic"><option value="all">All</option></select>',
        '<select id="print-scope"><option value="all" selected>All</option></select>',
        '<select id="print-difficulty"><option value="medium" selected>Medium</option><option value="mixed">Mixed</option></select>',
        '<select id="print-answer-key-mode"><option value="append" selected>Append</option></select>',
        '<input type="text" id="print-title-input" value="Math Worksheet">',
        '<input type="text" id="print-name-input">',
        '<input type="date" id="print-date-input">',
        '<input type="text" id="print-period-input">'
    ];
    if(opts.checkboxes!==false) parts.push('<input type="checkbox" id="print-page-numbers">','<input type="checkbox" id="print-show-metadata" checked>');
    if(opts.generate!==false) parts.push('<button id="print-generate"></button>');
    if(opts.close!==false) parts.push('<button id="print-close"></button>');
    if(opts.exportBtn!==false) parts.push('<button id="print-export-pdf"></button>');
    if(opts.seed!==false) parts.push('<input type="text" id="print-seed-input">');
    if(opts.copySeed!==false) parts.push('<button id="print-copy-seed" class="hidden"></button>');
    if(opts.preview!==false) parts.push('<div id="print-preview"></div>');
    parts.push("</div>");
    document.body.innerHTML=parts.join("");
}
async function clickGenerate():Promise<void>{
    document.getElementById("print-generate")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
}
beforeEach(()=>{
    buildModal();
    vi.clearAllMocks();
    gen.generateQuestionDto.mockResolvedValue({latex:"\\(x+1\\)",correct:"2",display:"2"});
    backend.generateWorksheetSeed.mockResolvedValue(7);
    backend.exportWorksheetPdf.mockResolvedValue(undefined);
    backend.saveFileDialog.mockResolvedValue("out.pdf");
    topicsMock.scopeIds.mockReturnValue(["add"]);
    topicsMock.allTopics.mockReturnValue([{id:"add",name:"Add"}]);
    topicsMock.topicName.mockImplementation((id:string)=>id==="add"?"Add":id);
    (window as any).__TAURI_INTERNALS__={};
    (globalThis as any).__TAURI_INTERNALS__={};
    vi.spyOn(window,"alert").mockImplementation(()=>{});
    vi.spyOn(window,"print").mockImplementation(()=>{});
    delete (window as any).katex;
    initPrintModal();
});
afterEach(()=>{
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete (window as any).katex;
    delete (window as any).__TAURI_INTERNALS__;
    delete (globalThis as any).__TAURI_INTERNALS__;
});
describe("worksheet option branches",()=>{
    it("chooses a real difficulty for a mixed worksheet",async()=>{
        (document.getElementById("print-difficulty") as HTMLSelectElement).value="mixed";
        await clickGenerate();
        await vi.waitFor(()=>expect(gen.generateQuestionDto).toHaveBeenCalledTimes(10));
        for(let call of gen.generateQuestionDto.mock.calls){
            expect(["easy","medium","hard"]).toContain(call[1]);
        }
    });
    it("falls back to every empty select and empty text field",async()=>{
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="" selected></option>';
        (document.getElementById("print-answer-key-mode") as HTMLSelectElement).innerHTML='<option value="" selected></option>';
        (document.getElementById("print-topic") as HTMLSelectElement).innerHTML='<option value="" selected></option>';
        (document.getElementById("print-scope") as HTMLSelectElement).innerHTML='<option value="" selected></option>';
        (document.getElementById("print-difficulty") as HTMLSelectElement).innerHTML='<option value="" selected></option>';
        (document.getElementById("print-title-input") as HTMLInputElement).value="";
        (document.getElementById("print-name-input") as HTMLInputElement).value="";
        (document.getElementById("print-period-input") as HTMLInputElement).value="";
        (document.getElementById("print-show-metadata") as HTMLInputElement).checked=false;
        await clickGenerate();
        await vi.waitFor(()=>expect(document.getElementById("print-preview")!.innerHTML).toContain("ws-document"));
        let preview=document.getElementById("print-preview")!.innerHTML;
        expect(gen.generateQuestionDto).toHaveBeenCalledTimes(10);
        expect(preview).toContain("Math Worksheet");
        expect(preview).toContain("Answer Key");
        expect(preview).not.toContain("ws-meta");
    });
    it("replaces a stale render container",async()=>{
        let stale=document.createElement("div");
        stale.id="ws-render-container";
        document.body.appendChild(stale);
        let remove=vi.spyOn(stale,"remove");
        await clickGenerate();
        await vi.waitFor(()=>expect(remove).toHaveBeenCalled());
    });
    it("generates without a preview, a seed field or a copy control",async()=>{
        buildModal({preview:false,seed:false,copySeed:false});
        initPrintModal();
        await clickGenerate();
        await vi.waitFor(()=>expect(gen.generateQuestionDto).toHaveBeenCalledTimes(10));
        expect(backend.generateWorksheetSeed).toHaveBeenCalled();
    });
    it("generates and exports without an export button",async()=>{
        buildModal({exportBtn:false});
        initPrintModal();
        await clickGenerate();
        await vi.waitFor(()=>expect(gen.generateQuestionDto).toHaveBeenCalledTimes(10));
        expect(document.getElementById("print-preview")!.innerHTML).toContain("ws-document");
    });
    it("reports an empty scope with no preview to clear",async()=>{
        buildModal({preview:false});
        initPrintModal();
        topicsMock.scopeIds.mockReturnValue([]);
        await clickGenerate();
        await vi.waitFor(()=>expect(window.alert).toHaveBeenCalledWith("No questions could be generated. Please select a different topic or scope."));
    });
    it("reports a build failure with no preview to clear",async()=>{
        buildModal({preview:false});
        initPrintModal();
        topicsMock.scopeIds.mockImplementation(()=>{throw new Error("no scopes");});
        await clickGenerate();
        await vi.waitFor(()=>expect(window.alert).toHaveBeenCalledWith("Failed to generate worksheet. Please try again."));
    });
    it("falls back to the display string and then to a notice in the key",async()=>{
        gen.generateQuestionDto
            .mockResolvedValueOnce({latex:"\\(a\\)",correct:"",display:"shown"})
            .mockResolvedValueOnce({latex:"\\(b\\)",correct:"",display:""});
        await clickGenerate();
        await vi.waitFor(()=>expect(document.getElementById("print-preview")!.innerHTML).toContain("ws-document"));
        let preview=document.getElementById("print-preview")!.innerHTML;
        expect(preview).toContain("shown");
        expect(preview).toContain("(no answer)");
    });
    it("uses the same answer fallbacks when a PDF falls back to print",async()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (globalThis as any).__TAURI_INTERNALS__;
        gen.generateQuestionDto
            .mockResolvedValueOnce({latex:"\\(a\\)",correct:"",display:"shown"})
            .mockResolvedValueOnce({latex:"\\(b\\)",correct:"",display:""});
        await clickGenerate();
        await vi.waitFor(()=>expect(document.getElementById("print-preview")!.innerHTML).toContain("ws-document"));
        document.getElementById("print-export-pdf")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(window.print).toHaveBeenCalled());
        let container=document.getElementById("ws-print-container")!.innerHTML;
        expect(container).toContain("shown");
        expect(container).toContain("(no answer)");
    });
    it("copies nothing when there is no seed input",async()=>{
        buildModal({seed:false});
        Object.defineProperty(navigator,"clipboard",{value:{writeText:vi.fn()},configurable:true});
        initPrintModal();
        document.getElementById("print-copy-seed")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await new Promise<void>((resolve)=>setTimeout(resolve,0));
        expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
        expect(showNotification).not.toHaveBeenCalled();
    });
    it("falls back to defaults when the grading checkboxes are absent",async()=>{
        buildModal({checkboxes:false});
        initPrintModal();
        await clickGenerate();
        await vi.waitFor(()=>expect(gen.generateQuestionDto).toHaveBeenCalledTimes(10));
        let preview=document.getElementById("print-preview")!.innerHTML;
        expect(preview).toContain("ws-meta");
    });
    it("binds a modal that holds only the container",()=>{
        buildModal({preview:false,seed:false,copySeed:false,exportBtn:false,close:false,generate:false});
        expect(()=>initPrintModal()).not.toThrow();
    });
});
describe("controls whose own reporting fails",()=>{
    it("logs a generation whose alert itself throws",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        topicsMock.scopeIds.mockImplementation(()=>{throw new Error("no scopes");});
        vi.mocked(window.alert).mockImplementation(()=>{throw new Error("alert blocked");});
        await clickGenerate();
        await vi.waitFor(()=>expect(error.mock.calls.some(c=>String(c[0]).includes("generateWorksheet failed"))).toBe(true));
        error.mockRestore();
    });
    it("logs an export whose alert itself throws",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        await clickGenerate();
        await vi.waitFor(()=>expect(document.getElementById("print-preview")!.innerHTML).toContain("ws-document"));
        delete (window as any).__TAURI_INTERNALS__;
        delete (globalThis as any).__TAURI_INTERNALS__;
        vi.mocked(window.print).mockImplementation(()=>{throw new Error("no print");});
        vi.mocked(window.alert).mockImplementation(()=>{throw new Error("alert blocked");});
        document.getElementById("print-export-pdf")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(error.mock.calls.some(c=>String(c[0]).includes("handleExportPdf failed"))).toBe(true));
        error.mockRestore();
    });
    it("logs a copy whose notification itself throws",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        (document.getElementById("print-seed-input") as HTMLInputElement).value="99";
        Object.defineProperty(navigator,"clipboard",{value:{writeText:vi.fn().mockRejectedValue(new Error("denied"))},configurable:true});
        vi.mocked(showNotification).mockImplementationOnce(()=>{throw new Error("ui down");});
        document.getElementById("print-copy-seed")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(error.mock.calls.some(c=>String(c[0]).includes("handleCopySeed failed"))).toBe(true));
        error.mockRestore();
    });
});
describe("KaTeX splitting branches",()=>{    it("renders an inline expression inside a display-mode block",()=>{
        (window as any).katex={renderToString:vi.fn((text:string)=>"["+text+"]")};
        let el=document.createElement("div");
        let block=document.createElement("div");
        block.className="ws-question-text";
        block.textContent="\\(z\\)";
        el.appendChild(block);
        renderKatexInElement(el);
        expect(el.innerHTML).toContain("[z]");
    });
    it("renders display and inline dollar expressions in ordinary text",()=>{
        (window as any).katex={renderToString:vi.fn((text:string)=>"["+text+"]")};
        let el=document.createElement("div");
        el.textContent="A $$x$$ and $y$";
        renderKatexInElement(el);
        expect(el.innerHTML).toContain("[x]");
        expect(el.innerHTML).toContain("[y]");
    });
});

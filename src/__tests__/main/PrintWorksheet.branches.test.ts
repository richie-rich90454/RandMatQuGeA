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
import{initPrintModal,openPrintModal,closePrintModal,renderKatexInElement,wrapLatexIfNeeded}from"../../main/PrintWorksheet.js";
import{showNotification}from"../../main/Ui.js";
function buildModal(): void{
    document.body.innerHTML=`
        <div id="print-modal" class="modal hidden">
            <button id="print-close"></button>
            <button id="print-generate"></button>
            <button id="print-export-pdf"></button>
            <select id="print-question-count"><option value="10" selected>10</option></select>
            <select id="print-topic"><option value="all">All</option></select>
            <select id="print-scope"><option value="all" selected>All</option><option value="simple">Simple</option></select>
            <select id="print-difficulty"><option value="medium" selected>Medium</option><option value="mixed">Mixed</option></select>
            <select id="print-answer-key-mode"><option value="append" selected>Append</option></select>
            <input type="checkbox" id="print-page-numbers">
            <input type="checkbox" id="print-show-metadata" checked>
            <input type="text" id="print-title-input" value="Math Worksheet">
            <input type="text" id="print-name-input">
            <input type="date" id="print-date-input">
            <input type="text" id="print-period-input">
            <input type="text" id="print-seed-input">
            <button id="print-copy-seed" class="hidden"></button>
            <div id="print-preview"></div>
        </div>`;
}
beforeEach(()=>{
    buildModal();
    vi.clearAllMocks();
    gen.generateQuestionDto.mockResolvedValue({latex:"\\(x+1\\)",correct:"2",display:"2"});
    backend.generateWorksheetSeed.mockResolvedValue(7);
    backend.exportWorksheetPdf.mockResolvedValue(undefined);
    backend.saveFileDialog.mockResolvedValue("out.pdf");
    topicsMock.scopeIds.mockReturnValue(["add"]);
    topicsMock.allTopics.mockReturnValue([{id:"add",name:"Add"},{id:"sub",name:"Subtract"}]);
    topicsMock.topicName.mockImplementation((id: string)=>id==="add"?"Add":id==="sub"?"Subtract":id);
    (window as any).__TAURI_INTERNALS__={};
    (globalThis as any).__TAURI_INTERNALS__={};
    vi.stubGlobal("alert",vi.fn());
    vi.stubGlobal("print",vi.fn());
    vi.spyOn(window,"alert").mockImplementation(()=>{});
    vi.spyOn(window,"print").mockImplementation(()=>{});
    localStorage.clear();
    delete (window as any).katex;
    initPrintModal();
});
afterEach(()=>{
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    delete (window as any).katex;
    delete (globalThis as any).__TAURI_INTERNALS__;
});
/**
 * Clicks Generate and waits for the preview to be written.
 */
async function generate(): Promise<void>{
    document.getElementById("print-generate")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
    await vi.waitFor(()=>expect(document.getElementById("print-preview")!.innerHTML).toContain("ws-document"));
}
describe("worksheet generation branches",()=>{
    it("clamps the question count into the printable range",async()=>{
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="0" selected>0</option>';
        await generate();
        expect(gen.generateQuestionDto).toHaveBeenCalledTimes(10);
        gen.generateQuestionDto.mockClear();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="101" selected>101</option>';
        await generate();
        expect(gen.generateQuestionDto).toHaveBeenCalledTimes(100);
        gen.generateQuestionDto.mockClear();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="abc" selected>abc</option>';
        await generate();
        expect(gen.generateQuestionDto).toHaveBeenCalledTimes(10);
    });
    it("falls back to appending the key for an unrecognized answer-key mode",async()=>{
        (document.getElementById("print-answer-key-mode") as HTMLSelectElement).innerHTML='<option value="weird" selected>Weird</option>';
        await generate();
        let preview=document.getElementById("print-preview")!.innerHTML;
        expect(preview).toContain("ws-questions");
        expect(preview).toContain("Answer Key");
    });
    it("renders an answer-key-only and a no-key worksheet",async()=>{
        (document.getElementById("print-answer-key-mode") as HTMLSelectElement).innerHTML='<option value="only" selected>Only</option>';
        await generate();
        let preview=document.getElementById("print-preview")!.innerHTML;
        expect(preview).not.toContain("ws-questions");
        expect(preview).toContain("Answer Key");
        (document.getElementById("print-answer-key-mode") as HTMLSelectElement).innerHTML='<option value="none" selected>None</option>';
        await generate();
        preview=document.getElementById("print-preview")!.innerHTML;
        expect(preview).toContain("ws-questions");
        expect(preview).not.toContain("Answer Key");
    });
    it("omits the metadata row when it is switched off and keeps the header fields",async()=>{
        (document.getElementById("print-show-metadata") as HTMLInputElement).checked=false;
        (document.getElementById("print-name-input") as HTMLInputElement).value="Ada";
        (document.getElementById("print-period-input") as HTMLInputElement).value="3";
        (document.getElementById("print-date-input") as HTMLInputElement).value="2026-01-02";
        await generate();
        let preview=document.getElementById("print-preview")!.innerHTML;
        expect(preview).not.toContain("ws-meta");
        expect(preview).toContain("Ada");
        expect(preview).toContain("Period:");
        expect(preview).toContain("2026-01-02");
    });
    it("uses the topic name rather than the scope in the metadata",async()=>{
        (document.getElementById("print-topic") as HTMLSelectElement).innerHTML='<option value="add" selected>Add</option>';
        await generate();
        expect(document.getElementById("print-preview")!.innerHTML).toContain("Topic: Add");
    });
    it("reports an empty question set and clears the preview",async()=>{
        topicsMock.scopeIds.mockReturnValue([]);
        document.getElementById("print-generate")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(alert).toHaveBeenCalledWith("No questions could be generated. Please select a different topic or scope."));
        expect(document.getElementById("print-preview")!.innerHTML).toBe("");
    });
    it("reports a failure to build the worksheet and clears the preview",async()=>{
        topicsMock.scopeIds.mockImplementation(()=>{throw new Error("no scopes");});
        document.getElementById("print-generate")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(alert).toHaveBeenCalledWith("Failed to generate worksheet. Please try again."));
        expect(document.getElementById("print-preview")!.innerHTML).toBe("");
    });
    it("marks a question the generator could not build",async()=>{
        gen.generateQuestionDto.mockRejectedValueOnce(new Error("bad topic"));
        await generate();
        expect(document.getElementById("print-preview")!.innerHTML).toContain("[Error generating question]");
        expect(document.getElementById("print-preview")!.innerHTML).toContain("(no answer)");
    });
    it("refuses a second Generate while the first is still running",async()=>{
        let button=document.getElementById("print-generate")!;
        button.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        button.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(gen.generateQuestionDto).toHaveBeenCalledTimes(10));
    });
    it("uses a whole-number seed from the input and warns about any other text",async()=>{
        (document.getElementById("print-seed-input") as HTMLInputElement).value="12abc";
        await generate();
        expect(showNotification).toHaveBeenCalledWith("The seed must be a whole number. A random seed was used.","warning");
        expect((document.getElementById("print-seed-input") as HTMLInputElement).value).toBe("7");
    });
    it("falls back to a derived seed outside the desktop app",async()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (globalThis as any).__TAURI_INTERNALS__;
        await generate();
        expect(backend.generateWorksheetSeed).not.toHaveBeenCalled();
        expect((document.getElementById("print-seed-input") as HTMLInputElement).value).toMatch(/^\d+$/);
    });
    it("rejects a zero seed from the desktop generator",async()=>{
        backend.generateWorksheetSeed.mockResolvedValue(0);
        await generate();
        expect((document.getElementById("print-seed-input") as HTMLInputElement).value).not.toBe("0");
    });
    it("survives a desktop seed generator that throws",async()=>{
        backend.generateWorksheetSeed.mockRejectedValue(new Error("no ipc"));
        await generate();
        expect((document.getElementById("print-seed-input") as HTMLInputElement).value).toMatch(/^\d+$/);
    });
});
describe("worksheet export branches",()=>{
    it("writes the PDF the learner chose",async()=>{
        await generate();
        document.getElementById("print-export-pdf")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(backend.exportWorksheetPdf).toHaveBeenCalled());
        expect(showNotification).toHaveBeenCalledWith("PDF exported successfully.","info");
        expect(document.getElementById("print-export-pdf")!.textContent).toBe("Export PDF");
    });
    it("does nothing when the save dialog is dismissed",async()=>{
        backend.saveFileDialog.mockResolvedValue(null);
        await generate();
        document.getElementById("print-export-pdf")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(backend.saveFileDialog).toHaveBeenCalled());
        expect(backend.exportWorksheetPdf).not.toHaveBeenCalled();
    });
    it("falls back to the browser print dialog when the desktop export fails",async()=>{
        backend.exportWorksheetPdf.mockRejectedValue(new Error("no pdf"));
        await generate();
        document.getElementById("print-export-pdf")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(window.print).toHaveBeenCalled());
        expect(showNotification).toHaveBeenCalledWith("Rust PDF export failed; using browser print fallback.","warning");
        expect(document.getElementById("ws-print-container")).not.toBeNull();
        expect(document.body.classList.contains("ws-printing")).toBe(true);
        window.dispatchEvent(new Event("afterprint"));
        expect(document.getElementById("ws-print-container")).toBeNull();
        expect(document.body.classList.contains("ws-printing")).toBe(false);
    });
    it("reports an export failure",async()=>{
        backend.saveFileDialog.mockResolvedValue("out.pdf");
        backend.exportWorksheetPdf.mockRejectedValueOnce(new Error("no"));
        vi.mocked(window.print).mockImplementationOnce(()=>{throw new Error("no print");});
        await generate();
        document.getElementById("print-export-pdf")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(window.alert).toHaveBeenCalledWith("Failed to export PDF. Please try again."));
    });
});
describe("worksheet KaTeX branches",()=>{
    it("renders display, inline and dollar delimiters",()=>{
        (window as any).katex={renderToString:vi.fn((text: string)=>"["+text+"]")};
        let el=document.createElement("div");
        el.innerHTML="<div class=\"ws-question-text\">A $$x$$ and $y$</div><p>\\(z\\)</p>";
        renderKatexInElement(el);
        expect(el.innerHTML).toContain("[x]");
        expect(el.innerHTML).toContain("[z]");
        expect(el.innerHTML).toContain("$y$");
    });
    it("falls back to the raw LaTeX when KaTeX throws",()=>{
        (window as any).katex={renderToString:()=>{throw new Error("no");}};
        let el=document.createElement("div");
        el.textContent="\\(x+1\\)";
        expect(()=>renderKatexInElement(el)).not.toThrow();
        expect(el.textContent).toBe("x+1");
    });
    it("handles an empty text node without inserting anything",()=>{
        (window as any).katex={renderToString:vi.fn(()=>"x")};
        let el=document.createElement("div");
        el.appendChild(document.createTextNode(""));
        renderKatexInElement(el);
        expect(el.textContent).toBe("");
    });
});
describe("worksheet modal branches",()=>{
    it("does nothing when the modal is absent",()=>{
        document.body.innerHTML="";
        expect(()=>initPrintModal()).not.toThrow();
        expect(()=>openPrintModal()).not.toThrow();
        expect(()=>closePrintModal()).not.toThrow();
    });
    it("opens, dates and closes the modal",()=>{
        openPrintModal();
        expect(document.getElementById("print-modal")!.classList.contains("show")).toBe(true);
        expect((document.getElementById("print-date-input") as HTMLInputElement).value).not.toBe("");
        closePrintModal();
        expect(document.getElementById("print-modal")!.classList.contains("hidden")).toBe(true);
    });
    it("skips the topic dropdown when either select is absent",()=>{
        document.getElementById("print-scope")!.remove();
        expect(()=>initPrintModal()).not.toThrow();
        document.getElementById("print-topic")!.remove();
        document.body.insertAdjacentHTML("beforeend","<select id=\"print-scope\"></select>");
        expect(()=>initPrintModal()).not.toThrow();
    });
    it("wraps only text that is not already delimited",()=>{
        expect(wrapLatexIfNeeded("\\frac{1}{2}")).toBe("\\(\\frac{1}{2}\\)");
        expect(wrapLatexIfNeeded("x_1")).toBe("\\(x_1\\)");
        expect(wrapLatexIfNeeded("already $x$")).toBe("already $x$");
    });
});

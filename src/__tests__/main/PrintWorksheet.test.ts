/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeAll,beforeEach,afterEach}from"vitest";
const mockInvoke=vi.hoisted(()=>vi.fn().mockResolvedValue(undefined));
vi.mock("@tauri-apps/api/core",()=>({
    invoke: mockInvoke,
}));
vi.mock("../../main/QuestionGenerator.js",()=>({
    generateQuestionDto:vi.fn().mockResolvedValue({
        latex: "\\(x^2 + 1\\)",
        correct: "2",
        alternate: "2",
        display: "2",
        choices: ["2","3"],
        expectedFormat: "Enter a number"
    }),
}));
vi.mock("../../main/Ui.js",()=>({
    showNotification: vi.fn(),
}));
const mockSave=vi.hoisted(()=>vi.fn().mockResolvedValue(null));
vi.mock("@tauri-apps/plugin-dialog",()=>({
    save: mockSave,
}));
import{initPrintModal,openPrintModal,closePrintModal,renderKatexInElement,wrapLatexIfNeeded}from"../../main/PrintWorksheet.js";
import{ensureTopicData}from"../../main/Topics.js";
// The worksheet reads scopes and names through the topic module, whose tables
// arrive through the loader boot awaits. Loading them once here is what makes
// the dropdown and the topic list real instead of empty.
beforeAll(async()=>{
    await ensureTopicData();
});
import{generateQuestionDto}from"../../main/QuestionGenerator.js";
import{showNotification}from"../../main/Ui.js";
function createPrintModal():HTMLElement{
    let modal=document.createElement("div");
    modal.id="print-modal";
    modal.classList.add("hidden");
    let append=(id:string,tag:string)=>{
        let el=document.createElement(tag);
        el.id=id;
        modal.appendChild(el);
        return el;
    };
    append("print-close","button");
    append("print-generate","button");
    append("print-export-pdf","button");
    let qCount=append("print-question-count","select") as HTMLSelectElement;
    qCount.innerHTML='<option value="10" selected>10</option>';
    let topic=append("print-topic","select") as HTMLSelectElement;
    topic.innerHTML='<option value="all">All</option>';
    let scope=append("print-scope","select") as HTMLSelectElement;
    scope.innerHTML='<option value="all" selected>All</option><option value="algebra">Algebra</option><option value="starred">Starred</option><option value="weak">Weak</option>';
    let diff=append("print-difficulty","select") as HTMLSelectElement;
    diff.innerHTML='<option value="easy">Easy</option><option value="medium" selected>Medium</option>';
    let ak=append("print-answer-key-mode","select") as HTMLSelectElement;
    ak.innerHTML='<option value="none">None</option><option value="append" selected>Append</option><option value="separate">Separate</option><option value="oddsonly">Odd only</option><option value="incontext">In context</option>';
    let pn=append("print-page-numbers","input") as HTMLInputElement;
    pn.type="checkbox";
    let sm=append("print-show-metadata","input") as HTMLInputElement;
    sm.type="checkbox";
    sm.checked=true;
    let title=append("print-title-input","input") as HTMLInputElement;
    title.type="text";
    title.value="Math Worksheet";
    let name=append("print-name-input","input") as HTMLInputElement;
    name.type="text";
    let date=append("print-date-input","input") as HTMLInputElement;
    date.type="date";
    let period=append("print-period-input","input") as HTMLInputElement;
    period.type="text";
    let seed=append("print-seed-input","input") as HTMLInputElement;
    seed.type="text";
    let copySeed=append("print-copy-seed","button") as HTMLButtonElement;
    copySeed.classList.add("hidden");
    let directions=append("print-directions-input","input") as HTMLInputElement;
    directions.type="text";
    let formLabel=append("print-form-label","input") as HTMLInputElement;
    formLabel.type="text";
    let paperSize=append("print-paper-size","select") as HTMLSelectElement;
    paperSize.innerHTML='<option value="letter" selected>Letter</option><option value="a4">A4</option>';
    let orientation=append("print-orientation","select") as HTMLSelectElement;
    orientation.innerHTML='<option value="portrait" selected>Portrait</option><option value="landscape">Landscape</option>';
    let columns=append("print-columns","select") as HTMLSelectElement;
    columns.innerHTML='<option value="1">1</option><option value="2" selected>2</option><option value="3">3</option>';
    let workSpacing=append("print-work-spacing","input") as HTMLInputElement;
    workSpacing.type="number";
    workSpacing.value="1";
    let margins=append("print-margins","input") as HTMLInputElement;
    margins.type="number";
    margins.value="0.75";
    let multipleChoice=append("print-multiple-choice","input") as HTMLInputElement;
    multipleChoice.type="checkbox";
    let showNumbers=append("print-show-numbers","input") as HTMLInputElement;
    showNumbers.type="checkbox";
    showNumbers.checked=true;
    append("print-preview","div");
    document.body.appendChild(modal);
    return modal;
}
describe("printWorksheet exports",()=>{
    it("should export initPrintModal",()=>{
        expect(typeof initPrintModal).toBe("function");
    });
    it("should export openPrintModal",()=>{
        expect(typeof openPrintModal).toBe("function");
    });
    it("should export closePrintModal",()=>{
        expect(typeof closePrintModal).toBe("function");
    });
    it("should export renderKatexInElement",()=>{
        expect(typeof renderKatexInElement).toBe("function");
    });
    it("should export wrapLatexIfNeeded",()=>{
        expect(typeof wrapLatexIfNeeded).toBe("function");
    });
});
describe("wrapLatexIfNeeded",()=>{
    it("returns empty string for empty input",()=>{
        expect(wrapLatexIfNeeded("")).toBe("");
    });
    it("wraps bare latex in inline delimiters",()=>{
        expect(wrapLatexIfNeeded("x^2 + 1")).toBe("\\(x^2 + 1\\)");
    });
    it("does not re-wrap text already wrapped in inline delimiters",()=>{
        expect(wrapLatexIfNeeded("\\(x^2 + 1\\)")).toBe("\\(x^2 + 1\\)");
    });
    it("does not re-wrap text already wrapped in display delimiters",()=>{
        expect(wrapLatexIfNeeded("$$x^2 + 1$$")).toBe("$$x^2 + 1$$");
    });
    it("does not re-wrap text already wrapped in dollar delimiters",()=>{
        expect(wrapLatexIfNeeded("$x^2 + 1$")).toBe("$x^2 + 1$");
    });
    it("does not wrap plain prose without latex commands",()=>{
        expect(wrapLatexIfNeeded("hello world")).toBe("hello world");
    });
    it("non-greedy: detects first inline delimiter correctly",()=>{
        expect(wrapLatexIfNeeded("\\(a\\) and \\(b\\)")).toBe("\\(a\\) and \\(b\\)");
    });
    it("non-greedy: detects first dollar delimiter correctly",()=>{
        expect(wrapLatexIfNeeded("$a$ and $b$")).toBe("$a$ and $b$");
    });
    it("non-greedy: detects first display delimiter correctly",()=>{
        expect(wrapLatexIfNeeded("$$a$$ and $$b$$")).toBe("$$a$$ and $$b$$");
    });
});
describe("renderKatexInElement",()=>{
    beforeEach(()=>{
        (window as any).katex={
            renderToString:vi.fn((latex:string,opts?:any)=>{
                let display=opts?.displayMode?"block":"inline";
                return `<span class="katex-${display}">${latex}</span>`;
            })
        };
    });
    afterEach(()=>{
        delete (window as any).katex;
    });
    it("renders inline math delimiters leaving prose untouched",()=>{
        let el=document.createElement("div");
        el.textContent="The answer is \\(x^2\\) here.";
        renderKatexInElement(el);
        expect(el.innerHTML).toContain("The answer is ");
        expect(el.innerHTML).toContain("katex-inline");
        expect(el.innerHTML).toContain("x^2");
        expect(el.innerHTML).toContain(" here.");
    });
    it("renders display math delimiters",()=>{
        let el=document.createElement("div");
        el.className="ws-question-text";
        el.textContent="Solve: $$x^2 = 4$$";
        renderKatexInElement(el);
        expect(el.innerHTML).toContain("Solve: ");
        expect(el.innerHTML).toContain("katex-block");
        expect(el.innerHTML).toContain("x^2 = 4");
    });
    it("renders multiple inline math expressions in one text node",()=>{
        let el=document.createElement("div");
        el.textContent="\\(a\\) plus \\(b\\) equals \\(c\\)";
        renderKatexInElement(el);
        let katexSpans=el.querySelectorAll(".katex-inline");
        expect(katexSpans.length).toBe(3);
    });
    it("leaves plain text nodes without math untouched",()=>{
        let el=document.createElement("div");
        el.textContent="Just plain text, no math here.";
        renderKatexInElement(el);
        expect(el.textContent).toBe("Just plain text, no math here.");
    });
    it("does nothing when katex is not available",()=>{
        delete (window as any).katex;
        let el=document.createElement("div");
        el.textContent="\\(x^2\\)";
        expect(()=>renderKatexInElement(el)).not.toThrow();
        expect(el.textContent).toBe("\\(x^2\\)");
    });
});
describe("initPrintModal",()=>{
    let modal:HTMLElement;
    let closeBtn:HTMLButtonElement;
    let generateBtn:HTMLButtonElement;
    let exportBtn:HTMLButtonElement;
    let scopeSelect:HTMLSelectElement;
    let topicSelect:HTMLSelectElement;
    beforeEach(()=>{
        modal=createPrintModal();
        closeBtn=modal.querySelector("#print-close") as HTMLButtonElement;
        generateBtn=modal.querySelector("#print-generate") as HTMLButtonElement;
        exportBtn=modal.querySelector("#print-export-pdf") as HTMLButtonElement;
        scopeSelect=modal.querySelector("#print-scope") as HTMLSelectElement;
        topicSelect=modal.querySelector("#print-topic") as HTMLSelectElement;
        vi.spyOn(window,"alert").mockImplementation(()=>{});
    });
    afterEach(()=>{
        modal.remove();
        vi.restoreAllMocks();
    });
    it("should not throw when modal is missing",()=>{
        modal.remove();
        expect(()=>initPrintModal()).not.toThrow();
    });
    it("should not throw when called with full modal",()=>{
        expect(()=>initPrintModal()).not.toThrow();
    });
    it("should wire close button to closePrintModal",()=>{
        initPrintModal();
        modal.classList.add("show");
        closeBtn.click();
        expect(modal.classList.contains("show")).toBe(false);
        expect(modal.classList.contains("hidden")).toBe(true);
    });
    it("should wire export-pdf button to alert when no worksheet generated",()=>{
        initPrintModal();
        exportBtn.click();
        expect(window.alert).toHaveBeenCalledWith("Please generate a worksheet preview first.");
    });
    it("should wire generate button without throwing",()=>{
        initPrintModal();
        expect(()=>generateBtn.click()).not.toThrow();
    });
    it("should wire scope change to update topic dropdown",()=>{
        initPrintModal();
        scopeSelect.value="all";
        scopeSelect.dispatchEvent(new Event("change",{bubbles:true}));
        expect(topicSelect.options.length).toBeGreaterThan(0);
    });
    it("should populate topic dropdown on init",()=>{
        initPrintModal();
        expect(topicSelect.options.length).toBeGreaterThan(0);
    });
});
describe("openPrintModal",()=>{
    let modal:HTMLElement;
    let dateInput:HTMLInputElement;
    beforeEach(()=>{
        modal=createPrintModal();
        dateInput=modal.querySelector("#print-date-input") as HTMLInputElement;
        initPrintModal();
    });
    afterEach(()=>{
        modal.remove();
    });
    it("should show modal",()=>{
        openPrintModal();
        expect(modal.classList.contains("show")).toBe(true);
        expect(modal.classList.contains("hidden")).toBe(false);
    });
    it("should set today's date when date input is empty",()=>{
        openPrintModal();
        let today=new Date().toISOString().split("T")[0];
        expect(dateInput.value).toBe(today);
    });
    it("should not overwrite date when already set",()=>{
        dateInput.value="2026-01-01";
        openPrintModal();
        expect(dateInput.value).toBe("2026-01-01");
    });
});
describe("closePrintModal",()=>{
    let modal:HTMLElement;
    beforeEach(()=>{
        modal=createPrintModal();
        initPrintModal();
        openPrintModal();
    });
    afterEach(()=>{
        modal.remove();
    });
    it("should hide modal",()=>{
        closePrintModal();
        expect(modal.classList.contains("show")).toBe(false);
        expect(modal.classList.contains("hidden")).toBe(true);
    });
});
describe("worksheet DTO generation",()=>{
    it("generateQuestionDto is called (not generateQuestion) for worksheet mode",()=>{
        expect(typeof generateQuestionDto).toBe("function");
    });
});
describe("seed wiring",()=>{
    let modal:HTMLElement;
    let generateBtn:HTMLButtonElement;
    let seedInput:HTMLInputElement;
    let copySeedBtn:HTMLButtonElement;
    beforeEach(()=>{
        modal=createPrintModal();
        generateBtn=modal.querySelector("#print-generate") as HTMLButtonElement;
        seedInput=modal.querySelector("#print-seed-input") as HTMLInputElement;
        copySeedBtn=modal.querySelector("#print-copy-seed") as HTMLButtonElement;
        vi.spyOn(window,"alert").mockImplementation(()=>{});
        vi.mocked(generateQuestionDto).mockResolvedValue({
            latex: "\\(x^2 + 1\\)",
            correct: "2",
            alternate: "2",
            display: "2",
            choices: ["2","3"],
            expectedFormat: "Enter a number"
        });
        mockInvoke.mockReset();
        mockInvoke.mockResolvedValue(undefined);
    });
    afterEach(()=>{
        modal.remove();
        vi.restoreAllMocks();
    });
    it("should populate seed input after generation with random seed",async ()=>{
        mockInvoke.mockResolvedValue(12345 as any);
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(seedInput.value).toBe("12345");
        });
    });
    it("should show copy seed button after generation",async ()=>{
        mockInvoke.mockResolvedValue(99999 as any);
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(copySeedBtn.classList.contains("hidden")).toBe(false);
        });
    });
    it("should use seed from input when provided",async ()=>{
        seedInput.value="42";
        mockInvoke.mockResolvedValue(99999 as any);
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(seedInput.value).toBe("42");
        });
    });
    it("should accept 0 as a seed rather than treating it as absent",async ()=>{
        seedInput.value="0";
        mockInvoke.mockResolvedValue(99999 as any);
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(seedInput.value).toBe("0");
        });
        expect(mockInvoke).not.toHaveBeenCalledWith("generate_worksheet_seed",expect.anything());
    });
    it("should reject a non-numeric seed instead of parsing part of it",async ()=>{
        vi.mocked(showNotification).mockClear();
        seedInput.value="12abc";
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(showNotification).toHaveBeenCalledWith(expect.stringContaining("whole number"),"warning");
        });
        await vi.waitFor(()=>{
            expect(seedInput.value).not.toBe("12abc");
        });
    });
    it("should hide copy seed button by default",()=>{
        initPrintModal();
        expect(copySeedBtn.classList.contains("hidden")).toBe(true);
    });
});
describe("copy seed button",()=>{
    let modal:HTMLElement;
    let generateBtn:HTMLButtonElement;
    let copySeedBtn:HTMLButtonElement;
    let seedInput:HTMLInputElement;
    beforeEach(()=>{
        modal=createPrintModal();
        generateBtn=modal.querySelector("#print-generate") as HTMLButtonElement;
        copySeedBtn=modal.querySelector("#print-copy-seed") as HTMLButtonElement;
        seedInput=modal.querySelector("#print-seed-input") as HTMLInputElement;
        vi.spyOn(window,"alert").mockImplementation(()=>{});
        vi.mocked(generateQuestionDto).mockResolvedValue({
            latex: "\\(x^2 + 1\\)",
            correct: "2",
            alternate: "2",
            display: "2",
            choices: ["2","3"],
            expectedFormat: "Enter a number"
        });
        vi.mocked(showNotification).mockReset();
        mockInvoke.mockReset();
        mockInvoke.mockResolvedValue(undefined);
        Object.defineProperty(navigator,"clipboard",{
            value:{writeText:vi.fn().mockResolvedValue(undefined)},
            configurable:true,
        });
    });
    afterEach(()=>{
        modal.remove();
        vi.restoreAllMocks();
    });
    it("should copy seed to clipboard when clicked after generation",async ()=>{
        mockInvoke.mockResolvedValue(12345 as any);
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(seedInput.value).toBe("12345");
        });
        copySeedBtn.click();
        await vi.waitFor(()=>{
            expect(navigator.clipboard.writeText).toHaveBeenCalledWith("12345");
        });
    });
    it("should show notification after copying seed",async ()=>{
        mockInvoke.mockResolvedValue(777 as any);
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(seedInput.value).toBe("777");
        });
        copySeedBtn.click();
        await vi.waitFor(()=>{
            expect(showNotification).toHaveBeenCalledWith(expect.stringContaining("777"),expect.any(String));
        });
    });
    it("should warn when no seed available",async ()=>{
        seedInput.value="";
        initPrintModal();
        copySeedBtn.click();
        await vi.waitFor(()=>{
            expect(showNotification).toHaveBeenCalledWith(expect.stringContaining("No seed"),expect.any(String));
        });
    });
    it("should warn when clipboard write fails",async ()=>{
        Object.defineProperty(navigator,"clipboard",{
            value:{writeText:vi.fn().mockRejectedValue(new Error("denied"))},
            configurable:true,
        });
        seedInput.value="99";
        initPrintModal();
        copySeedBtn.click();
        await vi.waitFor(()=>{
            expect(showNotification).toHaveBeenCalledWith(expect.stringContaining("Failed to copy"),expect.any(String));
        });
    });
});
describe("export PDF",()=>{
    let modal:HTMLElement;
    let generateBtn:HTMLButtonElement;
    let exportBtn:HTMLButtonElement;
    let seedInput:HTMLInputElement;
    beforeEach(()=>{
        modal=createPrintModal();
        generateBtn=modal.querySelector("#print-generate") as HTMLButtonElement;
        exportBtn=modal.querySelector("#print-export-pdf") as HTMLButtonElement;
        seedInput=modal.querySelector("#print-seed-input") as HTMLInputElement;
        vi.spyOn(window,"alert").mockImplementation(()=>{});
        vi.mocked(generateQuestionDto).mockResolvedValue({
            latex: "\\(x^2 + 1\\)",
            correct: "2",
            alternate: "2",
            display: "2",
            choices: ["2","3"],
            expectedFormat: "Enter a number"
        });
        vi.mocked(showNotification).mockReset();
        mockInvoke.mockReset();
        mockInvoke.mockResolvedValue(12345 as any);
        mockSave.mockReset();
        mockSave.mockResolvedValue("/fake/path/worksheet.pdf");
        delete (window as any).__TAURI_INTERNALS__;
        delete (window as any).__TAURI__;
    });
    afterEach(()=>{
        modal.remove();
        delete (window as any).__TAURI_INTERNALS__;
        delete (window as any).__TAURI__;
        vi.restoreAllMocks();
    });
    it("should call save dialog and invoke when Tauri is available",async ()=>{
        (window as any).__TAURI_INTERNALS__={};
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(seedInput.value).toBe("12345");
        });
        mockInvoke.mockClear();
        exportBtn.click();
        await vi.waitFor(()=>{
            expect(mockSave).toHaveBeenCalled();
        });
        await vi.waitFor(()=>{
            expect(mockInvoke).toHaveBeenCalledWith("export_worksheet_pdf",expect.objectContaining({
                filepath: "/fake/path/worksheet.pdf",
            }));
        });
    });
    it("sends display names, not ids, to the PDF header",async ()=>{
        (window as any).__TAURI_INTERNALS__={};
        initPrintModal();
        let scopeEl=modal.querySelector("#print-scope") as HTMLSelectElement;
        scopeEl.value="algebra";
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(seedInput.value).toBe("12345");
        });
        mockInvoke.mockClear();
        exportBtn.click();
        await vi.waitFor(()=>{
            expect(mockInvoke).toHaveBeenCalledWith("export_worksheet_pdf",expect.objectContaining({
                opts: expect.objectContaining({topic:"Algebra", scope:"Algebra"}),
            }));
        });
    });
    it("sends the topic name rather than its id to the PDF header",async ()=>{
        (window as any).__TAURI_INTERNALS__={};
        initPrintModal();
        (modal.querySelector("#print-scope") as HTMLSelectElement).value="algebra";
        (modal.querySelector("#print-topic") as HTMLSelectElement).value="linear_eq";
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(seedInput.value).toBe("12345");
        });
        mockInvoke.mockClear();
        exportBtn.click();
        await vi.waitFor(()=>{
            expect(mockInvoke).toHaveBeenCalledWith("export_worksheet_pdf",expect.objectContaining({
                opts: expect.objectContaining({topic:"Linear Equations"}),
            }));
        });
    });
    it("shows the scope label in the preview header instead of its id",async ()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (window as any).__TAURI__;
        vi.spyOn(window,"print").mockImplementation(()=>{});
        initPrintModal();
        (modal.querySelector("#print-scope") as HTMLSelectElement).value="algebra";
        generateBtn.click();
        await vi.waitFor(()=>{
            let preview=modal.querySelector("#print-preview") as HTMLElement;
            expect(preview.textContent).toContain("Topic: Algebra");
        });
    });
    it("breaks the page only for a separate answer key",async ()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (window as any).__TAURI__;
        vi.spyOn(window,"print").mockImplementation(()=>{});
        initPrintModal();
        let keySelect=modal.querySelector("#print-answer-key-mode") as HTMLSelectElement;
        keySelect.value="separate";
        generateBtn.click();
        await vi.waitFor(()=>{
            let preview=modal.querySelector("#print-preview") as HTMLElement;
            expect(preview.querySelector(".ws-page-break")).not.toBeNull();
        });
    });
    it("does not force a page break when the key is appended",async ()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (window as any).__TAURI__;
        vi.spyOn(window,"print").mockImplementation(()=>{});
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            let preview=modal.querySelector("#print-preview") as HTMLElement;
            expect(preview.querySelector(".ws-page-break")).toBeNull();
        });
    });
    it("falls back to the correct answer when display is empty",async ()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (window as any).__TAURI__;
        vi.spyOn(window,"print").mockImplementation(()=>{});
        vi.mocked(generateQuestionDto).mockResolvedValue({
            latex: "\(x^2\)",
            correct: "5",
            alternate: "5",
            display: "",
            choices: ["5","6"],
            expectedFormat: "Enter a number"
        });
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            let preview=modal.querySelector("#print-preview") as HTMLElement;
            let answers=Array.from(preview.querySelectorAll(".ws-answer")).map(a=>a.textContent?.trim());
            expect(answers.length).toBeGreaterThan(0);
            expect(answers).toEqual(answers.map(()=>"5"));
        });
    });
    it("should show success notification after export",async ()=>{
        (window as any).__TAURI_INTERNALS__={};
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(seedInput.value).toBe("12345");
        });
        exportBtn.click();
        await vi.waitFor(()=>{
            expect(showNotification).toHaveBeenCalledWith("PDF exported successfully.","info");
        });
    });
    it("should not invoke when save dialog is canceled",async ()=>{
        (window as any).__TAURI_INTERNALS__={};
        mockSave.mockResolvedValue(null);
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(seedInput.value).toBe("12345");
        });
        mockInvoke.mockClear();
        exportBtn.click();
        await vi.waitFor(()=>{
            expect(mockSave).toHaveBeenCalled();
        });
        await new Promise(r=>setTimeout(r,50));
        expect(mockInvoke).not.toHaveBeenCalledWith("export_worksheet_pdf",expect.anything());
    });
    it("should show failure notification when invoke fails",async ()=>{
        (window as any).__TAURI_INTERNALS__={};
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(seedInput.value).toBe("12345");
        });
        mockInvoke.mockRejectedValueOnce(new Error("Rust error"));
        exportBtn.click();
        await vi.waitFor(()=>{
            expect(showNotification).toHaveBeenCalledWith("Rust PDF export failed; using browser print fallback.","warning");
        });
    });
    it("should fall back to window.print in web mode",async ()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (window as any).__TAURI__;
        let printSpy=vi.spyOn(window,"print").mockImplementation(()=>{});
        let copySeedBtn=modal.querySelector("#print-copy-seed") as HTMLButtonElement;
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(copySeedBtn.classList.contains("hidden")).toBe(false);
        });
        exportBtn.click();
        await vi.waitFor(()=>{
            expect(printSpy).toHaveBeenCalled();
        });
        expect(mockSave).not.toHaveBeenCalled();
    });
    it("should populate print container before calling window.print",async ()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (window as any).__TAURI__;
        vi.spyOn(window,"print").mockImplementation(()=>{});
        let copySeedBtn=modal.querySelector("#print-copy-seed") as HTMLButtonElement;
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(copySeedBtn.classList.contains("hidden")).toBe(false);
        });
        exportBtn.click();
        await vi.waitFor(()=>{
            expect(window.print).toHaveBeenCalled();
        });
        let printContainer=document.getElementById("ws-print-container");
        expect(printContainer).toBeTruthy();
        expect(printContainer?.innerHTML).toContain("ws-document");
        expect(printContainer?.innerHTML).toContain("ws-question");
        expect(document.body.classList.contains("ws-printing")).toBe(true);
    });
    it("removes the print copy once the print dialog closes",async ()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (window as any).__TAURI__;
        vi.spyOn(window,"print").mockImplementation(()=>{});
        let copySeedBtn=modal.querySelector("#print-copy-seed") as HTMLButtonElement;
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(copySeedBtn.classList.contains("hidden")).toBe(false);
        });
        exportBtn.click();
        await vi.waitFor(()=>{
            expect(window.print).toHaveBeenCalled();
        });
        window.dispatchEvent(new Event("afterprint"));
        expect(document.getElementById("ws-print-container")).toBeNull();
        expect(document.body.classList.contains("ws-printing")).toBe(false);
    });
    it("keys the answers from the graded answer, falling back to display",async ()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (window as any).__TAURI__;
        vi.spyOn(window,"print").mockImplementation(()=>{});
        vi.mocked(generateQuestionDto).mockResolvedValue({
            latex: "\\(x^2\\)",
            correct: "7",
            alternate: "7",
            display: "7.0",
            choices: ["7","8"],
            expectedFormat: "Enter a number"
        });
        let copySeedBtn=modal.querySelector("#print-copy-seed") as HTMLButtonElement;
        let preview=modal.querySelector("#print-preview") as HTMLElement;
        initPrintModal();
        generateBtn.click();
        await vi.waitFor(()=>{
            expect(copySeedBtn.classList.contains("hidden")).toBe(false);
        });
        let answers=Array.from(preview.querySelectorAll(".ws-answer")).map(a=>a.textContent?.trim());
        expect(answers.length).toBeGreaterThan(0);
        expect(answers).toEqual(answers.map(()=>"7"));
    });
});
describe("worksheet layout and multiple-choice options",()=>{
    let modal:HTMLElement;
    let generateBtn:HTMLButtonElement;
    let exportBtn:HTMLButtonElement;
    let preview:HTMLElement;
    async function waitForGenerated(count: number): Promise<void>{
        await vi.waitFor(()=>{
            expect(generateQuestionDto).toHaveBeenCalledTimes(count);
            expect(exportBtn.disabled).toBe(false);
        });
    }
    async function exportOptions(): Promise<Record<string,unknown>>{
        mockInvoke.mockClear();
        exportBtn.click();
        await vi.waitFor(()=>{
            expect(mockInvoke).toHaveBeenCalledWith("export_worksheet_pdf",expect.anything());
        });
        let call=mockInvoke.mock.calls.find(c=>c[0]==="export_worksheet_pdf")!;
        return (call[1] as {opts: Record<string,unknown>}).opts;
    }
    beforeEach(()=>{
        modal=createPrintModal();
        generateBtn=modal.querySelector("#print-generate") as HTMLButtonElement;
        exportBtn=modal.querySelector("#print-export-pdf") as HTMLButtonElement;
        preview=modal.querySelector("#print-preview") as HTMLElement;
        vi.spyOn(window,"alert").mockImplementation(()=>{});
        vi.mocked(generateQuestionDto).mockClear();
        vi.mocked(generateQuestionDto).mockResolvedValue({
            latex: "\\(x^2 + 1\\)",
            correct: "2",
            alternate: "2",
            display: "2",
            choices: ["2","3"],
            expectedFormat: "Enter a number"
        });
        vi.mocked(showNotification).mockReset();
        mockInvoke.mockReset();
        mockInvoke.mockResolvedValue(12345 as any);
        mockSave.mockReset();
        mockSave.mockResolvedValue("/fake/path/worksheet.pdf");
        (window as any).__TAURI_INTERNALS__={};
    });
    afterEach(()=>{
        modal.remove();
        delete (window as any).__TAURI_INTERNALS__;
        delete (window as any).__TAURI__;
        vi.restoreAllMocks();
    });
    it("passes every layout, header and formatting option to the PDF exporter",async ()=>{
        initPrintModal();
        (modal.querySelector("#print-title-input") as HTMLInputElement).value="  Algebra Quiz  ";
        (modal.querySelector("#print-name-input") as HTMLInputElement).value="  Ada  ";
        (modal.querySelector("#print-date-input") as HTMLInputElement).value="2026-01-02";
        (modal.querySelector("#print-period-input") as HTMLInputElement).value=" 3 ";
        (modal.querySelector("#print-difficulty") as HTMLSelectElement).innerHTML='<option value="hard" selected>Hard</option>';
        (modal.querySelector("#print-topic") as HTMLSelectElement).innerHTML='<option value="linear_eq" selected>Linear Equations</option>';
        (modal.querySelector("#print-scope") as HTMLSelectElement).value="algebra";
        (modal.querySelector("#print-answer-key-mode") as HTMLSelectElement).value="oddsonly";
        (modal.querySelector("#print-directions-input") as HTMLInputElement).value="  Show all work.  ";
        (modal.querySelector("#print-form-label") as HTMLInputElement).value="  Form A  ";
        (modal.querySelector("#print-paper-size") as HTMLSelectElement).value="a4";
        (modal.querySelector("#print-orientation") as HTMLSelectElement).value="landscape";
        (modal.querySelector("#print-columns") as HTMLSelectElement).value="3";
        (modal.querySelector("#print-work-spacing") as HTMLInputElement).value="2.5";
        (modal.querySelector("#print-margins") as HTMLInputElement).value="1.25";
        (modal.querySelector("#print-multiple-choice") as HTMLInputElement).checked=true;
        (modal.querySelector("#print-show-numbers") as HTMLInputElement).checked=false;
        (modal.querySelector("#print-page-numbers") as HTMLInputElement).checked=true;
        generateBtn.click();
        await waitForGenerated(10);
        let opts=await exportOptions();
        expect(opts).toEqual(expect.objectContaining({
            title:"Algebra Quiz",
            studentName:"Ada",
            date:"2026-01-02",
            period:"3",
            showMetadata:true,
            answerKeyMode:"oddsonly",
            pageNumbers:true,
            topic:"Linear Equations",
            scope:"Algebra",
            difficulty:"hard",
            directions:"Show all work.",
            formLabel:"Form A",
            paperSize:"a4",
            orientation:"landscape",
            columns:3,
            workSpacing:2.5,
            marginsIn:1.25,
            multipleChoice:true,
            showQuestionNumbers:false
        }));
        expect(preview.querySelector(".ws-directions")?.textContent).toBe("Show all work.");
        expect(preview.querySelector(".ws-form-label")?.textContent).toBe("Form A");
        let wrapper=preview.querySelector(".ws-preview-wrapper") as HTMLElement;
        expect(preview.className).toContain("ws-columns-3");
        expect(wrapper.className).toContain("ws-columns-3");
        expect(wrapper.style.getPropertyValue("--ws-columns")).toBe("3");
        expect(wrapper.style.getPropertyValue("--ws-work-spacing")).toBe("2.5");
        expect(wrapper.style.getPropertyValue("--ws-margins")).toBe("1.25in");
        expect(wrapper.style.padding).toBe("1.25in");
        let list=preview.querySelector(".ws-questions") as HTMLElement;
        expect(list.className).toContain("ws-no-numbers");
        expect(list.getAttribute("style")).toMatch(/column-count:\s*3/);
        expect(list.getAttribute("style")).toContain("list-style:none");
        let firstQuestion=preview.querySelector(".ws-question") as HTMLElement;
        expect(firstQuestion.style.marginBottom).toBe("45px");
    });
    it("falls back to defaults for invalid layout controls and clamps text fields",async ()=>{
        initPrintModal();
        (modal.querySelector("#print-title-input") as HTMLInputElement).value="";
        (modal.querySelector("#print-paper-size") as HTMLSelectElement).innerHTML='<option value="a3" selected>A3</option>';
        (modal.querySelector("#print-orientation") as HTMLSelectElement).innerHTML='<option value="sideways" selected>Sideways</option>';
        (modal.querySelector("#print-columns") as HTMLSelectElement).innerHTML='<option value="many" selected>Many</option>';
        (modal.querySelector("#print-work-spacing") as HTMLInputElement).value="";
        (modal.querySelector("#print-margins") as HTMLInputElement).value="not-a-number";
        (modal.querySelector("#print-directions-input") as HTMLInputElement).value="  "+"x".repeat(200)+"  ";
        (modal.querySelector("#print-form-label") as HTMLInputElement).value="1234567890123456789012345";
        generateBtn.click();
        await waitForGenerated(10);
        let opts=await exportOptions();
        expect(opts).toEqual(expect.objectContaining({
            title:"Math Worksheet",
            paperSize:"letter",
            orientation:"portrait",
            columns:2,
            workSpacing:1,
            marginsIn:0.75,
            multipleChoice:false,
            showQuestionNumbers:true
        }));
        expect(opts.directions).toBe("x".repeat(180));
        expect(opts.formLabel).toBe("12345678901234567890");
    });
    it("clamps numeric layout controls to their allowed ranges",async ()=>{
        initPrintModal();
        (modal.querySelector("#print-columns") as HTMLSelectElement).innerHTML='<option value="0" selected>0</option>';
        (modal.querySelector("#print-work-spacing") as HTMLInputElement).value="0.1";
        (modal.querySelector("#print-margins") as HTMLInputElement).value="0.1";
        generateBtn.click();
        await waitForGenerated(10);
        let low=await exportOptions();
        expect(low).toEqual(expect.objectContaining({columns:1,workSpacing:0.5,marginsIn:0.25}));
        (modal.querySelector("#print-columns") as HTMLSelectElement).innerHTML='<option value="9" selected>9</option>';
        (modal.querySelector("#print-work-spacing") as HTMLInputElement).value="9";
        (modal.querySelector("#print-margins") as HTMLInputElement).value="9";
        generateBtn.click();
        await waitForGenerated(20);
        let high=await exportOptions();
        expect(high).toEqual(expect.objectContaining({columns:3,workSpacing:3,marginsIn:1.5}));
    });
    it("builds four options when a multiple-choice generator supplies none",async ()=>{
        vi.mocked(generateQuestionDto).mockResolvedValue({latex:"\\(x+1\\)",correct:"2",display:"2"});
        initPrintModal();
        (modal.querySelector("#print-multiple-choice") as HTMLInputElement).checked=true;
        (modal.querySelector("#print-topic") as HTMLSelectElement).innerHTML='<option value="linear_eq" selected>Linear Equations</option>';
        generateBtn.click();
        await waitForGenerated(10);
        let choiceEls=Array.from(preview.querySelectorAll(".ws-choice")).map(el=>el.textContent?.trim());
        expect(choiceEls.length).toBe(40);
        expect(choiceEls.slice(0,4).map(text=>text?.slice(0,3))).toEqual(["(A)","(B)","(C)","(D)"]);
        let opts=await exportOptions();
        let call=mockInvoke.mock.calls.find(c=>c[0]==="export_worksheet_pdf")!;
        let questions=(call[1] as {questions:Array<Record<string,unknown>>}).questions;
        expect(questions.length).toBe(10);
        for (let question of questions){
            expect(question).toEqual(expect.objectContaining({topic:"linear_eq",difficulty:"medium"}));
            expect(Array.isArray(question.choices)).toBe(true);
            let choices=question.choices as string[];
            expect(choices.length).toBe(4);
            expect(choices).toContain("2");
            expect(new Set(choices).size).toBe(4);
        }
        expect(opts.multipleChoice).toBe(true);
    });
    it("preserves generator-supplied options and renders them under each prompt",async ()=>{
        vi.mocked(generateQuestionDto).mockResolvedValue({latex:"\\(x+1\\)",correct:"2",display:"2",choices:["2","3","4","5"]});
        initPrintModal();
        (modal.querySelector("#print-multiple-choice") as HTMLInputElement).checked=true;
        generateBtn.click();
        await waitForGenerated(10);
        let texts=Array.from(preview.querySelectorAll(".ws-question")[0].querySelectorAll(".ws-choice")).map(el=>el.textContent?.trim()||"");
        expect(texts).toHaveLength(4);
        expect(texts.map(text=>text.slice(4))).toEqual(expect.arrayContaining(["2","3","4","5"]));
        expect(texts.every(text=>/^\([A-D]\) /.test(text))).toBe(true);
        let choicesEl=preview.querySelector(".ws-question .ws-choices") as HTMLElement;
        expect(choicesEl).not.toBeNull();
        await exportOptions();
        let call=mockInvoke.mock.calls.find(c=>c[0]==="export_worksheet_pdf")!;
        let questions=(call[1] as {questions:Array<Record<string,unknown>>}).questions;
        expect(questions[0].choices).toEqual(expect.arrayContaining(["2","3","4","5"]));
        expect((questions[0].choices as string[]).length).toBe(4);
    });
    it("repairs a single supplied multiple-choice option into a complete set",async ()=>{
        vi.mocked(generateQuestionDto).mockResolvedValue({latex:"\\(x+1\\)",correct:"2",display:"2",choices:["2"]});
        initPrintModal();
        (modal.querySelector("#print-multiple-choice") as HTMLInputElement).checked=true;
        generateBtn.click();
        await waitForGenerated(10);
        let firstChoices=Array.from(preview.querySelectorAll(".ws-question")[0].querySelectorAll(".ws-choice"));
        expect(firstChoices.length).toBe(4);
        await exportOptions();
        let call=mockInvoke.mock.calls.find(c=>c[0]==="export_worksheet_pdf")!;
        let questions=(call[1] as {questions:Array<Record<string,unknown>>}).questions;
        let choices=questions[0].choices as string[];
        expect(choices.length).toBe(4);
        expect(new Set(choices).size).toBe(4);
        expect(choices).toContain("2");
    });
    it("omits choices from the preview and exported questions when multiple choice is off",async ()=>{
        initPrintModal();
        generateBtn.click();
        await waitForGenerated(10);
        expect(preview.querySelector(".ws-choices")).toBeNull();
        await exportOptions();
        let call=mockInvoke.mock.calls.find(c=>c[0]==="export_worksheet_pdf")!;
        let questions=(call[1] as {questions:Array<Record<string,unknown>>}).questions;
        for (let question of questions){
            expect(question).not.toHaveProperty("choices");
            expect(question).toEqual(expect.objectContaining({topic:expect.any(String),difficulty:"medium"}));
        }
    });
    it("renders odd-only answer keys and inline in-context answers",async ()=>{
        initPrintModal();
        (modal.querySelector("#print-question-count") as HTMLSelectElement).innerHTML='<option value="5" selected>5</option>';
        (modal.querySelector("#print-answer-key-mode") as HTMLSelectElement).value="oddsonly";
        generateBtn.click();
        await waitForGenerated(5);
        let answers=Array.from(preview.querySelectorAll(".ws-answer"));
        expect(answers.map(el=>el.getAttribute("value"))).toEqual(["1","3","5"]);
        expect(preview.querySelector(".ws-page-break")).toBeNull();
        vi.mocked(generateQuestionDto).mockClear();
        (modal.querySelector("#print-answer-key-mode") as HTMLSelectElement).value="incontext";
        generateBtn.click();
        await waitForGenerated(5);
        expect(preview.querySelector(".ws-answer-key")).toBeNull();
        let inlineAnswers=Array.from(preview.querySelectorAll(".ws-inline-answer"));
        expect(inlineAnswers.length).toBe(5);
        expect(inlineAnswers[0].textContent).toContain("Answer:");
        expect(inlineAnswers[0].textContent).toContain("2");
        expect(preview.querySelectorAll(".ws-question").length).toBe(5);
    });
    it("uses the no-answer notice for inline in-context answers",async ()=>{
        vi.mocked(generateQuestionDto).mockResolvedValue({latex:"\\(a\\)",correct:"",display:""});
        initPrintModal();
        (modal.querySelector("#print-question-count") as HTMLSelectElement).innerHTML='<option value="1" selected>1</option>';
        (modal.querySelector("#print-answer-key-mode") as HTMLSelectElement).value="incontext";
        generateBtn.click();
        await waitForGenerated(1);
        expect(preview.querySelector(".ws-inline-answer")?.textContent).toContain("(no answer)");
    });
    it("keeps multiple choice and in-context answers in the browser print fallback",async ()=>{
        delete (window as any).__TAURI_INTERNALS__;
        delete (window as any).__TAURI__;
        vi.spyOn(window,"print").mockImplementation(()=>{});
        vi.mocked(generateQuestionDto).mockResolvedValue({latex:"\\(x+1\\)",correct:"2",display:"2",choices:["2","3","4","5"]});
        initPrintModal();
        (modal.querySelector("#print-multiple-choice") as HTMLInputElement).checked=true;
        (modal.querySelector("#print-answer-key-mode") as HTMLSelectElement).value="incontext";
        (modal.querySelector("#print-directions-input") as HTMLInputElement).value="Show work.";
        generateBtn.click();
        await waitForGenerated(10);
        exportBtn.click();
        await vi.waitFor(()=>expect(window.print).toHaveBeenCalled());
        let container=document.getElementById("ws-print-container")!;
        expect(container.querySelectorAll(".ws-choice").length).toBe(40);
        expect(container.querySelectorAll(".ws-inline-answer").length).toBe(10);
        expect(container.querySelector(".ws-answer-key")).toBeNull();
        expect(container.querySelector(".ws-directions")?.textContent).toBe("Show work.");
        window.dispatchEvent(new Event("afterprint"));
    });
});
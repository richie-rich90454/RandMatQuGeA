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
import{initPrintModal,renderKatexInElement,parseCustomDistractors,shuffleDeterministic,customQuestions}from"../../main/PrintWorksheet.js";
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
function fullPresentationHtml():string{
    return `
        <div id="presentation-modal" class="modal hidden">
            <button id="presentation-close"></button>
            <div id="presentation-view"></div>
            <div id="presentation-answer" class="hidden"></div>
            <span id="presentation-counter">0 / 0</span>
            <button id="presentation-prev"></button>
            <button id="presentation-next"></button>
            <button id="presentation-reveal"></button>
            <button id="presentation-zoom-in"></button>
            <button id="presentation-zoom-out"></button>
        </div>`;
}
function fullModalHtml(presentationHtml?:string):string{
    let presentation=presentationHtml===undefined ? fullPresentationHtml() : presentationHtml;
    return `
        <div id="print-modal" class="modal hidden">
            <button id="print-close"></button>
            <button id="print-generate"></button>
            <button id="print-export-pdf"></button>
            <button id="print-present-btn"></button>
            <button id="print-export-images-btn"></button>
            <select id="print-question-count"><option value="10" selected>10</option><option value="1">1</option><option value="2">2</option><option value="3">3</option></select>
            <select id="print-topic"><option value="all">All</option></select>
            <select id="print-scope"><option value="all" selected>All</option></select>
            <select id="print-difficulty"><option value="medium" selected>Medium</option></select>
            <select id="print-answer-key-mode"><option value="append" selected>Append</option><option value="none">None</option><option value="incontext">In context</option><option value="only">Only</option><option value="separate">Separate</option><option value="oddsonly">Odd only</option></select>
            <input type="checkbox" id="print-page-numbers">
            <input type="checkbox" id="print-show-metadata" checked>
            <input type="text" id="print-title-input" value="Math Worksheet">
            <input type="text" id="print-name-input">
            <input type="date" id="print-date-input">
            <input type="text" id="print-period-input">
            <input type="text" id="print-seed-input">
            <button id="print-copy-seed" class="hidden"></button>
            <input type="text" id="print-directions-input">
            <input type="text" id="print-form-label">
            <select id="print-paper-size"><option value="letter" selected>Letter</option><option value="a4">A4</option></select>
            <select id="print-orientation"><option value="portrait" selected>Portrait</option><option value="landscape">Landscape</option></select>
            <select id="print-columns"><option value="1">1</option><option value="2" selected>2</option><option value="3">3</option></select>
            <input type="number" id="print-work-spacing" value="1">
            <input type="number" id="print-margins" value="0.75">
            <input type="checkbox" id="print-multiple-choice">
            <input type="checkbox" id="print-show-numbers" checked>
            <input type="checkbox" id="print-include-solutions">
            <select id="print-version-mode"><option value="single" selected>Single</option><option value="scramble">Scramble</option><option value="new">New</option></select>
            <select id="print-graph-paper"><option value="none" selected>None</option><option value="quarter">Quarter</option><option value="half">Half</option><option value="one">One</option></select>
            <input type="text" id="print-custom-prompt">
            <input type="text" id="print-custom-answer">
            <input type="text" id="print-custom-distractors">
            <button id="print-custom-add"></button>
            <div id="print-custom-list"></div>
            <div id="print-preview"></div>
        </div>${presentation}`;
}
function setupFullModal(presentationHtml?:string):void{
    document.body.innerHTML=fullModalHtml(presentationHtml);
    initPrintModal();
}
async function clickGenerateAndWait(calls:number,totalCalls?:number):Promise<void>{
    document.getElementById("print-generate")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
    await vi.waitFor(()=>expect(gen.generateQuestionDto).toHaveBeenCalledTimes(totalCalls ?? calls));
    await vi.waitFor(()=>expect(document.getElementById("print-preview")!.innerHTML).toContain("ws-document"));
}
function addCustomViaUi(prompt:string,answer:string,distractors:string):void{
    let promptEl=document.getElementById("print-custom-prompt") as HTMLInputElement|null;
    let answerEl=document.getElementById("print-custom-answer") as HTMLInputElement|null;
    let distractorsEl=document.getElementById("print-custom-distractors") as HTMLInputElement|null;
    if(promptEl) promptEl.value=prompt;
    if(answerEl) answerEl.value=answer;
    if(distractorsEl) distractorsEl.value=distractors;
    document.getElementById("print-custom-add")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
}
describe("custom question parsing and deterministic shuffling",()=>{
    it("parses comma separated distractors dropping blanks and duplicates",()=>{
        expect(parseCustomDistractors(" 3, 4, , 3, 5 , 4 ")).toEqual(["3","4","5"]);
        expect(parseCustomDistractors("")).toEqual([]);
    });
    it("shuffles deterministically from a seed, an rng or a single item",()=>{
        let input=[1,2,3,4,5];
        let first=shuffleDeterministic(input,42);
        let second=shuffleDeterministic(input,42);
        expect(first).toEqual(second);
        expect(first).not.toBe(input);
        expect(input).toEqual([1,2,3,4,5]);
        expect(first).not.toEqual(input);
        expect(shuffleDeterministic(["a","b"],()=>0.999999)).toEqual(["b","a"]);
        expect(shuffleDeterministic(["a","b"],()=>0.25)).toHaveLength(2);
        expect(shuffleDeterministic([1],()=>0.5)).toEqual([1]);
    });
});
describe("worksheet options and preview additions",()=>{
    it("renders worked solutions with supplied, empty and missing steps and passes solutions to PDF",async()=>{
        setupFullModal();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="3" selected>3</option>';
        (document.getElementById("print-include-solutions") as HTMLInputElement).checked=true;
        gen.generateQuestionDto
            .mockResolvedValueOnce({latex:"\\(q1\\)",correct:"2",display:"2",solution:["Step A","Step B"]})
            .mockResolvedValueOnce({latex:"\\(q2\\)",correct:"",display:"3",solution:[]})
            .mockResolvedValueOnce({latex:"\\(q3\\)",correct:"",display:""});
        await clickGenerateAndWait(3);
        let preview=document.getElementById("print-preview")!;
        expect(preview.innerHTML).toContain("Worked Solutions");
        let worked=Array.from(preview.querySelectorAll(".ws-worked-item"));
        expect(worked.length).toBe(3);
        expect(Array.from(worked[0].querySelectorAll(".ws-worked-steps li")).map(li=>li.textContent)).toEqual(["Step A","Step B"]);
        expect(Array.from(worked[1].querySelectorAll(".ws-worked-steps li")).map(li=>li.textContent)).toEqual(["See the answer key."]);
        expect(Array.from(worked[2].querySelectorAll(".ws-worked-steps li")).map(li=>li.textContent)).toEqual(["See the answer key."]);
        document.getElementById("print-export-pdf")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(backend.exportWorksheetPdf).toHaveBeenCalled());
        let call=vi.mocked(backend.exportWorksheetPdf).mock.calls[0];
        let opts=call[1] as Record<string,unknown>;
        let questions=call[0] as Array<Record<string,unknown>>;
        expect(opts.includeSolutions).toBe(true);
        expect(opts.graphPaper).toBe("none");
        expect(questions[0].solution).toEqual(["Step A","Step B"]);
        expect(questions[1].solution).toEqual(["The answer is 3"]);
        expect(questions[2].solution).toEqual(["The answer is "]);
    });
    it("renders each graph paper size and falls back for invalid or empty form and paper selects",async()=>{
        setupFullModal();
        gen.generateQuestionDto.mockResolvedValue({latex:"\\(q\\)",correct:"2",display:"2"});
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="1" selected>1</option>';
        let expected:Array<[string,string]>=[["quarter","0.25in"],["half","0.5in"],["one","1in"]];
        let calls=0;
        for(let [mode,size] of expected){
            (document.getElementById("print-graph-paper") as HTMLSelectElement).value=mode;
            calls++;
            await clickGenerateAndWait(1,calls);
            let paper=document.querySelector("#print-preview .ws-graph-paper") as HTMLElement;
            expect(paper).not.toBeNull();
            expect(paper.className).toContain(`ws-graph-${mode}`);
            expect(paper.getAttribute("style")).toContain(`background-size:${size} ${size}`);
        }
        document.getElementById("print-export-pdf")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(backend.exportWorksheetPdf).toHaveBeenCalledTimes(1));
        expect((vi.mocked(backend.exportWorksheetPdf).mock.calls[0][1] as Record<string,unknown>).graphPaper).toBe("one");
        (document.getElementById("print-version-mode") as HTMLSelectElement).innerHTML='<option value="weird" selected>Weird</option>';
        (document.getElementById("print-graph-paper") as HTMLSelectElement).innerHTML='<option value="weird" selected>Weird</option>';
        calls++;
        await clickGenerateAndWait(1,calls);
        expect(document.querySelectorAll("#print-preview .ws-document").length).toBe(1);
        expect(document.querySelector("#print-preview .ws-graph-paper")).toBeNull();
        (document.getElementById("print-version-mode") as HTMLSelectElement).innerHTML='<option value="" selected></option>';
        (document.getElementById("print-graph-paper") as HTMLSelectElement).innerHTML='<option value="" selected></option>';
        calls++;
        await clickGenerateAndWait(1,calls);
        expect(document.querySelectorAll("#print-preview .ws-document").length).toBe(1);
    });
});
describe("custom worksheet questions",()=>{
    it("requires both prompt and answer and warns when custom fields are missing",()=>{
        setupFullModal();
        vi.mocked(showNotification).mockClear();
        addCustomViaUi("","","");
        expect(showNotification).toHaveBeenCalledWith(expect.stringContaining("prompt and an answer"),"warning");
        addCustomViaUi("Question","","");
        expect(showNotification).toHaveBeenCalledTimes(2);
        addCustomViaUi("","Answer","");
        expect(showNotification).toHaveBeenCalledTimes(3);
        expect(customQuestions.length).toBe(0);
        document.getElementById("print-custom-prompt")!.remove();
        document.getElementById("print-custom-answer")!.remove();
        initPrintModal();
        document.getElementById("print-custom-add")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(showNotification).toHaveBeenCalledTimes(4);
        setupFullModal();
        document.getElementById("print-custom-answer")!.remove();
        initPrintModal();
        (document.getElementById("print-custom-prompt") as HTMLInputElement).value="Question";
        document.getElementById("print-custom-add")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(showNotification).toHaveBeenCalledTimes(5);
        expect(customQuestions.length).toBe(0);
    });
    it("adds, lists and removes custom questions with parsed distractors",()=>{
        setupFullModal();
        addCustomViaUi("What is 2+2?","4"," 5, 6, 5, 4, ");
        expect(customQuestions.length).toBe(1);
        expect(customQuestions[0]).toEqual({prompt:"What is 2+2?",answer:"4",distractors:["5","6"]});
        let list=document.getElementById("print-custom-list")!;
        expect(list.textContent).toContain("What is 2+2?");
        expect(list.querySelectorAll("button.ws-custom-remove").length).toBe(1);
        expect((document.getElementById("print-custom-prompt") as HTMLInputElement).value).toBe("");
        expect((document.getElementById("print-custom-answer") as HTMLInputElement).value).toBe("");
        expect((document.getElementById("print-custom-distractors") as HTMLInputElement).value).toBe("");
        (list.querySelector("button.ws-custom-remove") as HTMLButtonElement).click();
        expect(customQuestions.length).toBe(0);
        expect(list.children.length).toBe(0);
        setupFullModal();
        document.getElementById("print-custom-distractors")!.remove();
        initPrintModal();
        addCustomViaUi("Q2","7","");
        expect(customQuestions[0].distractors).toEqual([]);
    });
    it("includes custom questions in preview, choices, worked solutions and PDF payloads",async()=>{
        setupFullModal();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="1" selected>1</option>';
        (document.getElementById("print-multiple-choice") as HTMLInputElement).checked=true;
        (document.getElementById("print-include-solutions") as HTMLInputElement).checked=true;
        addCustomViaUi("What is 2+2?","4","5, 6");
        addCustomViaUi("Say hello","hello","");
        addCustomViaUi("Numeric answer","7","");
        gen.generateQuestionDto.mockResolvedValue({latex:"\\(g\\)",correct:"3",display:"3"});
        await clickGenerateAndWait(1);
        let preview=document.getElementById("print-preview")!;
        let items=Array.from(preview.querySelectorAll(".ws-question"));
        expect(items.length).toBe(4);
        expect(items[1].querySelector(".ws-question-text")?.textContent).toContain("What is 2+2?");
        let customChoices=Array.from(items[1].querySelectorAll(".ws-choice")).map(el=>el.textContent);
        expect(customChoices.join(" ")).toContain("(A)");
        expect(customChoices.some(text=>text?.includes("4"))).toBe(true);
        expect(customChoices.some(text=>text?.includes("5"))).toBe(true);
        expect(customChoices.some(text=>text?.includes("6"))).toBe(true);
        expect(items[2].querySelectorAll(".ws-choice").length).toBe(4);
        expect(items[3].querySelectorAll(".ws-choice").length).toBe(4);
        let worked=Array.from(preview.querySelectorAll(".ws-worked-item"));
        expect(worked.length).toBe(4);
        expect(worked[1].querySelector(".ws-worked-steps li")?.textContent).toBe("4");
        expect(worked[2].querySelector(".ws-worked-steps li")?.textContent).toBe("hello");
        document.getElementById("print-export-pdf")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(backend.exportWorksheetPdf).toHaveBeenCalled());
        let call=vi.mocked(backend.exportWorksheetPdf).mock.calls[0];
        let questions=call[0] as Array<Record<string,unknown>>;
        expect(questions.length).toBe(4);
        let custom=questions[1];
        expect(custom).toEqual(expect.objectContaining({
            latex:"What is 2+2?",
            correct:"4",
            topic:"custom",
            difficulty:"medium",
            solution:["4"]
        }));
        expect(custom.choices).toEqual(expect.arrayContaining(["4","5","6"]));
        expect(Array.from(new Set(custom.choices as string[])).length).toBe((custom.choices as string[]).length);
        expect(questions[2].choices).toEqual(expect.arrayContaining(["hello","None of the above"]));
        document.getElementById("print-present-btn")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(document.getElementById("presentation-modal")!.classList.contains("show")).toBe(true));
        expect(document.getElementById("presentation-counter")!.textContent).toBe("1 / 4");
        document.getElementById("presentation-next")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(document.getElementById("presentation-view")!.textContent).toContain("What is 2+2?");
        document.getElementById("presentation-reveal")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(document.getElementById("presentation-answer")!.textContent).toContain("4");
    });
    it("generates a custom-only worksheet when the topic scope is empty and ignores regenerate on custom items",async()=>{
        setupFullModal();
        addCustomViaUi("Only custom","42","");
        topicsMock.scopeIds.mockReturnValue([]);
        document.getElementById("print-generate")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(document.getElementById("print-preview")!.innerHTML).toContain("Only custom"));
        expect(gen.generateQuestionDto).not.toHaveBeenCalled();
        let button=document.querySelector("#print-preview .ws-regenerate-btn[data-index=\"0\"]") as HTMLButtonElement;
        expect(button).not.toBeNull();
        button.click();
        await new Promise<void>(resolve=>setTimeout(resolve,0));
        expect(gen.generateQuestionDto).not.toHaveBeenCalled();
        expect(document.getElementById("print-preview")!.innerHTML).toContain("Only custom");
    });
});
describe("two-form worksheets",()=>{
    it("scrambles a stable Form B, labels custom and default forms, and prints both",async()=>{
        setupFullModal();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="2" selected>2</option>';
        (document.getElementById("print-version-mode") as HTMLSelectElement).value="scramble";
        (document.getElementById("print-form-label") as HTMLInputElement).value="Quiz";
        addCustomViaUi("Custom?","C","");
        let counter=0;
        gen.generateQuestionDto.mockImplementation(async()=>{
            counter++;
            return {latex:`\\(q${counter}\\)`,correct:String(counter),display:String(counter)};
        });
        await clickGenerateAndWait(2);
        let documents=Array.from(document.querySelectorAll("#print-preview .ws-document"));
        expect(documents.length).toBe(2);
        expect(Array.from(document.querySelectorAll("#print-preview .ws-form-label")).map(el=>el.textContent)).toEqual(["Quiz - Form A","Quiz - Form B"]);
        expect(Array.from(document.querySelectorAll("#print-preview .ws-form-heading")).map(el=>el.textContent)).toEqual(["Quiz - Form A","Quiz - Form B"]);
        expect(document.querySelectorAll("#print-preview .ws-page-break").length).toBeGreaterThan(0);
        let formA=Array.from(documents[0].querySelectorAll(".ws-question-text")).map(el=>el.textContent);
        let formB=Array.from(documents[1].querySelectorAll(".ws-question-text")).map(el=>el.textContent);
        expect(formA.length).toBe(3);
        expect(formB.length).toBe(3);
        expect(formA.slice().sort()).toEqual(formB.slice().sort());
        expect(formA).not.toEqual(formB);
        expect(formB).toContain("Custom?");
        delete (window as any).__TAURI_INTERNALS__;
        let printSpy=vi.spyOn(window,"print").mockImplementation(()=>{});
        document.getElementById("print-export-pdf")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(printSpy).toHaveBeenCalled());
        let container=document.getElementById("ws-print-container")!;
        expect(container.querySelectorAll(".ws-document").length).toBe(2);
        expect(container.querySelectorAll(".ws-form-heading").length).toBe(2);
        expect(container.querySelector(".ws-page-break")).not.toBeNull();
        window.dispatchEvent(new Event("afterprint"));
        setupFullModal();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="2" selected>2</option>';
        (document.getElementById("print-version-mode") as HTMLSelectElement).value="scramble";
        counter=0;
        await clickGenerateAndWait(2);
        expect(Array.from(document.querySelectorAll("#print-preview .ws-form-label")).map(el=>el.textContent)).toEqual(["Form A","Form B"]);
    });
    it("exports Form A and Form B PDFs with the derived filename and labels",async()=>{
        setupFullModal();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="2" selected>2</option>';
        (document.getElementById("print-version-mode") as HTMLSelectElement).value="scramble";
        let counter=0;
        gen.generateQuestionDto.mockImplementation(async()=>{
            counter++;
            return {latex:`\\(q${counter}\\)`,correct:String(counter),display:String(counter)};
        });
        await clickGenerateAndWait(2);
        document.getElementById("print-export-pdf")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(backend.exportWorksheetPdf).toHaveBeenCalledTimes(2));
        let calls=vi.mocked(backend.exportWorksheetPdf).mock.calls;
        expect(calls[0][2]).toBe("out.pdf");
        expect(calls[1][2]).toBe("out_Form_B.pdf");
        expect((calls[0][1] as Record<string,unknown>).formLabel).toBe("Form A");
        expect((calls[1][1] as Record<string,unknown>).formLabel).toBe("Form B");
        expect((calls[0][0] as unknown[]).length).toBe(2);
        expect((calls[1][0] as unknown[]).length).toBe(2);
        vi.mocked(backend.exportWorksheetPdf).mockClear();
        backend.saveFileDialog.mockResolvedValue("out");
        document.getElementById("print-export-pdf")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(backend.exportWorksheetPdf).toHaveBeenCalledTimes(2));
        let noExtCalls=vi.mocked(backend.exportWorksheetPdf).mock.calls;
        expect(noExtCalls[0][2]).toBe("out");
        expect(noExtCalls[1][2]).toBe("out_Form_B.pdf");
    });
    it("generates Form B from a new seed and regenerates only the selected form",async()=>{
        setupFullModal();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="1" selected>1</option>';
        (document.getElementById("print-version-mode") as HTMLSelectElement).value="new";
        let counter=0;
        gen.generateQuestionDto.mockImplementation(async()=>{
            counter++;
            return {latex:`\\(q${counter}\\)`,correct:String(counter),display:String(counter)};
        });
        await clickGenerateAndWait(2,2);
        expect(document.querySelectorAll("#print-preview .ws-document").length).toBe(2);
        expect(Array.from(document.querySelectorAll("#print-preview .ws-form-label")).map(el=>el.textContent)).toEqual(["Form A","Form B"]);
        expect(Array.from(document.querySelectorAll("#print-preview .ws-question-text")).map(el=>el.textContent)).toEqual(["\\(q1\\)","\\(q2\\)"]);
        let button=document.querySelector("#print-preview .ws-regenerate-btn[data-form=\"1\"]") as HTMLButtonElement;
        expect(button).not.toBeNull();
        gen.generateQuestionDto.mockResolvedValueOnce({latex:"\\(newB\\)",correct:"9",display:"9"});
        button.click();
        await vi.waitFor(()=>expect(gen.generateQuestionDto).toHaveBeenCalledTimes(3));
        await vi.waitFor(()=>expect(document.getElementById("print-preview")!.innerHTML).toContain("newB"));
        let lastCall=gen.generateQuestionDto.mock.calls[2];
        expect(lastCall[0]).toBe("add");
        expect(lastCall[1]).toBe("medium");
        expect(typeof lastCall[2]).toBe("function");
        let texts=Array.from(document.querySelectorAll("#print-preview .ws-question-text")).map(el=>el.textContent);
        expect(texts[0]).toBe("\\(q1\\)");
        expect(texts[1]).toContain("newB");
    });
});
describe("per-question regeneration",()=>{
    it("regenerates one question with the same topic and difficulty and exports the update",async()=>{
        setupFullModal();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="2" selected>2</option>';
        let counter=0;
        gen.generateQuestionDto.mockImplementation(async()=>{
            counter++;
            return {latex:`\\(q${counter}\\)`,correct:String(counter),display:String(counter)};
        });
        await clickGenerateAndWait(2,2);
        let preview=document.getElementById("print-preview")!;
        preview.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        let badForm=document.createElement("button");
        badForm.className="ws-regenerate-btn";
        badForm.dataset.form="9";
        badForm.dataset.index="0";
        preview.appendChild(badForm);
        badForm.click();
        let badIndex=document.createElement("button");
        badIndex.className="ws-regenerate-btn";
        badIndex.dataset.form="0";
        badIndex.dataset.index="99";
        preview.appendChild(badIndex);
        badIndex.click();
        await new Promise<void>(resolve=>setTimeout(resolve,0));
        expect(gen.generateQuestionDto).toHaveBeenCalledTimes(2);
        let button=preview.querySelector(".ws-regenerate-btn[data-form=\"0\"][data-index=\"0\"]") as HTMLButtonElement;
        expect(button).not.toBeNull();
        gen.generateQuestionDto.mockResolvedValueOnce({latex:"\\(q1-new\\)",correct:"8",display:"8"});
        button.click();
        await vi.waitFor(()=>expect(gen.generateQuestionDto).toHaveBeenCalledTimes(3));
        await vi.waitFor(()=>expect(preview.innerHTML).toContain("q1-new"));
        let call=gen.generateQuestionDto.mock.calls[2];
        expect(call[0]).toBe("add");
        expect(call[1]).toBe("medium");
        expect(typeof call[2]).toBe("function");
        expect(preview.querySelectorAll(".ws-regenerate-btn[data-form=\"0\"]").length).toBeGreaterThanOrEqual(2);
        document.getElementById("print-export-pdf")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(backend.exportWorksheetPdf).toHaveBeenCalled());
        let questions=vi.mocked(backend.exportWorksheetPdf).mock.calls[0][0] as Array<Record<string,unknown>>;
        expect(questions[0].latex).toBe("\\(q1-new\\)");
        expect(questions[1].latex).toBe("\\(q2\\)");
    });
    it("logs a regeneration failure without replacing the question",async()=>{
        setupFullModal();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="1" selected>1</option>';
        gen.generateQuestionDto.mockResolvedValue({latex:"\\(q1\\)",correct:"2",display:"2"});
        await clickGenerateAndWait(1);
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        gen.generateQuestionDto.mockRejectedValueOnce(new Error("bad"));
        let button=document.querySelector("#print-preview .ws-regenerate-btn") as HTMLButtonElement;
        button.click();
        await vi.waitFor(()=>expect(error).toHaveBeenCalledWith("Question regeneration failed:",expect.any(Error)));
        expect(document.getElementById("print-preview")!.innerHTML).toContain("q1");
        error.mockRestore();
    });
});
describe("presentation mode",()=>{
    it("steps through questions, toggles answers, zooms, respects bounds and closes",async()=>{
        setupFullModal();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="2" selected>2</option>';
        gen.generateQuestionDto
            .mockResolvedValueOnce({latex:"\\(x^2\\)",correct:"2",display:"2",choices:["2","3"]})
            .mockResolvedValueOnce({latex:"\\(y+1\\)",correct:"",display:""});
        await clickGenerateAndWait(2,2);
        let modal=document.getElementById("presentation-modal")!;
        document.getElementById("print-present-btn")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(modal.classList.contains("show")).toBe(true));
        expect(modal.classList.contains("hidden")).toBe(false);
        let view=document.getElementById("presentation-view")!;
        let answer=document.getElementById("presentation-answer")!;
        let counter=document.getElementById("presentation-counter")!;
        let prev=document.getElementById("presentation-prev") as HTMLButtonElement;
        let next=document.getElementById("presentation-next") as HTMLButtonElement;
        expect(view.innerHTML).toContain("x^2");
        expect(counter.textContent).toBe("1 / 2");
        expect(prev.disabled).toBe(true);
        expect(next.disabled).toBe(false);
        expect(answer.classList.contains("hidden")).toBe(true);
        document.getElementById("presentation-reveal")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(answer.classList.contains("hidden")).toBe(false);
        expect(answer.textContent).toContain("2");
        document.getElementById("presentation-reveal")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(answer.classList.contains("hidden")).toBe(true);
        next.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(counter.textContent).toBe("2 / 2");
        expect(view.innerHTML).toContain("y+1");
        expect(prev.disabled).toBe(false);
        expect(next.disabled).toBe(true);
        expect(answer.classList.contains("hidden")).toBe(true);
        document.getElementById("presentation-reveal")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(answer.textContent).toContain("(no answer)");
        prev.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(counter.textContent).toBe("1 / 2");
        prev.disabled=false;
        prev.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(counter.textContent).toBe("1 / 2");
        next.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        next.disabled=false;
        next.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(counter.textContent).toBe("2 / 2");
        document.getElementById("presentation-zoom-in")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(view.classList.contains("zoomed-in")).toBe(true);
        document.getElementById("presentation-zoom-out")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(view.classList.contains("zoomed-in")).toBe(false);
        expect(view.classList.contains("zoomed-out")).toBe(true);
        document.getElementById("presentation-zoom-out")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(view.classList.contains("zoomed-out")).toBe(false);
        document.getElementById("presentation-zoom-in")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        document.getElementById("presentation-zoom-in")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(view.classList.contains("zoomed-in")).toBe(false);
        document.getElementById("presentation-close")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(modal.classList.contains("hidden")).toBe(true);
        expect(modal.classList.contains("show")).toBe(false);
    });
    it("generates first when presenting without a worksheet",async()=>{
        setupFullModal();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="1" selected>1</option>';
        gen.generateQuestionDto.mockResolvedValue({latex:"\\(z\\)",correct:"5",display:"5"});
        document.getElementById("print-present-btn")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(document.getElementById("presentation-modal")!.classList.contains("show")).toBe(true));
        expect(gen.generateQuestionDto).toHaveBeenCalledTimes(1);
        expect(document.getElementById("presentation-counter")!.textContent).toBe("1 / 1");
        expect(document.getElementById("print-preview")!.innerHTML).toContain("ws-document");
    });
    it("warns when presenting cannot generate questions and logs UI failures",async()=>{
        setupFullModal();
        topicsMock.scopeIds.mockReturnValue([]);
        document.getElementById("print-present-btn")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(showNotification).toHaveBeenCalledWith("Generate a worksheet first.","warning"));
        expect(document.getElementById("presentation-modal")!.classList.contains("hidden")).toBe(true);
        vi.mocked(showNotification).mockClear();
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        vi.mocked(showNotification).mockImplementationOnce(()=>{throw new Error("ui down");});
        document.getElementById("print-present-btn")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(error).toHaveBeenCalledWith("handlePresent failed:",expect.any(Error)));
        error.mockRestore();
    });
    it("handles a missing presentation modal, missing children and reveal before generation",async()=>{
        setupFullModal("");
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="1" selected>1</option>';
        gen.generateQuestionDto.mockResolvedValue({latex:"\\(a\\)",correct:"1",display:"1"});
        await clickGenerateAndWait(1);
        document.getElementById("print-present-btn")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await new Promise<void>(resolve=>setTimeout(resolve,0));
        expect(gen.generateQuestionDto).toHaveBeenCalledTimes(1);
        setupFullModal("<div id=\"presentation-modal\" class=\"modal hidden\"></div><button id=\"presentation-reveal\"></button><button id=\"presentation-zoom-in\"></button><button id=\"presentation-zoom-out\"></button><button id=\"presentation-close\"></button>");
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="1" selected>1</option>';
        gen.generateQuestionDto.mockResolvedValue({latex:"\\(b\\)",correct:"2",display:"2"});
        await clickGenerateAndWait(1,2);
        document.getElementById("print-present-btn")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(document.getElementById("presentation-modal")!.classList.contains("show")).toBe(true));
        document.getElementById("presentation-reveal")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        document.getElementById("presentation-zoom-in")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        document.getElementById("presentation-zoom-out")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        document.getElementById("presentation-close")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        expect(document.getElementById("presentation-modal")!.classList.contains("hidden")).toBe(true);
        setupFullModal("<div id=\"presentation-answer\" class=\"hidden\"></div><button id=\"presentation-reveal\"></button>");
        document.getElementById("presentation-reveal")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        setupFullModal("<button id=\"presentation-close\"></button>");
        document.getElementById("presentation-close")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
    });
});
let canvasGetContextDescriptor=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,"getContext");
let canvasToBlobDescriptor=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,"toBlob");
let createObjectUrlDescriptor=Object.getOwnPropertyDescriptor(URL,"createObjectURL");
let revokeObjectUrlDescriptor=Object.getOwnPropertyDescriptor(URL,"revokeObjectURL");
function restoreProperty(target: object,key: string,descriptor: PropertyDescriptor|undefined):void{
    if (descriptor) Object.defineProperty(target,key,descriptor);
    else delete (target as Record<string,unknown>)[key];
}
function restoreCanvasGlobals():void{
    restoreProperty(HTMLCanvasElement.prototype,"getContext",canvasGetContextDescriptor);
    restoreProperty(HTMLCanvasElement.prototype,"toBlob",canvasToBlobDescriptor);
    restoreProperty(URL,"createObjectURL",createObjectUrlDescriptor);
    restoreProperty(URL,"revokeObjectURL",revokeObjectUrlDescriptor);
}
function setCanvasContext(value: unknown):void{
    Object.defineProperty(HTMLCanvasElement.prototype,"getContext",{value,configurable:true,writable:true});
}
function setCanvasToBlob(value: unknown):void{
    Object.defineProperty(HTMLCanvasElement.prototype,"toBlob",{value,configurable:true,writable:true});
}
function setUrlMethod(name: string,value: unknown):void{
    Object.defineProperty(URL,name,{value,configurable:true,writable:true});
}
function makeCanvasContext(overrides: Record<string,unknown>={}): any{
    return {
        fillStyle:"",
        font:"",
        textBaseline:"",
        fillRect:vi.fn(),
        fillText:vi.fn(),
        measureText:vi.fn((text:string)=>({width:text.length*10})),
        ...overrides
    };
}
function mockDownloads(): string[]{
    let downloads: string[]=[];
    vi.spyOn(HTMLAnchorElement.prototype,"click").mockImplementation(function(this: HTMLAnchorElement){
        downloads.push(this.download);
    });
    return downloads;
}
describe("export questions as images",()=>{
    afterEach(()=>{
        restoreCanvasGlobals();
    });
    it("renders plain text, choices and answers onto canvases and downloads PNGs",async()=>{
        setupFullModal();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="2" selected>2</option>';
        (document.getElementById("print-multiple-choice") as HTMLInputElement).checked=true;
        (document.getElementById("print-include-solutions") as HTMLInputElement).checked=true;
        gen.generateQuestionDto
            .mockResolvedValueOnce({latex:"\\(x^2 + 1\\)",correct:"2",display:"2"})
            .mockResolvedValueOnce({latex:"Solve $y=3$",correct:"3",display:"3"});
        await clickGenerateAndWait(2,2);
        let ctx=makeCanvasContext();
        setCanvasContext(vi.fn(()=>ctx));
        setCanvasToBlob(vi.fn((callback: (blob: Blob|null)=>void)=>{
            callback(new Blob(["img"],{type:"image/png"}));
        }));
        let createUrl=vi.fn(()=>"blob:mock");
        let revokeUrl=vi.fn();
        setUrlMethod("createObjectURL",createUrl);
        setUrlMethod("revokeObjectURL",revokeUrl);
        let downloads=mockDownloads();
        document.getElementById("print-export-images-btn")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(showNotification).toHaveBeenCalledWith("Exported 2 images.","info"));
        expect(ctx.fillRect).toHaveBeenCalled();
        expect(createUrl).toHaveBeenCalledTimes(2);
        expect(revokeUrl).toHaveBeenCalledTimes(2);
        expect(downloads).toEqual(["question-1.png","question-2.png"]);
        let drawn=(ctx.fillText as any).mock.calls.map((call: unknown[])=>call[0]).join("\n");
        expect(drawn).toContain("1. x^2 + 1");
        expect(drawn).toContain("(A) 2");
        expect(drawn).toContain("Answer: 2");
        expect(drawn).not.toContain("\\(");
    });
    it("wraps long lines, handles blank paragraphs, missing measureText and absent revokeObjectURL",async()=>{
        setupFullModal();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="1" selected>1</option>';
        (document.getElementById("print-answer-key-mode") as HTMLSelectElement).value="incontext";
        gen.generateQuestionDto.mockResolvedValue({
            latex:"one two\n\nthree four five six seven eight nine ten eleven twelve thirteen fourteen fifteen",
            correct:"2",
            display:"2"
        });
        await clickGenerateAndWait(1);
        let ctx=makeCanvasContext();
        delete ctx.measureText;
        setCanvasContext(vi.fn(()=>ctx));
        setCanvasToBlob(vi.fn((callback: (blob: Blob|null)=>void)=>{
            callback(new Blob(["img"],{type:"image/png"}));
        }));
        setUrlMethod("createObjectURL",vi.fn(()=>"blob:mock"));
        setUrlMethod("revokeObjectURL",undefined);
        let downloads=mockDownloads();
        document.getElementById("print-export-images-btn")!.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(showNotification).toHaveBeenCalledWith("Exported 1 images.","info"));
        expect(downloads).toEqual(["question-1.png"]);
        let drawn=(ctx.fillText as any).mock.calls.map((call: unknown[])=>call[0]).join("\n");
        expect(drawn).toContain("one two");
        expect(drawn).toContain("Answer: 2");
    });
    it("warns for missing canvas APIs, throwing or null contexts and toBlob failures",async()=>{
        setupFullModal();
        (document.getElementById("print-question-count") as HTMLSelectElement).innerHTML='<option value="1" selected>1</option>';
        gen.generateQuestionDto.mockResolvedValue({latex:"\\(q\\)",correct:"2",display:"2"});
        await clickGenerateAndWait(1);
        let exportBtn=document.getElementById("print-export-images-btn")!;
        vi.mocked(showNotification).mockClear();
        setCanvasContext(undefined);
        setCanvasToBlob(vi.fn());
        exportBtn.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(showNotification).toHaveBeenCalledWith("Image export is not supported in this environment.","warning"));
        vi.mocked(showNotification).mockClear();
        setCanvasContext(vi.fn());
        setCanvasToBlob(undefined);
        exportBtn.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(showNotification).toHaveBeenCalledWith("Image export is not supported in this environment.","warning"));
        vi.mocked(showNotification).mockClear();
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        setCanvasContext(vi.fn(()=>{throw new Error("ctx fail");}));
        setCanvasToBlob(vi.fn());
        exportBtn.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(error).toHaveBeenCalledWith("Canvas context failed:",expect.any(Error)));
        expect(showNotification).toHaveBeenCalledWith("Image export is not supported in this environment.","warning");
        vi.mocked(showNotification).mockClear();
        setCanvasContext(vi.fn(()=>null));
        setCanvasToBlob(vi.fn());
        exportBtn.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(showNotification).toHaveBeenCalledWith("Image export is not supported in this environment.","warning"));
        vi.mocked(showNotification).mockClear();
        let ctx=makeCanvasContext();
        setCanvasContext(vi.fn(()=>ctx));
        setCanvasToBlob(vi.fn((callback: (blob: Blob|null)=>void)=>callback(null)));
        exportBtn.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(showNotification).toHaveBeenCalledWith("Failed to export question image.","warning"));
        vi.mocked(showNotification).mockClear();
        setCanvasToBlob(vi.fn(()=>{throw new Error("blob fail");}));
        exportBtn.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(error).toHaveBeenCalledWith("Canvas toBlob failed:",expect.any(Error)));
        expect(showNotification).toHaveBeenCalledWith("Failed to export question image.","warning");
        error.mockRestore();
    });
    it("warns without a worksheet and logs unexpected image export errors",async()=>{
        setupFullModal();
        let exportBtn=document.getElementById("print-export-images-btn")!;
        vi.mocked(showNotification).mockClear();
        exportBtn.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(showNotification).toHaveBeenCalledWith("Generate a worksheet first.","warning"));
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        vi.mocked(showNotification).mockImplementationOnce(()=>{throw new Error("ui down");});
        exportBtn.dispatchEvent(new MouseEvent("click",{bubbles:true}));
        await vi.waitFor(()=>expect(error).toHaveBeenCalledWith("exportQuestionsAsImages failed:",expect.any(Error)));
        error.mockRestore();
    });
});

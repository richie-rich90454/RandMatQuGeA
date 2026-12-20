import{scopeIds,topicName,allTopics}from"./Topics";
import{settings}from"./Settings";
import{buildChoiceSet}from"./Mcq";
import{generateQuestionDto}from"./QuestionGenerator";
import{generateWorksheetSeed,exportWorksheetPdf,saveFileDialog}from"./services/Backend";
import{seededRng}from"./core/Rng";
import{showNotification}from"./Ui";
import{isTauri}from"../utils/envUtils";
import type{RngFn,QuestionDto}from"../types/global";
let modal: HTMLElement | null = null;
let questionCountSelect: HTMLSelectElement | null = null;
let topicSelect: HTMLSelectElement | null = null;
let scopeSelect: HTMLSelectElement | null = null;
let difficultySelect: HTMLSelectElement | null = null;
let answerKeyModeSelect: HTMLSelectElement | null = null;
let pageNumbersCheckbox: HTMLInputElement | null = null;
let showMetadataCheckbox: HTMLInputElement | null = null;
let titleInput: HTMLInputElement | null = null;
let nameInput: HTMLInputElement | null = null;
let dateInput: HTMLInputElement | null = null;
let periodInput: HTMLInputElement | null = null;
let seedInput: HTMLInputElement | null = null;
let copySeedBtn: HTMLButtonElement | null = null;
let directionsInput: HTMLInputElement | null = null;
let formLabelInput: HTMLInputElement | null = null;
let paperSizeSelect: HTMLSelectElement | null = null;
let orientationSelect: HTMLSelectElement | null = null;
let columnsSelect: HTMLSelectElement | null = null;
let workSpacingInput: HTMLInputElement | null = null;
let marginsInput: HTMLInputElement | null = null;
let multipleChoiceCheckbox: HTMLInputElement | null = null;
let showNumbersCheckbox: HTMLInputElement | null = null;
let previewPane: HTMLElement | null = null;
let exportBtn: HTMLButtonElement | null = null;
let closeBtn: HTMLButtonElement | null = null;
let lastWorksheetOpts: WorksheetOptions | null = null;
let lastWorksheetDtos: WorksheetQuestionDto[] = [];
let weakTopicIds: string[] | null = null;
let weakTopicsPending: Promise<string[]> | null = null;
let topicDropdownRequest = 0;
let isGenerating = false;
interface WorksheetOptions{
    count: number;
    topic: string;
    scope: string;
    difficulty: string;
    answerKeyMode: "none" | "append" | "separate" | "only" | "oddsonly" | "incontext";
    pageNumbers: boolean;
    showMetadata: boolean;
    title: string;
    studentName: string;
    date: string;
    period: string;
    seed: number;
    directions: string;
    formLabel: string;
    paperSize: "letter" | "a4";
    orientation: "portrait" | "landscape";
    columns: number;
    workSpacing: number;
    marginsIn: number;
    multipleChoice: boolean;
    showQuestionNumbers: boolean;
}
interface WorksheetQuestionDto extends QuestionDto{
    topic?: string;
    difficulty?: string;
}
interface GeneratedQuestion{
    html: string;
    answerDisplay: string;
    choices: string[];
    topicId: string;
    topicName: string;
    difficulty: string;
}
function escapeHtml(text: string): string{
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
export function wrapLatexIfNeeded(text: string): string{
    if (!text) return "";
    if (/\\\((.+?)\\\)/.test(text) || /\$\$(.+?)\$\$/.test(text) || /\$([^$]+?)\$/.test(text)) return text;
    if (/\\[a-zA-Z]+|[_^]|[{}]|\\[(){}\[\]]/.test(text)){
        return `\\(${text}\\)`;
    }
    return text;
}
async function loadWeakTopicIds(): Promise<string[]>{
    if (weakTopicIds!==null) return weakTopicIds;
    if (weakTopicsPending) return await weakTopicsPending;
    weakTopicsPending=(async()=>{
        try{
            let backend=await import("./services/Backend");
            let rows=await backend.getWeakTopics(30);
            let ids=rows.map(row=>row.topic_id);
            weakTopicIds=ids;
            return ids;
        }
        catch (err){
            console.error("Failed to load weak topics:", err);
            return [];
        }
        finally{
            weakTopicsPending=null;
        }
    })();
    return await weakTopicsPending;
}
async function updateTopicDropdown(): Promise<void>{
    if (!topicSelect || !scopeSelect) return;
    let request=++topicDropdownRequest;
    let scope=scopeSelect.value;
    let allowedIds: Set<string>;
    if (scope==="weak"){
        let weakIds=await loadWeakTopicIds();
        if (request!==topicDropdownRequest) return;
        allowedIds=new Set<string>(weakIds);
    }
    else if (scope==="starred"){
        let favorites=new Set<string>(settings.favorites);
        allowedIds=new Set<string>(allTopics().filter(t=>favorites.has(t.id)).map(t=>t.id));
    }
    else{
        allowedIds=new Set<string>(scopeIds(scope,"all"));
    }
    let filteredTopics=allTopics().filter(t=>allowedIds.has(t.id));
    topicSelect.innerHTML = "<option value=\"all\">All topics (from selected scope)</option>";
    for (let t of filteredTopics){
        let opt = document.createElement("option");
        opt.value = t.id;
        opt.textContent = t.name;
        topicSelect.appendChild(opt);
    }
}
function refreshTopicDropdown(): void{
    updateTopicDropdown().catch((err: unknown)=>console.error("Failed to update topic dropdown:", err));
}
function parseClampedNumber(raw: string | undefined, fallback: number, min: number, max: number): number{
    let value=parseFloat(raw ?? "");
    if (!Number.isFinite(value)) return fallback;
    return Math.min(max, Math.max(min, value));
}
function parseColumns(raw: string | undefined): number{
    let value=parseInt(raw ?? "", 10);
    if (Number.isNaN(value)) return 2;
    return Math.min(3, Math.max(1, value));
}
function readOptions(): WorksheetOptions{
    let count = parseInt(questionCountSelect?.value || "10", 10);
    if (isNaN(count) || count < 1) count = 10;
    if (count > 100) count = 100;
    let answerKeyMode = (answerKeyModeSelect?.value || "append") as WorksheetOptions["answerKeyMode"];
    if (!["none", "append", "separate", "only", "oddsonly", "incontext"].includes(answerKeyMode)) answerKeyMode = "append";
    let paperSize: WorksheetOptions["paperSize"] = paperSizeSelect?.value==="a4" ? "a4" : "letter";
    let orientation: WorksheetOptions["orientation"] = orientationSelect?.value==="landscape" ? "landscape" : "portrait";
    let today = new Date().toISOString().split("T")[0];
    return {
        count,
        topic: topicSelect?.value || "all",
        scope: scopeSelect?.value || "all",
        difficulty: difficultySelect?.value || "medium",
        answerKeyMode,
        pageNumbers: pageNumbersCheckbox?.checked ?? false,
        showMetadata: showMetadataCheckbox?.checked ?? true,
        title: titleInput?.value?.trim() || "Math Worksheet",
        studentName: nameInput?.value?.trim() || "",
        date: dateInput?.value || today,
        period: periodInput?.value?.trim() || "",
        seed: 0,
        directions: (directionsInput?.value?.trim() || "").slice(0, 180),
        formLabel: (formLabelInput?.value?.trim() || "").slice(0, 20),
        paperSize,
        orientation,
        columns: parseColumns(columnsSelect?.value),
        workSpacing: parseClampedNumber(workSpacingInput?.value, 1, 0.5, 3),
        marginsIn: parseClampedNumber(marginsInput?.value, 0.75, 0.25, 1.5),
        multipleChoice: multipleChoiceCheckbox?.checked ?? false,
        showQuestionNumbers: showNumbersCheckbox?.checked ?? true
    };
}
function pickDifficulty(difficulty: string, rng: RngFn): string{
    if (difficulty === "mixed"){
        let levels = ["easy", "medium", "hard"];
        return levels[Math.floor(rng() * 3)];
    }
    return difficulty;
}
function pickTopic(topicList: string[], rng: RngFn): string{
    return topicList[Math.floor(rng() * topicList.length)];
}
function buildTopicList(opts: WorksheetOptions): string[]{
    if (opts.topic!=="all"){
        return [opts.topic];
    }
    if (opts.scope==="starred"){
        return settings.favorites.slice();
    }
    if (opts.scope==="weak"){
        return weakTopicIds ? weakTopicIds.slice() : [];
    }
    return scopeIds(opts.scope,"all");
}
async function resolveSeed(): Promise<number>{
    let inputVal = seedInput?.value?.trim() || "";
    if (inputVal){
        // "12abc" parses as 12 with parseInt, which silently turns a typo into a
        // seed the learner did not ask for. Only whole digits are a seed, and 0
        // is one of them.
        if (/^\d+$/.test(inputVal)) return Number(inputVal);
        showNotification("The seed must be a whole number. A random seed was used.","warning");
    }
    if (isTauri()){
        try{
            let seed = await generateWorksheetSeed();
            if (typeof seed === "number" && seed > 0) return seed;
        }
        catch (err){
            console.error("Failed to invoke generate_worksheet_seed:", err);
        }
    }
    // Web-mode fallback: derive a seed from Date.now() XOR Math.random()
    return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
}
async function generateQuestions(opts: WorksheetOptions, rng: RngFn): Promise<GeneratedQuestion[]>{
    if (opts.scope==="weak" && opts.topic==="all" && weakTopicIds===null){
        await loadWeakTopicIds();
    }
    let topicList = buildTopicList(opts);
    if (topicList.length === 0) return [];
    let questions: GeneratedQuestion[] = [];
    let dtos: WorksheetQuestionDto[] = [];
    for (let i = 0; i < opts.count; i++){
        let selectedTopic = pickTopic(topicList, rng);
        let diff = pickDifficulty(opts.difficulty, rng);
        let selectedName = topicName(selectedTopic);
        try{
            let dto = await generateQuestionDto(selectedTopic, diff, rng);
            let choices: string[]=[];
            if (opts.multipleChoice){
                choices=dto.choices && dto.choices.length>=2 ? dto.choices.slice() : buildChoiceSet(dto.correct || dto.display || "", dto.choices, rng, 4);
            }
            let rustDto: WorksheetQuestionDto={...dto, topic: selectedTopic, difficulty: diff};
            if (opts.multipleChoice){
                rustDto.choices=choices;
            }
            else{
                delete rustDto.choices;
            }
            dtos.push(rustDto);
            questions.push({
                html: dto.latex,
                answerDisplay: wrapLatexIfNeeded(dto.correct || dto.display || ""),
                choices,
                topicId: selectedTopic,
                topicName: selectedName,
                difficulty: diff
            });
        }
        catch (err){
            console.error("Question generation failed:", err);
            dtos.push({ latex: "\\text{[Error]}", correct: "", topic: selectedTopic, difficulty: diff });
            questions.push({
                html: "\\text{[Error generating question]}",
                answerDisplay: "",
                choices: [],
                topicId: selectedTopic,
                topicName: selectedName,
                difficulty: diff
            });
        }
    }
    lastWorksheetDtos = dtos;
    return questions;
}
function scopeLabel(scope: string): string{
    return scope.split("_").map(part=>part.charAt(0).toUpperCase()+part.slice(1)).join(" ");
}
function buildHeaderHtml(opts: WorksheetOptions): string{
    let title = escapeHtml(opts.title);
    let lines: string[] = [];
    lines.push(`<h1 class="ws-title">${title}</h1>`);
    if (opts.formLabel) lines.push(`<div class="ws-form-label">${escapeHtml(opts.formLabel)}</div>`);
    if (opts.directions) lines.push(`<div class="ws-directions">${escapeHtml(opts.directions)}</div>`);
    let metaRow: string[] = [];
    if (opts.studentName) metaRow.push(`<span class="ws-field"><strong>Name:</strong> ${escapeHtml(opts.studentName)}</span>`);
    metaRow.push(`<span class="ws-field"><strong>Date:</strong> ${escapeHtml(opts.date)}</span>`);
    if (opts.period) metaRow.push(`<span class="ws-field"><strong>Period:</strong> ${escapeHtml(opts.period)}</span>`);
    lines.push(`<div class="ws-header-row">${metaRow.join("")}</div>`);
    if (opts.showMetadata){
        let scopeDisplay = opts.topic === "all" ? scopeLabel(opts.scope) : topicName(opts.topic);
        lines.push(`<div class="ws-meta"><span>Topic: ${escapeHtml(scopeDisplay)}</span><span>Difficulty: ${escapeHtml(opts.difficulty)}</span></div>`);
    }
    lines.push("<hr class=\"ws-divider\">");
    return lines.join("");
}
function optionLetter(index: number): string{
    return String.fromCharCode(65+(index%26));
}
function buildQuestionsHtml(questions: GeneratedQuestion[], opts: WorksheetOptions): string{
    let gap=18*opts.workSpacing;
    let items = questions.map((q)=>{
        let choices="";
        if (opts.multipleChoice && q.choices.length>0){
            let choiceItems=q.choices.map((choice,index)=>{
                return `<div class="ws-choice">(${optionLetter(index)}) ${escapeHtml(wrapLatexIfNeeded(choice))}</div>`;
            }).join("");
            choices=`<div class="ws-choices">${choiceItems}</div>`;
        }
        let inlineAnswer="";
        if (opts.answerKeyMode==="incontext"){
            inlineAnswer=`<div class="ws-inline-answer"><strong>Answer:</strong> ${q.answerDisplay || "\\text{(no answer)}"}</div>`;
        }
        return `<li class="ws-question" style="margin-bottom:${gap}px"><div class="ws-question-text">${q.html}</div>${choices}${inlineAnswer}<div class="ws-answer-space"></div></li>`;
    }).join("");
    let classes="ws-questions";
    let style=`column-count:${opts.columns};column-gap:24px;`;
    if (!opts.showQuestionNumbers){
        classes+=" ws-no-numbers";
        style+="list-style:none;padding-left:0;";
    }
    return `<ol class="${classes}" style="${style}">${items}</ol>`;
}
function buildAnswerKeyHtml(questions: GeneratedQuestion[], opts: WorksheetOptions): string{
    let entries=questions.map((q,index)=>({q,index})).filter(entry=>opts.answerKeyMode!=="oddsonly" || entry.index%2===0);
    let items = entries.map((entry)=>{
        return `<li class="ws-answer" value="${entry.index+1}">${entry.q.answerDisplay || "\\text{(no answer)}"}</li>`;
    }).join("");
    return `<div class="ws-answer-key"><h2 class="ws-answer-title">Answer Key</h2><ol class="ws-answer-list">${items}</ol></div>`;
}
function buildWorksheetHtml(questions: GeneratedQuestion[], opts: WorksheetOptions): string{
    let header = buildHeaderHtml(opts);
    let body = "";
    let answerKey = "";
    let showQuestions = opts.answerKeyMode !== "only";
    let showAnswers = opts.answerKeyMode !== "none" && opts.answerKeyMode !== "incontext";
    if (showQuestions){
        body = buildQuestionsHtml(questions, opts);
    }
    if (showAnswers){
        answerKey = buildAnswerKeyHtml(questions, opts);
        // Append flows after the questions just like the PDF does; only the
        // separate mode promises a fresh page. "Only" has no questions to guard.
        if (showQuestions && opts.answerKeyMode === "separate"){
            answerKey = `<div class="ws-page-break"></div>${answerKey}`;
        }
    }
    let documentStyle=`--ws-columns:${opts.columns};--ws-work-spacing:${opts.workSpacing};--ws-margins:${opts.marginsIn}in;`;
    return `<div class="ws-document ws-columns-${opts.columns}" style="${documentStyle}">${header}${body}${answerKey}</div>`;
}
function renderToHiddenDiv(html: string): HTMLElement{
    let existing = document.getElementById("ws-render-container");
    if (existing) existing.remove();
    let container = document.createElement("div");
    container.id = "ws-render-container";
    container.style.position = "absolute";
    container.style.left = "-9999px";
    container.style.top = "0";
    container.style.width = "612px";
    container.style.background = "#ffffff";
    container.style.color = "#000000";
    container.style.fontFamily = "'Times New Roman', serif";
    container.style.fontSize = "12pt";
    container.style.lineHeight = "1.45";
    container.style.padding = "54px";
    container.style.boxSizing = "border-box";
    container.innerHTML = html;
    document.body.appendChild(container);
    return container;
}
export function renderKatexInElement(el: HTMLElement): void{
    let katexRef = window.katex;
    if (!katexRef) return;
    let renderToString = (latex: string, displayMode: boolean): string=>{
        try{
            return katexRef.renderToString(latex, { throwOnError: false, displayMode });
        }
        catch{
            return latex;
        }
    };
    let splitAndRender = (text: string, displayMode: boolean): string=>{
        let pattern = displayMode ? /(\$\$.+?\$\$)/g : /(\\\(.+?\\\)|\$\$.+?\$\$|\$[^$]+?\$)/g;
        let parts = text.split(pattern);
        let result = "";
        for (let part of parts){
            if (!part) continue;
            if (displayMode && /^\$\$.+\$\$$/.test(part)){
                let inner = part.slice(2, -2);
                result += renderToString(inner, true);
            }
            else if (/^\\\(.+\\\)$/.test(part)){
                let inner = part.slice(2, -2);
                result += renderToString(inner, false);
            }
            else if (/^\$\$.+\$\$$/.test(part)){
                let inner = part.slice(2, -2);
                result += renderToString(inner, true);
            }
            else if (/^\$[^$]+\$$/.test(part)){
                let inner = part.slice(1, -1);
                result += renderToString(inner, false);
            }
            else{
                result += part;
            }
        }
        return result;
    };
    let processNode = (node: HTMLElement)=>{
        let walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null);
        let textNodes: Text[] = [];
        let current: Node | null;
        while (current = walker.nextNode()){
            textNodes.push(current as Text);
        }
        for (let textNode of textNodes){
            let text = textNode.nodeValue || "";
            let parent = textNode.parentElement as HTMLElement;
            let isDisplay = parent.tagName === "DIV" && (parent.className || "").includes("ws-question-text");
            let rendered = splitAndRender(text, isDisplay);
            if (rendered !== text){
                let span = document.createElement("span");
                span.innerHTML = rendered;
                parent.replaceChild(span, textNode);
            }
        }
    };
    processNode(el);
}
/**
 * Removes the print-only copy and the body class that hides the app around it.
 * The class is what limits the print rules to the moment a worksheet exists: a
 * plain Ctrl+P without one used to hide every element on the page and print a
 * blank sheet.
 */
function removePrintContainer(): void{
    let container=document.getElementById("ws-print-container");
    if(container) container.remove();
    document.body.classList.remove("ws-printing");
}
/**
 * Prints the already-populated copy and removes it once the dialog closes.
 */
function printPopulatedWorksheet(): void{
    let cleanup=()=>{
        window.removeEventListener("afterprint",cleanup);
        removePrintContainer();
    };
    window.addEventListener("afterprint",cleanup,{once:true});
    try{
        window.print();
    }
    catch(err){
        cleanup();
        throw err;
    }
}
async function exportToPdf(opts: WorksheetOptions, dtos: QuestionDto[]): Promise<void>{
    // Primary path: Rust PDF export. Each LaTeX math expression is rendered to
    // a PNG by the pure-Rust RaTeX engine (KaTeX-compatible) and embedded as an
    // image in the PDF, giving perfect rendering of fractions, matrices,
    // integrals, Greek letters, etc. If the Rust command fails for any reason,
    // fall back to window.print(), which reuses the KaTeX-rendered HTML from
    // the live preview via #ws-print-container.
    if (isTauri()){
        try{
            let filename=opts.title.replace(/[^a-zA-Z0-9_-]/g, "_")+".pdf";
            let filepath=await saveFileDialog({
                defaultPath: filename,
                filters: [{ name: "PDF", extensions: ["pdf"] }]
            });
            if (!filepath) return;
            // Rust sorts out topic labels itself, but the header expects the
            // display name here rather than the raw scope or topic id.
            let pdfOpts={
                title: opts.title,
                studentName: opts.studentName,
                date: opts.date,
                period: opts.period,
                showMetadata: opts.showMetadata,
                answerKeyMode: opts.answerKeyMode,
                pageNumbers: opts.pageNumbers,
                topic: opts.topic === "all" ? scopeLabel(opts.scope) : topicName(opts.topic),
                scope: scopeLabel(opts.scope),
                difficulty: opts.difficulty,
                directions: opts.directions,
                formLabel: opts.formLabel,
                paperSize: opts.paperSize,
                orientation: opts.orientation,
                columns: opts.columns,
                workSpacing: opts.workSpacing,
                marginsIn: opts.marginsIn,
                multipleChoice: opts.multipleChoice,
                showQuestionNumbers: opts.showQuestionNumbers
            };
            await exportWorksheetPdf(dtos, pdfOpts, filepath);
            showNotification("PDF exported successfully.", "info");
            return;
        }
        catch (err){
            console.error("Rust PDF export failed, falling back to window.print():", err);
            showNotification("Rust PDF export failed; using browser print fallback.", "warning");
        }
    }
    populatePrintContainer(opts, dtos);
    printPopulatedWorksheet();
}
function populatePrintContainer(opts: WorksheetOptions, dtos: QuestionDto[]): void{
    let container = document.getElementById("ws-print-container");
    if (!container){
        container = document.createElement("div");
        container.id = "ws-print-container";
        document.body.appendChild(container);
    }
    document.body.classList.add("ws-printing");
    let questions: GeneratedQuestion[] = dtos.map(dto=>({
        html: dto.latex,
        answerDisplay: wrapLatexIfNeeded(dto.correct || dto.display || ""),
        choices: dto.choices ?? [],
        topicId: "",
        topicName: "",
        difficulty: ""
    }));
    let html = buildWorksheetHtml(questions, opts);
    container.innerHTML = html;
    renderKatexInElement(container);
}
function updatePreview(worksheetEl: HTMLElement, opts: WorksheetOptions): void{
    if (!previewPane) return;
    previewPane.innerHTML = "";
    previewPane.classList.remove("ws-columns-1","ws-columns-2","ws-columns-3");
    previewPane.classList.add(`ws-columns-${opts.columns}`);
    let wrapper = document.createElement("div");
    wrapper.className = `ws-preview-wrapper ws-columns-${opts.columns}`;
    wrapper.style.setProperty("--ws-columns", String(opts.columns));
    wrapper.style.setProperty("--ws-work-spacing", String(opts.workSpacing));
    wrapper.style.setProperty("--ws-margins", opts.marginsIn+"in");
    wrapper.style.padding = opts.marginsIn+"in";
    wrapper.innerHTML = worksheetEl.innerHTML;
    previewPane.appendChild(wrapper);
}
async function generateWorksheet(): Promise<void>{
    if (isGenerating) return;
    isGenerating = true;
    if (exportBtn){
        exportBtn.disabled = true;
        exportBtn.textContent = "Generating...";
    }
    if (previewPane){
        previewPane.innerHTML = "<div class=\"ws-preview-loading\"><div class=\"spinner\"></div><p>Generating preview...</p></div>";
    }
    try{
        let opts = readOptions();
        let seed = await resolveSeed();
        opts.seed = seed;
        let rng = seededRng(seed);
        let questions = await generateQuestions(opts, rng);
        if (questions.length === 0){
            alert("No questions could be generated. Please select a different topic or scope.");
            if (previewPane) previewPane.innerHTML = "";
            return;
        }
        let html = buildWorksheetHtml(questions, opts);
        let worksheetEl = renderToHiddenDiv(html);
        renderKatexInElement(worksheetEl);
        lastWorksheetOpts = opts;
        if (seedInput) seedInput.value = String(seed);
        if (copySeedBtn) copySeedBtn.classList.remove("hidden");
        updatePreview(worksheetEl, opts);
        // The off-screen copy exists only to render math into the preview. Left in
        // the document it is one more body child for a plain Ctrl+P to lay out.
        worksheetEl.remove();
    }
    catch (err){
        console.error("Worksheet generation failed:", err);
        alert("Failed to generate worksheet. Please try again.");
        if (previewPane) previewPane.innerHTML = "";
    }
    finally{
        isGenerating = false;
        if (exportBtn){
            exportBtn.disabled = false;
            exportBtn.textContent = "Export PDF";
        }
    }
}
async function handleExportPdf(): Promise<void>{
    if (!lastWorksheetOpts || lastWorksheetDtos.length === 0){
        alert("Please generate a worksheet preview first.");
        return;
    }
    exportBtn!.disabled = true;
    exportBtn!.textContent = "Exporting...";
    try{
        await exportToPdf(lastWorksheetOpts, lastWorksheetDtos);
    }
    catch (err){
        console.error("PDF export failed:", err);
        alert("Failed to export PDF. Please try again.");
    }
    finally{
        exportBtn!.disabled = false;
        exportBtn!.textContent = "Export PDF";
    }
}
async function handleCopySeed(): Promise<void>{
    if (!seedInput) return;
    let seedVal = seedInput.value.trim();
    if (!seedVal){
        showNotification("No seed to copy yet. Generate a worksheet first.","warning");
        return;
    }
    try{
        await navigator.clipboard.writeText(seedVal);
        showNotification(`Seed ${seedVal} copied to clipboard.`,"info");
    }
    catch (err){
        console.error("Clipboard write failed:", err);
        showNotification("Failed to copy seed to clipboard.","warning");
    }
}
export function openPrintModal(): void{
    modal?.classList.remove("hidden");
    modal?.classList.add("show");
    let today = new Date().toISOString().split("T")[0];
    if (dateInput && !dateInput.value) dateInput.value = today;
}
export function closePrintModal(): void{
    modal?.classList.remove("show");
    modal?.classList.add("hidden");
}
export function initPrintModal(): void{
    modal = document.getElementById("print-modal");
    if (!modal) return;
    questionCountSelect = document.getElementById("print-question-count") as HTMLSelectElement;
    topicSelect = document.getElementById("print-topic") as HTMLSelectElement;
    scopeSelect = document.getElementById("print-scope") as HTMLSelectElement;
    difficultySelect = document.getElementById("print-difficulty") as HTMLSelectElement;
    answerKeyModeSelect = document.getElementById("print-answer-key-mode") as HTMLSelectElement;
    pageNumbersCheckbox = document.getElementById("print-page-numbers") as HTMLInputElement;
    showMetadataCheckbox = document.getElementById("print-show-metadata") as HTMLInputElement;
    titleInput = document.getElementById("print-title-input") as HTMLInputElement;
    nameInput = document.getElementById("print-name-input") as HTMLInputElement;
    dateInput = document.getElementById("print-date-input") as HTMLInputElement;
    periodInput = document.getElementById("print-period-input") as HTMLInputElement;
    seedInput = document.getElementById("print-seed-input") as HTMLInputElement;
    copySeedBtn = document.getElementById("print-copy-seed") as HTMLButtonElement;
    directionsInput = document.getElementById("print-directions-input") as HTMLInputElement;
    formLabelInput = document.getElementById("print-form-label") as HTMLInputElement;
    paperSizeSelect = document.getElementById("print-paper-size") as HTMLSelectElement;
    orientationSelect = document.getElementById("print-orientation") as HTMLSelectElement;
    columnsSelect = document.getElementById("print-columns") as HTMLSelectElement;
    workSpacingInput = document.getElementById("print-work-spacing") as HTMLInputElement;
    marginsInput = document.getElementById("print-margins") as HTMLInputElement;
    multipleChoiceCheckbox = document.getElementById("print-multiple-choice") as HTMLInputElement;
    showNumbersCheckbox = document.getElementById("print-show-numbers") as HTMLInputElement;
    previewPane = document.getElementById("print-preview");
    exportBtn = document.getElementById("print-export-pdf") as HTMLButtonElement;
    closeBtn = document.getElementById("print-close") as HTMLButtonElement;
    weakTopicIds=null;
    weakTopicsPending=null;
    let generateBtn = document.getElementById("print-generate") as HTMLButtonElement;
    if (closeBtn) closeBtn.addEventListener("click", closePrintModal);
    if (generateBtn) generateBtn.addEventListener("click", ()=>{
        generateWorksheet().catch((err: unknown)=>console.error("generateWorksheet failed:", err));
    });
    if (exportBtn) exportBtn.addEventListener("click", ()=>{
        handleExportPdf().catch((err: unknown)=>console.error("handleExportPdf failed:", err));
    });
    if (copySeedBtn) copySeedBtn.addEventListener("click", ()=>{
        handleCopySeed().catch((err: unknown)=>console.error("handleCopySeed failed:", err));
    });
    if (scopeSelect) scopeSelect.addEventListener("change", refreshTopicDropdown);
    refreshTopicDropdown();
}

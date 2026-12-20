import{scopeIds,topicName,allTopics}from"./Topics";
import{settings}from"./Settings";
import{buildChoiceSet}from"./Mcq";
import{generateQuestionDto}from"./QuestionGenerator";
import{generateWorksheetSeed,exportWorksheetPdf,saveFileDialog}from"./services/Backend";
import{seededRng,shuffle}from"./core/Rng";
import{showNotification}from"./Ui";
import{latexToPlain}from"./AnswerFormat";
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
let includeSolutionsCheckbox: HTMLInputElement | null = null;
let versionModeSelect: HTMLSelectElement | null = null;
let graphPaperSelect: HTMLSelectElement | null = null;
let customPromptInput: HTMLInputElement | null = null;
let customAnswerInput: HTMLInputElement | null = null;
let customDistractorsInput: HTMLInputElement | null = null;
let customAddBtn: HTMLButtonElement | null = null;
let customList: HTMLElement | null = null;
let presentBtn: HTMLButtonElement | null = null;
let exportImagesBtn: HTMLButtonElement | null = null;
let previewPane: HTMLElement | null = null;
let exportBtn: HTMLButtonElement | null = null;
let closeBtn: HTMLButtonElement | null = null;
let presentationModal: HTMLElement | null = null;
let presentationClose: HTMLButtonElement | null = null;
let presentationView: HTMLElement | null = null;
let presentationAnswer: HTMLElement | null = null;
let presentationCounter: HTMLElement | null = null;
let presentationPrev: HTMLButtonElement | null = null;
let presentationNext: HTMLButtonElement | null = null;
let presentationReveal: HTMLButtonElement | null = null;
let presentationZoomIn: HTMLButtonElement | null = null;
let presentationZoomOut: HTMLButtonElement | null = null;
let lastWorksheetOpts: WorksheetOptions | null = null;
let lastWorksheetDtos: WorksheetQuestionDto[] = [];
let lastWorksheetQuestions: GeneratedQuestion[] = [];
let lastWorksheetForms: WorksheetForm[] = [];
export let customQuestions: CustomQuestion[] = [];
let presentationIndex = 0;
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
    includeSolutions: boolean;
    versionMode: "single" | "scramble" | "new";
    graphPaper: "none" | "quarter" | "half" | "one";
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
    solution: string[];
    isCustom?: boolean;
}
interface CustomQuestion{
    prompt: string;
    answer: string;
    distractors: string[];
}
interface WorksheetForm{
    opts: WorksheetOptions;
    questions: GeneratedQuestion[];
    dtos: WorksheetQuestionDto[];
}
export function parseCustomDistractors(raw: string): string[]{
    let seen=new Set<string>();
    let out: string[]=[];
    for(let part of raw.split(",")){
        let value=part.trim();
        if(!value) continue;
        let key=value.toLowerCase();
        if(seen.has(key)) continue;
        seen.add(key);
        out.push(value);
    }
    return out;
}
export function shuffleDeterministic<T>(items: T[], seedOrRng: number | RngFn): T[]{
    let rng=typeof seedOrRng==="function" ? seedOrRng : seededRng(seedOrRng);
    let copy=items.slice();
    shuffle(rng,copy);
    if(copy.length>1 && copy.every((item,index)=>item===items[index])){
        let first=copy.shift() as T;
        copy.push(first);
    }
    return copy;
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
    let versionMode = (versionModeSelect?.value || "single") as WorksheetOptions["versionMode"];
    if (!["single", "scramble", "new"].includes(versionMode)) versionMode = "single";
    let graphPaper = (graphPaperSelect?.value || "none") as WorksheetOptions["graphPaper"];
    if (!["none", "quarter", "half", "one"].includes(graphPaper)) graphPaper = "none";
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
        showQuestionNumbers: showNumbersCheckbox?.checked ?? true,
        includeSolutions: includeSolutionsCheckbox?.checked ?? false,
        versionMode,
        graphPaper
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
function createQuestionRecord(dto: QuestionDto, topicId: string, topicDisplayName: string, difficulty: string, opts: WorksheetOptions, rng: RngFn): {rustDto: WorksheetQuestionDto, question: GeneratedQuestion}{
    let choices: string[]=[];
    if (opts.multipleChoice){
        choices=dto.choices && dto.choices.length>=2 ? dto.choices.slice() : buildChoiceSet(dto.correct || dto.display || "", dto.choices, rng, 4);
    }
    let rustDto: WorksheetQuestionDto={...dto, topic: topicId, difficulty: difficulty};
    if (opts.multipleChoice){
        rustDto.choices=choices;
    }
    else{
        delete rustDto.choices;
    }
    if (opts.includeSolutions){
        rustDto.solution=dto.solution && dto.solution.length ? dto.solution.slice() : ["The answer is "+(dto.correct || dto.display || "")];
    }
    else{
        delete rustDto.solution;
    }
    let solution=dto.solution ? dto.solution.slice() : [];
    let question: GeneratedQuestion={
        html: dto.latex,
        answerDisplay: wrapLatexIfNeeded(dto.correct || dto.display || ""),
        choices,
        topicId,
        topicName: topicDisplayName,
        difficulty,
        solution
    };
    return {rustDto, question};
}
function buildCustomChoices(custom: CustomQuestion, rng: RngFn): string[]{
    let choices=buildChoiceSet(custom.answer, custom.distractors, rng, 4);
    if (choices.length<2){
        let generic=["None of the above","Cannot be determined","Not enough information","No solution"];
        choices=choices.concat(generic.slice(0,4-choices.length));
    }
    return choices;
}
function appendCustomQuestions(opts: WorksheetOptions, rng: RngFn, questions: GeneratedQuestion[], dtos: WorksheetQuestionDto[]): void{
    for (let custom of customQuestions){
        let choices: string[]=[];
        if (opts.multipleChoice){
            choices=buildCustomChoices(custom,rng);
        }
        let rustDto: WorksheetQuestionDto={
            latex: custom.prompt,
            correct: custom.answer,
            display: custom.answer,
            topic: "custom",
            difficulty: opts.difficulty
        };
        if (opts.multipleChoice){
            rustDto.choices=choices;
        }
        if (opts.includeSolutions){
            rustDto.solution=[custom.answer];
        }
        let question: GeneratedQuestion={
            html: wrapLatexIfNeeded(custom.prompt),
            answerDisplay: wrapLatexIfNeeded(custom.answer),
            choices,
            topicId: "custom",
            topicName: "Custom",
            difficulty: opts.difficulty,
            solution: [custom.answer],
            isCustom: true
        };
        questions.push(question);
        dtos.push(rustDto);
    }
}
async function generateQuestions(opts: WorksheetOptions, rng: RngFn): Promise<{questions: GeneratedQuestion[], dtos: WorksheetQuestionDto[]}>{
    if (opts.scope==="weak" && opts.topic==="all" && weakTopicIds===null){
        await loadWeakTopicIds();
    }
    let topicList = buildTopicList(opts);
    let questions: GeneratedQuestion[] = [];
    let dtos: WorksheetQuestionDto[] = [];
    if (topicList.length>0){
        for (let i = 0; i < opts.count; i++){
            let selectedTopic = pickTopic(topicList, rng);
            let diff = pickDifficulty(opts.difficulty, rng);
            let selectedName = topicName(selectedTopic);
            try{
                let dto = await generateQuestionDto(selectedTopic, diff, rng);
                let record=createQuestionRecord(dto,selectedTopic,selectedName,diff,opts,rng);
                dtos.push(record.rustDto);
                questions.push(record.question);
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
                    difficulty: diff,
                    solution: []
                });
            }
        }
    }
    appendCustomQuestions(opts,rng,questions,dtos);
    return {questions, dtos};
}
async function generateFormData(opts: WorksheetOptions, rng: RngFn): Promise<WorksheetForm>{
    let result=await generateQuestions(opts,rng);
    return {opts, questions: result.questions, dtos: result.dtos};
}
function combineFormLabel(base: string, suffix: string): string{
    return base ? `${base} - ${suffix}` : suffix;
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
function buildQuestionsHtml(questions: GeneratedQuestion[], opts: WorksheetOptions, regenerateFormIndex?: number): string{
    let gap=18*opts.workSpacing;
    let items = questions.map((q,index)=>{
        let choices="";
        if (opts.multipleChoice && q.choices.length>0){
            let choiceItems=q.choices.map((choice,choiceIndex)=>{
                return `<div class="ws-choice">(${optionLetter(choiceIndex)}) ${escapeHtml(wrapLatexIfNeeded(choice))}</div>`;
            }).join("");
            choices=`<div class="ws-choices">${choiceItems}</div>`;
        }
        let inlineAnswer="";
        if (opts.answerKeyMode==="incontext"){
            inlineAnswer=`<div class="ws-inline-answer"><strong>Answer:</strong> ${q.answerDisplay || "\\text{(no answer)}"}</div>`;
        }
        let regenerate="";
        if (regenerateFormIndex!==undefined){
            regenerate=`<button type="button" class="ws-regenerate-btn" data-index="${index}" data-form="${regenerateFormIndex}">Regenerate</button>`;
        }
        return `<li class="ws-question" style="margin-bottom:${gap}px"><div class="ws-question-text">${q.html}</div>${choices}${inlineAnswer}${regenerate}<div class="ws-answer-space"></div></li>`;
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
function buildWorkedSolutionsHtml(questions: GeneratedQuestion[], opts: WorksheetOptions): string{
    if (!opts.includeSolutions) return "";
    let items=questions.map((q)=>{
        let steps=q.solution.length>0 ? q.solution : ["See the answer key."];
        let stepItems=steps.map(step=>`<li>${escapeHtml(wrapLatexIfNeeded(step))}</li>`).join("");
        return `<li class="ws-worked-item"><div class="ws-worked-prompt">${q.html}</div><ol class="ws-worked-steps">${stepItems}</ol></li>`;
    }).join("");
    return `<div class="ws-page-break"></div><div class="ws-worked-solutions"><h2 class="ws-worked-title">Worked Solutions</h2><ol class="ws-worked-list">${items}</ol></div>`;
}
function buildGraphPaperHtml(opts: WorksheetOptions): string{
    if (opts.graphPaper==="none") return "";
    let size=opts.graphPaper==="quarter" ? "0.25in" : opts.graphPaper==="half" ? "0.5in" : "1in";
    return `<div class="ws-page-break"></div><div class="ws-graph-paper ws-graph-${opts.graphPaper}" style="height:9in;background-image:linear-gradient(to right, #94a3b8 1px, transparent 1px),linear-gradient(to bottom, #94a3b8 1px, transparent 1px);background-size:${size} ${size};"></div>`;
}
function buildWorksheetHtml(questions: GeneratedQuestion[], opts: WorksheetOptions, regenerateFormIndex?: number): string{
    let header = buildHeaderHtml(opts);
    let body = "";
    let answerKey = "";
    let showQuestions = opts.answerKeyMode !== "only";
    let showAnswers = opts.answerKeyMode !== "none" && opts.answerKeyMode !== "incontext";
    if (showQuestions){
        body = buildQuestionsHtml(questions, opts, regenerateFormIndex);
    }
    if (showAnswers){
        answerKey = buildAnswerKeyHtml(questions, opts);
        // Append flows after the questions just like the PDF does; only the
        // separate mode promises a fresh page. "Only" has no questions to guard.
        if (showQuestions && opts.answerKeyMode === "separate"){
            answerKey = `<div class="ws-page-break"></div>${answerKey}`;
        }
    }
    let worked=buildWorkedSolutionsHtml(questions,opts);
    let graph=buildGraphPaperHtml(opts);
    let documentStyle=`--ws-columns:${opts.columns};--ws-work-spacing:${opts.workSpacing};--ws-margins:${opts.marginsIn}in;`;
    return `<div class="ws-document ws-columns-${opts.columns}" style="${documentStyle}">${header}${body}${answerKey}${worked}${graph}</div>`;
}
function buildFormsHtml(forms: WorksheetForm[], regenerate: boolean): string{
    if (forms.length===1){
        return buildWorksheetHtml(forms[0].questions, forms[0].opts, regenerate ? 0 : undefined);
    }
    return forms.map((form,index)=>{
        let separator=index===0 ? "" : "<div class=\"ws-page-break\"></div>";
        let label=form.opts.formLabel;
        return `${separator}<h2 class="ws-form-heading">${escapeHtml(label)}</h2>${buildWorksheetHtml(form.questions,form.opts,regenerate ? index : undefined)}`;
    }).join("");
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
function buildPdfOptions(opts: WorksheetOptions): Record<string, unknown>{
    return {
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
        showQuestionNumbers: opts.showQuestionNumbers,
        includeSolutions: opts.includeSolutions,
        graphPaper: opts.graphPaper
    };
}
function formBPathFor(filepath: string): string{
    if (/\.pdf$/i.test(filepath)) return filepath.replace(/\.pdf$/i,"_Form_B.pdf");
    return filepath+"_Form_B.pdf";
}
async function exportToPdf(forms: WorksheetForm[]): Promise<void>{
    // Primary path: Rust PDF export. Each LaTeX math expression is rendered to
    // a PNG by the pure-Rust RaTeX engine (KaTeX-compatible) and embedded as an
    // image in the PDF, giving perfect rendering of fractions, matrices,
    // integrals, Greek letters, etc. If the Rust command fails for any reason,
    // fall back to window.print(), which reuses the KaTeX-rendered HTML from
    // the live preview via #ws-print-container.
    if (isTauri()){
        try{
            let primary=forms[0].opts;
            let filename=primary.title.replace(/[^a-zA-Z0-9_-]/g, "_")+".pdf";
            let filepath=await saveFileDialog({
                defaultPath: filename,
                filters: [{ name: "PDF", extensions: ["pdf"] }]
            });
            if (!filepath) return;
            // Rust sorts out topic labels itself, but the header expects the
            // display name here rather than the raw scope or topic id.
            for (let i=0;i<forms.length;i++){
                let form=forms[i];
                let path=i===0 ? filepath : formBPathFor(filepath);
                await exportWorksheetPdf(form.dtos, buildPdfOptions(form.opts), path);
            }
            showNotification("PDF exported successfully.", "info");
            return;
        }
        catch (err){
            console.error("Rust PDF export failed, falling back to window.print():", err);
            showNotification("Rust PDF export failed; using browser print fallback.", "warning");
        }
    }
    populatePrintContainer(forms);
    printPopulatedWorksheet();
}
function populatePrintContainer(forms: WorksheetForm[]): void{
    let container = document.getElementById("ws-print-container");
    if (!container){
        container = document.createElement("div");
        container.id = "ws-print-container";
        document.body.appendChild(container);
    }
    document.body.classList.add("ws-printing");
    let html = buildFormsHtml(forms,false);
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
function renderWorksheetPreview(forms: WorksheetForm[], opts: WorksheetOptions): void{
    let html=buildFormsHtml(forms,true);
    let worksheetEl=renderToHiddenDiv(html);
    renderKatexInElement(worksheetEl);
    updatePreview(worksheetEl, opts);
    // The off-screen copy exists only to render math into the preview. Left in
    // the document it is one more body child for a plain Ctrl+P to lay out.
    worksheetEl.remove();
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
        let twoForms=opts.versionMode!=="single";
        let formOptsA=twoForms ? {...opts, formLabel:combineFormLabel(opts.formLabel,"Form A")} : opts;
        let formA=await generateFormData(formOptsA,seededRng(seed));
        if (formA.questions.length === 0){
            alert("No questions could be generated. Please select a different topic or scope.");
            if (previewPane) previewPane.innerHTML = "";
            return;
        }
        let forms: WorksheetForm[]=[formA];
        if (opts.versionMode==="scramble"){
            let pairs=formA.questions.map((q,index)=>({question:q, dto:formA.dtos[index]}));
            let shuffled=shuffleDeterministic(pairs,seed);
            forms.push({
                opts: {...opts, formLabel:combineFormLabel(opts.formLabel,"Form B")},
                questions: shuffled.map(pair=>pair.question),
                dtos: shuffled.map(pair=>pair.dto)
            });
        }
        else if (opts.versionMode==="new"){
            let seedB=seed+1;
            let formB=await generateFormData({...opts, seed:seedB, formLabel:combineFormLabel(opts.formLabel,"Form B")},seededRng(seedB));
            forms.push(formB);
        }
        lastWorksheetOpts = opts;
        lastWorksheetForms = forms;
        lastWorksheetQuestions = forms[0].questions;
        lastWorksheetDtos = forms[0].dtos;
        if (seedInput) seedInput.value = String(seed);
        if (copySeedBtn) copySeedBtn.classList.remove("hidden");
        renderWorksheetPreview(forms,opts);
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
async function regenerateQuestion(formIndex: number, index: number): Promise<void>{
    let form=lastWorksheetForms[formIndex];
    if (!form) return;
    let question=form.questions[index];
    if (!question || question.isCustom) return;
    let rng=seededRng(Math.floor(Math.random()*0xffffffff)>>>0);
    try{
        let dto=await generateQuestionDto(question.topicId,question.difficulty,rng);
        let record=createQuestionRecord(dto,question.topicId,question.topicName,question.difficulty,form.opts,rng);
        form.dtos[index]=record.rustDto;
        form.questions[index]=record.question;
        if (formIndex===0){
            lastWorksheetDtos=form.dtos;
            lastWorksheetQuestions=form.questions;
        }
        renderWorksheetPreview(lastWorksheetForms,form.opts);
    }
    catch (err){
        console.error("Question regeneration failed:", err);
    }
}
function handlePreviewClick(event: Event): void{
    let target=event.target as Element;
    let button=target.closest(".ws-regenerate-btn") as HTMLElement | null;
    if (!button) return;
    let index=Number(button.dataset.index);
    let formIndex=Number(button.dataset.form);
    // Fire-and-forget; regenerateQuestion handles and logs its own failures.
    void regenerateQuestion(formIndex,index);
}
async function handleExportPdf(): Promise<void>{
    if (!lastWorksheetOpts || lastWorksheetDtos.length === 0){
        alert("Please generate a worksheet preview first.");
        return;
    }
    exportBtn!.disabled = true;
    exportBtn!.textContent = "Exporting...";
    try{
        await exportToPdf(lastWorksheetForms);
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
function handleAddCustom(): void{
    if (!customPromptInput || !customAnswerInput){
        showNotification("Custom questions require both a prompt and an answer.","warning");
        return;
    }
    let prompt=customPromptInput.value.trim();
    let answer=customAnswerInput.value.trim();
    if (!prompt || !answer){
        showNotification("Custom questions require both a prompt and an answer.","warning");
        return;
    }
    let distractors=parseCustomDistractors(customDistractorsInput?.value || "").filter(d=>d.toLowerCase()!==answer.toLowerCase());
    customQuestions.push({prompt, answer, distractors});
    customPromptInput.value="";
    customAnswerInput.value="";
    if (customDistractorsInput) customDistractorsInput.value="";
    renderCustomList();
}
function renderCustomList(): void{
    if (!customList) return;
    customList.innerHTML="";
    for (let i=0;i<customQuestions.length;i++){
        let item=customQuestions[i];
        let row=document.createElement("div");
        row.className="ws-custom-item";
        let text=document.createElement("span");
        text.className="ws-custom-text";
        text.textContent=`${item.prompt} — ${item.answer}`;
        let remove=document.createElement("button");
        remove.type="button";
        remove.className="ws-custom-remove";
        remove.textContent="Remove";
        remove.addEventListener("click",()=>{
            customQuestions.splice(i,1);
            renderCustomList();
        });
        row.appendChild(text);
        row.appendChild(remove);
        customList.appendChild(row);
    }
}
function setElementHtml(el: HTMLElement | null, html: string): void{
    if (!el) return;
    el.innerHTML=html;
    renderKatexInElement(el);
}
function setElementText(el: HTMLElement | null, text: string): void{
    if (el) el.textContent=text;
}
function setElementHidden(el: HTMLElement | null, hidden: boolean): void{
    if (!el) return;
    if (hidden) el.classList.add("hidden");
    else el.classList.remove("hidden");
}
function setButtonDisabled(el: HTMLButtonElement | null, disabled: boolean): void{
    if (el) el.disabled=disabled;
}
function renderPresentationQuestion(): void{
    let q=lastWorksheetQuestions[presentationIndex];
    setElementHtml(presentationView,`<div class="ws-question-text">${q.html}</div>`);
    setElementHtml(presentationAnswer,"");
    setElementHidden(presentationAnswer,true);
    setElementText(presentationCounter,`${presentationIndex+1} / ${lastWorksheetQuestions.length}`);
    setButtonDisabled(presentationPrev,presentationIndex<=0);
    setButtonDisabled(presentationNext,presentationIndex>=lastWorksheetQuestions.length-1);
}
function stepPresentation(delta: number): void{
    let next=presentationIndex+delta;
    if (next<0 || next>=lastWorksheetQuestions.length) return;
    presentationIndex=next;
    renderPresentationQuestion();
}
function togglePresentationAnswer(): void{
    let q=lastWorksheetQuestions[presentationIndex];
    if (!presentationAnswer || !q) return;
    if (presentationAnswer.classList.contains("hidden")){
        setElementHtml(presentationAnswer,q.answerDisplay || "\\text{(no answer)}");
        setElementHidden(presentationAnswer,false);
    }
    else{
        setElementHidden(presentationAnswer,true);
    }
}
function zoomPresentation(zoomIn: boolean): void{
    if (!presentationView) return;
    if (zoomIn){
        presentationView.classList.remove("zoomed-out");
        presentationView.classList.toggle("zoomed-in");
    }
    else{
        presentationView.classList.remove("zoomed-in");
        presentationView.classList.toggle("zoomed-out");
    }
}
function closePresentationModal(): void{
    if (!presentationModal) return;
    presentationModal.classList.remove("show");
    presentationModal.classList.add("hidden");
}
async function handlePresent(): Promise<void>{
    try{
        if (lastWorksheetQuestions.length===0){
            await generateWorksheet();
        }
        if (lastWorksheetQuestions.length===0){
            showNotification("Generate a worksheet first.","warning");
            return;
        }
        if (!presentationModal) return;
        presentationIndex=0;
        presentationModal.classList.remove("hidden");
        presentationModal.classList.add("show");
        renderPresentationQuestion();
    }
    catch (err){
        console.error("handlePresent failed:", err);
    }
}
function plainTextForCanvas(value: string): string{
    return latexToPlain(value)
        .replace(/\\\(/g,"")
        .replace(/\\\)/g,"")
        .replace(/\\\[/g,"")
        .replace(/\\\]/g,"")
        .replace(/\$\$/g,"")
        .replace(/\$/g,"")
        .trim();
}
function buildExportImageLines(question: GeneratedQuestion, opts: WorksheetOptions, index: number): string[]{
    let lines: string[]=[`${index+1}. ${plainTextForCanvas(question.html)}`];
    if (opts.multipleChoice){
        question.choices.forEach((choice,choiceIndex)=>{
            lines.push(`(${optionLetter(choiceIndex)}) ${plainTextForCanvas(choice)}`);
        });
    }
    if (opts.includeSolutions || opts.answerKeyMode==="incontext"){
        lines.push(`Answer: ${plainTextForCanvas(question.answerDisplay)}`);
    }
    return lines;
}
function wrapCanvasLine(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[]{
    let measure=(value: string): number=>typeof ctx.measureText==="function" ? ctx.measureText(value).width : value.length*12;
    let lines: string[]=[];
    for (let paragraph of text.split("\n")){
        let words=paragraph.split(/\s+/).filter(word=>word.length>0);
        if (words.length===0){
            lines.push("");
            continue;
        }
        let current=words[0];
        for (let i=1;i<words.length;i++){
            let candidate=current+" "+words[i];
            if (measure(candidate)>maxWidth){
                lines.push(current);
                current=words[i];
            }
            else{
                current=candidate;
            }
        }
        lines.push(current);
    }
    return lines;
}
function drawCanvasImage(lines: string[]): HTMLCanvasElement | null{
    let canvas=document.createElement("canvas");
    if (typeof canvas.getContext!=="function" || typeof canvas.toBlob!=="function") return null;
    let ctx: CanvasRenderingContext2D | null;
    try{
        ctx=canvas.getContext("2d");
    }
    catch (err){
        console.error("Canvas context failed:", err);
        ctx=null;
    }
    if (!ctx) return null;
    let width=800;
    let padding=40;
    let lineHeight=32;
    canvas.width=width;
    ctx.font="22px sans-serif";
    let allLines: string[]=[];
    for (let line of lines){
        for (let wrapped of wrapCanvasLine(ctx,line,width-padding*2)){
            allLines.push(wrapped);
        }
    }
    canvas.height=Math.max(160,allLines.length*lineHeight+padding*2);
    ctx.font="22px sans-serif";
    ctx.fillStyle="#ffffff";
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle="#000000";
    ctx.textBaseline="top";
    let y=padding;
    for (let text of allLines){
        ctx.fillText(text,padding,y);
        y+=lineHeight;
    }
    return canvas;
}
function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null>{
    return new Promise(resolve=>{
        try{
            canvas.toBlob(blob=>resolve(blob),"image/png");
        }
        catch (err){
            console.error("Canvas toBlob failed:", err);
            resolve(null);
        }
    });
}
function triggerPngDownload(blob: Blob, filename: string): void{
    let url=URL.createObjectURL(blob);
    let anchor=document.createElement("a");
    anchor.href=url;
    anchor.download=filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    if (typeof URL.revokeObjectURL==="function") URL.revokeObjectURL(url);
}
async function exportQuestionsAsImages(): Promise<void>{
    try{
        if (!lastWorksheetOpts || lastWorksheetQuestions.length===0){
            showNotification("Generate a worksheet first.","warning");
            return;
        }
        let opts=lastWorksheetOpts;
        let exported=0;
        for (let i=0;i<lastWorksheetQuestions.length;i++){
            let lines=buildExportImageLines(lastWorksheetQuestions[i],opts,i);
            let canvas=drawCanvasImage(lines);
            if (!canvas){
                showNotification("Image export is not supported in this environment.","warning");
                return;
            }
            let blob=await canvasToPngBlob(canvas);
            if (!blob){
                showNotification("Failed to export question image.","warning");
                return;
            }
            triggerPngDownload(blob,`question-${i+1}.png`);
            exported++;
        }
        showNotification(`Exported ${exported} images.`,"info");
    }
    catch (err){
        console.error("exportQuestionsAsImages failed:", err);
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
    includeSolutionsCheckbox = document.getElementById("print-include-solutions") as HTMLInputElement;
    versionModeSelect = document.getElementById("print-version-mode") as HTMLSelectElement;
    graphPaperSelect = document.getElementById("print-graph-paper") as HTMLSelectElement;
    customPromptInput = document.getElementById("print-custom-prompt") as HTMLInputElement;
    customAnswerInput = document.getElementById("print-custom-answer") as HTMLInputElement;
    customDistractorsInput = document.getElementById("print-custom-distractors") as HTMLInputElement;
    customAddBtn = document.getElementById("print-custom-add") as HTMLButtonElement;
    customList = document.getElementById("print-custom-list");
    presentBtn = document.getElementById("print-present-btn") as HTMLButtonElement;
    exportImagesBtn = document.getElementById("print-export-images-btn") as HTMLButtonElement;
    previewPane = document.getElementById("print-preview");
    exportBtn = document.getElementById("print-export-pdf") as HTMLButtonElement;
    closeBtn = document.getElementById("print-close") as HTMLButtonElement;
    presentationModal = document.getElementById("presentation-modal");
    presentationClose = document.getElementById("presentation-close") as HTMLButtonElement;
    presentationView = document.getElementById("presentation-view");
    presentationAnswer = document.getElementById("presentation-answer");
    presentationCounter = document.getElementById("presentation-counter");
    presentationPrev = document.getElementById("presentation-prev") as HTMLButtonElement;
    presentationNext = document.getElementById("presentation-next") as HTMLButtonElement;
    presentationReveal = document.getElementById("presentation-reveal") as HTMLButtonElement;
    presentationZoomIn = document.getElementById("presentation-zoom-in") as HTMLButtonElement;
    presentationZoomOut = document.getElementById("presentation-zoom-out") as HTMLButtonElement;
    weakTopicIds=null;
    weakTopicsPending=null;
    customQuestions=[];
    lastWorksheetOpts=null;
    lastWorksheetDtos=[];
    lastWorksheetQuestions=[];
    lastWorksheetForms=[];
    presentationIndex=0;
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
    if (previewPane) previewPane.addEventListener("click", handlePreviewClick);
    if (customAddBtn) customAddBtn.addEventListener("click", handleAddCustom);
    if (presentBtn) presentBtn.addEventListener("click", ()=>{ void handlePresent(); });
    if (exportImagesBtn) exportImagesBtn.addEventListener("click", ()=>{ void exportQuestionsAsImages(); });
    if (presentationClose) presentationClose.addEventListener("click", closePresentationModal);
    if (presentationPrev) presentationPrev.addEventListener("click", ()=>{ stepPresentation(-1); });
    if (presentationNext) presentationNext.addEventListener("click", ()=>{ stepPresentation(1); });
    if (presentationReveal) presentationReveal.addEventListener("click", togglePresentationAnswer);
    if (presentationZoomIn) presentationZoomIn.addEventListener("click", ()=>{ zoomPresentation(true); });
    if (presentationZoomOut) presentationZoomOut.addEventListener("click", ()=>{ zoomPresentation(false); });
    renderCustomList();
    refreshTopicDropdown();
}

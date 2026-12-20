import * as settings from"./Settings";
import * as ui from"./Ui";
import * as topicsModule from"./Topics";
import{SESSION_STORAGE_KEY}from"./Constants";
import{generateQuestion as callGenerator}from"./QuestionGenerator";
import{saveScore,loadScores,deleteScore}from"./services/Backend";
import{generateChoicesForCurrentQuestion}from"./Mcq";
import{getAudioContext,gradeAnswer}from"./Answer";
import{appState}from"./core/StateStore";
import{dom}from"./core/DomRegistry";
import{questionState}from"./core/QuestionState";
import{renderer}from"./core/QuestionRenderer";
import{competitionPreset}from"./mental/CompetitionPresets";
import type{CompetitionPreset}from"./mental/CompetitionPresets";
import{isTauri}from"../utils/envUtils";
/** What a session snapshot holds, and therefore everything a restore may read. */
type SessionSnapshot={
    sessionScore:{correct:number,total:number};
    timeLeft:number;
    maxQuestions:number;
    currentDifficulty:string;
    mentalShuffle:boolean;
    mentalScope:string;
    unlimitedMode:boolean;
    selectedTopic:string|null;
    timestamp:number;
    activeVariant?: string;
    competitionPreset?: string;
    quizRecords?: Array<{topicId: string; subSkill?: string; correct: boolean; gradedAnswer: string; givenAnswer: string}>;
};
/**
 * The storage module, loaded on demand. It stays out of the initial payload
 * because the budget in `scripts/bundle-check.js` has about 2.5% of headroom
 * and nothing needs a store before the first question is answered.
 */
let storageModule: typeof import("./services/Storage")|null=null;
async function useStorage(): Promise<typeof import("./services/Storage")>{
    if (!storageModule) storageModule=await import("./services/Storage");
    return storageModule;
}
let _previousDeleteHandler: ((e: Event)=>void)|null=null;
/**
 * Whether a question is due after the current one was answered, skipped or timed
 * out. The flag outlives the timeout it was created with: pausing during the
 * delay would otherwise clear the only thing that knew a question was coming and
 * the session would sit on the verdict forever.
 */
let nextQuestionPending=false;
/** Orders asynchronous help preparation so a stale import cannot prepare a newer question. */
let helpPrepareToken=0;
/** The session flavor chosen when the session started. */
type SessionVariant="focus"|"sprint"|"quiz"|"competition";
let activeVariant:SessionVariant="sprint";
/** The competition preset the running competition session is scored against. */
let activePreset:CompetitionPreset=competitionPreset("uil");
/** One answered question in a timed quiz, kept for the end-of-session review. */
type QuizRecord={
    topicId: string;
    subSkill: string|undefined;
    correct: boolean;
    gradedAnswer: string;
    givenAnswer: string;
};
let quizRecords:QuizRecord[]=[];
/** Distinguishes the current mental question from one replaced while grading. */
let mentalQuestionToken=0;
/**
 * Appends one answered question to the end-of-session review.
 *
 * @param isCorrect - Whether the submitted answer was accepted.
 * @param gradedAnswer - The key the answer was graded against.
 * @param givenAnswer - The answer the learner submitted.
 */
function recordQuizAnswer(isCorrect: boolean, gradedAnswer: string, givenAnswer: string): void{
    quizRecords.push({topicId:appState.selectedTopic??"",subSkill:questionState.subSkill,correct:isCorrect,gradedAnswer,givenAnswer});
}
/**
 * Schedules the next question, clearing any earlier schedule first. It is the one
 * place the auto-advance is set up, so the timeout and the flag cannot disagree.
 *
 * @param delay - Milliseconds to wait before generating.
 */
function scheduleNextQuestion(delay: number): void{
    if(appState.mentalNextQuestionTimeout){
        clearTimeout(appState.mentalNextQuestionTimeout);
        appState.mentalNextQuestionTimeout=null;
    }
    nextQuestionPending=true;
    appState.mentalNextQuestionTimeout=setTimeout(()=>{
        appState.mentalNextQuestionTimeout=null;
        if(!appState.sessionActive){
            nextQuestionPending=false;
            return;
        }
        if(appState.sessionPaused) return;
        nextQuestionPending=false;
        generateNextMentalQuestion().catch((err:unknown)=>console.error("generateNextMentalQuestion failed:",err));
    },delay);
}
/**
 * Cancels a scheduled question and forgets that one was due.
 */
function clearNextQuestion(): void{
    if(appState.mentalNextQuestionTimeout){
        clearTimeout(appState.mentalNextQuestionTimeout);
        appState.mentalNextQuestionTimeout=null;
    }
    nextQuestionPending=false;
}
/**
 * Formats one quiz review line from its record.
 *
 * @param number - The 1-based position in the review.
 * @param record - The answered question.
 * @returns The plain text line.
 */
function formatQuizLine(number: number, record: QuizRecord): string{
    let topic=topicsModule.topicName(record.topicId);
    let skill=record.subSkill?record.subSkill.replace(/_/g," "):"";
    let label=topic+(skill?" ("+skill+")":"");
    let verdict=record.correct?"Correct":"Incorrect";
    return number+". "+label+": "+verdict+". Your answer: "+record.givenAnswer+". Correct answer: "+record.gradedAnswer+".";
}
/**
 * Computes competition points from the recorded answers. Incorrectly answered
 * questions incur the preset penalty; skipped and timed-out questions are
 * unanswered, so they never award points and never subtract any.
 *
 * @param preset - The active competition preset.
 * @returns The competition points.
 */
function competitionPoints(preset: CompetitionPreset): number{
    let wrong=0;
    for(let record of quizRecords){
        if(!record.correct) wrong++;
    }
    return appState.sessionScore.correct*preset.pointsCorrect+wrong*preset.pointsWrong;
}
/**
 * Builds the plain text review used when the results element cannot hold nodes.
 *
 * @param pointsLine - The optional competition points summary line.
 * @returns The multi-line review.
 */
function quizSummary(pointsLine?: string): string{
    let lines:string[]=["Results review"];
    let number=0;
    for(let record of quizRecords){
        number++;
        lines.push(formatQuizLine(number,record));
    }
    if(pointsLine) lines.push(pointsLine);
    return lines.join("\n");
}
/**
 * Escapes text for the plain-object fallback, which cannot use `textContent` alone.
 *
 * @param text - The raw text.
 * @returns HTML-safe text.
 */
function escapeHtmlText(text: string): string{
    return text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
/**
 * Renders the quiz or competition review. A real element gets nodes built with
 * `textContent`; a plain mock element gets the escaped summary string.
 *
 * @param container - The results element.
 * @param pointsLine - The optional competition points summary line.
 */
function renderQuizResults(container: HTMLElement, pointsLine?: string): void{
    if(typeof (container as {append?: unknown}).append!=="function"){
        let summary=quizSummary(pointsLine);
        container.textContent=summary;
        container.innerHTML=escapeHtmlText(summary).replace(/\n/g,"<br>");
        return;
    }
    container.textContent="";
    let heading=dom.createElement("p");
    heading.className="quiz-results-heading";
    heading.textContent="Results review";
    container.append(heading);
    let number=0;
    for(let record of quizRecords){
        number++;
        let line=dom.createElement("div");
        line.className=record.correct?"quiz-result correct":"quiz-result incorrect";
        line.textContent=formatQuizLine(number,record);
        container.append(line);
    }
    if(pointsLine){
        let points=dom.createElement("p");
        points.className="quiz-results-points";
        points.textContent=pointsLine;
        container.append(points);
    }
}
export function saveSessionSnapshot(): void{
    if(!appState.sessionActive)return;
    let snapshot={
        sessionScore:appState.sessionScore,
        timeLeft:appState.timeLeft,
        maxQuestions:appState.maxQuestions,
        currentDifficulty:appState.currentDifficulty,
        mentalShuffle:appState.mentalShuffle,
        mentalScope:appState.mentalScope,
        unlimitedMode:appState.unlimitedMode,
        selectedTopic:appState.selectedTopic,
        timestamp:Date.now(),
        activeVariant,
        competitionPreset:settings.settings.competitionPreset,
        quizRecords:quizRecords.map(record=>({topicId:record.topicId,subSkill:record.subSkill,correct:record.correct,gradedAnswer:record.gradedAnswer,givenAnswer:record.givenAnswer}))
    };
    // A snapshot is written through the store rather than straight to
    // localStorage because the mode is what decides whether anything may outlive
    // this tab. Writing it here would keep the score, the timer and the topic of
    // a session the learner chose not to keep, which is the one thing a private
    // session is not allowed to do.
    useStorage().then(store=>store.write(SESSION_STORAGE_KEY,snapshot)).catch((err:unknown)=>console.warn("Failed to save session snapshot",err));
}
export async function restoreSessionSnapshot(): Promise<void>{
    try{
        let store=await useStorage();
        let snap=await store.read<SessionSnapshot>(SESSION_STORAGE_KEY);
        if(!snap)return;
        // A stored snapshot is untrusted input whatever wrote it, so it is not
        // read until it has the one field that decides whether it is usable at
        // all. Anything else fails this test and is left alone.
        if(typeof snap.timestamp!=="number")return;
        if(Date.now()-snap.timestamp>60*60*1000){
            await store.remove(SESSION_STORAGE_KEY);
            return;
        }
        appState.mentalShuffle=snap.mentalShuffle;
        appState.mentalScope=snap.mentalScope;
        appState.currentDifficulty=snap.currentDifficulty;
        let restoredScope: string=snap.mentalScope;
        let allowed=new Set<string>(topicsModule.scopeIds(restoredScope,"simple"));
        if(typeof snap.selectedTopic==="string"&&allowed.has(snap.selectedTopic)){
            appState.selectedTopic=snap.selectedTopic;
        }
        else{
            appState.selectedTopic=null;
        }
        appState.maxQuestions=snap.maxQuestions;
        appState.sessionScore=snap.sessionScore;
        appState.timeLeft=snap.timeLeft;
        appState.unlimitedMode=snap.unlimitedMode===true;
        if(snap.activeVariant==="focus"||snap.activeVariant==="sprint"||snap.activeVariant==="quiz"||snap.activeVariant==="competition"){
            activeVariant=snap.activeVariant;
        }
        if(typeof snap.competitionPreset==="string"){
            activePreset=competitionPreset(snap.competitionPreset);
        }
        if(Array.isArray(snap.quizRecords)){
            quizRecords=snap.quizRecords
                .filter(record=>record&&typeof record.topicId==="string"&&typeof record.correct==="boolean"&&typeof record.gradedAnswer==="string"&&typeof record.givenAnswer==="string")
                .map(record=>({topicId:record.topicId,subSkill:record.subSkill,correct:record.correct,gradedAnswer:record.gradedAnswer,givenAnswer:record.givenAnswer}));
        }
        if(dom.buttons.modeMentalBtn)dom.buttons.modeMentalBtn.click();
        appState.sessionActive=true;
        appState.sessionPaused=false;
        let hideTimer=activeVariant==="focus"||(appState.unlimitedMode&&activeVariant!=="quiz");
        if(dom.displays.mentalProgressBar){
            if(appState.unlimitedMode)dom.displays.mentalProgressBar.classList.add("hidden");
            else dom.displays.mentalProgressBar.classList.remove("hidden");
        }
        if(dom.displays.timerDisplay){
            if(hideTimer)dom.displays.timerDisplay.classList.add("hidden");
            else dom.displays.timerDisplay.classList.remove("hidden");
        }
        ui.updateScoreDisplay();
        ui.updateTimerDisplay();
        ui.updateProgressBar();
        if(activeVariant!=="focus") startTimer();
        ui.disableTopicSelection(true);
        topicsModule.setTopicFiltersDisabled(true);
        ui.disableModeButtons(true);
        ui.disableDifficulty(true);
        ui.setSessionButton(true);
        if(dom.inputs.unlimitedToggle){
            dom.inputs.unlimitedToggle.disabled=true;
            dom.inputs.unlimitedToggle.setAttribute("aria-disabled","true");
        }
        nextQuestionPending=false;
        generateNextMentalQuestion().catch((err:unknown)=>console.error("generateNextMentalQuestion failed:",err));
        await store.remove(SESSION_STORAGE_KEY);
    }
    catch(e){
        console.warn("Failed to restore session",e);
    }
}
export function startTimer(): void{
    if(activeVariant==="focus")return;
    if(appState.unlimitedMode&&activeVariant!=="quiz")return;
    if(appState.sessionTimer)clearInterval(appState.sessionTimer);
    let saveTimer: ReturnType<typeof setTimeout>|null=null;
    function debouncedSave(): void{
        if(saveTimer)clearTimeout(saveTimer);
        saveTimer=setTimeout(()=>{
            saveSessionSnapshot();
            saveTimer=null;
        },5000);
    }
    appState.sessionTimer=setInterval(()=>{
        if(!appState.sessionActive||appState.sessionPaused)return;
        appState.timeLeft=appState.timeLeft-1;
        requestAnimationFrame(()=>{
            ui.updateTimerDisplay();
        });
        debouncedSave();
        if(appState.timeLeft<=0){
            if(appState.answering&&activeVariant!=="quiz"&&activeVariant!=="competition"){
                appState.timeLeft=settings.settings.timer;
                requestAnimationFrame(()=>{
                    ui.updateTimerDisplay();
                });
                return;
            }
            questionState.hasQuestion=false;
            appState.sessionScore={correct:appState.sessionScore.correct,total:appState.sessionScore.total+1};
            requestAnimationFrame(()=>{
                ui.updateScoreDisplay();
                ui.updateProgressBar();
                ui.updateStatistics();
            });
            ui.showNotification("Time is up!","warning");
            if(dom.displays.mentalProgressBar){
                let percent=(appState.sessionScore.total/appState.maxQuestions)*100;
                dom.displays.mentalProgressBar.style.width=percent+"%";
            }
            if(activeVariant==="quiz"||activeVariant==="competition"||(appState.sessionScore.total>=appState.maxQuestions&&!appState.unlimitedMode)){
                endMentalSession().catch((err:unknown)=>console.error("endMentalSession failed:",err));
                return;
            }
            appState.timeLeft=settings.settings.timer;
            requestAnimationFrame(()=>{
                ui.updateTimerDisplay();
            });
            saveSessionSnapshot();
            if(dom.inputs.userAnswer)dom.inputs.userAnswer.disabled=true;
            ui.updateUIState();
            scheduleNextQuestion(settings.settings.autoCheckDelay);
        }
    },1000);
}
export async function generateNextMentalQuestion(): Promise<void>{
    if(!appState.sessionActive||appState.sessionPaused)return;
    if(appState.isGenerating)return;
    appState.isGenerating=true;
    let questionToken=++mentalQuestionToken;
    try{
    if(appState.mentalShuffle){
        let randomTopic=topicsModule.pickRandomTopic();
        if(randomTopic){
            appState.selectedTopic=randomTopic;
            for(let pill of dom.displays.topicPills){
                pill.classList.toggle("active",pill.dataset.topicId===appState.selectedTopic);
            }
            if(dom.displays.currentTopicDisplay){
                dom.displays.currentTopicDisplay.textContent=topicsModule.topicName(randomTopic);
            }
        }
        else{
            endMentalSession().catch((err:unknown)=>console.error("endMentalSession failed:",err));
            ui.showNotification("No topics available","warning");
            return;
        }
    }
    if(!appState.selectedTopic){
        endMentalSession().catch((err:unknown)=>console.error("endMentalSession failed:",err));
        return;
    }
    if(!dom.displays.questionArea||!dom.inputs.userAnswer||!dom.buttons.checkAnswerButton)return;
    if(dom.displays.answerResults){
        dom.displays.answerResults.innerHTML='<div class="empty-state">...</div>';
    }
    if(dom.buttons.copyAnswerBtn)dom.buttons.copyAnswerBtn.classList.add("hidden");
    questionState.correctAnswer={correct:"",alternate:"",display:""};
    questionState.expectedFormat="";
    questionState.hasQuestion=false;
    if(dom.displays.expectedFormatDiv)dom.displays.expectedFormatDiv.textContent="";
    dom.inputs.userAnswer.value="";
    dom.buttons.checkAnswerButton.disabled=true;
    dom.inputs.userAnswer.disabled=true;
    ui.updateUIState();
    dom.displays.questionArea.innerHTML=`\n    <div class="loading-state">\n      <div class="spinner"></div>\n      <p>Generating...</p>\n    </div>\n  `;
    try{
        let dto=await callGenerator(appState.selectedTopic,appState.currentDifficulty);
        if(questionToken!==mentalQuestionToken||!appState.sessionActive)return;
        if(!questionState.correctAnswer.correct){
            dom.displays.questionArea.innerHTML='<div class="empty-state">Could not generate question. Please try another topic.</div>';
            questionState.hasQuestion=false;
            endMentalSession().catch((err:unknown)=>console.error("endMentalSession failed:",err));
            return;
        }
        questionState.hasQuestion=true;
        if(dom.help){
            if(dom.help.hintPanel){
                dom.help.hintPanel.classList.add("hidden");
                dom.help.hintPanel.textContent="";
            }
            let token=++helpPrepareToken;
            let skill=dto?.subskill??questionState.subSkill;
            let prepared=dto??{latex:"",correct:questionState.correctAnswer.correct};
            import("./services/Help").then(help=>{
                if(token!==helpPrepareToken||!appState.sessionActive) return;
                help.prepare({...prepared,subskill:skill});
                if(activeVariant==="quiz"||activeVariant==="competition"){
                    dom.help?.showHintBtn?.classList.add("hidden");
                    dom.help?.showSolutionBtn?.classList.add("hidden");
                }
            }).catch(console.warn.bind(console,"Mental help preparation failed:"));
        }
        ui.updateUIState();
        appState.currentQuestionStartTime=Date.now();
        if(appState.mcqMode){
            await generateChoicesForCurrentQuestion();
            dom.inputs.userAnswer.classList.add("hidden");
            if(dom.displays.mathToolbar)dom.displays.mathToolbar.classList.add("hidden");
            if(dom.displays.mcqChoicesContainer)dom.displays.mcqChoicesContainer.classList.remove("hidden");
        }
        else{
            dom.inputs.userAnswer.classList.remove("hidden");
            if(dom.displays.mathToolbar)dom.displays.mathToolbar.classList.remove("hidden");
            if(dom.displays.mcqChoicesContainer)dom.displays.mcqChoicesContainer.classList.add("hidden");
        }
    }
    catch(error){
        console.error("Mental question generation failed:",error);
        dom.displays.questionArea.innerHTML='<div class="empty-state">Generation failed</div>';
        questionState.hasQuestion=false;
        endMentalSession().catch((err:unknown)=>console.error("endMentalSession failed:",err));
        return;
    }
    if(!appState.sessionActive)return;
    if(dom.displays.expectedFormatDiv&&questionState.expectedFormat){
        dom.displays.expectedFormatDiv.textContent="Expected format: "+questionState.expectedFormat;
    }
    dom.inputs.userAnswer.disabled=appState.sessionPaused;
    dom.inputs.userAnswer.removeAttribute("aria-disabled");
    if(!appState.sessionPaused){
        if(appState.mcqMode){
            let firstChoice=dom.displays.mcqChoicesContainer?.querySelector("button") as HTMLButtonElement|null;
            if(firstChoice) firstChoice.focus();
        }
        else{
            dom.inputs.userAnswer.focus();
        }
    }
    ui.updatePreview();
    renderer.typeset();
    ui.updateUIState();
    }
    finally{
        appState.isGenerating=false;
    }
}
export async function handleMentalAnswer(answer?: string): Promise<void>{
    if(!appState.sessionActive||appState.sessionPaused)return;
    if(!dom.inputs.userAnswer||!dom.displays.answerResults)return;
    if(!questionState.hasQuestion)return;
    if(appState.answering)return;
    appState.answering=true;
    let questionToken=mentalQuestionToken;
    try{
    if(dom.buttons.checkAnswerButton) dom.buttons.checkAnswerButton.disabled=true;
    let mentalCheck=dom.getElement<HTMLButtonElement>("mental-check-answer");
    if(mentalCheck){
        mentalCheck.disabled=true;
    }
    let userInput=answer;
    if(userInput===undefined){
        userInput=dom.inputs.userAnswer.value.trim();
        if(!userInput){
            ui.showNotification("Please enter an answer","warning");
            if(dom.buttons.checkAnswerButton) dom.buttons.checkAnswerButton.disabled=false;
            if(mentalCheck){
                mentalCheck.disabled=false;
            }
            // The pending advance is left alone on purpose. Clearing it here
            // would let an empty Check press in the gap after an answer cancel
            // the only thing that was going to show the next question.
            return;
        }
    }
    clearNextQuestion();
    let correct=questionState.correctAnswer.correct;
    let alternate=questionState.correctAnswer.alternate;
    // The grader is the one in Answer.ts, which the single-question flow grades
    // with as well. A session used to grade through Settings.isAnswerCorrect
    // alone, so an answer the learner had given correctly was marked wrong here
    // and right in single mode.
    let isCorrect=await gradeAnswer(userInput,correct,alternate);
    if(!appState.sessionActive||questionToken!==mentalQuestionToken||!questionState.hasQuestion)return;
    if(settings.settings.sound){
        let audioCtx=getAudioContext();
        let oscillator=audioCtx.createOscillator();
        let gainNode=audioCtx.createGain();
        oscillator.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        oscillator.frequency.value=isCorrect?880:440;
        gainNode.gain.setValueAtTime(0.1,audioCtx.currentTime);
        oscillator.start();
        oscillator.stop(audioCtx.currentTime+0.1);
    }
    if(settings.settings.vibration&&navigator.vibrate){
        navigator.vibrate(isCorrect?50:100);
    }
    if(appState.currentQuestionStartTime){
        let elapsed=Date.now()-appState.currentQuestionStartTime;
        appState.totalTimeSpent=appState.totalTimeSpent+elapsed;
        appState.answeredQuestionsCount=appState.answeredQuestionsCount+1;
        ui.updateStatistics();
        appState.currentQuestionStartTime=null;
    }
    let newCorrect=appState.sessionScore.correct+(isCorrect?1:0);
    let newTotal=appState.sessionScore.total+1;
    appState.sessionScore={correct:newCorrect,total:newTotal};
    if(activeVariant==="quiz"||activeVariant==="competition"){
        recordQuizAnswer(isCorrect,correct,userInput);
    }
    ui.updateScoreDisplay();
    ui.updateStatistics();
    ui.updateProgressBar();
    if(dom.displays.mentalProgressBar){
        let percent=(newTotal/appState.maxQuestions)*100;
        dom.displays.mentalProgressBar.style.width=percent+"%";
    }
    let answerHtml="";
    if(window.katex){
        try{
            answerHtml=window.katex.renderToString(correct,{throwOnError:false,displayMode:false});
        }
        catch(e){
            console.warn("KaTeX rendering failed, falling back to plain text",e);
            answerHtml=correct;
        }
    }
    else{
        answerHtml=correct;
    }
    dom.displays.answerResults.innerHTML=isCorrect
        ?'<div class="result-success">Correct! <span class="katex-answer">' + answerHtml + '</span></div>'
        :'<div class="result-error">Incorrect. The answer was <span class="katex-answer">' + answerHtml + '</span></div>';
    dom.displays.answerResults.className=isCorrect?"results-display correct":"results-display incorrect";
    dom.displays.answerResults.classList.add(isCorrect?"correct-flash":"incorrect-flash");
    setTimeout(()=>dom.displays.answerResults?.classList.remove(isCorrect?"correct-flash":"incorrect-flash"),300);
    if(dom.buttons.copyAnswerBtn){dom.buttons.copyAnswerBtn.classList.remove("hidden");dom.buttons.copyAnswerBtn.style.display="";}
    dom.inputs.userAnswer.value="";
    ui.updatePreview();
    saveSessionSnapshot();
    if(newTotal>=appState.maxQuestions&&!appState.unlimitedMode){
        endMentalSession().catch((err:unknown)=>console.error("endMentalSession failed:",err));
        return;
    }
    if(activeVariant==="sprint"){
        appState.timeLeft=settings.settings.timer;
        ui.updateTimerDisplay();
    }
    // An incorrect verdict gets a longer beat before the next question, because
    // the learner is reading the answer rather than confirming one they knew.
    scheduleNextQuestion(isCorrect?settings.settings.autoCheckDelay:Math.max(3000,settings.settings.autoCheckDelay));
    }
    finally{
        appState.answering=false;
    }
}
export async function handleMcqChoice(choice: string): Promise<void>{
    await handleMentalAnswer(choice);
}
export function startMentalSession(): void{
    if(!appState.selectedTopic&&!appState.mentalShuffle){
        ui.showNotification("Please select a topic or enable shuffle","warning");
        return;
    }
    if(appState.mentalShuffle&&!topicsModule.pickRandomTopic()){
        ui.showNotification("No topics available in current scope","warning");
        return;
    }
    if(appState.mentalNextQuestionTimeout){
        clearTimeout(appState.mentalNextQuestionTimeout);
        appState.mentalNextQuestionTimeout=null;
    }
    nextQuestionPending=false;
    let variant=settings.settings.mentalVariant;
    activeVariant=variant==="focus"?"focus":variant==="quiz"?"quiz":variant==="competition"?"competition":"sprint";
    quizRecords=[];
    appState.unlimitedMode=dom.inputs.unlimitedToggle?.checked??false;
    if(activeVariant==="competition") appState.unlimitedMode=false;
    if(dom.inputs.unlimitedToggle){
        dom.inputs.unlimitedToggle.disabled=true;
        dom.inputs.unlimitedToggle.setAttribute("aria-disabled","true");
    }
    if(dom.displays.statisticsPanel)dom.displays.statisticsPanel.classList.remove("hidden");
    appState.totalTimeSpent=0;
    appState.answeredQuestionsCount=0;
    appState.currentQuestionStartTime=null;
    ui.updateStatistics();
    appState.sessionActive=true;
    appState.sessionPaused=false;
    appState.sessionScore={correct:0,total:0};
    appState.maxQuestions=settings.settings.maxQuestions;
    if(activeVariant==="quiz"){
        appState.timeLeft=Math.max(1,settings.settings.timer*settings.settings.maxQuestions);
    }
    else if(activeVariant==="competition"){
        activePreset=competitionPreset(settings.settings.competitionPreset);
        appState.maxQuestions=activePreset.questions;
        appState.timeLeft=activePreset.seconds;
    }
    else{
        appState.timeLeft=settings.settings.timer;
    }
    ui.updateScoreDisplay();
    ui.updateTimerDisplay();
    if(dom.displays.mentalProgressBar)dom.displays.mentalProgressBar.style.width="0%";
    ui.updateProgressBar();
    if(appState.unlimitedMode){
        if(dom.displays.mentalProgressBar)dom.displays.mentalProgressBar.classList.add("hidden");
    }
    else{
        if(dom.displays.mentalProgressBar)dom.displays.mentalProgressBar.classList.remove("hidden");
    }
    if(activeVariant==="focus"||(activeVariant==="sprint"&&appState.unlimitedMode)){
        if(dom.displays.timerDisplay)dom.displays.timerDisplay.classList.add("hidden");
    }
    else{
        if(dom.displays.timerDisplay)dom.displays.timerDisplay.classList.remove("hidden");
    }
    if(activeVariant==="quiz"||activeVariant==="competition"){
        if(dom.help?.showHintBtn)dom.help.showHintBtn.classList.add("hidden");
        if(dom.help?.showSolutionBtn)dom.help.showSolutionBtn.classList.add("hidden");
    }
    if(activeVariant!=="focus")startTimer();
    ui.disableTopicSelection(true);
    topicsModule.setTopicFiltersDisabled(true);
    ui.disableModeButtons(true);
    ui.disableDifficulty(true);
    ui.setSessionButton(true);
    generateNextMentalQuestion().catch((err:unknown)=>console.error("generateNextMentalQuestion failed:",err));
}
export function pauseMentalSession(): void{
    if(!appState.sessionActive)return;
    appState.sessionPaused=!appState.sessionPaused;
    if(dom.buttons.pauseSessionBtn){
        dom.buttons.pauseSessionBtn.innerHTML=appState.sessionPaused
            ?'<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'
            :'<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
        dom.buttons.pauseSessionBtn.setAttribute("aria-label",appState.sessionPaused?"Resume":"Pause");
    }
    if(dom.inputs.userAnswer)dom.inputs.userAnswer.disabled=appState.sessionPaused||!questionState.hasQuestion;
    if(appState.sessionPaused){
        // The delay to the next question is stopped, not forgotten: resuming
        // re-arms it. A timeout that fired while paused used to do nothing and
        // clear itself, which left the session waiting for a learner who could
        // not answer because the question never came.
        if(appState.mentalNextQuestionTimeout){
            clearTimeout(appState.mentalNextQuestionTimeout);
            appState.mentalNextQuestionTimeout=null;
        }
    }
    else if(nextQuestionPending){
        scheduleNextQuestion(0);
    }
    ui.updateUIState();
}
/**
 * Skips the current question. In a competition the skip counts toward the
 * question count as unanswered, awards no points and subtracts none.
 */
export function skipMentalQuestion(): void{
    if(!questionState.hasQuestion)return;
    if(!appState.sessionActive||appState.sessionPaused)return;
    if(appState.answering)return;
    clearNextQuestion();
    mentalQuestionToken++;
    questionState.hasQuestion=false;
    if(dom.inputs.userAnswer)dom.inputs.userAnswer.disabled=true;
    ui.updateUIState();
    if(dom.displays.answerResults){
        dom.displays.answerResults.innerHTML='<div class="result-info">Skipped</div>';
        dom.displays.answerResults.className="results-display";
    }
    appState.currentQuestionStartTime=null;
    let newTotal=appState.sessionScore.total+1;
    appState.sessionScore={correct:appState.sessionScore.correct,total:newTotal};
    ui.updateScoreDisplay();
    ui.updateProgressBar();
    if(dom.displays.mentalProgressBar){
        let percent=(newTotal/appState.maxQuestions)*100;
        dom.displays.mentalProgressBar.style.width=percent+"%";
    }
    if(newTotal>=appState.maxQuestions&&!appState.unlimitedMode){
        endMentalSession().catch((err:unknown)=>console.error("endMentalSession failed:",err));
        return;
    }
    if(activeVariant==="sprint"){
        appState.timeLeft=settings.settings.timer;
        ui.updateTimerDisplay();
    }
    saveSessionSnapshot();
    scheduleNextQuestion(settings.settings.autoCheckDelay);
}
export function stopMentalSession(): void{
    endMentalSession().catch((err:unknown)=>console.error("endMentalSession failed:",err));
}
export async function endMentalSession(): Promise<void>{
    if(!appState.sessionActive)return;
    clearNextQuestion();
    ui.clearAllTimeouts();
    mentalQuestionToken++;
    appState.sessionActive=false;
    appState.sessionPaused=false;
    useStorage().then(store=>store.remove(SESSION_STORAGE_KEY)).catch((err:unknown)=>console.warn("Failed to clear session snapshot",err));
    if(dom.displays.mentalProgressBar)dom.displays.mentalProgressBar.style.width="0%";
    ui.updateProgressBar();
    if(dom.displays.statisticsPanel)dom.displays.statisticsPanel.classList.add("hidden");
    if(dom.displays.timerDisplay)dom.displays.timerDisplay.classList.remove("hidden");
    if(dom.help?.showHintBtn)dom.help.showHintBtn.classList.remove("hidden");
    if(dom.help?.showSolutionBtn)dom.help.showSolutionBtn.classList.remove("hidden");
    ui.disableTopicSelection(false);
    topicsModule.setTopicFiltersDisabled(false);
    ui.disableModeButtons(false);
    ui.disableDifficulty(false);
    ui.setSessionButton(false);
    if(dom.inputs.unlimitedToggle){
        dom.inputs.unlimitedToggle.disabled=false;
        dom.inputs.unlimitedToggle.removeAttribute("aria-disabled");
    }
    if(dom.inputs.userAnswer){
        dom.inputs.userAnswer.disabled=true;
        dom.inputs.userAnswer.value="";
        dom.inputs.userAnswer.setAttribute("aria-disabled","true");
    }
    if(dom.buttons.checkAnswerButton){
        dom.buttons.checkAnswerButton.disabled=true;
        dom.buttons.checkAnswerButton.setAttribute("aria-disabled","true");
    }
    let mentalCheck=dom.getElement<HTMLButtonElement>("mental-check-answer");
    if(mentalCheck){
        mentalCheck.disabled=true;
    }
    let competitionPointsLine="";
    if(activeVariant==="competition"&&activePreset.id==="uil"){
        competitionPointsLine="Competition points: "+competitionPoints(activePreset);
    }
    if(dom.displays.answerResults){
        if(activeVariant==="quiz"||activeVariant==="competition"){
            renderQuizResults(dom.displays.answerResults,competitionPointsLine);
        }
        else{
            dom.displays.answerResults.innerHTML='<div class="empty-state"><p>Session finished. Switch back to Mental and press Start Session to play again.</p></div>';
        }
        dom.displays.answerResults.className="results-display";
    }
    if(dom.buttons.copyAnswerBtn)dom.buttons.copyAnswerBtn.classList.add("hidden");
    if(dom.displays.expectedFormatDiv)dom.displays.expectedFormatDiv.textContent="";
    let finishedMessage='Session finished! Score: ' + appState.sessionScore.correct + '/' + appState.sessionScore.total;
    if(competitionPointsLine) finishedMessage+='. '+competitionPointsLine;
    ui.showNotification(finishedMessage,'info');
    if(isTauri()){
        await promptSaveScore();
        await updateLeaderboard();
    }
    activeVariant="sprint";
}
export async function promptSaveScore(): Promise<void>{
    let topic=appState.selectedTopic;
    if(!topic){
        ui.showNotification("No topic selected. Score not saved.","warning");
        return;
    }
    if(!isTauri()){
        ui.showNotification("Score saving is only available in the desktop app.","info");
        return;
    }
    try{
        await saveScore({
            topic:topic,
            score:appState.sessionScore.correct,
            total:appState.sessionScore.total,
            difficulty:appState.currentDifficulty,
            date:new Date().toISOString()
        });
        ui.showNotification("Score saved!","info");
        await updateLeaderboard();
    }
    catch(err){
        console.error("Save score error details:",err);
        let errorMsg="Failed to save score";
        if(typeof err==="string") errorMsg = err;
        else if(err && typeof err==="object" && "message" in err) errorMsg = (err as {message: string}).message;
        ui.showNotification(errorMsg,"warning");
    }
}
export async function updateLeaderboard(): Promise<void>{
    if(!dom.displays.leaderboardContent)return;
    if(!isTauri()){
        dom.displays.leaderboardContent.innerHTML='<div class="empty-state"><p>Leaderboard is only available in the desktop app.</p></div>';
        return;
    }
    try{
        let scores=await loadScores();
        if(!scores||scores.length===0){
            dom.displays.leaderboardContent.innerHTML='<div class="empty-state"><svg width="48" height="48" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L15 9H22L16 14L19 21L12 16.5L5 21L8 14L2 9H9L12 2Z"/></svg><p>No scores yet. Complete a mental session to see your results.</p></div>';
            if(dom.session.leaderboardCard)dom.session.leaderboardCard.classList.add("hidden");
            return;
        }
        let recent=scores.slice(0,10);
        let html='<div style="display:flex; flex-direction:column; gap:var(--spacing-xs);">';
        for(const s of recent){
            let name=topicsModule.topicName(s.topic);
            html+='<div class="leaderboard-item" data-id="' + s.id + '"><span>' + name + ' (' + s.difficulty + ')</span><div style="display:flex; gap:8px; align-items:center;"><span class="leaderboard-score">' + s.score + '/' + s.total + '</span><button class="icon-button delete-score-btn" data-id="' + s.id + '" style="width:20px; height:20px;">✕</button></div></div>';
        }
        html+='</div>';
        dom.displays.leaderboardContent.innerHTML=html;
        let deleteHandler=async (e: Event)=>{
            let target=e.target as HTMLElement;
            if(!target.classList.contains("delete-score-btn")) return;
            e.stopPropagation();
            let id=parseInt(target.getAttribute("data-id")||"0");
            if(id && confirm("Delete this score entry?")){
                try{
                    await deleteScore(id);
                    ui.showNotification("Score deleted","info");
                    await updateLeaderboard();
                }
                catch(err){
                    console.error("Delete failed:",err);
                    ui.showNotification("Failed to delete score","warning");
                }
            }
        };
        if(_previousDeleteHandler) dom.displays.leaderboardContent.removeEventListener("click",_previousDeleteHandler);
        _previousDeleteHandler=deleteHandler;
        dom.displays.leaderboardContent.addEventListener("click",deleteHandler);
        if(dom.session.leaderboardCard){
            dom.session.leaderboardCard.classList.remove("hidden");
            dom.session.leaderboardCard.style.display="block";
        }
    }
    catch(err){
        console.error("Failed to load leaderboard:",err);
        dom.displays.leaderboardContent.innerHTML='<div class="empty-state"><p>Failed to load scores</p></div>';
    }
}

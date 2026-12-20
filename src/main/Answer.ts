import{dom}from"./core/DomRegistry";
import{appState}from"./core/StateStore";
import{questionState}from"./core/QuestionState";
import * as settings from"./Settings";
import * as ui from"./Ui";
import * as generation from"./Generation";
import{savePerformance}from"./services/Backend";
import{effectivePersistence}from"./Settings";
import{latexToPlain}from"./AnswerFormat";
import{adaptiveAvailable}from"../utils/envUtils";
let _audioCtx: AudioContext|null=null;
export function getAudioContext(): AudioContext{
    if(!_audioCtx){
        _audioCtx=new AudioContext();
    }
    return _audioCtx;
}
let mathjs: any=null;
async function ensureMathjs(): Promise<void>{
    if(mathjs) return;
    mathjs=await import("mathjs");
}
let questionStartTime: number = 0;
export function startQuestionTimer(): void{
    questionStartTime = performance.now();
}
export function getResponseTime(): number{
    return Math.round(performance.now() - questionStartTime);
}
function detectErrorType(userAnswer: string, correctAnswer: string, topicId: string): string | null{
    if (topicId === 'rational_eq'){
        if (!userAnswer.includes('/')) return 'no_common_denominator';
        if (userAnswer.includes('+') && !correctAnswer.includes('+')) return 'sign_error';
    }
    if (topicId === 'linear_eq'){
        if (userAnswer.includes('-') && !correctAnswer.includes('-')) return 'sign_error';
    }
    if (topicId === 'quadratic_eq'){
        if (userAnswer.includes('^2') && !correctAnswer.includes('^2')) return 'missing_exponent';
    }
    return null;
}
let knownTokens=new Set<string>(["pi", "theta", "alpha", "beta", "gamma", "delta", "epsilon", "lambda", "mu", "nu", "xi", "rho", "sigma", "tau", "phi", "chi", "psi", "omega", "ln", "exp", "inf", "sin", "cos", "tan", "cot", "sec", "csc", "log", "sqrt", "asin", "acos", "atan", "sinh", "cosh", "tanh"]);
function sanitize(s: string): string{
    s=s.toLowerCase();
    s=s.replace(/−/g,'-');
    s=s.replace(/√/g,'sqrt').replace(/∞/g,'inf').replace(/[°˚]/g,'');
    // A mixed number and a percentage are forms a learner types, so they are
    // rewritten into the arithmetic they denote before the implicit-multiplication
    // rules can read "1 1/2" as "11/2".
    s=s.replace(/(\d+)\s+(\d+)\s*\/\s*(\d+)/g,'($1+$2/$3)');
    s=s.replace(/(\d+(?:\.\d+)?)\s*%/g,'($1/100)');
    s=s.replace(/(\d+(?:\.\d+)?)\s*(cm|mm|km|kg|mg|ml|min|mph|kmh|m\/s|km\/h|ft|in|yd|mi|lbs?|oz|m|g|s|h)$/g,'$1');
    // The function is closed here rather than left open: "sin x" used to become
    // "sin(x", which nothing can parse. The argument may be a name such as theta,
    // because a Greek letter is rewritten to its name before this runs.
    s=s.replace(/(sin|cos|tan|cot|sec|csc|log|ln|exp|sqrt|arcsin|arccos|arctan|sinh|cosh|tanh)\s+([a-z]+|[0-9]+(?:\.[0-9]+)?[a-z]*)/g,'$1($2)');
    // A variable multiplied by a Greek letter keeps its multiplication sign:
    // "n pi" is n*pi, while "cos theta" has already become cos(theta).
    s=s.replace(/([a-z0-9])\s+(pi|theta|alpha|beta|gamma|delta|epsilon|lambda|mu|nu|xi|rho|sigma|tau|phi|chi|psi|omega)\b/g,'$1*$2');
    s=s.replace(/\s+/g,'');
    // "4ac" is 4*a*c in the notation the curriculum prints, but a name such as
    // "pi" or "sin" is one token. Only a two-letter run after a number or a
    // multiplication sign is split, which is the shape a coefficient produces.
    s=s.replace(/(\d|\*)([a-z]{2})(?=[+\-*/^)]|$)/g,(_,prefix,run)=>{
        if(knownTokens.has(run)) return prefix+run;
        return prefix+run[0]+"*"+run[1];
    });
    s=s.replace(/\^{/g,'^(').replace(/}/g,')');
    s=s.replace(/\*\*/g,'^');
    s=s.replace(/\b(sin|cos|tan|cot|sec|csc|log(?!10)|ln|exp|sqrt|arcsin|arccos|arctan|sinh|cosh|tanh)(\d+[a-z]*)/g,'$1($2)');
    s=s.replace(/(\d)([a-z])/g,'$1*$2');
    s=s.replace(/([a-z])(\d)/g,'$1*$2');
    s=s.replace(/\)(?=\()/g,')*');
    s=s.replace(/1\*([a-z\(])/g,'$1');
    s=s.replace(/\\?(sin|cos|tan|cot|sec|csc|log|ln|exp|sqrt|arcsin|arccos|arctan|sinh|cosh|tanh)/g,'$1');
    s=s.replace(/log\*10/g,'log10');
    s=s.replace(/\barcsin\b/g,'asin');
    s=s.replace(/\barccos\b/g,'acos');
    s=s.replace(/\barctan\b/g,'atan');
    // A bare log is base 10 in this curriculum. ln stays the natural logarithm,
    // where mapping both to the same token made ln(8) and log(8) one answer.
    s=s.replace(/\blog\b/g,'log10');
    return s;
}
/**
 * Reports whether a key names an integration constant. Dropping constant terms is
 * only defensible for an indefinite integral, where the constant is arbitrary;
 * anywhere else it turns "2x+1" and "2x+99" into the same answer.
 *
 * @param value - The key or alternate spelling.
 * @returns True when the answer ends in a lone c or k term.
 */
function hasIntegrationConstant(value: string): boolean{
    return /(?:^|[+\-])\s*[ck]\s*\.?\s*$/i.test(value.trim());
}
function removeConstants(s: string): string{
    let withPlus=s.replace(/-/g,'+-');
    let terms=withPlus.split('+').filter(t=>t!=='');
    let isConstant=(term: string): boolean=>{
        term=term.replace(/^[+-]/,'');
        if (term==='') return false;
        return /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(term)||
               term==='pi'||term==='e';
    };
    let nonConstantTerms=terms.filter(t=>!isConstant(t));
    nonConstantTerms=nonConstantTerms.filter(t=>!/^[+-]?[ck]$/.test(t.replace(/[+-]/,'')));
    let result=nonConstantTerms.join('+');
    return result || s;
}
function toDecimal(s: string): string{
    // Handle fractions from \frac conversion: (1)/(2) -> 0.5, exclude ^ prefix for x^1/2
    return s.replace(/(^|[+\-*\/\(])(\d+) ?\)?\/\(? ?(\d+)([+\-*\/\)]|$)/g,(_,pre,num,den,post)=>{
        let val=Number(num)/Number(den);
        return pre+val+post;
    });
}
function toTerms(s: string): string[]{
    // Only replace - with +- outside of parentheses to avoid garbling sub-expressions
    let result:string[]=[];
    let depth=0;
    let current='';
    for(let i=0;i<s.length;i++){
        let ch=s[i];
        if(ch==='(')depth++;
        else if(ch===')')depth--;
        if(ch==='-'&&depth===0){
            if(current)result.push(current);
            current='-';
        }
        else if(ch==='+'&&depth===0){
            if(current)result.push(current);
            current='';
        }
        else{
            current+=ch;
        }
    }
    if(current)result.push(current);
    // Clean up leading +
    result=result.map(t=>t.replace(/^\+/,'')).filter(t=>t!=='');
    result.sort();
    return result;
}
function tryEvaluate(expr: string): any{
    let normalized=expr.replace(/<([^>]*)>/g,'[$1]');
    normalized=normalized.replace(/−/g,'-');
    try{
        return mathjs.evaluate(normalized);
    }catch{
        return null;
    }
}
/**
 * Collects the distinct free symbols of an expression, so that a comparison can
 * confirm both sides range over the same variables before it samples them.
 *
 * @param expr The expression to inspect.
 * @returns The distinct symbol names, or an empty array when the expression
 *          cannot be parsed or contains no symbols.
 */
function freeSymbols(expr: string): string[]{
    try{
        let names:string[]=mathjs.parse(expr)
            .filter((node:any)=>node.isSymbolNode)
            .map((node:any)=>node.name);
        return [...new Set(names)];
    }catch{
        /* v8 ignore next -- mathjs.parse runs on the same string mathjs.simplify just parsed above, so it cannot fail here */
        return [];
    }
}
/**
 * Rewrites the LaTeX a generator printed into the plain expression the
 * comparison below can read.
 *
 * @param s - The LaTeX or plain text.
 * @returns The plain equivalent.
 */
function convertLatex(s: string): string{
    // A matrix environment has to be read before the shared rewrite below, which
    // removes the braces that delimit it.
    s=s.replace(/\\begin\{pmatrix\}([\s\S]*?)\\end\{pmatrix\}/g,(_,content)=>{
        let rows=content.split('\\\\').map((row:string)=>row.trim());
        let matrixRows=rows.map((row:string)=>{
            let cells=row.split('&').map((cell:string)=>cell.trim());
            return '['+cells.join(',')+']';
        });
        return '['+matrixRows.join(',')+']';
    });
    return latexToPlain(s).replace(/−/g,'-');
}
/**
 * Reports whether two sanitized expressions denote the same thing, which is the
 * comparison a whole answer and one side of an equation are both graded with.
 *
 * **Supported Features:**
 * - Identical text after sanitization.
 * - Fraction ↔ decimal equivalence: `1/2` ↔ `0.5`.
 * - Commutative addition: term order does not matter.
 * - Numeric evaluation for constant expressions, including vectors.
 * - Math.js structural simplification, e.g. `sin^2(x)+cos^2(x)` ↔ `1`.
 * - Numerical sampling when both sides range over the same single free
 *   variable. A constant but non-zero difference is a different expression and is
 *   rejected.
 *
 * @param sanA - The first expression, already sanitized.
 * @param sanB - The second expression, already sanitized.
 * @returns True when the two are the same answer.
 */
function sameExpression(sanA: string, sanB: string): boolean{
    if (sanA===sanB) return true;
    // Decimal conversion
    if (toDecimal(sanA)===toDecimal(sanB)) return true;
    // Term-by-term comparison
    if (toTerms(sanA).join('+')===toTerms(sanB).join('+')) return true;
    // Numeric evaluation for constants (including vectors)
    let valA=tryEvaluate(sanA);
    let valB=tryEvaluate(sanB);
    if (valA!==null && valB!==null){
        if (Array.isArray(valA) && Array.isArray(valB)){
            if (valA.length===valB.length){
                let allMatch=true;
                for (let i=0;i<valA.length;i++){
                    if (Math.abs(valA[i]-valB[i])>=1e-12){
                        allMatch=false;
                        break;
                    }
                }
                if (allMatch) return true;
            }
        }
        else if (typeof valA==='number' && typeof valB==='number'){
            if (Math.abs(valA-valB)<1e-12) return true;
        }
    }
    try{
        let simpA=mathjs.simplify(sanA).toString().replace(/\s+/g,'');
        let simpB=mathjs.simplify(sanB).toString().replace(/\s+/g,'');
        if (simpA===simpB) return true;
        // The free symbols are taken from both sides and must match as
        // sets. Sampling a variable that appears on only one side leaves
        // the other expression undefined at every point, so the
        // comparison silently decided nothing.
        let varsA=freeSymbols(sanA);
        let varsB=freeSymbols(sanB);
        if (varsA.length!==varsB.length||!varsA.every(v=>varsB.indexOf(v)>=0)){
            return false;
        }
        if (varsA.length===1){
            let varName=varsA[0];
            let points=[0.5,1,2,3,Math.PI/4,Math.E];
            let match=true;
            for (let x of points){
                try{
                    let scope={[varName]:x};
                    let lv=mathjs.evaluate(sanA,scope);
                    let rv=mathjs.evaluate(sanB,scope);
                    if (!Number.isFinite(lv)||!Number.isFinite(rv)||Math.abs(lv-rv)>=1e-12){
                        match=false;
                        break;
                    }
                }
                catch(e){
                    match=false;
                    break;
                }
            }
            if (match) return true;
        }
    }
    catch(e){
        console.warn("Math.js evaluation failed in side comparison",e);
    }
    return false;
}
/**
 * Reports whether two answer spellings mean the same thing, allowing for the
 * notation a generator printed and the notation a learner typed.
 *
 * @param exprA - The first spelling.
 * @param exprB - The second spelling.
 * @param allowConstantOffset - Whether an arbitrary additive constant may differ,
 *                              which is only true for an indefinite integral.
 * @returns True when the two are the same answer.
 */
function compareExpressions(exprA: string, exprB: string, allowConstantOffset: boolean=false): boolean{
    if (exprA===exprB) return true;
    // Convert LaTeX in both expressions, then sanitize both
    let sanA=sanitize(convertLatex(exprA));
    let sanB=sanitize(convertLatex(exprB));
    if (sameExpression(sanA, sanB)) return true;
    if (!allowConstantOffset) return false;
    // An integration constant is the one constant the hint ladder invites a
    // learner to add, so the constant terms come off and the comparison runs
    // again. It is never the first attempt: dropping a constant from one side
    // only turned "x^2+2x" into a different expression from "(x+1)^2", and it
    // also made "2x+1" and "2x+99" the same answer everywhere else.
    let funcA=removeConstants(sanA);
    let funcB=removeConstants(sanB);
    return funcA===funcB||sameExpression(funcA, funcB);
}
/**
 * Reports whether the right-hand side of an equation is a value both sides agree
 * on, which is decided numerically because "5^2" and "25" are the same number
 * rather than the same expression.
 *
 * @param userSide - What the learner wrote on the right.
 * @param correctSide - What the key says the right side is.
 * @returns True when the two are the same value.
 */
function compareConstantSides(userSide: string, correctSide: string): boolean{
    try{
        let varsUser=mathjs.parse(userSide).filter((node:any)=>node.isSymbolNode).length;
        let varsCorrect=mathjs.parse(correctSide).filter((node:any)=>node.isSymbolNode).length;
        if (varsUser===0 && varsCorrect===0){
            return Math.abs(mathjs.evaluate(userSide)-mathjs.evaluate(correctSide))<1e-12;
        }
    }
    catch(e){
        console.warn("Numeric evaluation of right side failed",e);
    }
    return false;
}
/**
 * Splits an equation into its two sides, or reports that it is not one. More
 * than one equals sign is not an equation the app prints; accepting the first
 * two parts of "x=2=999" as if the rest were not there marked a malformed answer
 * correct.
 *
 * @param value - The answer or key.
 * @returns The two trimmed sides, or null.
 */
function equationSides(value: string): [string, string]|null{
    let parts=value.split('=');
    if (parts.length!==2) return null;
    let left=parts[0].trim();
    let right=parts[1].trim();
    if (!left||!right) return null;
    return [left, right];
}
/**
 * Compares two equations. The sides are tried first, because a key printed as
 * `y=2x+1` should be graded against that spelling directly, and then the
 * difference between the two sides is compared, which recognizes `x+3=5` and
 * `x=2` as the same equation.
 *
 * @param answer - What the learner wrote.
 * @param key - The key or its alternate.
 * @param allowConstantOffset - Whether an arbitrary additive constant may differ.
 * @returns True when the equations have the same solution set.
 */
function sameEquation(answer: string, key: string, allowConstantOffset: boolean): boolean{
    let user=equationSides(answer);
    let expected=equationSides(key);
    if (!user||!expected) return false;
    if (compareExpressions(user[0], expected[0], allowConstantOffset)
        &&(compareConstantSides(user[1], expected[1])||compareExpressions(user[1], expected[1], allowConstantOffset))){
        return true;
    }
    return compareExpressions("("+user[0]+")-("+user[1]+")","("+expected[0]+")-("+expected[1]+")",allowConstantOffset);
}
/** Options that change how strictly an answer is graded, all of them optional. */
export interface GradeOptions{
    /** The prompt's stated format, used to decide whether a numeric tolerance is fair. */
    expectedFormat?: string;
    /** Whether an additive constant may differ, which is only true of an integral. */
    allowConstantOffset?: boolean;
}
/**
 * Reads the right-hand side of a named solution such as `y = C e^{2x}` or
 * `P(t) = ...`, so a learner who follows the prompt's own format is not marked
 * wrong for typing the left-hand side the prompt asked for.
 *
 * @param value - The answer text.
 * @returns The right-hand side when the left is a single variable or function name.
 */
function assignmentRightSide(value: string): string|null{
    let parts=value.split("=");
    if (parts.length!==2) return null;
    let left=parts[0].trim();
    let right=parts[1].trim();
    if (!right) return null;
    if (!/^[A-Za-z][A-Za-z0-9_']*(?:\s*\([A-Za-z0-9_']*\))?$/.test(left)) return null;
    return right;
}
/**
 * Grades a typed answer against the key and the alternate spelling of the key.
 * The single-question flow and the mental session both come through here, so an
 * answer accepted in one mode is accepted in the other.
 *
 * **Comparison Pipeline:**
 * 1. **Whole Answer** – The answer is compared against the key and then against
 *    the alternate spelling.
 * 2. **Equation Comparison** – When the answer and the key are both equations
 *    with exactly one equals sign, each side is compared and the difference
 *    between the sides is compared, which recognizes a rearranged equation. The
 *    alternate spelling is tried the same way.
 * 3. **Numeric Comparison** – As a last step `Settings.isAnswerCorrect` decides,
 *    which is the exact-fraction, rounded-value and degree-marked comparison. The
 *    key is handed to it exactly as the generator printed it, because
 *    `latexToPlain` is the one place that decides an answer's spelling and
 *    rewriting the key first is what used to turn `45^{\circ}` into `45^(circ)`.
 *
 * @param userInput - What the learner typed.
 * @param correct - The answer key.
 * @param alternate - An equivalent spelling of the key, if the topic has one.
 * @param options - Optional grading strictness.
 * @returns True when the answer is right.
 */
export async function gradeAnswer(userInput: string, correct: string, alternate?: string, options?: GradeOptions): Promise<boolean>{
    let answer=userInput.trim();
    if (!answer) return false;
    await ensureMathjs();
    let alt=alternate&&alternate!==""?alternate:"";
    let allowConstantOffset=options?.allowConstantOffset??(hasIntegrationConstant(correct)||(alt!==""&&hasIntegrationConstant(alt)));
    let expectedFormat=options?.expectedFormat??questionState.expectedFormat;
    if (compareExpressions(answer, correct, allowConstantOffset)) return true;
    if (alt!==""&&compareExpressions(answer, alt, allowConstantOffset)) return true;
    let answerRhs=assignmentRightSide(answer);
    if (answerRhs!==null&&!correct.includes("=")){
        if (compareExpressions(answerRhs, correct, allowConstantOffset)) return true;
        if (alt!==""&&compareExpressions(answerRhs, alt, allowConstantOffset)) return true;
    }
    let correctRhs=assignmentRightSide(correct);
    if (correctRhs!==null&&!answer.includes("=")){
        if (compareExpressions(answer, correctRhs, allowConstantOffset)) return true;
        if (alt!==""){
            let altRhs=assignmentRightSide(alt);
            if (altRhs!==null&&compareExpressions(answer, altRhs, allowConstantOffset)) return true;
        }
    }
    if (/percent|percentage|%/i.test(expectedFormat)){
        let answerPlain=answer.replace(/\s*\\?%$/,"");
        let correctPlain=correct.replace(/\s*\\?%$/,"");
        let altPlain=alt.replace(/\s*\\?%$/,"");
        if (answerPlain!==answer||correctPlain!==correct||altPlain!==alt){
            if (compareExpressions(answerPlain, correctPlain, allowConstantOffset)) return true;
            if (alt!==""&&compareExpressions(answerPlain, altPlain, allowConstantOffset)) return true;
        }
    }
    if (answer.includes('=')&&correct.includes('=')){
        if (sameEquation(answer, correct, allowConstantOffset)) return true;
        if (alt!==""&&alt.includes('=')&&sameEquation(answer, alt, allowConstantOffset)) return true;
        return false;
    }
    // A single expression is compared by the same routine an equation side uses.
    // One side carrying an equals sign and the other not used to be rejected
    // outright, which marked "x=5" wrong against a key of "5" that the learner had
    // answered correctly; that spelling still reaches Settings below.
    return await settings.isAnswerCorrect(answer, correct, alternate, expectedFormat);
}
/**
 * Validates the user's answer against the expected correct answer.
 * This function performs a comprehensive, multi‑stage equivalence check between the user input
 * and the pre‑computed correct answer (and its alternate form) for the currently displayed
 * integration question. It is designed to handle an extremely wide range of edge cases and
 * mathematical notations, ensuring robust and accurate validation.
 *
 * @param userInput Optional answer string. If not provided, reads from the textarea.
 *
 * **Supported Features:**
 * - Whitespace normalization, case insensitivity.
 * - Multiple exponent notations: `x^2`, `x^{2}`, `x**2`.
 * - Implicit multiplication: `2x` ↔ `2*x`, `(x)(y)` ↔ `x*y`.
 * - Trigonometric functions: `sin`, `\sin`, `sin(x)`, `sin x`, `sin^2 x` etc.
 * - Inverse trigonometric and hyperbolic functions.
 * - Integration constant: optional `+C`, `+c`, `+K` when the key is an indefinite integral; a
 *   constant is never ignored anywhere else.
 * - Commutative addition: term order does not matter.
 * - Fraction ↔ decimal equivalence: `1/2` ↔ `0.5`.
 * - Algebraic equivalence: e.g., `(x+1)^2` ↔ `x^2+2x+1` (if math.js is available).
 * - Functional equivalence for indefinite integrals: checks if expressions differ by a constant.
 * - Numeric tolerance for the precision the prompt asked for, and none for an exact format.
 * - Parentheses normalization: `sin(x)` ↔ `sin x` (after sanitization).
 * - Special functions: `ln` is the natural log, `log` is base ten, and `arcsin` ↔ `asin`.
 * - **Equation handling:** an equation with exactly one `=` is split into two sides and each
 *   side is compared, then the difference between the sides is compared so a rearranged
 *   equation (e.g., `x+3=5` ↔ `x=2`) is recognized. The alternate spelling is tried the same way.
 * - **Coefficient 1 removal:** a leading coefficient of 1 multiplied by a variable or function
 *   (e.g., `1*ln|x|`) is normalized to `ln|x|` to match user input that omits the 1.
 * - **Vector notation:** angle‑bracket vectors like `<a,b>` are converted to `[a,b]` for evaluation,
 *   allowing numeric comparison of vector answers.
 * - **Matrix notation:** `\begin{pmatrix} a & b \\ c & d \end{pmatrix}` is converted to `[[a,b],[c,d]]` for evaluation.
 * - **LaTeX command conversion:** common LaTeX constructs (`\frac`, `\sqrt`, `\int`, etc.) are transformed
 *   into evaluable math.js expressions where possible. Non‑evaluable constructs (like `\int`, `\sum`, `\lim`)
 *   are stripped of backslashes for symbolic comparison.
 * - Invalid syntax handling: gracefully falls back to plain text display.
 *
 * The answer itself is graded by `gradeAnswer`, which documents the pipeline and is
 * the same routine the mental session grades with.
 *
 * After determining correctness, the function:
 * - Records performance data for adaptive learning (response time, error type) via Tauri.
 * - Provides audio/vibration feedback (if enabled).
 * - Displays the result with KaTeX‑formatted correct answer (using `window.katex.renderToString`).
 * - Clears the input and, in auto‑continue mode, generates the next question.
 *
 * @throws No exceptions are thrown; errors are caught and logged, with user‑friendly notifications.
 */
let checkInFlight=false;
let lastVerdict: {key: string, input: string, correct: boolean}|null=null;
/**
 * Ends the current check as far as the learner is concerned. Called once the
 * verdict is on screen, because everything after that is bookkeeping — the daily
 * set advancing and the auto-continue timer — and a guard that is still held
 * during that work swallows the next answer: the click returns silently, no
 * verdict replaces the placeholder, and the learner is told nothing at all. A
 * check that is still grading is genuinely reentrant and stays guarded; a check
 * whose verdict is already rendered is not.
 */
export function releaseCheckGuard(): void{
    checkInFlight=false;
}
export async function checkAnswer(userInput?: string): Promise<void>{
    if (checkInFlight) return;
    let retry=false;
    if (questionState.graded){
        let typed=userInput===undefined?(dom.inputs.userAnswer?.value.trim()??""):userInput.trim();
        let key=questionState.correctAnswer.correct;
        retry=lastVerdict!==null&&lastVerdict.key===key&&!lastVerdict.correct&&typed!==""&&typed!==lastVerdict.input;
        if (!retry) return;
    }
    checkInFlight=true;
    try{
        await checkAnswerImpl(userInput,retry);
    }
    finally{
        checkInFlight=false;
    }
}
async function checkAnswerImpl(userInput?: string, retry=false): Promise<void>{
    try{
        await ensureMathjs();
    }
    catch(e){
        ui.showNotification("Math engine failed to load. Please reload the app.","warning");
        return;
    }
    if (!appState.selectedTopic){
        ui.showNotification("Please select a topic and generate a question first","warning");
        return;
    }
    let topicId=appState.selectedTopic;
    if (!dom.inputs.userAnswer||!dom.displays.answerResults) return;
    if (!questionState.hasQuestion){
        dom.displays.answerResults.textContent="No question loaded. Please generate a question first.";
        dom.displays.answerResults.className="results-display incorrect";
        return;
    }
    let answer = userInput;
    if (answer === undefined){
        answer = dom.inputs.userAnswer.value.trim();
        if (!answer){
            ui.showNotification("Please enter an answer before checking","warning");
            return;
        }
    }
    let correct=questionState.correctAnswer.correct;
    let alternate=questionState.correctAnswer.alternate||"";
    let isCorrect=await gradeAnswer(answer, correct, alternate);
    let responseTime=getResponseTime();
    let errorType=!isCorrect ? detectErrorType(answer, correct, topicId) : null;
    let adaptive=adaptiveAvailable(effectivePersistence());
    // The graded key is what the learner is shown and copies. display is a
    // presentation-only spelling, so it is a fallback rather than the answer.
    let answerToDisplay=questionState.correctAnswer.correct||questionState.correctAnswer.display||"(no answer available)";
    let answerHtml='';
    if (window.katex){
        try{
            answerHtml=window.katex.renderToString(answerToDisplay,{throwOnError:false,displayMode:false});
        }catch(e){
            console.warn('KaTeX rendering failed, falling back to plain text',e);
            answerHtml=answerToDisplay;
        }
    }else{
        answerHtml=answerToDisplay;
    }
    if (isCorrect){
        dom.displays.answerResults.innerHTML=`
      <div class="result-success">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
          <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
        </svg>
        <div>
          <h3>Correct!</h3>
          <p>The answer is <span class="katex-answer">${answerHtml}</span></p>
        </div>
      </div>
    `;
        dom.displays.answerResults.className="results-display correct";
        if (dom.buttons.copyAnswerBtn){dom.buttons.copyAnswerBtn.classList.remove("hidden");dom.buttons.copyAnswerBtn.style.display="";}
        dom.displays.answerResults.classList.add("correct-flash");
        setTimeout(()=>dom.displays.answerResults?.classList.remove("correct-flash"),300);
    }
    else{
        dom.displays.answerResults.innerHTML=`
      <div class="result-error">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
          <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
        </svg>
        <div>
          <h3>Incorrect</h3>
          <p>The correct answer is <span class="katex-answer">${answerHtml}</span></p>
        </div>
      </div>
    `;
        dom.displays.answerResults.className="results-display incorrect";
        if (dom.buttons.copyAnswerBtn){dom.buttons.copyAnswerBtn.classList.remove("hidden");dom.buttons.copyAnswerBtn.style.display="";}
        dom.displays.answerResults.classList.add("incorrect-flash");
        setTimeout(()=>dom.displays.answerResults?.classList.remove("incorrect-flash"),300);
    }
    if(!appState.mcqMode){
        dom.inputs.userAnswer.value="";
        ui.updatePreview();
        dom.inputs.userAnswer.focus();
    }
    questionState.markGraded();
    lastVerdict={key:correct,input:answer,correct:isCorrect};
    // The verdict is on screen, so this check is over as far as the learner is
    // concerned. Everything below is bookkeeping — the daily set advancing and
    // the auto-continue timer — and holding the reentrancy guard across it would
    // drop the next click with no feedback at all, which is not what the guard is
    // for: it exists to stop the same answer being graded twice, and by this point
    // the answer has been graded and shown.
    releaseCheckGuard();
    if (retry){
        // A retry after a wrong answer updates the feedback card only; the
        // question was already recorded on the first attempt.
        return;
    }
    try{
        if (settings.settings.sound){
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
        if (settings.settings.vibration&&navigator.vibrate){
            navigator.vibrate(isCorrect?50:100);
        }
    }
    catch(e){
        /* v8 ignore next -- audio or vibration failures must not change a verdict that is already rendered */
        console.warn("Answer feedback failed:",e);
    }
    // The review waits for the confidence judgment rather than racing it. The
    // record is queued here and written once the learner answers the confidence
    // question, dismisses it, starts the next question, or a short timeout
    // expires, so answer N carries confidence N instead of nothing. The write
    // still only happens where the scheduler can read it back.
    // The aggregate below carries no confidence, so it is written at once.
    if (topicId&&adaptive){
        try{
            savePerformance(topicId,appState.currentDifficulty,isCorrect,responseTime,errorType).catch((e)=>{
                /* v8 ignore next -- a rejected optional performance write is logged after the verdict is already shown */
                console.warn("[Adaptive] Failed to save performance:", e);
            });
            let help=await import("./services/Help");
            help.queueReview({topicId:topicId,subSkill:questionState.subSkill,correct:isCorrect,responseMs:responseTime,difficulty:appState.currentDifficulty,errorType:errorType??undefined},adaptive);
        }
        catch(e){
            /* v8 ignore next -- only reachable if the local Help module fails to load after a verdict */
            console.warn("[Adaptive] Failed to queue the review:",e);
        }
    }
    try{
        let dashboard=await import("./Dashboard");
        dashboard.recordSessionAttempt(topicId,isCorrect);
    }
    catch(e){
        /* v8 ignore next -- defensive log for an optional session-attempt write */
        console.warn("Failed to record the session attempt:",e);
    }
    if(!isCorrect){
        try{
            let prompt=dom.displays.questionArea?.textContent?.trim()||correct;
            let mistakes=await import("./services/Mistakes");
            mistakes.recordMistake({topicId,subskill:questionState.subSkill,latex:prompt,correct,chosen:answer});
        }
        catch(e){
            /* v8 ignore next -- defensive log for the optional mistake notebook write */
            console.warn("Failed to record the mistake:",e);
        }
    }
    // Asked after the result is shown rather than before the answer is graded, so
    // the learner is judging what they actually did rather than what they hoped.
    // It is not offered when the next question is already on its way, because a
    // prompt that is replaced before it can be answered is noise.
    let dailyActive=false;
    try{
        let daily=await import("./services/DailyMode");
        dailyActive=daily.isActive();
        if (dailyActive){
            // The set advances itself, because a daily set that waits to be told to
            // continue is a session with a daily label on it.
            await daily.completeCurrent();
        }
    }
    catch(e){
        /* v8 ignore next -- defensive log for a failed optional DailyMode advance */
        console.warn("Failed to advance the daily set:",e);
    }
    try{
        if (!appState.autocontinue||!appState.mcqMode){
            let help=await import("./services/Help");
            help.ask(isCorrect, responseTime, adaptiveAvailable(effectivePersistence()));
        }
    }
    catch(e){
        /* v8 ignore next -- defensive log for an optional confidence prompt */
        console.warn("Failed to offer the confidence question:",e);
    }
    if (!dailyActive&&appState.currentMode==="single"&&appState.autocontinue){
        if (appState.autoTimeout) clearTimeout(appState.autoTimeout);
        // A wrong verdict keeps its floor so the learner can read the feedback,
        // which is the same rule the mental session applies.
        let delay=isCorrect?settings.settings.autoCheckDelay:Math.max(3000,settings.settings.autoCheckDelay);
        appState.autoTimeout=setTimeout(()=>{
            generation.generateQuestion().catch((err: unknown)=>console.error("autocontinue generateQuestion failed:",err));
            appState.autoTimeout=null;
        },delay);
    }
}
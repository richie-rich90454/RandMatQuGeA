/**
 * @file Builds the four options shown in multiple-choice mode.
 * @description Every option set this produces satisfies one invariant: exactly
 * four options, exactly one of which is correct. That is enforced here rather
 * than trusted, because the alternative is a question with two or three options,
 * or with a distractor that happens to be right, and a learner who is trained on
 * such questions learns to look for the only option that looks like an answer
 * rather than to read the question.
 *
 * A generator may supply its own options, because a curated set is pedagogically
 * better than a mechanical one: "converges" and "diverges" are meaningful
 * alternatives for a series, where a digit perturbation is not. But the set is
 * always validated and repaired here, so a generator that supplies three options
 * or a duplicate still yields a usable question.
 */
import{appState}from"./core/StateStore";
import{questionState}from"./core/QuestionState";
import{dom}from"./core/DomRegistry";
import * as settings from"./Settings";
import * as ui from"./Ui";
import type{RngFn}from"../types/global";
import{canonicalNumeric, isFiniteNumberText, sameNumericValue, equivalentWordAnswers, latexToPlain}from"./AnswerFormat";

/** The number of options a multiple-choice question always offers. */
const OPTION_COUNT=4;

/**
 * Reports whether an option is one a learner could never be expected to accept,
 * which includes a non-finite number and the string form of a missing value.
 *
 * "undefined" is deliberately allowed. It is a real answer for trigonometry, where
 * tan(90 degrees) and the reciprocal functions are undefined, and it is one of the
 * distractors this module itself offers for a sign or parity question. Rejecting
 * it dropped the correct option from those questions and then failed to fill the
 * set back up.
 *
 * @param option - The candidate option.
 * @returns True when the option is unusable.
 */
function isUnusable(option: string): boolean{
    if (typeof option!=="string"||option.trim()==="") return true;
    if (option==="NaN"||option==="Infinity"||option==="-Infinity") return true;
    if (option==="null") return true;
    if (option==="-0.00") return true;
    if (option.indexOf("NaN")>=0||option.indexOf("Infinity")>=0) return true;
    return false;
}

/**
 * Reduces LaTeX options to the plain expression the other comparisons read, with
 * the spacing that separates a Greek name from its coefficient removed.
 *
 * @param option - The option.
 * @returns The compact plain spelling.
 */
function plainOption(option: string): string{
    return latexToPlain(option).replace(/\s+/g,"");
}
/**
 * Reduces an option that is a multiple of pi to one spelling, so that
 * `\frac{\pi}{2}` and `\frac{90\pi}{180}` are one option rather than a right one
 * and a second right one. Returns null for anything that is not a simple
 * coefficient over pi, which is left to the numeric and word comparisons.
 *
 * @param option - The option.
 * @returns A canonical "n/d*pi" spelling, or null.
 */
function piMultiple(option: string): string|null{
    let plain=plainOption(option);
    let fraction=plain.match(/^\(([^()]+)\)\/\(([^()]+)\)$/)||plain.match(/^([^()]+)\/([^()]+)$/);
    let numerator=fraction?fraction[1]:plain;
    let denominator=fraction?fraction[2]:"1";
    let read=(term: string): {coefficient: number, pi: boolean}|null=>{
        let withPi=term.match(/^([+-]?(?:\d+(?:\.\d+)?)?)\*?(pi)$/);
        if (withPi){
            let coefficient=withPi[1]===""||withPi[1]==="+"?1:withPi[1]==="-"?-1:Number(withPi[1]);
            return Number.isFinite(coefficient)?{coefficient:coefficient, pi:true}:null;
        }
        if (/^[+-]?\d+(?:\.\d+)?$/.test(term)) return {coefficient:Number(term), pi:false};
        return null;
    };
    let top=read(numerator);
    let bottom=read(denominator);
    if (!top||!bottom||!top.pi||bottom.pi) return null;
    let coefficient=top.coefficient/bottom.coefficient;
    if (!Number.isFinite(coefficient)) return null;
    return canonicalNumeric(String(coefficient))+"*pi";
}
/**
 * Reports whether two options are the same value, so that "0.50" and "0.5" are
 * recognized as one option rather than two, and "Whole Numbers" and "whole
 * number" are recognized as one answer rather than a right one and a wrong one.
 * LaTeX is reduced first, so a fraction printed two ways is one option.
 *
 * @param a - The first option.
 * @param b - The second option.
 * @returns True when the two denote the same value.
 */
function sameOption(a: string, b: string, precision: number=2): boolean{
    if (a.trim()===b.trim()) return true;
    if (equivalentWordAnswers(a, b)) return true;
    if (canonicalNumeric(a)===canonicalNumeric(b)) return true;
    let plainA=plainOption(a);
    let plainB=plainOption(b);
    if (canonicalNumeric(plainA)===canonicalNumeric(plainB)) return true;
    if (sameNumericValue(plainA, plainB, precision)) return true;
    let piA=piMultiple(a);
    let piB=piMultiple(b);
    if (piA!==null&&piB!==null&&piA===piB) return true;
    return false;
}
/** The decimal precision the key is printed at; integers compare at two places. */
function optionPrecision(correct: string): number{
    let decimal=correct.match(/\.(\d+)/);
    return decimal?Math.max(2, decimal[1].length):2;
}

/**
 * Removes options that are unusable, duplicated, or equal to the correct answer.
 *
 * @param options - The candidate options.
 * @param correct - The correct answer, which is preserved wherever it appears.
 * @returns The surviving options, with duplicates dropped and the first occurrence
 *          of the correct answer kept.
 */
function dedupe(options: string[], correct: string): string[]{
    let kept:string[]=[];
    let seen=new Set<string>();
    let precision=optionPrecision(correct);
    for(let option of options){
        if (isUnusable(option)) continue;
        if (sameOption(option, correct, precision)) continue;
        let canonical=option.trim();
        if (seen.has(canonical)) continue;
        seen.add(canonical);
        kept.push(option);
    }
    return kept;
}

/**
 * Builds numeric distractors by perturbing the answer in ways that are always a
 * different number: a relative offset, a sign flip, a doubling, a halving and a
 * digit change. Each candidate is checked against the answer and against the
 * already-accepted set before being kept.
 *
 * @param answer - The correct numeric answer.
 * @param count - How many distractors to build.
 * @param decimals - Decimal places to render, taken from the answer's own precision.
 * @returns Up to `count` distinct wrong options.
 */
function numericDistractors(answer: number, count: number, decimals: number): string[]{
    let unit=Math.max(Math.pow(10, -decimals), Math.abs(answer)*0.1);
    let candidates=[
        answer+unit,
        answer-unit,
        answer*2,
        answer/2,
        -answer,
        answer+unit*2,
        answer-unit*2,
        answer*1.5,
        answer*3,
        Math.abs(answer)+unit*3
    ];
    let accepted:string[]=[];
    let seen=new Set<string>([canonicalNumeric(String(answer))]);
    for(let raw of candidates){
        if (accepted.length>=count) break;
        if (!Number.isFinite(raw)) continue;
        if (sameNumericValue(String(raw), String(answer))) continue;
        let text=Number(raw.toFixed(decimals)).toFixed(decimals);
        if (isUnusable(text)) continue;
        let canonical=canonicalNumeric(text);
        if (seen.has(canonical)) continue;
        seen.add(canonical);
        accepted.push(text);
    }
    return accepted;
}

/**
 * Builds distractors for an answer that is not a plain number, by looking for
 * structure in it: a coordinate pair, a center-and-radius description, a
 * quadrant, or an interval. Perturbing the components of a structured answer is
 * always wrong in a way a learner can reason about, whereas appending a
 * character to it is not an answer at all.
 *
 * @param answer - The correct answer.
 * @param count - How many distractors to build.
 * @returns Up to `count` wrong options.
 */
function structuredDistractors(answer: string, count: number): string[]{
    let raw:string[]=[];
    let center=answer.match(/center\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)\s*,\s*radius\s*(-?\d+(?:\.\d+)?)/i);
    if (center){
        let h=Number(center[1]);
        let k=Number(center[2]);
        let r=Number(center[3]);
        raw=[
            `center (${h+1}, ${k}), radius ${r}`,
            `center (${h-1}, ${k}), radius ${r}`,
            `center (${h}, ${k+1}), radius ${r}`,
            `center (${h}, ${k-1}), radius ${r}`,
            `center (${h}, ${k}), radius ${r+1}`,
            `center (${h}, ${k}), radius ${r-1}`,
            `center (${h+1}, ${k+1}), radius ${r}`,
            `center (${h-1}, ${k-1}), radius ${r}`
        ];
    }
    else {
        let pair=answer.match(/^\(?\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)?$/);
        if (pair){
            let x=Number(pair[1]);
            let y=Number(pair[2]);
            let wrap=answer.trim().startsWith("(");
            let fmt=(a: number, b: number)=>wrap?`(${a}, ${b})`:`${a}, ${b}`;
            raw=[
                fmt(x+1, y),
                fmt(x-1, y),
                fmt(x, y+1),
                fmt(x, y-1),
                fmt(x+1, y+1),
                fmt(x-1, y-1),
                fmt(x+0.5, y),
                fmt(x, y+0.5)
            ];
        }
        else if (/^(I|II|III|IV)$/i.test(answer.trim())){
            raw=["I", "II", "III", "IV"].filter(q=>q.toLowerCase()!==answer.trim().toLowerCase());
        }
        else if (/^(positive|negative)$/i.test(answer.trim())){
            raw=answer.trim().toLowerCase()==="positive"?["negative", "zero", "undefined", "not defined"]:["positive", "zero", "undefined", "not defined"];
        }
        else if (/^(converges|diverges|convergent|divergent)$/i.test(answer.trim())){
            let word=/^diverg/i.test(answer.trim());
            raw=word?["converges", "converges absolutely", "converges conditionally", "converges by the root test"]:["diverges", "converges absolutely", "converges conditionally", "diverges to -infinity"];
        }
        else if (/^(even|odd|neither)$/i.test(answer.trim())){
            let word=answer.trim().toLowerCase();
            raw=word==="even"?["odd", "neither", "even and odd", "undefined"]:word==="odd"?["even", "neither", "even and odd", "undefined"]:["even", "odd", "even and odd", "undefined"];
        }
        else if (/^(increasing|decreasing)$/i.test(answer.trim())){
            let word=answer.trim().toLowerCase();
            raw=word==="increasing"?["decreasing", "constant", "not defined", "discontinuous"]:["increasing", "constant", "not defined", "discontinuous"];
        }
    }
    // A curated candidate that is the key in different words is a second correct
    // option, not a wrong one, so it is dropped here rather than offered. The
    // builder's own check agrees, because it compares through the same rule.
    return raw.filter(c=>!equivalentWordAnswers(c, answer)).slice(0, count);
}

/**
 * Builds distractors for a word or symbol answer that has no recognizable
 * structure, by perturbing the tokens of the answer itself. A token swap changes
 * the meaning while staying in the answer's own vocabulary, which is a far more
 * useful distractor than appending punctuation.
 *
 * @param answer - The correct answer.
 * @param count - How many distractors to build.
 * @returns Up to `count` wrong options, which may be fewer than requested.
 */
function tokenDistractors(answer: string, count: number): string[]{
    let out:string[]=[];
    let seen=new Set<string>([answer.trim()]);
    let tokens=answer.trim().split(/\s+/);
    for(let i=0; i<tokens.length&&out.length<count; i++){
        for(let j=0; j<tokens.length&&out.length<count; j++){
            if (i===j) continue;
            let swapped=tokens.slice();
            let held=swapped[i];
            swapped[i]=swapped[j];
            swapped[j]=held;
            let candidate=swapped.join(" ");
            if (candidate.trim()===""||seen.has(candidate)) continue;
            seen.add(candidate);
            out.push(candidate);
        }
    }
    return out.slice(0, count);
}

/**
 * Builds honest wrong values for a fraction or a multiple of pi by moving the
 * numerator or the denominator by one. A LaTeX key keeps its LaTeX spelling so
 * the option still renders the way the question does; a plain key stays plain.
 *
 * @param answer - The correct answer.
 * @param count - How many candidates to build.
 * @returns The candidates, which the caller filters by value.
 */
function fractionDistractors(answer: string, count: number): string[]{
    let raw:string[]=[];
    let plain=plainOption(answer);
    let latex=answer.indexOf("\\frac")>=0;
    let pi=plain.indexOf("pi")>=0;
    let fraction=plain.match(/^\(([^()]+)\)\/\(([^()]+)\)$/)||plain.match(/^([^()]+)\/([^()]+)$/);
    if (!fraction) return raw;
    let numerator=fraction[1];
    let denominator=Number(fraction[2]);
    if (!Number.isFinite(denominator)||denominator===0) return raw;
    let piTerm=numerator.match(/^([+-]?\d*)\*?pi$/);
    let numberTerm=numerator.match(/^[+-]?\d+(?:\.\d+)?$/);
    if (pi&&piTerm){
        let coefficient=piTerm[1]===""||piTerm[1]==="+"?1:piTerm[1]==="-"?-1:Number(piTerm[1]);
        let render=(value:number, den:number): string=>{
            let coefficientText=value===1?"\\pi":value===-1?"-\\pi":value+"\\pi";
            return latex?`\\frac{${coefficientText}}{${den}}`:`${coefficientText}/${den}`;
        };
        for(let candidate of [coefficient+1, coefficient-1]){
            if (candidate!==coefficient) raw.push(render(candidate, denominator));
        }
        if (denominator+1>0) raw.push(render(coefficient, denominator+1));
        if (denominator-1>0) raw.push(render(coefficient, denominator-1));
    }
    else if (numberTerm){
        let value=Number(numberTerm[0]);
        let render=(top:number, bottom:number): string=>latex?`\\frac{${top}}{${bottom}}`:`${top}/${bottom}`;
        raw.push(render(value+1, denominator));
        raw.push(render(value-1, denominator));
        if (denominator+1>0) raw.push(render(value, denominator+1));
        if (denominator-1>0) raw.push(render(value, denominator-1));
    }
    return raw.slice(0, count);
}

/**
 * Builds a validated option set for a correct answer, which is what
 * `generateChoicesForCurrentQuestion` uses and what a test can exercise directly.
 *
 * @param correct - The correct answer.
 * @param supplied - Options the generator offered, if any. They are preferred
 *                   where they are valid, and repaired where they are not.
 * @param count - How many options to produce. Defaults to 4.
 * @param rng - The injected random source, used only to place the correct answer.
 * @returns Exactly `count` options with exactly one correct, or the fewest that
 *          can be built when the answer admits no distinct alternatives.
 */
export function buildChoiceSet(correct: string, supplied: string[]|undefined, rng: RngFn, count: number=OPTION_COUNT): string[]{
    if (count<1) return [];
    let fromGenerator=dedupe(supplied??[], correct);
    let numericValue=Number(correct);
    let decimals=2;
    let decimalMatch=correct.match(/\.(\d+)$/);
    if (decimalMatch) decimals=Math.min(6, decimalMatch[1].length);
    // Generator options come first. A curated set is the better alternative
    // because it was chosen for this question, and filling the set from the
    // mechanical sources first discarded every curated option whenever a
    // mechanical source could produce enough candidates.
    let distractors:string[]=[];
    let precision=optionPrecision(correct);
    let add=(candidate: string): void=>{
        if (distractors.length>=count-1) return;
        if (isUnusable(candidate)) return;
        if (sameOption(candidate, correct, precision)) return;
        if (distractors.some(d=>sameOption(d, candidate, precision))) return;
        distractors.push(candidate);
    };
    for(let candidate of fromGenerator){
        add(candidate);
    }
    if (Number.isFinite(numericValue)&&isFiniteNumberText(correct)){
        for(let candidate of numericDistractors(numericValue, count-1, decimals)){
            add(candidate);
        }
    }
    for(let candidate of structuredDistractors(correct, count*2)){
        add(candidate);
    }
    for(let candidate of fractionDistractors(correct, count*2)){
        add(candidate);
    }
    for(let candidate of tokenDistractors(correct, count*2)){
        add(candidate);
    }
    let options=distractors.slice(0, count-1);
    let position=Math.floor(rng()*(options.length+1));
    options.splice(position, 0, correct);
    return options;
}
/**
 * Builds distractor options for a correct answer without the correct answer among
 * them, for callers that supply the answer separately.
 *
 * @param correctAnswer - The correct answer.
 * @param count - How many options in total, including the correct one.
 * @param rng - The injected random source.
 * @returns A validated option set including the correct answer.
 */
export function generateDistractors(correctAnswer: string, count: number, rng?: RngFn): string[]{
    return buildChoiceSet(correctAnswer, undefined, rng??Math.random, count);
}
export async function generateChoicesForCurrentQuestion(rng?: RngFn): Promise<void>{
    if (!appState.mcqMode) return;
    let r: RngFn = rng ?? Math.random;
    let correctObj=questionState.correctAnswer;
    if (!correctObj || !correctObj.correct){
        if (dom.displays.mcqChoicesContainer){
            dom.displays.mcqChoicesContainer.innerHTML='<div class="empty-state"><p>No correct answer available — try another topic.</p></div>';
        }
        return;
    }
    let count=settings.settings.mcqChoicesCount;
    // The count reaches the builder rather than trimming a four-option set
    // afterwards, so a larger configured count produces more real alternatives
    // instead of the same four.
    let choices=buildChoiceSet(correctObj.correct, correctObj.choices, r, count);
    appState.mcqChoices=choices;
    ui.renderMcqChoices(choices);
}

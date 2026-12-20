/**
 * @file Percent drills built from anchors and benchmark fractions.
 * @description Every base is a multiple of twenty and every percent is a
 * multiple of five or a benchmark, so each answer is a whole number computed
 * from the printed percent and base rather than a rounded decimal.
 */
import type{QuestionDto, RngFn}from"../../types/global";
import{numberOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random";
interface Built{
    latex: string;
    answer: number;
    primary: string;
    steps: string[];
}
type Builder=(rng: RngFn, difficulty?: string)=>Built;
/**
 * Builds a percent from the 10% and 5% anchors.
 * @param rng - The seeded random source.
 * @param difficulty - Raises the base at higher levels.
 * @returns The question, its exact value and the anchor steps.
 */
function anchors(rng: RngFn, difficulty?: string): Built{
    let base=20*randInt(rng, 1, difficulty==="hard"?12:9);
    let percent=5*randInt(rng, 2, 19);
    let tens=Math.floor(percent/10);
    let fives=(percent%10)/5;
    let answer=tens*(base/10)+fives*(base/20);
    return{
        latex:`What is \\( ${percent}\\% \\) of \\( ${base} \\)?`,
        answer,
        primary:"percent_anchors",
        steps:[
            `10% of ${base} is ${base/10}, and 5% is half of that, ${base/20}.`,
            `${percent}% is ${tens} tens and ${fives} fives.`,
            `${tens} \\times ${base/10} + ${fives} \\times ${base/20} = ${answer}.`
        ]
    };
}
/**
 * Builds a percent that is a benchmark fraction of the base.
 * @param rng - The seeded random source.
 * @param difficulty - Raises the base at higher levels.
 * @returns The question, its exact value and the fraction step.
 */
function benchmarks(rng: RngFn, difficulty?: string): Built{
    let table=[{percent:50, fraction:"1/2"}, {percent:25, fraction:"1/4"}, {percent:75, fraction:"3/4"}, {percent:20, fraction:"1/5"}, {percent:40, fraction:"2/5"}];
    let entry=table[Math.floor(rng()*table.length)];
    let base=20*randInt(rng, 1, difficulty==="hard"?12:9);
    let answer=base*entry.percent/100;
    return{
        latex:`What is \\( ${entry.percent}\\% \\) of \\( ${base} \\)?`,
        answer,
        primary:"benchmark_fractions",
        steps:[
            `${entry.percent}% is the benchmark fraction ${entry.fraction}.`,
            `${entry.fraction} of ${base} is ${answer}.`,
            `So ${entry.percent}% of ${base} is ${answer}.`
        ]
    };
}
/**
 * Builds a percent that is easier after swapping it with its base.
 * @param rng - The seeded random source.
 * @param difficulty - Raises the base at higher levels.
 * @returns The question, its exact value and the swap step.
 */
function swap(rng: RngFn, difficulty?: string): Built{
    let a=5*randInt(rng, 2, 9);
    let b=20*randInt(rng, 1, difficulty==="hard"?12:9);
    let answer=a*b/100;
    return{
        latex:`What is \\( ${a}\\% \\) of \\( ${b} \\)?`,
        answer,
        primary:"percent_anchors",
        steps:[
            `Swap the percent and the base: ${a}% of ${b} is the same as ${b}% of ${a}.`,
            `${a} \\times ${b} = ${a*b}, and dividing by 100 gives ${answer}.`,
            `So ${a}% of ${b} is ${answer}.`
        ]
    };
}
let builders: Builder[]=[anchors, benchmarks, swap];
/**
 * Builds one percent question.
 * @param difficulty - The requested level.
 * @param rng - The seeded random source.
 * @returns A multiple-choice question whose key is the exact percent value.
 */
export function generatePercent(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let built=builders[Math.floor(rng()*builders.length)](rng, difficulty);
    let correct=String(built.answer);
    let choices=numberOptions(built.answer, [built.answer+1, built.answer-1, built.answer+10, built.answer-10]);
    let hints={
        rungs:[
            "Break the percent into 10%, 5% and 1% anchors, or into a benchmark fraction.",
            "Take the easy part of the base first, then the small part.",
            "Add the parts and keep the answer exact."
        ],
        concede:`The answer is ${correct}.`
    };
    return{latex:built.latex, correct, alternate:correct, display:correct, choices, expectedFormat:"Enter a whole number", subskill:built.primary, hints, solution:built.steps};
}

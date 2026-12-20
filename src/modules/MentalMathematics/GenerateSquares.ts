/**
 * @file Squares near a base and products equidistant from a square.
 * @description A square near a round base is the base square plus a signed
 * correction, and a product of two numbers the same distance either side of a
 * midpoint is the midpoint square minus the distance squared. Both keys are
 * computed from the printed numbers.
 */
import type{QuestionDto, RngFn}from"../../types/global";
import{numberOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random";
interface Built{
    latex: string;
    answer: number;
    primary: string;
    steps: string[];
    distractors: number[];
}
type Builder=(rng: RngFn, difficulty?: string)=>Built;
/**
 * Builds a square a short distance from a multiple of ten.
 * @param rng - The seeded random source.
 * @param difficulty - Widens the base and the distance at higher levels.
 * @returns The expression, its exact value and the correction steps.
 */
function nearSquare(rng: RngFn, difficulty?: string): Built{
    let base=10*randInt(rng, 2, difficulty==="hard"?10:6);
    let d=randInt(rng, 1, difficulty==="hard"?5:3);
    let below=rng()<0.5;
    let n=below?base-d:base+d;
    let answer=n*n;
    let primary=base===100?"near_100":"compensation";
    let steps=below?[
        `${n} = ${base} - ${d}.`,
        `${base}^2 = ${base*base}, and the correction is 2 \\times ${base} \\times ${d} - ${d*d} = ${2*base*d-d*d}.`,
        `${base*base} - ${2*base*d-d*d} = ${answer}.`
    ]:[
        `${n} = ${base} + ${d}.`,
        `${base}^2 = ${base*base}, and the correction is 2 \\times ${base} \\times ${d} + ${d*d} = ${2*base*d+d*d}.`,
        `${base*base} + ${2*base*d+d*d} = ${answer}.`
    ];
    return{latex:`\\( ${n}^2 \\)`, answer, primary, steps, distractors:[base*base, answer+2*base, answer-2*base, answer+d]};
}
/**
 * Builds a product of two numbers the same distance either side of a midpoint.
 * @param rng - The seeded random source.
 * @param difficulty - Widens the midpoint and the distance at higher levels.
 * @returns The expression, its exact value and the difference-of-squares steps.
 */
function product(rng: RngFn, difficulty?: string): Built{
    let n=randInt(rng, 20, difficulty==="hard"?80:50);
    let d=randInt(rng, 1, difficulty==="hard"?6:3);
    let a=n-d;
    let b=n+d;
    let answer=a*b;
    return{
        latex:`\\( ${a} \\times ${b} \\)`,
        answer,
        primary:"difference_of_squares",
        steps:[
            `${a} and ${b} are ${d} either side of ${n}.`,
            `${n}^2 = ${n*n} and ${d}^2 = ${d*d}.`,
            `${n*n} - ${d*d} = ${answer}.`
        ],
        distractors:[n*n, n*n+d*d, answer+1, answer-1]
    };
}
let builders: Builder[]=[nearSquare, product];
/**
 * Builds one squares question.
 * @param difficulty - The requested level.
 * @param rng - The seeded random source.
 * @returns A multiple-choice question whose key is the exact value.
 */
export function generateSquares(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let built=builders[Math.floor(rng()*builders.length)](rng, difficulty);
    let correct=String(built.answer);
    let choices=numberOptions(built.answer, built.distractors);
    let hints={
        rungs:[
            "Anchor on a round number near what is printed.",
            "The printed numbers are equidistant from a friendly base, so start from its square.",
            "Correct the base square by the square of the distance, adding or subtracting as the direction requires."
        ],
        concede:`The answer is ${correct}.`
    };
    return{latex:built.latex, correct, alternate:correct, display:correct, choices, expectedFormat:"Enter a whole number", subskill:built.primary, hints, solution:built.steps};
}

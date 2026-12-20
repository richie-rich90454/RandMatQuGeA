/**
 * @file Multi-strategy mental computations.
 * @description Each prompt is a plain binary expression chosen so that at least
 * two named strategies apply, and the worked solution names both. The key is
 * computed from the same drawn numbers the prompt prints.
 */
import type{QuestionDto, RngFn}from"../../types/global";
import{strategy}from"../../main/mental/Strategies";
import{numberOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random";
interface Built{
    latex: string;
    answer: number;
    primary: string;
    strategies: string[];
    steps: string[];
    distractors: number[];
}
type Builder=(rng: RngFn, difficulty?: string)=>Built;
/**
 * Builds a product with a factor just below one hundred.
 * @param rng - The seeded random source.
 * @param difficulty - Widens the factors at higher levels.
 * @returns The expression, its exact value and the two strategies it invites.
 */
function nearHundred(rng: RngFn, difficulty?: string): Built{
    let d=randInt(rng, 2, difficulty==="hard"?6:4);
    let b=randInt(rng, 3, difficulty==="hard"?9:7);
    let a=100-d;
    let answer=a*b;
    return{
        latex:`\\( ${a} \\times ${b} \\)`,
        answer,
        primary:"near_100",
        strategies:["near_100", "compensation"],
        steps:[
            `Write ${a} as 100 - ${d}.`,
            `100 \\times ${b} = ${100*b}, and ${d} \\times ${b} = ${d*b}.`,
            `Subtract the correction: ${100*b} - ${d*b} = ${answer}.`
        ],
        distractors:[100*b, answer+d, answer-d, (100+d)*b]
    };
}
/**
 * Builds a product of 25 and a multiple of four.
 * @param rng - The seeded random source.
 * @param difficulty - Widens the multiple at higher levels.
 * @returns The expression, its exact value and the two strategies it invites.
 */
function doubling(rng: RngFn, difficulty?: string): Built{
    let b=4*randInt(rng, 2, difficulty==="hard"?12:6);
    let answer=25*b;
    return{
        latex:`\\( 25 \\times ${b} \\)`,
        answer,
        primary:"doubling_halving",
        strategies:["doubling_halving", "x5_x25_x50"],
        steps:[
            "25 is a quarter of 100, so double it while halving the other factor.",
            `${b} halves to ${b/2}, and 25 doubles to 50.`,
            `Half again: ${b/4} \\times 100 = ${answer}.`
        ],
        distractors:[answer+100, answer-100, answer+25, 25*(b+4)]
    };
}
/**
 * Builds an addition whose units digits cross a ten.
 * @param rng - The seeded random source.
 * @param difficulty - Widens the addends at higher levels.
 * @returns The expression, its exact value and the two strategies it invites.
 */
function makeTen(rng: RngFn, difficulty?: string): Built{
    let u=randInt(rng, 2, 9);
    let v=randInt(rng, 10-u, 9);
    let a=10*randInt(rng, 2, difficulty==="hard"?8:6)+u;
    let b=10*randInt(rng, 2, difficulty==="hard"?8:6)+v;
    let answer=a+b;
    let toTen=10-u;
    let rest=b-toTen;
    let nextTen=10*Math.floor(b/10)+10;
    return{
        latex:`\\( ${a} + ${b} \\)`,
        answer,
        primary:"make_ten",
        strategies:["make_ten", "compensation"],
        steps:[
            `Split ${b} into ${toTen} and ${rest} so that ${a} reaches ${a+toTen}.`,
            `${a} + ${toTen} = ${a+toTen}, then ${a+toTen} + ${rest} = ${answer}.`,
            `Compensation agrees: ${b} is ${nextTen} - ${nextTen-b}, so ${a} + ${nextTen} - ${nextTen-b} = ${answer}.`
        ],
        distractors:[answer+1, answer-1, answer+10, answer-10]
    };
}
/**
 * Builds a product by five.
 * @param rng - The seeded random source.
 * @param difficulty - Widens the factor at higher levels.
 * @returns The expression, its exact value and the two strategies it invites.
 */
function timesFive(rng: RngFn, difficulty?: string): Built{
    let a=randInt(rng, 12, difficulty==="hard"?98:48);
    let answer=a*5;
    return{
        latex:`\\( ${a} \\times 5 \\)`,
        answer,
        primary:"x5_x25_x50",
        strategies:["x5_x25_x50", "doubling_halving"],
        steps:[
            "5 is 10 divided by 2, so multiply by 10 and halve.",
            `${a} \\times 10 = ${a*10}.`,
            `Half of ${a*10} is ${answer}.`
        ],
        distractors:[a*10, answer+5, answer-5, answer+10]
    };
}
let builders: Builder[]=[nearHundred, doubling, makeTen, timesFive];
/**
 * Builds one computation that invites several strategies.
 * @param difficulty - The requested level.
 * @param rng - The seeded random source.
 * @returns A multiple-choice question whose key is the exact value.
 */
export function generateStrategyComputation(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let built=builders[Math.floor(rng()*builders.length)](rng, difficulty);
    let labels=built.strategies.map(id=>strategy(id)!.label);
    let primary=strategy(built.primary)!;
    let correct=String(built.answer);
    let choices=numberOptions(built.answer, built.distractors);
    let hints={
        rungs:[
            `More than one strategy fits: ${labels.join(" or ")}.`,
            primary.steps[0],
            "Rewrite one number into a friendlier form, then correct for the change you made."
        ],
        concede:`The answer is ${correct}.`
    };
    let solution=[`Strategies: ${labels.join(" and ")}.`, ...built.steps];
    return{latex:built.latex, correct, alternate:correct, display:correct, choices, expectedFormat:"Enter a whole number", subskill:built.primary, hints, solution};
}

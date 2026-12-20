/**
 * @file Estimation drills in the four answer modes.
 * @description The numbers and the exact values come from the estimation
 * builders, so the prompt prints the operands the answer is derived from. Range
 * and over/under are word answers, so their options are statements rather than
 * padded numbers: a range is an interval and an over/under answer names both the
 * direction and the amount.
 */
import type{QuestionDto, RngFn}from"../../types/global";
import type{EstimationMode}from"../../main/mental/Estimation";
import{buildEstimation}from"../../main/mental/Estimation";
import{fourOptions, numberOptions}from"../shared/Options.js";
let modes: EstimationMode[]=["closest", "range", "over_under", "order_of_magnitude"];
/**
 * Builds one estimation question.
 * @param difficulty - Easy drops the exact value from the options, so the estimate has to be judged rather than matched.
 * @param rng - The seeded random source.
 * @returns A multiple-choice question whose key is exact for its mode.
 */
export function generateEstimation(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let mode=modes[Math.floor(rng()*modes.length)];
    let q=buildEstimation(mode, rng);
    let a=q.operands[0];
    let b=q.operands[1];
    let correct="";
    let choices: string[]=[];
    let latex="";
    let expectedFormat="";
    let rungs: string[]=[];
    let steps: string[]=[];
    let includeExact=difficulty!=="easy";
    if (mode==="closest"){
        correct=String(q.estimate);
        latex=`Estimate \\( ${a} + ${b} \\) to the nearest hundred.`;
        expectedFormat="Choose the closest estimate";
        choices=numberOptions(q.estimate, [q.estimate+100, q.estimate-100, ...(includeExact?[q.exact]:[]), q.estimate+10, q.estimate-10], 0);
        rungs=[
            "An estimate is a rounded total, so add first and round afterward.",
            "The exact total lies between two neighboring hundreds.",
            `Pick the hundred nearer to ${q.exact}.`
        ];
        steps=[
            `${a} + ${b} = ${q.exact}.`,
            `The nearest hundred to ${q.exact} is ${q.estimate}.`,
            `The closest estimate is ${correct}.`
        ];
    }
    else if (mode==="range"){
        let low=q.accepted[0] as number;
        let high=q.accepted[1] as number;
        correct=`${low} to ${high}`;
        latex=`Between which two hundreds does \\( ${a} + ${b} \\) lie? Both endpoints count as inside.`;
        expectedFormat="Choose the range that contains the exact answer";
        choices=fourOptions(correct, [`${low+100} to ${high+100}`, `${low+200} to ${high+200}`, `${low+300} to ${high+300}`]);
        rungs=[
            "Find the two hundreds that bracket the exact total.",
            "The lower hundred is the total rounded down, and the upper is a hundred more.",
            `Check which offered range contains ${q.exact}.`
        ];
        steps=[
            `${a} + ${b} = ${q.exact}.`,
            `The hundred at or below is ${low}, and the next hundred is ${high}.`,
            `So the answer lies in ${correct}.`
        ];
    }
    else if (mode==="over_under"){
        let direction=String(q.accepted[0]);
        let delta=Math.abs(q.exact-q.estimate);
        let opposite=direction==="over"?"under":"over";
        correct=`${direction} by ${delta}`;
        latex=`Is \\( ${a} \\times ${b} \\) over or under \\( ${q.estimate} \\)? Choose the true statement.`;
        expectedFormat="Choose the true statement";
        choices=fourOptions(correct, [`${opposite} by ${delta}`, `${direction} by ${delta+10}`, `${opposite} by ${delta+10}`]);
        rungs=[
            "Compare the exact product with the estimate, not with the rounded factors.",
            "Work out the exact product first; the direction follows from which number is larger.",
            `The exact product and ${q.estimate} differ, so decide which is bigger and by how much.`
        ];
        steps=[
            `${a} \\times ${b} = ${q.exact}.`,
            `The estimate is ${q.estimate}, so the exact answer is ${direction} it by ${delta}.`,
            `The true statement is ${correct}.`
        ];
    }
    else{
        correct=String(q.estimate);
        latex=`\\( ${a} + ${b} \\) is of the order of which power of ten?`;
        expectedFormat="Choose the order of magnitude";
        choices=numberOptions(q.estimate, [q.estimate*10, q.estimate/10, q.estimate*100], 0);
        rungs=[
            "Order of magnitude means the power of ten the answer lives in, not the answer itself.",
            "Count the digits of the exact total to find which power of ten it reaches.",
            `The exact total is at least ${q.estimate} and less than ${q.estimate*10}.`
        ];
        steps=[
            `${a} + ${b} = ${q.exact}.`,
            `The powers of ten around ${q.exact} are ${q.estimate} and ${q.estimate*10}.`,
            `The largest power of ten at or below ${q.exact} is ${correct}.`
        ];
    }
    let hints={
        rungs,
        concede:`The answer is ${correct}.`
    };
    return{latex, correct, alternate:correct, display:correct, choices, expectedFormat, subskill:mode, hints, solution:steps};
}

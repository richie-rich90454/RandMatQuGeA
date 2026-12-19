/**
 * @file The normal distribution.
 * @description A normal probability in each direction, an inverse-normal
 * percentile, and the normal approximation to a binomial with a continuity
 * correction. Every area goes through the shared CDF, and every returned value
 * is rounded once, at the end.
 */
import type{RngFn, HintLadder, QuestionDto}from"../../types/global";
import{fmt, roundTo}from"../shared/Numeric";
import{randInt, pick}from"../shared/Random";
import{numberOptions}from"../shared/Options.js";
import{normalCdf, normalBetween, inverseNormal, standardNormalCdf}from"../../main/statistics/Distributions";
import{hintLadder}from"./StatUtils";

/**
 * Generates one normal-distribution question.
 * @param difficulty - Difficulty name; widens the spread as it rises.
 * @param rng - The injected random source.
 * @returns The question.
 */
export function generateNormal(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let branches=["normal_probability", "inverse_normal", "binomial_normal_approximation"];
    let branch=pick(rng, branches);
    let correct="";
    let latex="";
    let expectedFormat="Enter a decimal to 4 places";
    let choices: string[]=[];
    let display="";
    let subskill=branch;
    let solution: string[]=[];
    let misconception: string|undefined;
    let hints: HintLadder=hintLadder("Read the prompt.", "Sketch the area.", "Standardize and use the CDF.", "See the solution.");
    switch(branch){
        case "normal_probability":{
            let mean=randInt(rng, 50, 100);
            let sd=randInt(rng, 5, difficulty==="hard"?20:15);
            let form=pick(rng, ["less", "greater", "between"]);
            let answer=0;
            let distractors: number[]=[];
            if (form==="between"){
                let a=roundTo(mean-Math.abs(pick(rng, [-2, -1, 1]))*sd, 1);
                let b=roundTo(mean+Math.abs(pick(rng, [1, 2]))*sd, 1);
                answer=roundTo(normalBetween(mean, sd, a, b), 4);
                latex=`A normal variable has mean \\( ${mean} \\) and standard deviation \\( ${sd} \\). What is the probability that it lies between \\( ${fmt(a, 1)} \\) and \\( ${fmt(b, 1)} \\)?`;
                distractors=[roundTo(normalCdf(mean, sd, b), 4), roundTo(1-answer, 4), roundTo(normalCdf(mean, sd, a), 4)];
                solution=[`The z-scores are ${fmt((a-mean)/sd, 2)} and ${fmt((b-mean)/sd, 2)}.`, `The area between them is ${fmt(answer, 4)}.`];
            }
            else{
                let x=roundTo(mean+pick(rng, [-2, -1, 1, 2])*sd, 1);
                let below=roundTo(normalCdf(mean, sd, x), 4);
                answer=form==="less"?below:roundTo(1-below, 4);
                latex=`A normal variable has mean \\( ${mean} \\) and standard deviation \\( ${sd} \\). What is the probability that it is ${form==="less"?"less than":"greater than"} \\( ${fmt(x, 1)} \\)?`;
                distractors=[roundTo(1-below, 4), roundTo(below, 4), roundTo(Math.abs(normalCdf(0, 1, (x-mean)/sd)-0.5), 4)];
                solution=[`The z-score is ${fmt((x-mean)/sd, 2)}.`, `The ${form==="less"?"lower":"upper"}-tail area is ${fmt(answer, 4)}.`];
            }
            correct=fmt(answer, 4);
            choices=numberOptions(answer, distractors, 4);
            display=correct;
            hints=hintLadder("Sketch the area.", "Convert the value to a z-score.", form==="greater"?"Take the upper tail.":form==="less"?"Take the lower tail.":"Subtract the two lower tails.", `The probability is ${correct}.`);
            break;
        }
        case "inverse_normal":{
            let mean=randInt(rng, 50, 100);
            let sd=randInt(rng, 5, 20);
            let p=pick(rng, [0.05, 0.1, 0.25, 0.75, 0.9, 0.95]);
            let x=roundTo(inverseNormal(mean, sd, p), 2);
            correct=fmt(x, 2);
            latex=`A normal variable has mean \\( ${mean} \\) and standard deviation \\( ${sd} \\). What value cuts off the lowest \\( ${Math.round(p*100)} \\) percent?`;
            expectedFormat="Enter a decimal to 2 places";
            choices=numberOptions(x, [roundTo(inverseNormal(mean, sd, 1-p), 2), roundTo(mean+sd*p, 2), mean], 2);
            display=correct;
            solution=[`The percentile corresponds to \\( p=${p} \\).`, `Find the z-score with lower-tail area ${p}, then un-standardize: ${mean} plus ${sd} times z.`, `That gives ${correct}.`];
            misconception="The percentile is an area to the left, so do not use the upper tail for a low percentile.";
            hints=hintLadder("Identify the lower-tail area.", "Find its z-score.", "Convert back with mean plus sd times z.", `The value is ${correct}.`);
            break;
        }
        default:{
            let n=randInt(rng, 20, 60);
            let p=pick(rng, [0.2, 0.3, 0.4, 0.5]);
            let k=randInt(rng, Math.round(0.3*n), Math.round(0.7*n));
            let mean=n*p;
            let sd=Math.sqrt(n*p*(1-p));
            let answer=roundTo(standardNormalCdf((k+0.5-mean)/sd), 4);
            correct=fmt(answer, 4);
            latex=`A binomial variable has \\( n=${n} \\) and \\( p=${p} \\), and the normal approximation is appropriate. Using a continuity correction, approximate \\( P(X \\le ${k}) \\).`;
            choices=numberOptions(answer, [roundTo(standardNormalCdf((k-0.5-mean)/sd), 4), roundTo(standardNormalCdf((k-mean)/sd), 4), roundTo(1-answer, 4)], 4);
            display=correct;
            solution=[`The mean is ${fmt(mean, 2)} and the standard deviation is ${fmt(sd, 3)}.`, `For \\( X \\le ${k} \\) use the boundary ${k}+0.5=${fmt(k+0.5, 1)}.`, `The z-score is ${fmt((k+0.5-mean)/sd, 2)}, so the area is ${correct}.`];
            misconception="The continuity correction moves the boundary half a unit toward the included values; leaving it out shifts the area.";
            hints=hintLadder("Find the mean and standard deviation.", "Apply the continuity correction.", "Use the normal CDF at the corrected boundary.", `The approximate probability is ${correct}.`);
            break;
        }
    }
    return{latex, correct, alternate:correct, display, choices, expectedFormat, subskill, hints, solution, misconception};
}

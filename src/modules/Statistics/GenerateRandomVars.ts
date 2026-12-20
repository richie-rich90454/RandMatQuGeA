/**
 * @file Random variables.
 * @description The mean and standard deviation of a discrete random variable,
 * combining independent random variables, and binomial and geometric
 * probabilities from the shared distribution module. The distribution is drawn
 * once and printed, and every answer is computed from those printed values.
 */
import type{RngFn, HintLadder, QuestionDto}from"../../types/global";
import{fmt, roundTo}from"../shared/Numeric";
import{randInt, pick} from"../shared/Random";
import{numberOptions}from"../shared/Options.js";
import{binomialPmf, geometricPmf, geometricCdf}from"../../main/statistics/Distributions";
import{hintLadder}from"./StatUtils";

/** The probability vectors a discrete example draws from; each sums to 1. */
const PROBABILITY_VECTORS=[[0.1, 0.2, 0.3, 0.4], [0.2, 0.1, 0.4, 0.3], [0.25, 0.15, 0.35, 0.25], [0.05, 0.25, 0.3, 0.4]];

/**
 * Builds a four-point discrete distribution with consecutive integer values.
 * @param rng - The injected random source.
 * @returns The values and their probabilities.
 */
function drawDistribution(rng: RngFn): {values: number[]; probs: number[]}{
    let base=randInt(rng, 0, 6);
    let probs=pick(rng, PROBABILITY_VECTORS);
    return{values:[base, base+1, base+2, base+3], probs};
}

/**
 * Renders a distribution for a prompt.
 * @param values - The values.
 * @param probs - The probabilities.
 * @returns The sentence.
 */
function formatDistribution(values: number[], probs: number[]): string{
    return `X takes the values ${values.join(", ")} with probabilities ${probs.join(", ")}.`;
}

/**
 * Generates one random-variable question.
 * @param difficulty - Difficulty name; widens the parameters as it rises.
 * @param rng - The injected random source.
 * @returns The question.
 */
export function generateRandomVars(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let branches=["expected_value", "random_variable_sd", "combine_random_vars", "binomial_probability", "geometric_probability"];
    let branch=pick(rng, branches);
    let correct="";
    let latex="";
    let expectedFormat="Enter a decimal to 2 places";
    let choices: string[]=[];
    let display="";
    let subskill=branch;
    let solution: string[]=[];
    let misconception: string|undefined;
    let hints: HintLadder=hintLadder("Read the prompt.", "Choose the formula.", "Substitute the values.", "See the solution.");
    switch(branch){
        case "expected_value":{
            let drawn=drawDistribution(rng);
            let mean=0;
            for(let i=0; i<drawn.values.length; i++) mean+=drawn.values[i]*drawn.probs[i];
            mean=roundTo(mean, 2);
            correct=fmt(mean, 2);
            latex=formatDistribution(drawn.values, drawn.probs)+" What is the expected value of X?";
            choices=numberOptions(mean, [roundTo(drawn.values.reduce((a, b)=>a+b, 0)/4, 2), roundTo(mean+1, 2), drawn.values[2]], 2);
            display=correct;
            solution=[`Multiply each value by its probability.`, `Add the four products: ${drawn.values.map((value, i)=>value+" times "+drawn.probs[i]).join(" + ")}.`, `The expected value is ${correct}.`];
            misconception="The expected value weights each outcome by its probability; it is not the plain average of the possible values.";
            hints=hintLadder("Weight each value.", "Multiply a value by its probability.", "Add the weighted values.", `The expected value is ${correct}.`);
            break;
        }
        case "random_variable_sd":{
            let drawn=drawDistribution(rng);
            let mean=0;
            for(let i=0; i<drawn.values.length; i++) mean+=drawn.values[i]*drawn.probs[i];
            let variance=0;
            for(let i=0; i<drawn.values.length; i++) variance+=drawn.probs[i]*(drawn.values[i]-mean)*(drawn.values[i]-mean);
            let sd=roundTo(Math.sqrt(variance), 2);
            correct=fmt(sd, 2);
            latex=formatDistribution(drawn.values, drawn.probs)+" What is the standard deviation of X?";
            choices=numberOptions(sd, [roundTo(variance, 2), roundTo(drawn.values[3]-drawn.values[0], 2), roundTo(mean, 2)], 2);
            display=correct;
            solution=[`First find the mean, ${fmt(mean, 2)}.`, `Square each deviation from the mean and weight it by its probability, then add: the variance is ${fmt(variance, 2)}.`, `The standard deviation is the square root, ${correct}.`];
            misconception="The variance is in squared units; the standard deviation is its square root and is what the question asks for.";
            hints=hintLadder("Find the mean first.", "Average the squared deviations.", "Take the square root of the variance.", `The standard deviation is ${correct}.`);
            break;
        }
        case "combine_random_vars":{
            let mx=randInt(rng, 5, 20);
            let my=randInt(rng, 5, 20);
            let sx=randInt(rng, 1, 8);
            let sy=randInt(rng, 1, 8);
            let sd=roundTo(Math.sqrt(sx*sx+sy*sy), 2);
            correct=fmt(sd, 2);
            latex=`X and Y are independent random variables with means \\( ${mx} \\) and \\( ${my} \\) and standard deviations \\( ${sx} \\) and \\( ${sy} \\). What is the standard deviation of \\( X+Y \\)?`;
            choices=numberOptions(sd, [sx+sy, roundTo(Math.abs(sx*sx-sy*sy), 2), sx*sy], 2);
            display=correct;
            solution=[`For independent variables the variances add: ${sx} squared plus ${sy} squared is ${sx*sx+sy*sy}.`, `The standard deviation is the square root, ${correct}.`];
            misconception="Standard deviations do not add; variances add, and then you take the square root.";
            hints=hintLadder("Variances combine, not standard deviations.", "Square each standard deviation.", "Add the variances and take the square root.", `The standard deviation is ${correct}.`);
            break;
        }
        case "binomial_probability":{
            let n=randInt(rng, 5, difficulty==="hard"?20:12);
            let p=pick(rng, [0.2, 0.3, 0.4, 0.5, 0.6, 0.7]);
            let k=randInt(rng, 0, n);
            let answer=roundTo(binomialPmf(n, p, k), 4);
            correct=fmt(answer, 4);
            latex=`A binomial setting has \\( n=${n} \\) trials and success probability \\( p=${p} \\). What is \\( P(X=${k}) \\)?`;
            expectedFormat="Enter a decimal to 4 places";
            choices=numberOptions(answer, [roundTo(binomialPmf(n, p, k+1), 4), roundTo(binomialPmf(n, p, k-1), 4), roundTo(Math.pow(p, k), 4)], 4);
            display=correct;
            solution=[`Use the binomial formula: C(${n}, ${k}) times ${p}^${k} times ${fmt(1-p, 1)}^${n-k}.`, `That is ${correct}.`];
            hints=hintLadder("Use the binomial probability formula.", "Count the arrangements of k successes.", "Multiply by the success and failure powers.", `P(X = ${k}) = ${correct}.`);
            break;
        }
        default:{
            let p=pick(rng, [0.2, 0.25, 0.3, 0.4, 0.5, 0.6]);
            let k=randInt(rng, 1, 8);
            let answer=roundTo(geometricPmf(p, k), 4);
            correct=fmt(answer, 4);
            latex=`A geometric setting has success probability \\( p=${p} \\). What is the probability that the first success is on trial \\( ${k} \\)?`;
            expectedFormat="Enter a decimal to 4 places";
            choices=numberOptions(answer, [roundTo(geometricCdf(p, k), 4), roundTo(Math.pow(p, k), 4), roundTo(1-p, 4)], 4);
            display=correct;
            solution=[`The first ${k-1} trials must fail, each with probability ${fmt(1-p, 2)}.`, `Then trial ${k} succeeds with probability ${p}.`, `That is ${correct}.`];
            misconception="P(first success on trial k) is not the cumulative probability; it fixes the success on exactly trial k.";
            hints=hintLadder("Fail for k minus one trials.", "Multiply those failures together.", "Multiply by the success probability.", `The probability is ${correct}.`);
            break;
        }
    }
    return{latex, correct, alternate:correct, display, choices, expectedFormat, subskill, hints, solution, misconception};
}

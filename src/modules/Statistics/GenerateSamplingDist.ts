/**
 * @file Sampling distributions.
 * @description The standard error of a proportion and of a mean, the central
 * limit theorem, the conditions for each, and a probability from each sampling
 * distribution. Every probability is computed from the printed values with the
 * shared normal CDF, and every standard error is rounded once before it is used.
 */
import type{RngFn, HintLadder, QuestionDto}from"../../types/global";
import{fmt, roundTo}from"../shared/Numeric";
import{randInt, pick}from"../shared/Random";
import{numberOptions, fourOptions}from"../shared/Options.js";
import{standardNormalCdf}from"../../main/statistics/Distributions";
import{hintLadder}from"./StatUtils";

/** The correct statement of the mean's normality condition. */
const CLT_YES="the population is normal, or the sample size is at least 30";

/** The correct statement that the proportion's counts are large enough. */
const COUNTS_YES="yes, since both np and n(1-p) are at least 10";

/** The statement that np is too small. */
const COUNTS_NO_P="no, since np is less than 10";

/** The statement that n(1-p) is too small. */
const COUNTS_NO_Q="no, since n(1-p) is less than 10";

/** The statement that the sample size itself is too small. */
const COUNTS_NO_N="no, since n is less than 30";

/**
 * Generates one sampling-distribution question.
 * @param difficulty - Difficulty name; widens the sample size as it rises.
 * @param rng - The injected random source.
 * @returns The question.
 */
export function generateSamplingDist(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let branches=["proportion_se", "mean_se", "clt_condition", "conditions_proportion", "proportion_probability", "mean_probability"];
    let branch=pick(rng, branches);
    let maxN=difficulty==="hard"?400:difficulty==="easy"?100:250;
    let correct="";
    let latex="";
    let expectedFormat="Enter a decimal to 4 places";
    let choices: string[]=[];
    let display="";
    let subskill=branch;
    let solution: string[]=[];
    let misconception: string|undefined;
    let hints: HintLadder=hintLadder("Read the prompt.", "Choose the formula.", "Substitute the values.", "See the solution.");
    switch(branch){
        case "proportion_se":{
            let p=randInt(rng, 20, 80)/100;
            let n=randInt(rng, 50, maxN);
            let se=roundTo(Math.sqrt(p*(1-p)/n), 4);
            correct=fmt(se, 4);
            latex=`A simple random sample of \\( n=${n} \\) is taken from a population with proportion \\( p=${fmt(p, 2)} \\). What is the standard error of \\( \\hat{p} \\)?`;
            choices=numberOptions(se, [roundTo(Math.sqrt(p*(1-p))/n, 4), roundTo(p/n, 4), roundTo(Math.sqrt(p/n), 4)], 4);
            display=correct;
            solution=[`The standard error of a proportion is the square root of p(1-p)/n.`, `That is the square root of ${fmt(p, 2)} times ${fmt(1-p, 2)} over ${n}, which is ${correct}.`];
            hints=hintLadder("Use the standard error formula for a proportion.", "Multiply p by 1 minus p.", "Divide by n and take the square root.", `The standard error is ${correct}.`);
            break;
        }
        case "mean_se":{
            let sigma=randInt(rng, 5, 25);
            let n=randInt(rng, 16, 100);
            let se=roundTo(sigma/Math.sqrt(n), 3);
            correct=fmt(se, 3);
            latex=`A simple random sample of \\( n=${n} \\) is taken from a population with standard deviation \\( \\sigma=${sigma} \\). What is the standard error of \\( \\bar{x} \\)?`;
            expectedFormat="Enter a decimal to 3 places";
            choices=numberOptions(se, [roundTo(sigma/n, 3), roundTo(sigma/Math.sqrt(n-1), 3), roundTo(Math.sqrt(sigma)/n, 3)], 3);
            display=correct;
            solution=[`The standard error of a mean is sigma over the square root of n.`, `That is ${sigma} over the square root of ${n}, which is ${correct}.`];
            misconception="The standard error shrinks with the square root of n, not linearly with n.";
            hints=hintLadder("Use the standard error formula for a mean.", "Take the square root of n.", "Divide sigma by it.", `The standard error is ${correct}.`);
            break;
        }
        case "clt_condition":{
            correct=CLT_YES;
            latex="For the sampling distribution of the sample mean to be approximately normal, which condition is sufficient?";
            expectedFormat="Choose one option";
            choices=fourOptions(correct, ["the sample size is at most 10, regardless of the population", "the population is uniform, regardless of the sample size", "the sample is biased, so the center is known"]);
            display=correct;
            solution=[`The sample mean is normal when the population is normal.`, `When the population is not normal, the central limit theorem makes it approximately normal for a large sample, conventionally n at least 30.`];
            hints=hintLadder("The central limit theorem is about the sample size.", "Normality of the population also works.", "Combine the two cases.", `The condition is ${correct}.`);
            break;
        }
        case "conditions_proportion":{
            let p=randInt(rng, 5, 95)/100;
            let n=randInt(rng, 20, 200);
            let np=roundTo(n*p, 6);
            let nq=roundTo(n*(1-p), 6);
            if (np<10) correct=COUNTS_NO_P;
            else if (nq<10) correct=COUNTS_NO_Q;
            else correct=COUNTS_YES;
            latex=`A simple random sample of \\( n=${n} \\) comes from a population with proportion \\( p=${fmt(p, 2)} \\). Is the normal approximation for \\( \\hat{p} \\) appropriate?`;
            expectedFormat="Choose one option";
            choices=fourOptions(correct, [COUNTS_YES, COUNTS_NO_P, COUNTS_NO_Q, COUNTS_NO_N].filter(option=>option!==correct));
            display=correct;
            solution=[`The large-counts condition needs np and n(1-p) both at least 10.`, `Here np is ${fmt(np, 1)} and n(1-p) is ${fmt(nq, 1)}.`, `So the approximation is ${correct.startsWith("yes")?"appropriate":"not appropriate"}.`];
            hints=hintLadder("Compute np.", "Compute n(1-p).", "Both must be at least 10.", `The answer is: ${correct}.`);
            break;
        }
        case "proportion_probability":{
            let p=randInt(rng, 40, 60)/100;
            let n=randInt(rng, 100, maxN);
            let se=Math.sqrt(p*(1-p)/n);
            let x=roundTo(p+pick(rng, [-2, -1, 1, 2])*se, 2);
            let answer=roundTo(1-standardNormalCdf((x-p)/se), 4);
            correct=fmt(answer, 4);
            latex=`A sample of \\( n=${n} \\) comes from a population with proportion \\( p=${fmt(p, 2)} \\). The conditions hold. What is the probability that \\( \\hat{p} \\) is greater than \\( ${fmt(x, 2)} \\)?`;
            choices=numberOptions(answer, [roundTo(standardNormalCdf((x-p)/se), 4), roundTo((x-p)/se, 4), roundTo(se, 4)], 4);
            display=correct;
            solution=[`The standard error is the square root of p(1-p)/n, ${fmt(se, 4)}.`, `The z-score of ${fmt(x, 2)} is ${fmt((x-p)/se, 2)}.`, `The upper-tail probability is ${correct}.`];
            hints=hintLadder("Find the standard error.", "Convert the value to a z-score.", "Take the upper-tail area.", `The probability is ${correct}.`);
            break;
        }
        default:{
            let mean=randInt(rng, 50, 100);
            let sigma=randInt(rng, 5, 20);
            let n=randInt(rng, 16, 100);
            let se=sigma/Math.sqrt(n);
            let x=roundTo(mean+pick(rng, [-2, -1, 1, 2])*se, 1);
            let answer=roundTo(standardNormalCdf((x-mean)/se), 4);
            correct=fmt(answer, 4);
            latex=`A sample of \\( n=${n} \\) comes from a population with mean \\( ${mean} \\) and standard deviation \\( ${sigma} \\). The conditions hold. What is the probability that \\( \\bar{x} \\) is less than \\( ${fmt(x, 1)} \\)?`;
            choices=numberOptions(answer, [roundTo(1-standardNormalCdf((x-mean)/se), 4), roundTo((x-mean)/se, 4), roundTo(se, 4)], 4);
            display=correct;
            solution=[`The standard error is ${sigma} over the square root of ${n}, ${fmt(se, 4)}.`, `The z-score of ${fmt(x, 1)} is ${fmt((x-mean)/se, 2)}.`, `The lower-tail probability is ${correct}.`];
            hints=hintLadder("Find the standard error.", "Convert the value to a z-score.", "Take the lower-tail area.", `The probability is ${correct}.`);
            break;
        }
    }
    return{latex, correct, alternate:correct, display, choices, expectedFormat, subskill, hints, solution, misconception};
}

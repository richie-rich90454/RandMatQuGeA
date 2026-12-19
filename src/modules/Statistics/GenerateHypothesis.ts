/**
 * @file Hypothesis tests.
 * @description A one-sample z test for a proportion, a one-sample t test for a
 * mean, a conclusion from a p-value and a significance level, and the
 * definitions of the two error types and power. P-values come from the shared
 * distribution module and are computed from the printed statistics.
 */
import type{RngFn, HintLadder, QuestionDto}from"../../types/global";
import{fmt, roundTo}from"../shared/Numeric";
import{randInt, pick}from"../shared/Random";
import{numberOptions, fourOptions}from"../shared/Options.js";
import{standardNormalCdf, studentTCdf}from"../../main/statistics/Distributions";
import{hintLadder}from"./StatUtils";

/** The statement that H0 is rejected with evidence for Ha. */
const REJECT="reject H0; there is convincing evidence for Ha";

/** The statement that H0 is not rejected. */
const FAIL="fail to reject H0; there is not convincing evidence for Ha";

/** The statement that H0 is accepted. */
const ACCEPT="accept H0; there is no evidence for Ha";

/** The statement that Ha is rejected. */
const REVERSE="reject Ha; there is convincing evidence for H0";

/** The definition of a Type I error. */
const TYPE_ONE="rejecting H0 when it is true";

/** The definition of a Type II error. */
const TYPE_TWO="failing to reject H0 when it is false";

/** The definition of power. */
const POWER="rejecting H0 when it is false";

/** The definition of a correct non-rejection. */
const CORRECT_DECISION="failing to reject H0 when it is true";

/**
 * Generates one hypothesis-testing question.
 * @param difficulty - Difficulty name; widens the sample size as it rises.
 * @param rng - The injected random source.
 * @returns The question.
 */
export function generateHypothesis(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let branches=["z_test_proportion", "t_test_mean", "conclusion", "error_definition"];
    let branch=pick(rng, branches);
    let correct="";
    let latex="";
    let expectedFormat="Enter a decimal to 4 places";
    let choices: string[]=[];
    let display="";
    let subskill=branch;
    let solution: string[]=[];
    let misconception: string|undefined;
    let hints: HintLadder=hintLadder("Read the prompt.", "State the hypotheses.", "Compute the test statistic.", "See the solution.");
    switch(branch){
        case "z_test_proportion":{
            let p0=randInt(rng, 30, 70)/100;
            let phat=roundTo(Math.min(0.95, Math.max(0.05, p0+pick(rng, [-2, -1, 0, 1, 2])*0.03)), 2);
            let n=randInt(rng, 100, difficulty==="hard"?600:300);
            let se=Math.sqrt(p0*(1-p0)/n);
            let z=(phat-p0)/se;
            let twoSided=rng()<0.5;
            let p=roundTo(Math.min(1, twoSided?2*(1-standardNormalCdf(Math.abs(z))):1-standardNormalCdf(z)), 4);
            correct=fmt(p, 4);
            latex=`A test of \\( H_0: p=${fmt(p0, 2)} \\) against \\( H_a: p${twoSided?"\\neq":">"}${fmt(p0, 2)} \\) uses \\( \\hat{p}=${fmt(phat, 2)} \\) from a sample of \\( n=${n} \\). What is the p-value?`;
            choices=numberOptions(p, [roundTo(standardNormalCdf(z), 4), roundTo(1-standardNormalCdf(z), 4), roundTo(2*(1-standardNormalCdf(Math.abs(z))), 4)], 4);
            display=correct;
            solution=[`The standard error under H0 is the square root of ${fmt(p0, 2)} times ${fmt(1-p0, 2)} over ${n}, ${fmt(se, 4)}.`, `The z statistic is (${fmt(phat, 2)} - ${fmt(p0, 2)}) divided by ${fmt(se, 4)}, ${fmt(z, 3)}.`, `The ${twoSided?"two-sided":"upper-tail"} p-value is ${correct}.`];
            misconception="The standard error in a test uses the hypothesized proportion p0, not p-hat.";
            hints=hintLadder("Use the null proportion in the standard error.", "Compute z.", twoSided?"Double the tail area.":"Take the upper-tail area.", `The p-value is ${correct}.`);
            break;
        }
        case "t_test_mean":{
            let mu0=randInt(rng, 50, 100);
            let xbar=roundTo(mu0+pick(rng, [-2, -1, 1, 2])*randInt(rng, 2, 5)+rng(), 1);
            let s=roundTo(randInt(rng, 5, 20)+rng(), 1);
            let n=randInt(rng, 10, difficulty==="hard"?50:30);
            let df=n-1;
            let t=(xbar-mu0)/(s/Math.sqrt(n));
            let p=roundTo(2*(1-studentTCdf(df, Math.abs(t))), 4);
            correct=fmt(p, 4);
            latex=`A test of \\( H_0: \\mu=${mu0} \\) against \\( H_a: \\mu \\neq ${mu0} \\) uses \\( \\bar{x}=${fmt(xbar, 1)} \\), \\( s=${fmt(s, 1)} \\) and \\( n=${n} \\). What is the p-value?`;
            choices=numberOptions(p, [roundTo(1-studentTCdf(df, Math.abs(t)), 4), roundTo(t, 4), roundTo(studentTCdf(df, Math.abs(t)), 4)], 4);
            display=correct;
            solution=[`The standard error is ${fmt(s/Math.sqrt(n), 4)}.`, `The t statistic is ${fmt(t, 3)} with ${df} degrees of freedom.`, `The two-sided p-value is ${correct}.`];
            hints=hintLadder("Find the standard error.", "Compute t with n minus one degrees of freedom.", "Double the upper-tail area.", `The p-value is ${correct}.`);
            break;
        }
        case "conclusion":{
            let p=roundTo(rng(), 3);
            let alpha=pick(rng, [0.01, 0.05, 0.1]);
            let reject=p<alpha;
            correct=reject?REJECT:FAIL;
            latex=`A test gives a p-value of \\( ${fmt(p, 3)} \\) and the significance level is \\( \\alpha=${fmt(alpha, 2)} \\). What is the conclusion?`;
            expectedFormat="Choose one option";
            choices=fourOptions(correct, [REJECT, FAIL, ACCEPT, REVERSE].filter(option=>option!==correct));
            display=correct;
            solution=[`Compare the p-value with alpha: ${fmt(p, 3)} versus ${fmt(alpha, 2)}.`, reject?`Since the p-value is smaller, reject H0.`:`Since the p-value is not smaller, fail to reject H0.`];
            misconception="A large p-value never proves H0; it only fails to give evidence against it, so H0 is not accepted.";
            hints=hintLadder("Compare p with alpha.", "Reject only when p is smaller.", "State the decision and the evidence.", `The conclusion is: ${correct}`);
            break;
        }
        default:{
            let target=pick(rng, ["Type I error", "Type II error", "power"]);
            let definition=target==="Type I error"?TYPE_ONE:target==="Type II error"?TYPE_TWO:POWER;
            correct=definition;
            subskill=target==="Type I error"?"type_one_error":target==="Type II error"?"type_two_error":"power";
            latex=`Which of these describes the ${target} of a hypothesis test?`;
            expectedFormat="Choose one option";
            choices=fourOptions(correct, [TYPE_ONE, TYPE_TWO, POWER, CORRECT_DECISION].filter(option=>option!==correct));
            display=correct;
            solution=[`A Type I error rejects a true H0.`, `A Type II error fails to reject a false H0.`, `Power is the probability of rejecting a false H0.`, `The ${target} is ${correct}.`];
            misconception="Power is not the probability that H0 is true; it is the probability of detecting a false H0.";
            hints=hintLadder("Ask what H0 really is.", "Ask what the test decided.", "Match the pair to the name.", `The ${target} is ${correct}.`);
            break;
        }
    }
    return{latex, correct, alternate:correct, display, choices, expectedFormat, subskill, hints, solution, misconception};
}

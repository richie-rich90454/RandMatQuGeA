/**
 * @file Confidence intervals.
 * @description A z interval for a proportion, a t interval for a mean,
 * choosing the procedure, the sample size for a margin of error, and the
 * interpretation of an interval. Each margin of error is computed from the
 * values the prompt prints and rounded once at the end.
 */
import type{RngFn, HintLadder, QuestionDto}from"../../types/global";
import{fmt, roundTo}from"../shared/Numeric";
import{randInt, pick}from"../shared/Random";
import{numberOptions, fourOptions}from"../shared/Options.js";
import{studentTQuantile}from"../../main/statistics/Distributions";
import{hintLadder}from"./StatUtils";

/** The four procedures offered when the question asks which one to use. */
const PROCEDURES=["one-sample z interval for a proportion", "one-sample t interval for a mean", "two-sample t interval for a difference of means", "chi-square test for independence"];

/**
 * Generates one confidence-interval question.
 * @param difficulty - Difficulty name; widens the sample size as it rises.
 * @param rng - The injected random source.
 * @returns The question.
 */
export function generateConfidence(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let branches=["z_interval_proportion", "t_interval_mean", "choose_procedure", "sample_size_proportion", "interpret_interval"];
    let branch=pick(rng, branches);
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
        case "z_interval_proportion":{
            let phat=randInt(rng, 35, 65)/100;
            let n=randInt(rng, 100, difficulty==="hard"?600:300);
            let se=Math.sqrt(phat*(1-phat)/n);
            let me=roundTo(1.96*se, 4);
            correct=fmt(me, 4);
            latex=`A random sample of \\( n=${n} \\) has \\( \\hat{p}=${fmt(phat, 2)} \\). What is the margin of error of a 95 percent confidence interval for the proportion?`;
            choices=numberOptions(me, [roundTo(1.645*se, 4), roundTo(se, 4), roundTo(2*me, 4)], 4);
            display=correct;
            solution=[`The standard error is the square root of p-hat(1-p-hat)/n, ${fmt(se, 4)}.`, `For 95 percent confidence the critical value is 1.96.`, `The margin of error is 1.96 times ${fmt(se, 4)}, which is ${correct}.`];
            hints=hintLadder("Find the standard error.", "Use the 95 percent critical value 1.96.", "Multiply them.", `The margin of error is ${correct}.`);
            break;
        }
        case "t_interval_mean":{
            let xbar=roundTo(randInt(rng, 50, 100)+randInt(rng, 0, 9)/10, 1);
            let s=roundTo(randInt(rng, 5, 20)+randInt(rng, 0, 9)/10, 1);
            let n=randInt(rng, 10, difficulty==="hard"?60:30);
            let tStar=studentTQuantile(n-1, 0.975);
            let me=roundTo(tStar*s/Math.sqrt(n), 3);
            correct=fmt(me, 3);
            latex=`A random sample of \\( n=${n} \\) has mean \\( \\bar{x}=${fmt(xbar, 1)} \\) and standard deviation \\( s=${fmt(s, 1)} \\). What is the margin of error of a 95 percent t interval for the mean?`;
            expectedFormat="Enter a decimal to 3 places";
            choices=numberOptions(me, [roundTo(1.96*s/Math.sqrt(n), 3), roundTo(s/Math.sqrt(n), 3), roundTo(me+s/Math.sqrt(n), 3)], 3);
            display=correct;
            solution=[`The standard error is s over the square root of n, ${fmt(s/Math.sqrt(n), 4)}.`, `With ${n-1} degrees of freedom, the 97.5th percentile is ${fmt(tStar, 3)}.`, `The margin of error is ${correct}.`];
            misconception="A t interval uses the t critical value and n minus one degrees of freedom, not 1.96.";
            hints=hintLadder("Find the standard error.", "Find the t critical value with n minus one degrees of freedom.", "Multiply them.", `The margin of error is ${correct}.`);
            break;
        }
        case "choose_procedure":{
            let sample=randInt(rng, 20, 300);
            let templates=[
                {text:`A random sample of ${sample} students records whether each owns a car, and we estimate the fraction who do.`, answer:PROCEDURES[0]},
                {text:`A random sample of ${Math.min(sample, 30)} commute times gives a mean and standard deviation, and we estimate the average commute.`, answer:PROCEDURES[1]},
                {text:`Two independent random samples give means and standard deviations, and we estimate how much the two groups differ.`, answer:PROCEDURES[2]},
                {text:`A table classifies ${sample} people by two categorical variables, and we test whether they are associated.`, answer:PROCEDURES[3]}
            ];
            let drawn=pick(rng, templates);
            correct=drawn.answer;
            latex=drawn.text+" Which procedure is appropriate?";
            expectedFormat="Choose one option";
            choices=fourOptions(correct, PROCEDURES.filter(procedure=>procedure!==correct));
            display=correct;
            solution=[`The response and the parameter decide the procedure.`, `This scenario calls for a ${correct}.`];
            hints=hintLadder("Is the variable categorical or quantitative?", "How many groups or samples?", "Is the goal an estimate or a test?", `Use a ${correct}.`);
            break;
        }
        case "sample_size_proportion":{
            let me=pick(rng, [0.02, 0.03, 0.04, 0.05]);
            let needed=Math.ceil(Math.pow(1.96/me, 2)*0.25);
            correct=String(needed);
            latex=`How large a sample is needed for a 95 percent confidence interval for a proportion with a margin of error of \\( ${fmt(me, 2)} \\), using the planning value \\( p^*=0.5 \\)?`;
            expectedFormat="Enter a whole number";
            choices=numberOptions(needed, [Math.round(Math.pow(1.96/me, 2)*0.25), needed+10, needed-10], 0);
            display=correct;
            solution=[`The margin of error is z times the square root of p*(1-p*)/n.`, `Solve for n: n is (1.96/${fmt(me, 2)}) squared times 0.25.`, `That is ${fmt(Math.pow(1.96/me, 2)*0.25, 2)}, which rounds up to ${correct}.`];
            misconception="Always round a required sample size up, because rounding down misses the requested margin of error.";
            hints=hintLadder("Use the margin-of-error formula.", "Use p* = 0.5 for the planning value.", "Solve for n and round up.", `At least ${correct} people.`);
            break;
        }
        default:{
            let parameter=pick(rng, ["proportion", "mean"]);
            let lower=parameter==="proportion"?roundTo(0.1+rng()*0.5, 2):roundTo(randInt(rng, 10, 40)+randInt(rng, 0, 9)/10, 1);
            let upper=parameter==="proportion"?roundTo(Math.min(0.95, lower+0.05+rng()*0.35), 2):roundTo(lower+randInt(rng, 1, 10)+randInt(rng, 0, 9)/10, 1);
            let digits=parameter==="proportion"?2:1;
            correct=`We are 95 percent confident that the true ${parameter} lies between ${fmt(lower, digits)} and ${fmt(upper, digits)}.`;
            latex=`A 95 percent confidence interval for a ${parameter} is \\( (${fmt(lower, digits)}, ${fmt(upper, digits)}) \\). Which interpretation is correct?`;
            expectedFormat="Choose one option";
            choices=fourOptions(correct, [`95 percent of the sample values lie between ${fmt(lower, digits)} and ${fmt(upper, digits)}.`, `There is a 95 percent probability that the true ${parameter} lies between ${fmt(lower, digits)} and ${fmt(upper, digits)}.`, `95 percent of future samples will have a statistic between ${fmt(lower, digits)} and ${fmt(upper, digits)}.`]);
            display=correct;
            solution=[`Confidence describes the procedure, not the sample values.`, `The true parameter is fixed, so the probability statement is about the method, not the parameter.`, `The correct reading is: ${correct}`];
            misconception="The parameter is not random, so there is no probability that it lies in this particular interval; 95 percent describes the method's long-run capture rate.";
            hints=hintLadder("Is the interval about sample values or the parameter?", "The parameter is fixed, not random.", "Confidence is a property of the procedure.", `The correct statement is: ${correct}`);
            break;
        }
    }
    return{latex, correct, alternate:correct, display, choices, expectedFormat, subskill, hints, solution, misconception};
}

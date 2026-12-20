/**
 * @file Probability rules.
 * @description The addition rule, conditional probability, an independence
 * check, a two-way table and a Bayes-style update from natural frequencies.
 * Counts are drawn as whole numbers and every probability is computed from the
 * counts, so the printed values are exactly the ones the answer comes from.
 */
import type{RngFn, HintLadder, QuestionDto}from"../../types/global";
import{fmt, roundTo}from"../shared/Numeric";
import{randInt, pick}from"../shared/Random";
import{numberOptions, fourOptions}from"../shared/Options.js";
import{hintLadder}from"./StatUtils";

/**
 * Generates one probability-rules question.
 * @param difficulty - Difficulty name; widens the counts as it rises.
 * @param rng - The injected random source.
 * @returns The question.
 */
export function generateProbabilityRules(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let branches=["addition_rule", "conditional_probability", "independence_check", "two_way_table", "bayes"];
    let branch=pick(rng, branches);
    let correct="";
    let latex="";
    let expectedFormat="Enter a decimal to 4 places";
    let choices: string[]=[];
    let display="";
    let subskill=branch;
    let solution: string[]=[];
    let misconception: string|undefined;
    let hints: HintLadder=hintLadder("Read the prompt.", "Write the rule.", "Substitute the values.", "See the solution.");
    switch(branch){
        case "addition_rule":{
            let a=randInt(rng, 20, 50);
            let b=randInt(rng, 20, 50);
            let c=randInt(rng, Math.max(5, a+b-100), Math.min(a, b));
            let answer=roundTo((a+b-c)/100, 2);
            correct=fmt(answer, 2);
            latex=`For events A and B, \\( P(A)=${fmt(a/100, 2)} \\), \\( P(B)=${fmt(b/100, 2)} \\) and \\( P(A \\cap B)=${fmt(c/100, 2)} \\). What is \\( P(A \\cup B) \\)?`;
            expectedFormat="Enter a decimal to 2 places";
            choices=numberOptions(answer, [roundTo((a+b)/100, 2), roundTo((a*b)/10000, 2), roundTo(c/100, 2)], 2);
            display=correct;
            solution=[`The addition rule is P(A or B) = P(A) + P(B) - P(A and B).`, `That is ${fmt(a/100, 2)} + ${fmt(b/100, 2)} - ${fmt(c/100, 2)} = ${correct}.`];
            misconception="P(A and B) is subtracted because it was counted twice; do not add it a second time.";
            hints=hintLadder("Use the addition rule.", "Add the two marginal probabilities.", "Subtract the overlap once.", `P(A or B) = ${correct}.`);
            break;
        }
        case "conditional_probability":{
            let both=randInt(rng, 5, 40);
            let given=randInt(rng, both, 80);
            let other=randInt(rng, both, 90);
            let answer=roundTo(both/given, 4);
            correct=fmt(answer, 4);
            latex=`For events A and B, \\( P(A \\cap B)=${fmt(both/100, 2)} \\) and \\( P(B)=${fmt(given/100, 2)} \\). What is \\( P(A \\mid B) \\)?`;
            choices=numberOptions(answer, [roundTo(both/other, 4), roundTo(given/100, 4), roundTo((other*given)/10000, 4)], 4);
            display=correct;
            solution=[`By definition P(A given B) = P(A and B) / P(B).`, `That is ${fmt(both/100, 2)} / ${fmt(given/100, 2)} = ${correct}.`];
            misconception="Conditioning shrinks the denominator to the outcomes in B; dividing by P(A) instead reverses the conditioning.";
            hints=hintLadder("Use the conditional-probability formula.", "Put the joint probability on top.", "Put the probability of the given event on the bottom.", `P(A given B) = ${correct}.`);
            break;
        }
        case "independence_check":{
            let a=randInt(rng, 2, 6)*10;
            let b=randInt(rng, 2, 6)*10;
            let independent=rng()<0.5;
            let productJoint=(a*b)/100;
            let c=independent?productJoint:Math.min(Math.min(a,b), productJoint+randInt(rng, 3, 15));
            let pA=a/100;
            let pB=b/100;
            let pAB=c/100;
            let product=roundTo(pA*pB, 4);
            let actuallyIndependent=roundTo(product, 2)===roundTo(pAB, 2);
            correct=actuallyIndependent?"independent, since P(A and B) = P(A)P(B)":"not independent, since P(A and B) does not equal P(A)P(B)";
            latex=`For events A and B, \\( P(A)=${fmt(pA, 2)} \\), \\( P(B)=${fmt(pB, 2)} \\) and \\( P(A \\cap B)=${fmt(pAB, 2)} \\). Are A and B independent?`;
            expectedFormat="Choose one option";
            choices=fourOptions(correct, ["independent, since P(A and B) does not equal P(A)P(B)", "not independent, since P(A and B) equals P(A)P(B)", "independent, since P(A and B) = 0"]);
            display=correct;
            solution=[`Compare P(A and B) with P(A)P(B).`, `P(A)P(B) = ${fmt(product, 4)} and P(A and B) = ${fmt(pAB, 2)}.`, `So the events are ${actuallyIndependent?"independent":"not independent"}.`];
            hints=hintLadder("Multiply the two marginal probabilities.", "Compare that product with the joint probability.", "Equal means independent.", `They are ${actuallyIndependent?"independent":"not independent"}.`);
            break;
        }
        case "two_way_table":{
            let cellMax=difficulty==="hard"?60:difficulty==="easy"?20:40;
            let juniorSports=randInt(rng, 10, cellMax);
            let juniorNo=randInt(rng, 10, cellMax);
            let seniorSports=randInt(rng, 10, cellMax);
            let seniorNo=randInt(rng, 10, cellMax);
            let answer=roundTo(juniorSports/(juniorSports+juniorNo), 4);
            correct=fmt(answer, 4);
            latex=`A school has ${juniorSports} juniors who play a sport and ${juniorNo} who do not, and ${seniorSports} seniors who play a sport and ${seniorNo} who do not. What is the probability that a student plays a sport, given that the student is a junior?`;
            choices=numberOptions(answer, [roundTo(juniorSports/(juniorSports+seniorSports), 4), roundTo((juniorSports+seniorSports)/(juniorSports+juniorNo+seniorSports+seniorNo), 4), roundTo(juniorSports/(juniorSports+juniorNo+seniorSports+seniorNo), 4)], 4);
            display=correct;
            solution=[`The condition restricts us to the ${juniorSports+juniorNo} juniors.`, `Of them, ${juniorSports} play a sport.`, `So the probability is ${juniorSports} / ${juniorSports+juniorNo} = ${correct}.`];
            misconception="Given that the student is a junior, the denominator is the junior total, not the whole school.";
            hints=hintLadder("Restrict the group to juniors.", "Count the juniors who play a sport.", "Divide by all juniors.", `The probability is ${correct}.`);
            break;
        }
        default:{
            let population=1000;
            let diseased=randInt(rng, 10, 50);
            let positiveGivenDisease=randInt(rng, Math.ceil(0.7*diseased), diseased);
            let healthy=population-diseased;
            let falsePositive=randInt(rng, 20, Math.min(80, healthy));
            let answer=roundTo(positiveGivenDisease/(positiveGivenDisease+falsePositive), 4);
            correct=fmt(answer, 4);
            latex=`In a population of ${population}, ${diseased} people have a disease. Of those, ${positiveGivenDisease} test positive. Of the ${healthy} people without the disease, ${falsePositive} test positive. Given that a person tests positive, what is the probability that the person has the disease?`;
            choices=numberOptions(answer, [roundTo(positiveGivenDisease/population, 4), roundTo(falsePositive/(positiveGivenDisease+falsePositive), 4), roundTo(positiveGivenDisease/diseased, 4)], 4);
            display=correct;
            solution=[`There are ${positiveGivenDisease+falsePositive} positive tests in all.`, `Of them, ${positiveGivenDisease} are true positives.`, `So P(disease | positive) = ${positiveGivenDisease} / ${positiveGivenDisease+falsePositive} = ${correct}.`];
            misconception="The base rate matters: most positives can come from the large healthy group even with a good test.";
            hints=hintLadder("Count all positive tests.", "Count the positives who have the disease.", "Divide the true positives by all positives.", `The probability is ${correct}.`);
            break;
        }
    }
    return{latex, correct, alternate:correct, display, choices, expectedFormat, subskill, hints, solution, misconception};
}

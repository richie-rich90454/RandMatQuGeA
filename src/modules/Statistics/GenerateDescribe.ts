/**
 * @file Describing a distribution.
 * @description Shape, center, spread, outliers by the 1.5 IQR rule, z-scores,
 * percentiles and the empirical rule. Every numeric answer is computed from the
 * values the prompt prints: the data set is drawn first, and every summary is
 * taken from that same list rather than from an unprinted intermediate.
 */
import type{RngFn, HintLadder, QuestionDto}from"../../types/global";
import{fmt, roundTo}from"../shared/Numeric";
import{randInt, pick}from"../shared/Random";
import{fourOptions, numberOptions}from"../shared/Options.js";
import{meanOf, quartiles, dataList, clamp, span, hintLadder}from"./StatUtils";

/**
 * Draws a small sorted data set.
 * @param rng - The injected random source.
 * @param size - How many values.
 * @param base - The center of the draw.
 * @param spread - The half-width of the draw.
 * @returns The values in ascending order.
 */
function drawData(rng: RngFn, size: number, base: number, spread: number): number[]{
    let values: number[]=[];
    for(let i=0; i<size; i++) values.push(base+randInt(rng, -spread, spread));
    return values.sort((a, b)=>a-b);
}

/**
 * Draws a data set with an unmistakable shape, so the descriptive answer is not
 * a coin flip on a nearly symmetric sample.
 * @param rng - The injected random source.
 * @returns The sorted values and the shape they were built for.
 */
function drawShapedData(rng: RngFn): {values: number[]; shape: string}{
    let kind=pick(rng, ["right", "left", "symmetric"]);
    if (kind==="right") return{values:[1, 2, 2, 3, 3, 3, 4, 4, 14+randInt(rng, 0, 10)], shape:"skewed right"};
    if (kind==="left") return{values:[1+randInt(rng, 0, 3), 12, 12, 13, 13, 13, 14, 14, 15], shape:"skewed left"};
    let shift=randInt(rng, 0, 1);
    return{values:[2, 3, 3, 4, 4, 4, 5, 5, 6].map(value=>value+shift), shape:"roughly symmetric"};
}

/**
 * Generates one "describe the data" question.
 * @param difficulty - Difficulty name; widens the numeric range as it rises.
 * @param rng - The injected random source.
 * @returns The question.
 */
export function generateDescribe(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let branches=["z_score", "percentile", "iqr_fence", "empirical_rule", "shape"];
    let branch=pick(rng, branches);
    let spread=span(difficulty, 8, 14, 22);
    let correct="";
    let latex="";
    let expectedFormat="Enter a decimal to 2 places";
    let choices: string[]=[];
    let display="";
    let subskill=branch;
    let solution: string[]=[];
    let misconception: string|undefined;
    let hints: HintLadder=hintLadder("Read the prompt.", "Choose the summary.", "Compute it.", "See the solution.");
    switch(branch){
        case "z_score":{
            let mean=randInt(rng, 40, 90);
            let sd=randInt(rng, 4, spread);
            let value=mean+randInt(rng, -3*sd, 3*sd);
            let z=roundTo((value-mean)/sd, 2);
            correct=fmt(z, 2);
            latex=`A data set has mean \\( ${mean} \\) and standard deviation \\( ${sd} \\). What is the z-score of the value \\( ${value} \\)?`;
            expectedFormat="Enter a decimal to 2 places";
            choices=numberOptions(z, [roundTo((value-mean)/Math.max(1, sd-1), 2), roundTo((mean-value)/sd, 2), roundTo(value/sd, 2)], 2);
            display=correct;
            solution=[`Subtract the mean: ${value} - ${mean} = ${value-mean}.`, `Divide by the standard deviation: ${value-mean} / ${sd} = ${correct}.`];
            misconception="A z-score is a count of standard deviations, not a percent, so it is not bounded by 0 and 100.";
            hints=hintLadder("Identify the mean and the standard deviation.", "Subtract the mean from the value.", "Divide that difference by the standard deviation.", `The z-score is ${correct}.`);
            break;
        }
        case "percentile":{
            let values=drawData(rng, 9, 20, spread);
            let value=values[randInt(rng, 0, values.length-1)];
            let below=0;
            for(let other of values){
                if (other<=value) below++;
            }
            let rank=Math.round((below/values.length)*100);
            correct=String(rank);
            latex=`In the data set ${dataList(values)}, what percentile is the value ${value}? Count the values at or below it and divide by the number of values.`;
            expectedFormat="Enter a whole number from 0 to 100";
            choices=numberOptions(rank, [clamp(rank-10, 0, 100), clamp(rank-20, 0, 100), clamp(100-rank, 0, 100)], 0);
            display=`${rank}th percentile`;
            solution=[`${below} of ${values.length} values are at or below ${value}.`, `The percentile is ${below} / ${values.length} times 100, which is ${rank}.`];
            hints=hintLadder("Count how many values are at or below the given one.", "Divide that count by the total number of values.", "Multiply by 100 and round to a whole number.", `The value is at the ${rank}th percentile.`);
            break;
        }
        case "iqr_fence":{
            let values=drawData(rng, 9, 30, spread);
            let q=quartiles(values);
            let iqr=q.q3-q.q1;
            let upper=roundTo(q.q3+1.5*iqr, 1);
            let lower=roundTo(q.q1-1.5*iqr, 1);
            correct=fmt(upper, 1);
            latex=`For the data set ${dataList(values)}, find the upper fence used by the 1.5 IQR rule. The first quartile is \\( ${q.q1} \\) and the third quartile is \\( ${q.q3} \\).`;
            expectedFormat="Enter a decimal to 1 place";
            choices=numberOptions(upper, [roundTo(q.q3+iqr, 1), roundTo(q.q3+1.5*iqr+iqr, 1), lower], 1);
            display=`upper fence ${correct}`;
            solution=[`The interquartile range is ${q.q3} - ${q.q1} = ${iqr}.`, `The upper fence is ${q.q3} + 1.5 times ${iqr} = ${correct}.`];
            hints=hintLadder("Find the interquartile range.", "Multiply it by 1.5.", "Add that to the third quartile.", `The upper fence is ${correct}.`);
            break;
        }
        case "empirical_rule":{
            let mean=randInt(rng, 50, 80);
            let sd=randInt(rng, 2, Math.max(3, Math.floor(spread/3)));
            let k=pick(rng, [1, 2, 3]);
            let percents=[68, 95, 99.7];
            let percent=percents[k-1];
            let decimals=k===3?1:0;
            correct=fmt(percent, decimals);
            latex=`A roughly normal data set has mean \\( ${mean} \\) and standard deviation \\( ${sd} \\). By the empirical rule, approximately what percent of the values lie between \\( ${mean-k*sd} \\) and \\( ${mean+k*sd} \\)?`;
            expectedFormat="Enter a percent";
            choices=numberOptions(percent, [percents[(k)%3], percents[(k+1)%3], 50], decimals);
            display=correct+"%";
            solution=[`The interval is the mean plus or minus ${k} standard deviation${k===1?"":"s"}.`, `The empirical rule gives approximately ${correct} percent within ${k} standard deviation${k===1?"":"s"}.`];
            hints=hintLadder("Count how many standard deviations the interval reaches from the mean.", "Recall the 68, 95, 99.7 pattern.", "Match the count to its percent.", `About ${correct} percent.`);
            break;
        }
        default:{
            let drawn=drawShapedData(rng);
            let values=drawn.values.sort((a, b)=>a-b);
            let shape=drawn.shape;
            correct=shape;
            latex=`Describe the shape of the distribution ${dataList(values)}.`;
            expectedFormat="Choose one option";
            choices=fourOptions(correct, ["skewed left", "skewed right", "roughly symmetric", "uniform"].filter(word=>word!==correct));
            display=correct;
            solution=[`The bulk of the values sits on one side and a tail runs the other way.`, `The mean is ${fmt(meanOf(values), 2)}, which is ${meanOf(values)>medianOfSorted(values)?"above":meanOf(values)<medianOfSorted(values)?"below":"at"} the median ${medianOfSorted(values)}.`, `That makes the distribution ${correct}.`];
            hints=hintLadder("Compare where the bulk of the values sit with where the tail runs.", "Check whether the mean is pulled past the median.", "Name the direction the tail points.", `The distribution is ${correct}.`);
            break;
        }
    }
    return{latex, correct, alternate:correct, display, choices, expectedFormat, subskill, hints, solution, misconception};
}

/**
 * The median of a list, sorting a copy so the caller's list is untouched.
 * @param values - The values.
 * @returns The median.
 */
export function medianOfSorted(values: number[]): number{
    let sorted=values.slice().sort((a, b)=>a-b);
    let middle=Math.floor(sorted.length/2);
    if (sorted.length%2===1) return sorted[middle];
    return (sorted[middle-1]+sorted[middle])/2;
}

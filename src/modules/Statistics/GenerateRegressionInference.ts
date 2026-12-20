/**
 * @file Inference for a regression slope.
 * @description A t interval and a t test for the slope from summary statistics,
 * and the standard error of the slope from a short data set. The data-set branch
 * computes the residual standard deviation and the x sum of squares from the
 * printed points, and rounds only the final standard error.
 */
import type{RngFn, HintLadder, QuestionDto}from"../../types/global";
import{fmt, roundTo}from"../shared/Numeric";
import{randInt, pick} from"../shared/Random";
import{numberOptions}from"../shared/Options.js";
import{studentTQuantile, studentTCdf} from"../../main/statistics/Distributions";
import{meanOf, hintLadder}from"./StatUtils";

/** One point. */
interface Point{
    x: number;
    y: number;
}

/**
 * Renders points for a prompt.
 * @param points - The points.
 * @returns The comma-separated coordinates.
 */
function formatPoints(points: Point[]): string{
    return points.map(point=>"("+point.x+", "+point.y+")").join(", ");
}

/**
 * Draws five points around a line whose residuals are not all zero, so the
 * standard error of the slope is defined.
 * @param rng - The injected random source.
 * @returns The points.
 */
function drawPoints(rng: RngFn): Point[]{
    let points: Point[]=[];
    for(let i=0; i<5; i++) points.push({x:i+1, y:2*(i+1)+randInt(rng, -2, 2)});
    points[4].y+=pick(rng, [-2, -1, 1, 2]);
    return points;
}

/**
 * Generates one regression-inference question.
 * @param difficulty - Difficulty name; widens the sample size as it rises.
 * @param rng - The injected random source.
 * @returns The question.
 */
export function generateRegressionInference(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let branches=["slope_t_interval", "slope_t_test", "se_from_data"];
    let branch=pick(rng, branches);
    let n=randInt(rng, 10, difficulty==="hard"?50:30);
    let b1=roundTo(pick(rng, [-3, -2, -1, 1, 2, 3])+rng(), 2);
    let se=roundTo(0.2+rng()*0.8, 3);
    let correct="";
    let latex="";
    let expectedFormat="Enter a decimal to 3 places";
    let choices: string[]=[];
    let display="";
    let subskill=branch;
    let solution: string[]=[];
    let misconception: string|undefined;
    let hints: HintLadder=hintLadder("Read the prompt.", "Choose the formula.", "Substitute the values.", "See the solution.");
    switch(branch){
        case "slope_t_interval":{
            let tStar=studentTQuantile(n-2, 0.975);
            let me=roundTo(tStar*se, 3);
            correct=fmt(me, 3);
            latex=`A regression of y on x uses \\( n=${n} \\) observations and gives slope \\( b_1=${fmt(b1, 2)} \\) with standard error \\( SE(b_1)=${fmt(se, 3)} \\). What is the margin of error of a 95 percent t interval for the slope?`;
            choices=numberOptions(me, [roundTo(1.96*se, 3), se, roundTo(me+se, 3)], 3);
            display=correct;
            solution=[`The degrees of freedom are n - 2 = ${n-2}.`, `The 97.5th percentile of t is ${fmt(tStar, 3)}.`, `The margin of error is ${fmt(tStar, 3)} times ${fmt(se, 3)}, which is ${correct}.`];
            hints=hintLadder("Use n minus two degrees of freedom.", "Find the t critical value.", "Multiply by the standard error.", `The margin of error is ${correct}.`);
            break;
        }
        case "slope_t_test":{
            let t=b1/se;
            let p=roundTo(2*(1-studentTCdf(n-2, Math.abs(t))), 4);
            correct=fmt(p, 4);
            latex=`A regression of y on x uses \\( n=${n} \\) observations and gives slope \\( b_1=${fmt(b1, 2)} \\) with standard error \\( SE(b_1)=${fmt(se, 3)} \\). For \\( H_0: \\beta=0 \\) against \\( H_a: \\beta \\neq 0 \\), what is the p-value?`;
            expectedFormat="Enter a decimal to 4 places";
            choices=numberOptions(p, [roundTo(studentTCdf(n-2, Math.abs(t)), 4), roundTo(t, 4), roundTo(1-studentTCdf(n-2, Math.abs(t)), 4)], 4);
            display=correct;
            solution=[`The t statistic is ${fmt(b1, 2)} divided by ${fmt(se, 3)}, ${fmt(t, 3)}.`, `With ${n-2} degrees of freedom, the two-sided p-value is ${correct}.`];
            hints=hintLadder("Divide the slope by its standard error.", "Use n minus two degrees of freedom.", "Double the upper-tail area.", `The p-value is ${correct}.`);
            break;
        }
        default:{
            let points=drawPoints(rng);
            let xbar=meanOf(points.map(point=>point.x));
            let ybar=meanOf(points.map(point=>point.y));
            let sxy=0;
            let sxx=0;
            for(let point of points){
                sxy+=(point.x-xbar)*(point.y-ybar);
                sxx+=(point.x-xbar)*(point.x-xbar);
            }
            let slope=sxy/sxx;
            let intercept=ybar-slope*xbar;
            let sse=0;
            for(let point of points){
                let residual=point.y-(intercept+slope*point.x);
                sse+=residual*residual;
            }
            let residualSe=Math.sqrt(sse/(points.length-2));
            let slopeSe=roundTo(residualSe/Math.sqrt(sxx), 3);
            correct=fmt(slopeSe, 3);
            latex=`A least-squares regression uses the points ${formatPoints(points)}. What is the standard error of the slope?`;
            choices=numberOptions(slopeSe, [roundTo(residualSe, 3), roundTo(slope, 3), roundTo(residualSe/Math.sqrt(points.length), 3)], 3);
            display=correct;
            solution=[`The residual standard deviation is the square root of the sum of squared residuals over n - 2.`, `Divide it by the square root of the sum of (x - x-bar) squared.`, `That gives ${correct}.`];
            misconception="The standard error of the slope is not the residual standard deviation; it is scaled by the spread of x.";
            hints=hintLadder("Fit the line first.", "Find the sum of squared residuals.", "Divide by the x sum of squares, then take the square root.", `The standard error is ${correct}.`);
            break;
        }
    }
    return{latex, correct, alternate:correct, display, choices, expectedFormat, subskill, hints, solution, misconception};
}

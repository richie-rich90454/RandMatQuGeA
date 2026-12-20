/**
 * @file Bivariate data.
 * @description Correlation from a short data set, the least-squares slope from
 * summary statistics, a residual, the coefficient of determination, a
 * prediction and an influential point. Every answer is computed from the values
 * the prompt prints: summary statistics are rounded when they are drawn, and the
 * slope uses those rounded values rather than the unrounded originals.
 */
import type{RngFn, HintLadder, QuestionDto}from"../../types/global";
import{fmt, roundTo}from"../shared/Numeric";
import{randInt, pick}from"../shared/Random";
import{numberOptions, fourOptions}from"../shared/Options.js";
import{meanOf, span, hintLadder}from"./StatUtils";

/** One labeled point. */
interface Point{
    x: number;
    y: number;
}

/**
 * The Pearson correlation of a set of points.
 * @param points - The points.
 * @returns The correlation in [-1, 1], or 0 when a variance is zero.
 */
export function correlationOf(points: Point[]): number{
    let mx=meanOf(points.map(point=>point.x));
    let my=meanOf(points.map(point=>point.y));
    let sxy=0;
    let sxx=0;
    let syy=0;
    for(let point of points){
        sxy+=(point.x-mx)*(point.y-my);
        sxx+=(point.x-mx)*(point.x-mx);
        syy+=(point.y-my)*(point.y-my);
    }
    if(sxx===0||syy===0) return 0;
    return sxy/Math.sqrt(sxx*syy);
}

/**
 * The least-squares slope of a set of points.
 * @param points - The points.
 * @returns The slope, or 0 when x does not vary.
 */
export function slopeOf(points: Point[]): number{
    let mx=meanOf(points.map(point=>point.x));
    let my=meanOf(points.map(point=>point.y));
    let sxy=0;
    let sxx=0;
    for(let point of points){
        sxy+=(point.x-mx)*(point.y-my);
        sxx+=(point.x-mx)*(point.x-mx);
    }
    if(sxx===0) return 0;
    return sxy/sxx;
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
 * Draws a positively associated set of points.
 * @param rng - The injected random source.
 * @param count - How many points.
 * @param spread - How far the y values stray from a line.
 * @returns The points.
 */
export function drawPoints(rng: RngFn, count: number, spread: number): Point[]{
    let points: Point[]=[];
    for(let i=0; i<count; i++){
        let x=i+1;
        points.push({x, y: 2*x+randInt(rng, -spread, spread)});
    }
    if(points.every(point=>point.y===points[0].y)){
        (points[points.length-1] as Point).y+=1;
    }
    return points;
}

/**
 * Generates one bivariate-data question.
 * @param difficulty - Difficulty name; widens the noise as it rises.
 * @param rng - The injected random source.
 * @returns The question.
 */
export function generateBivariate(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let branches=["correlation", "slope", "residual", "r_squared", "prediction", "influential"];
    let branch=pick(rng, branches);
    let noise=span(difficulty, 1, 2, 4);
    let correct="";
    let latex="";
    let expectedFormat="Enter a decimal to 3 places";
    let choices: string[]=[];
    let display="";
    let subskill=branch;
    let solution: string[]=[];
    let misconception: string|undefined;
    let hints: HintLadder=hintLadder("Read the prompt.", "Choose the summary.", "Compute it.", "See the solution.");
    switch(branch){
        case "correlation":{
            let points=drawPoints(rng, 5, noise);
            let r=roundTo(correlationOf(points), 3);
            correct=fmt(r, 3);
            latex=`For the points ${formatPoints(points)}, find the correlation coefficient \\( r \\).`;
            choices=numberOptions(r, [roundTo(-r, 3), roundTo(Math.min(1, r+0.1), 3), roundTo(Math.max(-1, r-0.1), 3)], 3);
            display=correct;
            solution=[`The mean of x is ${fmt(meanOf(points.map(point=>point.x)), 2)} and the mean of y is ${fmt(meanOf(points.map(point=>point.y)), 2)}.`, `Divide the covariance by the product of the two standard deviations.`, `That gives r = ${correct}.`];
            misconception="r measures the strength of a linear relationship only; a strong curve can still have a small r.";
            hints=hintLadder("Center each variable by its mean.", "Multiply the centered pairs and add them up.", "Divide by the product of the standard deviations.", `The correlation is ${correct}.`);
            break;
        }
        case "slope":{
            let xbar=randInt(rng, 5, 20);
            let ybar=randInt(rng, 10, 40);
            let sx=roundTo(1+rng()*9, 1);
            let sy=roundTo(1+rng()*9, 1);
            let r=roundTo(0.2+rng()*0.7, 2)*(rng()<0.5?-1:1);
            let slope=roundTo(r*sy/sx, 3);
            correct=fmt(slope, 3);
            latex=`A least-squares regression has \\( \\bar{x}=${xbar} \\), \\( \\bar{y}=${ybar} \\), \\( s_x=${fmt(sx, 1)} \\), \\( s_y=${fmt(sy, 1)} \\) and \\( r=${fmt(r, 2)} \\). What is the slope?`;
            choices=numberOptions(slope, [roundTo(r*sx/sy, 3), roundTo(sy/sx, 3), roundTo(slope+0.1, 3)], 3);
            display=correct;
            solution=[`The slope is r times s_y over s_x.`, `That is ${fmt(r, 2)} times ${fmt(sy, 1)} over ${fmt(sx, 1)}, which is ${correct}.`];
            hints=hintLadder("The slope is not r on its own.", "Multiply r by the ratio of the y spread to the x spread.", "Keep the units straight: s_y over s_x.", `The slope is ${correct}.`);
            break;
        }
        case "residual":{
            let a=randInt(rng, -5, 5);
            let b=pick(rng, [-4, -3, -2, -1, 1, 2, 3, 4]);
            let x=randInt(rng, 1, 6);
            let predicted=a+b*x;
            let residual=pick(rng, [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]);
            let y=predicted+residual;
            correct=String(residual);
            latex=`A least-squares line is \\( \\hat{y}=${a}${b>=0?"+":"-"}${Math.abs(b)}x \\). For the point \\( (${x}, ${y}) \\), what is the residual?`;
            expectedFormat="Enter a whole number";
            choices=numberOptions(residual, [-residual, predicted, y], 0);
            display=correct;
            solution=[`The predicted value is ${a} + ${b} times ${x} = ${predicted}.`, `The residual is observed minus predicted: ${y} - ${predicted} = ${correct}.`];
            misconception="A residual is the vertical distance from the point to the line, so it keeps its sign: observed minus predicted, never the reverse.";
            hints=hintLadder("Substitute the x-coordinate into the line.", "That gives the predicted y.", "Subtract the prediction from the observed y.", `The residual is ${correct}.`);
            break;
        }
        case "r_squared":{
            let r=roundTo((0.4+rng()*0.55)*(rng()<0.5?-1:1), 2);
            let percent=roundTo(r*r*100, 1);
            correct=fmt(percent, 1);
            latex=`A regression has correlation \\( r=${fmt(r, 2)} \\). What percent of the variation in the response is explained by the regression?`;
            expectedFormat="Enter a percent to 1 place";
            choices=numberOptions(percent, [roundTo(Math.abs(r)*100, 1), roundTo((1-r*r)*100, 1), roundTo(r*100, 1)], 1);
            display=correct+"%";
            solution=[`Square the correlation: ${fmt(r, 2)} squared is ${fmt(roundTo(r*r, 4), 4)}.`, `As a percent that is ${correct}.`];
            misconception="r squared is the fraction explained, so a negative r still gives a positive r squared.";
            hints=hintLadder("The answer is a squared quantity.", "Square r first.", "Then convert the fraction to a percent.", `About ${correct} percent.`);
            break;
        }
        case "prediction":{
            let a=randInt(rng, -6, 6);
            let b=pick(rng, [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]);
            let x=randInt(rng, 1, 8);
            let predicted=a+b*x;
            correct=String(predicted);
            latex=`A least-squares line is \\( \\hat{y}=${a}${b>=0?"+":"-"}${Math.abs(b)}x \\). Predict \\( y \\) when \\( x=${x} \\).`;
            expectedFormat="Enter a whole number";
            choices=numberOptions(predicted, [a-b*x, b+a*x, predicted+b], 0);
            display=correct;
            solution=[`Substitute x = ${x}: ${a} + ${b} times ${x}.`, `That is ${correct}.`];
            hints=hintLadder("Replace x with the given value.", "Multiply before adding.", "Apply the sign of the slope.", `The prediction is ${correct}.`);
            break;
        }
        default:{
            let points: Point[]=[{x:1, y:2+randInt(rng, -1, 1)}, {x:2, y:4+randInt(rng, -1, 1)}, {x:3, y:6+randInt(rng, -1, 1)}, {x:10, y:randInt(rng, -4, 1)}];
            let labels=["A", "B", "C", "D"];
            let whole=slopeOf(points);
            let bestIndex=0;
            let bestChange=-1;
            for(let i=0; i<points.length; i++){
                let without=points.filter((_unused, index)=>index!==i);
                let change=Math.abs(whole-slopeOf(without));
                if (change>bestChange){
                    bestChange=change;
                    bestIndex=i;
                }
            }
            correct=labels[bestIndex];
            latex=`Removing which point would change the slope of the least-squares line the most: ${points.map((point, index)=>labels[index]+"("+point.x+", "+point.y+")").join(", ")}?`;
            expectedFormat="Choose one option";
            choices=fourOptions(correct, labels.filter(label=>label!==correct));
            display=correct;
            solution=[`The slope with all four points is ${fmt(whole, 3)}.`, `Removing ${correct} gives the largest change in slope, because its x-value is far from the others.`];
            hints=hintLadder("A point influences the slope most when its x is far from the center.", "Compare the x-coordinates.", "Remove each candidate and see which slope moves most.", `The influential point is ${correct}.`);
            break;
        }
    }
    return{latex, correct, alternate:correct, display, choices, expectedFormat, subskill, hints, solution, misconception};
}

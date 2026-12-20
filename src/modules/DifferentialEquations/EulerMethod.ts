/**
 * @file One Euler's method approximation with a stated step size.
 * @description The step size is a half, so every iterate is a dyadic rational and
 * the printed value is exact at four decimal places. The prompt names the step
 * size, the number of steps, the equation and the initial condition, and the
 * solution shows the table those values produce.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{numberOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{fmt}from"../shared/Numeric.js";

/** The slopes this topic can ask about, as coefficients of x and y. */
const SLOPES=[
    {text:"x+y", ax:1, ay:1},
    {text:"2x-y", ax:2, ay:-1},
    {text:"x+2y", ax:1, ay:2}
];

/** The step size every branch uses, chosen so every iterate is exact in binary. */
const STEP=0.5;

/**
 * Applies one Euler step.
 *
 * @param x - The current x.
 * @param y - The current y.
 * @param ax - The coefficient of x in the slope.
 * @param ay - The coefficient of y in the slope.
 * @param h - The step size.
 * @returns The next y.
 */
function eulerStep(x: number, y: number, ax: number, ay: number, h: number): number{
    return y+h*(ax*x+ay*y);
}

/**
 * Generates an Euler's method question.
 *
 * @param difficulty - Adds steps when "hard", from two to four.
 * @param rng - The injected random source.
 * @returns A question whose answer is the approximated value.
 */
export function generateEulerMethod(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let level=difficulty==="easy"?1:difficulty==="hard"?3:2;
    let steps=level+1;
    let slope=SLOPES[Math.floor(rng()*SLOPES.length)];
    let x0=randInt(rng, 0, 2);
    let y0=randInt(rng, 1, 3);
    let x=x0;
    let y=y0;
    let rows:string[]=[];
    for(let i=0; i<steps; i++){
        let nextY=eulerStep(x, y, slope.ax, slope.ay, STEP);
        rows.push(`$ i=${i} $: $ x=${x} $, $ y=${y} $, so the next value is $ ${nextY} $.`);
        x=x+STEP;
        y=nextY;
    }
    let target=x0+steps*STEP;
    let correct=fmt(y, 4);
    let fewer=y0;
    let fx=x0;
    let fy=y0;
    for(let i=0; i<steps-1; i++){
        let nextY=eulerStep(fx, fy, slope.ax, slope.ay, STEP);
        fx=fx+STEP;
        fy=nextY;
    }
    fewer=fy;
    let linear=y0+steps*STEP*(slope.ax*x0+slope.ay*y0);
    let negated=y0;
    let nx=x0;
    for(let i=0; i<steps; i++){
        let nextY=negated-STEP*(slope.ax*nx+slope.ay*negated);
        nx=nx+STEP;
        negated=nextY;
    }
    let extra=eulerStep(x, y, slope.ax, slope.ay, STEP);
    let candidates=[fewer, linear, negated, extra];
    return {
        latex:`Use Euler's method with step size \\( h=${STEP} \\) to approximate \\( y(${target}) \\) for \\( \\frac{dy}{dx}=${slope.text} \\), \\( y(${x0})=${y0} \\), taking ${steps} steps.`,
        correct,
        choices:numberOptions(y, candidates, 4),
        expectedFormat:"Enter the value as a decimal to four places",
        subskill:"euler_steps",
        hints: {
            rungs:[
                "Write the update rule: the new y is the old y plus the step size times the slope at the old point.",
                "At each row, evaluate the slope at the point you are standing on, not at the point you are going to.",
                "Keep every intermediate value exact; a half step only produces halves, quarters and eighths."
            ],
            concede: "The answer is "+correct+". Redo the table and compare row by row."
        },
        solution: rows.concat([`After ${steps} steps the approximation is $ ${correct} $, which is the answer.`]),
        misconception:"Evaluating the slope at the next x instead of the current one"
    };
}

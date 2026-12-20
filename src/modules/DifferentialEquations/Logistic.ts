/**
 * @file The logistic equation: its solution, its long-run value, its fastest
 * growth point and its equilibria.
 * @description The initial value is always an exact fraction of the carrying
 * capacity, so the constant in the solution is an integer and the answer can be
 * written without a nested fraction. The numeric branches ask about properties of
 * the same equation, so the topic is not only symbolic manipulation.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions, numberOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{scaledVariable}from"./DeUtils.js";

/** The questions this topic can ask about one equation. */
const BRANCHES=["solve_ivp","carrying_capacity","fastest_growth","equilibria"];

/**
 * Generates a logistic equation question.
 *
 * @param difficulty - Widens the rate and the ratio when "hard".
 * @param rng - The injected random source.
 * @returns A question about the logistic equation.
 */
export function generateLogistic(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let level=difficulty==="easy"?1:difficulty==="hard"?3:2;
    let branch=BRANCHES[Math.floor(rng()*BRANCHES.length)];
    let rate=randInt(rng, 1, level+1);
    let ratio=randInt(rng, 1, level+2);
    let initial=2*randInt(rng, 5, 15);
    let capacity=(ratio+1)*initial;
    let latex="";
    let correct="";
    let choices:string[]=[];
    let expectedFormat="";
    let rungs:string[]=[];
    let steps:string[]=[];
    let misconception="";
    let equation=`\\frac{dP}{dt}=${rate}P(1-\\frac{P}{${capacity}})`;
    if (branch==="solve_ivp"){
        correct=`\\frac{${capacity}}{1+${scaledVariable(ratio, `e^{${-rate}t}`)}}`;
        let wrong=[
            `\\frac{${capacity}}{1+${scaledVariable(ratio, `e^{${rate}t}`)}}`,
            `\\frac{${capacity}}{1+${scaledVariable(-ratio, `e^{${-rate}t}`)}}`,
            `\\frac{${initial}}{1+${scaledVariable(ratio, `e^{${-rate}t}`)}}`,
            `\\frac{${capacity}}{${scaledVariable(ratio, `e^{${-rate}t}`)}}`
        ];
        choices=fourOptions(correct, wrong);
        latex=`Solve \\( ${equation} \\) with \\( P(0)=${initial} \\).`;
        expectedFormat="Enter the solution as P(t) = ...";
        rungs=[
            "Separate the variables, or recognize the standard logistic solution with a carrying capacity.",
            "The constant in front of the exponential is set by the starting value: it is the ratio of the gap to the capacity over the starting value.",
            "At zero the exponential is one, so the denominator is one plus that ratio."
        ];
        steps=[
            `The carrying capacity is $ ${capacity} $ and the starting value is $ ${initial} $.`,
            `The standard solution is $ P(t)=\\frac{K}{1+A e^{-rt}} $ with $ A=\\frac{K-P_0}{P_0}=${ratio} $.`,
            `So $ ${correct} $, which is the answer.`
        ];
        misconception="Using the starting value as the carrying capacity in the numerator";
    }
    else if (branch==="carrying_capacity"){
        correct=String(capacity);
        choices=numberOptions(capacity, [0, initial, capacity/2, 2*capacity]);
        latex=`For \\( ${equation} \\) with \\( P(0)=${initial} \\), find \\( \\lim_{t\\to\\infty}P(t) \\).`;
        expectedFormat="Enter the limiting population";
        rungs=[
            "The long-run value is where the population stops changing.",
            "Set the right side equal to zero and discard the solution at zero.",
            "The nonzero equilibrium is the carrying capacity."
        ];
        steps=[
            `The right side is zero when $ P=0 $ or $ P=${capacity} $.`,
            `The starting value is positive, so the population tends to the nonzero one.`,
            `The limit is $ ${capacity} $, which is the answer.`
        ];
        misconception="Reporting the starting value as the long-run value";
    }
    else if (branch==="fastest_growth"){
        correct=String(capacity/2);
        choices=numberOptions(capacity/2, [capacity, 0, initial, capacity/4]);
        latex=`For \\( ${equation} \\), at what population is the growth rate largest?`;
        expectedFormat="Enter the population";
        rungs=[
            "The growth rate is the right side, a downward parabola in the population.",
            "The vertex of a parabola is halfway between its two zeros.",
            "The zeros are zero and the carrying capacity."
        ];
        steps=[
            `The growth rate is $ ${rate}P(1-\\frac{P}{${capacity}}) $, a downward parabola with zeros at $ 0 $ and $ ${capacity} $.`,
            `Its vertex is halfway between the zeros, at $ P=${capacity/2} $.`,
            `The answer is $ ${capacity/2} $.`
        ];
        misconception="Answering the carrying capacity instead of the population at which growth is fastest";
    }
    else{
        correct=`P=0,\\ P=${capacity}`;
        choices=fourOptions(correct, [`P=${capacity}`, `P=${capacity/2}`, "P=0", `P=-${capacity}`]);
        latex=`Find every equilibrium solution of \\( ${equation} \\).`;
        expectedFormat="Enter each equilibrium as P = ... separated by a comma";
        rungs=[
            "An equilibrium is a constant solution, so the derivative is zero.",
            "Set the right side equal to zero.",
            "A product is zero when either factor is zero."
        ];
        steps=[
            `Set $ ${rate}P(1-\\frac{P}{${capacity}})=0 $.`,
            `Either $ P=0 $ or $ 1-\\frac{P}{${capacity}}=0 $.`,
            `That gives $ ${correct} $, which is the answer.`
        ];
        misconception="Dropping the zero equilibrium when dividing both sides by the population";
    }
    return {
        latex,
        correct,
        choices,
        expectedFormat,
        subskill: branch,
        hints: {rungs, concede: "The answer is "+correct+". Substitute it back into the equation to check."},
        solution: steps,
        misconception
    };
}

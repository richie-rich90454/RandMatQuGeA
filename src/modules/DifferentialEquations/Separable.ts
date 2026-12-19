/**
 * @file Separable first-order equations, both general and particular.
 * @description A separable equation is solved by moving every y to one side and
 * every x to the other, so the answer is always an exponential of an antiderivative
 * times the constant. The generator draws the equation and the initial condition
 * first and derives the answer from them, so the printed equation and the graded
 * solution are the same problem.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{expTerm, joinTerms, scaledVariable}from"./DeUtils.js";

/** The procedures this topic can ask about. */
const BRANCHES=["general_exponential","particular_exponential","general_quadratic"];

/**
 * Generates a separable differential equation question.
 *
 * @param difficulty - Widens the coefficient ranges when "hard".
 * @param rng - The injected random source.
 * @returns A question whose answer is the general or particular solution.
 */
export function generateSeparable(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let level=difficulty==="easy"?1:difficulty==="hard"?3:2;
    let branch=BRANCHES[Math.floor(rng()*BRANCHES.length)];
    let k=randInt(rng, level+1, level+3);
    let y0=randInt(rng, 2, 4);
    let q=randInt(rng, level, level+1);
    let key="";
    let latex="";
    let wrong:string[]=[];
    let expectedFormat="";
    let rungs:string[]=[];
    let steps:string[]=[];
    let misconception="";
    if (branch==="general_exponential"){
        key="C "+expTerm(1, scaledVariable(k, "x"));
        wrong=[
            "C "+expTerm(1, scaledVariable(-k, "x")),
            k+"C "+expTerm(1, scaledVariable(k, "x")),
            "C+"+expTerm(1, scaledVariable(k, "x")),
            "Cx "+expTerm(1, scaledVariable(k, "x"))
        ];
        latex=`Solve the separable differential equation \\( \\frac{dy}{dx}=${k}y \\). Give the general solution.`;
        expectedFormat="Enter the general solution as y = ... using C for the constant";
        rungs=[
            "Separate the variables so every y is on the left and every x is on the right.",
            "Integrate both sides: the left becomes a logarithm of y and the right becomes a multiple of x.",
            "Exponentiate to solve for y, and let the constant of integration become a multiplicative factor."
        ];
        steps=[
            `Separate: $ \\frac{dy}{y}=${k}\\,dx $.`,
            `Integrate: $ \\ln|y|=${k}x+C_0 $.`,
            `Exponentiate: $ ${key} $, which is the answer.`
        ];
        misconception="Losing the constant of integration when both sides are integrated";
    }
    else if (branch==="particular_exponential"){
        key=expTerm(y0, scaledVariable(k, "x"));
        wrong=[
            expTerm(y0, scaledVariable(-k, "x")),
            joinTerms([expTerm(y0, scaledVariable(k, "x")), "+C"]),
            expTerm(k*y0, scaledVariable(k, "x")),
            expTerm(y0, "x")
        ];
        latex=`Solve \\( \\frac{dy}{dx}=${k}y \\) with \\( y(0)=${y0} \\). Give the particular solution.`;
        expectedFormat="Enter the particular solution as y = ...";
        rungs=[
            "The general solution is an exponential, because the equation says the rate of change is proportional to the amount.",
            "Write the general solution with a constant factor, then impose the condition at zero.",
            "At zero the exponential is one, so the constant factor is exactly the starting value."
        ];
        steps=[
            `Separate and integrate: $ \\ln|y|=${k}x+C_0 $.`,
            `Exponentiate: $ y=C ${expTerm(1, scaledVariable(k, "x"))} $.`,
            `Apply $ y(0)=${y0} $: $ C=${y0} $, so $ ${key} $, which is the answer.`
        ];
        misconception="Reporting the general solution with a constant instead of applying the initial condition";
    }
    else{
        key="C "+expTerm(1, scaledVariable(q, "x^2"));
        wrong=[
            "C "+expTerm(1, scaledVariable(-q, "x^2")),
            "C "+expTerm(1, scaledVariable(q, "x")),
            "C "+expTerm(1, scaledVariable(2*q, "x")),
            "C+"+q+"x^2"
        ];
        latex=`Solve the separable differential equation \\( \\frac{dy}{dx}=${2*q}x y \\). Give the general solution.`;
        expectedFormat="Enter the general solution as y = ... using C for the constant";
        rungs=[
            "Divide both sides by y and multiply by dx, so the left has only y and the right has only x.",
            "Integrate: the left is a logarithm of y, and the right is a power of x whose exponent goes up by one.",
            "Exponentiate, and the constant of integration becomes a multiplicative factor."
        ];
        steps=[
            `Separate: $ \\frac{dy}{y}=${2*q}x\\,dx $.`,
            `Integrate: $ \\ln|y|=${q}x^2+C_0 $.`,
            `Exponentiate: $ ${key} $, which is the answer.`
        ];
        misconception="Forgetting that the integral of x is a square when exponentiating the logarithm";
    }
    return {
        latex,
        correct: key,
        choices: fourOptions(key, wrong),
        expectedFormat,
        subskill: branch,
        hints: {rungs, concede: "The answer is "+key+". Differentiate it once and check you get the original equation back."},
        solution: steps,
        misconception
    };
}

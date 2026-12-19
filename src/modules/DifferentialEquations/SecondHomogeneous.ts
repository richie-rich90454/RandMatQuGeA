/**
 * @file Constant-coefficient second-order homogeneous equations.
 * @description The characteristic equation decides the shape of the answer:
 * distinct real roots give two exponentials, a repeated root gives a polynomial
 * factor times one exponential, and complex roots give a damped oscillation. The
 * coefficients printed in the equation are built from the roots, so the roots the
 * answer names are exactly the roots of the printed equation.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{expTerm, joinTerms, scaledVariable, signedTerm}from"./DeUtils.js";

/** The root shapes this topic can ask about. */
const BRANCHES=["distinct_real_roots","repeated_root","complex_roots"];

/**
 * Generates a second-order homogeneous equation question.
 *
 * @param difficulty - Widens the root magnitudes when "hard".
 * @param rng - The injected random source.
 * @returns A question whose answer is the general solution.
 */
export function generateSecondHomogeneous(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let level=difficulty==="easy"?1:difficulty==="hard"?3:2;
    let branch=BRANCHES[Math.floor(rng()*BRANCHES.length)];
    let b=0;
    let c=0;
    let key="";
    let latex="";
    let wrong:string[]=[];
    let rungs:string[]=[];
    let steps:string[]=[];
    let misconception="";
    if (branch==="distinct_real_roots"){
        let r1=randInt(rng, -level, level);
        if (r1===0) r1=1;
        let r2=r1+randInt(rng, 1, level);
        if (r2===0) r2=2;
        b=-(r1+r2);
        c=r1*r2;
        key=joinTerms(["C_1 "+expTerm(1, scaledVariable(r1, "x")), "+C_2 "+expTerm(1, scaledVariable(r2, "x"))]);
        wrong=[
            joinTerms(["C_1 "+expTerm(1, scaledVariable(-r1, "x")), "+C_2 "+expTerm(1, scaledVariable(-r2, "x"))]),
            joinTerms(["C_1 "+expTerm(1, scaledVariable(r1, "x")), "-C_2 "+expTerm(1, scaledVariable(r2, "x"))]),
            joinTerms([expTerm(1, scaledVariable(r1, "x")), "+"+expTerm(1, scaledVariable(r2, "x"))]),
            "(C_1+C_2 x)"+expTerm(1, scaledVariable(r1, "x"))
        ];
        rungs=[
            "Write the characteristic equation by replacing each derivative with a power of r.",
            "Factor the characteristic polynomial and read its two roots.",
            "Each real root r contributes an exponential e^{rx}, and the general solution is a constant times each."
        ];
        steps=[
            `The characteristic equation is $ r^2${signedTerm(b, "r")}${signedTerm(c, "")}=0 $.`,
            `It factors with roots $ r=${r1} $ and $ r=${r2} $.`,
            `Each root gives an exponential, so $ ${key} $, which is the answer.`
        ];
        misconception="Writing both exponentials with the same constant factor";
    }
    else if (branch==="repeated_root"){
        let r=randInt(rng, -level, level);
        if (r===0) r=1;
        b=-2*r;
        c=r*r;
        key="(C_1+C_2 x)"+expTerm(1, scaledVariable(r, "x"));
        wrong=[
            "(C_1+C_2)"+expTerm(1, scaledVariable(r, "x")),
            "(C_1 x+C_2)"+expTerm(1, scaledVariable(r, "x")),
            joinTerms(["C_1 "+expTerm(1, scaledVariable(r, "x")), "+C_2 x "+expTerm(1, scaledVariable(-r, "x"))]),
            joinTerms(["C_1 "+expTerm(1, scaledVariable(r, "x")), "+C_2 "+expTerm(1, scaledVariable(2*r, "x"))])
        ];
        rungs=[
            "Write the characteristic equation and notice that its discriminant is zero.",
            "A repeated root r gives one exponential, and the second independent solution is x times it.",
            "Combine the two solutions with independent constants."
        ];
        steps=[
            `The characteristic equation is $ r^2${signedTerm(b, "r")}${signedTerm(c, "")}=0 $.`,
            `It is a perfect square with the double root $ r=${r} $.`,
            `The two solutions are the exponential and x times it, so $ ${key} $, which is the answer.`
        ];
        misconception="Using two independent exponentials when the root is repeated";
    }
    else{
        let alpha=randInt(rng, -level+1, level-1);
        let beta=randInt(rng, 1, level+1);
        b=-2*alpha;
        c=alpha*alpha+beta*beta;
        let exponential=alpha===0?"":expTerm(1, scaledVariable(alpha, "x"));
        let angle=scaledVariable(beta, "x");
        key=exponential+"(C_1\\cos("+angle+")+C_2\\sin("+angle+"))";
        wrong=[
            exponential+"(C_1\\cos("+angle+")+C_2\\cos("+angle+"))",
            expTerm(1, scaledVariable(beta, "x"))+"(C_1\\cos("+scaledVariable(alpha, "x")+")+C_2\\sin("+scaledVariable(alpha, "x")+"))",
            expTerm(1, scaledVariable(alpha+1, "x"))+"(C_1\\cos("+angle+")+C_2\\sin("+angle+"))",
            "C_1\\cos("+angle+")+C_2\\sin("+angle+")",
            exponential+"(C_1+C_2 x)"
        ];
        rungs=[
            "Write the characteristic equation; its discriminant is negative.",
            "The roots are a conjugate pair alpha plus or minus beta i.",
            "A conjugate pair gives an exponential e^{alpha x} times a cosine and a sine of beta x."
        ];
        steps=[
            `The characteristic equation is $ r^2${signedTerm(b, "r")}${signedTerm(c, "")}=0 $.`,
            `Its roots are $ ${alpha}\\pm ${beta}i $.`,
            `That gives $ ${key} $, which is the answer.`
        ];
        misconception="Dropping the exponential when the real part is zero and keeping it when it is not";
    }
    let equation=joinTerms(["y''", signedTerm(b, "y'"), signedTerm(c, "y")])+"=0";
    latex=`Find the general solution of \\( ${equation} \\).`;
    return {
        latex,
        correct: key,
        choices: fourOptions(key, wrong),
        expectedFormat: "Enter the general solution as y = ... using C_1 and C_2",
        subskill: branch,
        hints: {rungs, concede: "The answer is "+key+". Differentiate it twice and substitute into the equation to check."},
        solution: steps,
        misconception
    };
}

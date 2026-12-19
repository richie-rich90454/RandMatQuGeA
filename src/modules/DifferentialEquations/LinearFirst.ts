/**
 * @file First-order linear equations solved with an integrating factor.
 * @description The equation is printed as y' + a y = q(x), and the answer is the
 * particular solution plus C times the homogeneous solution e^{-a x}. The
 * integrating factor is e^{a x}, which is stated in the hints rather than hidden,
 * because the method is the point of the topic.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{expTerm, joinTerms, polyLatex, signedTerm}from"./DeUtils.js";

/** The forcing shapes this topic can ask about. */
const BRANCHES=["constant_forcing","polynomial_forcing","exponential_forcing","particular_constant"];

/**
 * Generates a first-order linear equation question.
 *
 * @param difficulty - Widens the coefficients when "hard".
 * @param rng - The injected random source.
 * @returns A question whose answer is the general or particular solution.
 */
export function generateLinearFirst(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let level=difficulty==="easy"?1:difficulty==="hard"?3:2;
    let branch=BRANCHES[Math.floor(rng()*BRANCHES.length)];
    let a=randInt(rng, level+1, level+1);
    let m=randInt(rng, 1, level+1);
    let key="";
    let latex="";
    let wrong:string[]=[];
    let expectedFormat="";
    let rungs:string[]=[];
    let steps:string[]=[];
    let misconception="";
    if (branch==="constant_forcing"){
        let b=a*m;
        key=joinTerms([String(m), "+C "+expTerm(1, -a+"x")]);
        wrong=[joinTerms([String(-m), "+C "+expTerm(1, -a+"x")]), "C "+expTerm(1, a+"x"), joinTerms([String(m), "+C "+expTerm(1, a+"x")]), joinTerms([m+"x", "+C "+expTerm(1, -a+"x")])];
        latex=`Solve the linear equation \\( y'+${a}y=${b} \\). Give the general solution.`;
        expectedFormat="Enter the general solution as y = ... using C for the constant";
        rungs=[
            "The equation is already in the standard form y' + P(x) y = Q(x), so read off P and Q.",
            `The integrating factor is e^{${a}x}; multiply every term by it and the left side becomes the derivative of a product.`,
            "Integrate both sides, then divide by the integrating factor."
        ];
        steps=[
            `The integrating factor is $ \\mu=e^{${a}x} $.`,
            `Multiplying gives $ (${expTerm(1, a+"x")}y)'=${b}${expTerm(1, a+"x")} $.`,
            `Integrate and divide: $ ${key} $, which is the answer.`
        ];
        misconception="Dividing only the forcing term by the integrating factor instead of the whole side";
    }
    else if (branch==="polynomial_forcing"){
        let p=randInt(rng, 2, level+2);
        let q=randInt(rng, 1, 5);
        key=joinTerms([polyLatex([q-p, p]), "+C "+expTerm(1, "-x")]);
        wrong=[
            joinTerms([polyLatex([q+p, p]), "+C "+expTerm(1, "-x")]),
            joinTerms([polyLatex([q, p]), "+C "+expTerm(1, "-x")]),
            joinTerms([polyLatex([q-p, p]), "+C "+expTerm(1, "x")]),
            polyLatex([q-p, p])
        ];
        latex=`Solve the linear equation \\( y'+y=${polyLatex([q, p])} \\). Give the general solution.`;
        expectedFormat="Enter the general solution as y = ... using C for the constant";
        rungs=[
            "The integrating factor is e^{x}, because the coefficient of y is one.",
            "Multiply through by e^{x}; the left side becomes the derivative of e^{x} y.",
            "The right side is a polynomial times e^{x}, so guess a polynomial particular solution of the same degree."
        ];
        steps=[
            "The integrating factor is $ \\mu=e^{x} $.",
            `Multiplying gives $ (e^{x}y)'=(${polyLatex([q, p])})e^{x} $.`,
            `A particular solution is the polynomial $ ${polyLatex([q-p, p])} $, so $ ${key} $, which is the answer.`
        ];
        misconception="Guessing a particular solution of the wrong degree for a linear forcing term";
    }
    else if (branch==="exponential_forcing"){
        let c=randInt(rng, 2, 3);
        let multiplier=randInt(rng, 1, 2);
        let b=multiplier*(a+c);
        key=joinTerms([expTerm(multiplier, c+"x"), "+C "+expTerm(1, -a+"x")]);
        wrong=[
            joinTerms([expTerm(multiplier, -c+"x"), "+C "+expTerm(1, -a+"x")]),
            joinTerms([expTerm(b, c+"x"), "+C "+expTerm(1, -a+"x")]),
            joinTerms([expTerm(multiplier, c+"x"), "+C "+expTerm(1, a+"x")]),
            joinTerms([expTerm(multiplier, "x"), "+C "+expTerm(1, -a+"x")])
        ];
        latex=`Solve the linear equation \\( y'+${a}y=${b}e^{${c}x} \\). Give the general solution.`;
        expectedFormat="Enter the general solution as y = ... using C for the constant";
        rungs=[
            `The integrating factor is e^{${a}x}.`,
            `Multiplying turns the left side into the derivative of e^{${a}x} y, and the right side into a single exponential.`,
            "Integrate the exponential, then divide by the integrating factor; the denominator is the sum of the two rates."
        ];
        steps=[
            `The integrating factor is $ \\mu=e^{${a}x} $.`,
            `Multiplying gives $ (e^{${a}x}y)'=${b}e^{${a+c}x} $.`,
            `Integrate and divide: $ ${key} $, which is the answer.`
        ];
        misconception="Using a particular solution with the forcing's exponent but forgetting to divide by the rate sum";
    }
    else{
        let b=a*m;
        let y0=m+1+randInt(rng, 0, 2);
        let expo=(coefficient: number, exponent: string): string=>signedTerm(coefficient, expTerm(1, exponent));
        key=joinTerms([String(m), expo(y0-m, -a+"x")]);
        wrong=[
            expTerm(y0, -a+"x"),
            joinTerms([String(m), expo(m-y0, -a+"x")]),
            joinTerms([String(y0), expo(m-y0, -a+"x")]),
            joinTerms([String(m), expo(y0-m, a+"x")])
        ];
        latex=`Solve \\( y'+${a}y=${b} \\) with \\( y(0)=${y0} \\). Give the particular solution.`;
        expectedFormat="Enter the particular solution as y = ...";
        rungs=[
            `The general solution is the steady value plus a decaying exponential, with the integrating factor e^{${a}x}.`,
            "Impose the condition at zero, where the exponential is one.",
            "The constant in front of the exponential is the gap between the starting value and the steady value."
        ];
        steps=[
            `The general solution is $ ${joinTerms([String(m), "+C "+expTerm(1, -a+"x")])} $.`,
            `Apply $ y(0)=${y0} $: $ ${m}+C=${y0} $, so $ C=${y0-m} $.`,
            `That gives $ ${key} $, which is the answer.`
        ];
        misconception="Using the starting value as the exponential's coefficient and forgetting the steady value";
    }
    return {
        latex,
        correct: key,
        choices: fourOptions(key, wrong),
        expectedFormat,
        subskill: branch,
        hints: {rungs, concede: "The answer is "+key+". Differentiate it and check that y' + "+a+"y gives the right side of the equation."},
        solution: steps,
        misconception
    };
}

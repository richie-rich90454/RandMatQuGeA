/**
 * @file Nonhomogeneous second-order equations by undetermined coefficients.
 * @description The particular solution is chosen first, with integer coefficients,
 * and the forcing is computed from it as the left side applied to that guess. That
 * keeps the printed forcing and the graded particular solution exactly consistent,
 * including on the resonant branch where the guess has to be multiplied by x.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{expTerm, joinTerms, polyLatex, scaledVariable, signedTerm}from"./DeUtils.js";

/** The forcing shapes this topic can ask about. */
const BRANCHES=["polynomial_forcing","exponential_forcing","resonant_forcing","trigonometric_forcing"];

/**
 * Generates a nonhomogeneous equation question.
 *
 * @param difficulty - Changes the characteristic roots when "hard".
 * @param rng - The injected random source.
 * @returns A question whose answer is the general solution.
 */
export function generateUndetermined(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let level=difficulty==="easy"?1:difficulty==="hard"?3:2;
    let branch=BRANCHES[Math.floor(rng()*BRANCHES.length)];
    let roots=level===1?[1, 2]:level===2?[2, 3]:[-1, 2];
    let r1=roots[0];
    let r2=roots[1];
    let b=-(r1+r2);
    let c=r1*r2;
    let homogeneous=joinTerms(["C_1 "+expTerm(1, scaledVariable(r1, "x")), "+C_2 "+expTerm(1, scaledVariable(r2, "x"))]);
    let particular="";
    let forcing="";
    let rungs:string[]=[];
    let steps:string[]=[];
    let misconception="";
    if (branch==="polynomial_forcing"){
        let A=randInt(rng, 1, level+1);
        let B=randInt(rng, 1, level+2);
        forcing=polyLatex([b*A+c*B, c*A]);
        particular=polyLatex([B, A]);
        steps.push(`The forcing is the polynomial $ ${forcing} $, so guess $ ${particular} $ with unknown coefficients.`);
        steps.push(`Substituting and matching powers gives $ ${particular} $ as the particular solution.`);
        rungs=[
            "The forcing is a polynomial, so guess a polynomial of the same degree.",
            "Substitute the guess into the left side and match the coefficients of each power.",
            "Add the homogeneous solution, with its two independent constants, to the particular solution."
        ];
        misconception="Guessing a particular solution of lower degree than the forcing";
    }
    else if (branch==="exponential_forcing"){
        let m=r1+randInt(rng, 1, 2);
        if (m===r2) m=r2+1;
        if (m===0) m=1;
        let A=randInt(rng, 1, 2)*(rng()<0.5?-1:1);
        let k=A*(m*m+b*m+c);
        forcing=expTerm(k, scaledVariable(m, "x"));
        particular=expTerm(A, scaledVariable(m, "x"));
        steps.push(`The forcing is the exponential $ ${forcing} $, so guess an exponential with the same exponent.`);
        steps.push(`Substituting gives the coefficient $ ${A} $, so the particular solution is $ ${particular} $.`);
        rungs=[
            "The forcing is an exponential that is not a solution of the homogeneous equation, so guess an exponential with the same exponent.",
            "Substitute the guess and solve for its coefficient by dividing by the characteristic polynomial at that exponent.",
            "Add the homogeneous solution, with its two independent constants."
        ];
        misconception="Dividing the forcing by the characteristic polynomial evaluated at a homogeneous root instead of at the forcing exponent";
    }
    else if (branch==="resonant_forcing"){
        let A=randInt(rng, 1, 2)*(rng()<0.5?-1:1);
        let k=A*(2*r1+b);
        forcing=expTerm(k, scaledVariable(r1, "x"));
        particular=joinTerms([signedTerm(A, "x "+expTerm(1, scaledVariable(r1, "x")))]);
        steps.push(`The forcing exponent $ ${r1} $ is already a root, so the guess is multiplied by x: $ ${particular} $.`);
        steps.push(`Substituting gives $ ${particular} $ as the particular solution.`);
        rungs=[
            "The forcing exponent is a root of the characteristic equation, so the usual guess solves the homogeneous equation.",
            "Multiply the guess by x, then substitute and match the coefficient.",
            "Add the homogeneous solution, with its two independent constants."
        ];
        misconception="Using the non-resonant guess when the forcing exponent is already a characteristic root";
    }
    else{
        let m=randInt(rng, 1, 2);
        let A=[-2, -1, 1, 2][Math.floor(rng()*4)];
        let B=[-2, -1, 1, 2][Math.floor(rng()*4)];
        let D=c-m*m;
        let p=A*D+b*m*B;
        let q=B*D-b*m*A;
        let angle=scaledVariable(m, "x");
        forcing=joinTerms([signedTerm(p, "\\cos("+angle+")"), signedTerm(q, "\\sin("+angle+")")]);
        particular=joinTerms([signedTerm(A, "\\cos("+angle+")"), signedTerm(B, "\\sin("+angle+")")]);
        steps.push(`The forcing is trigonometric, so guess $ ${particular} $ with two coefficients.`);
        steps.push(`Matching the cosine and sine terms gives $ ${particular} $ as the particular solution.`);
        rungs=[
            "The forcing is a combination of a cosine and a sine, so guess the same combination with unknown coefficients.",
            "Substitute into the left side and match the cosine and sine coefficients separately.",
            "Add the homogeneous solution, with its two independent constants."
        ];
        misconception="Guessing only the function that appears in the forcing when both a cosine and a sine are needed";
    }
    let particularSigned=particular.startsWith("+")||particular.startsWith("-")?particular:"+"+particular;
    let key=joinTerms([homogeneous, particularSigned]);
    let flipped=particularSigned.startsWith("+")?"-"+particularSigned.slice(1):"+"+particularSigned.slice(1);
    let wrong:string[]=[
        homogeneous,
        particular,
        joinTerms([homogeneous, flipped]),
        joinTerms([homogeneous, particularSigned, particularSigned]),
        joinTerms([homogeneous, "+"+expTerm(1, scaledVariable(r1, "x"))])
    ];
    let equation=joinTerms(["y''", signedTerm(b, "y'"), signedTerm(c, "y")])+"="+forcing;
    let latex=`Solve \\( ${equation} \\). Give the general solution.`;
    return {
        latex,
        correct: key,
        choices: fourOptions(key, wrong),
        expectedFormat: "Enter the general solution as y = ... using C_1 and C_2",
        subskill: branch,
        hints: {rungs, concede: "The answer is "+key+". Differentiate it twice and substitute to check the forcing."},
        solution: steps,
        misconception
    };
}

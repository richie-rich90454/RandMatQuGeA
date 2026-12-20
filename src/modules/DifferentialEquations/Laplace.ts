/**
 * @file Laplace transforms, inverse transforms and initial value problems.
 * @description The forward and inverse branches draw from the standard table, and
 * the initial value branches solve the transformed equation for Y(s) before
 * inverting. Every answer is written in the same LaTeX spelling as the table entry
 * it comes from, so the option set is a set of genuinely different functions.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{joinTerms, scaledVariable, signedTerm}from"./DeUtils.js";

/** The procedures this topic can ask about. */
const BRANCHES=["forward_transform","inverse_transform","first_order_ivp","second_order_ivp"];

/**
 * Generates a Laplace transform question.
 *
 * @param difficulty - Widens the parameters when "hard".
 * @param rng - The injected random source.
 * @returns A question whose answer is a transform, an inverse transform or a solution.
 */
export function generateLaplace(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let level=difficulty==="easy"?1:difficulty==="hard"?3:2;
    let branch=BRANCHES[Math.floor(rng()*BRANCHES.length)];
    let key="";
    let latex="";
    let wrong:string[]=[];
    let expectedFormat="";
    let rungs:string[]=[];
    let steps:string[]=[];
    let misconception="";
    if (branch==="forward_transform"){
        let kinds=["exponential","power","sine","cosine"];
        let kind=kinds[Math.floor(rng()*kinds.length)];
        expectedFormat="Enter a function of s";
        misconception="Confusing the transform of a sine with that of a cosine, whose numerators differ";
        if (kind==="exponential"){
            let a=randInt(rng, level, level+2);
            key=`\\frac{1}{s-${a}}`;
            wrong=[`\\frac{1}{s+${a}}`, `\\frac{${a}}{s-${a}}`, `\\frac{s}{s-${a}}`, `\\frac{1}{(s-${a})^2}`];
            latex=`Find \\( \\mathcal{L}\\{f(t)\\} \\) where \\( f(t)=e^{${a}t} \\).`;
            rungs=[
                "The transform is the integral of e^{-st} times the function from zero to infinity.",
                `Combining the exponents gives e^{-(s-${a})t}, which integrates to a reciprocal.`,
                "The result is a rational function of s whose denominator is s minus the exponent."
            ];
            steps=[
                `$ \\mathcal{L}\\{e^{${a}t}\\}=\\int_0^{\\infty} e^{-st}e^{${a}t}\\,dt $.`,
                `The integrand is $ e^{-(s-${a})t} $, which integrates to $ \\frac{1}{s-${a}} $.`,
                `So $ ${key} $, which is the answer.`
            ];
        }
        else if (kind==="power"){
            let n=randInt(rng, 1, level+1);
            let factorial=1;
            for(let i=2; i<=n; i++) factorial*=i;
            key=`\\frac{${factorial}}{s^{${n+1}}}`;
            wrong=[`\\frac{${factorial}}{s^{${n}}}`, `\\frac{1}{s^{${n+1}}}`, `\\frac{${factorial*(n+1)}}{s^{${n+1}}}`, `\\frac{${factorial}}{s^{${n+2}}}`];
            latex=`Find \\( \\mathcal{L}\\{f(t)\\} \\) where \\( f(t)=t^{${n}} \\).`;
            rungs=[
                "The transform is the integral of e^{-st} times the power from zero to infinity.",
                "Integrating by parts repeatedly brings down a factorial each time.",
                "The result is a factorial over a power of s one higher than the power of t."
            ];
            steps=[
                `$ \\mathcal{L}\\{t^{${n}}\\} $ is the n-th derivative of the transform of one, up to a sign.`,
                `Each differentiation of $ \\frac{1}{s} $ brings a factor, giving $ \\frac{${factorial}}{s^{${n+1}}} $.`,
                `So $ ${key} $, which is the answer.`
            ];
        }
        else if (kind==="sine"){
            let k=randInt(rng, level, level+1);
            let angle=scaledVariable(k, "t");
            key=`\\frac{${k}}{s^2+${k*k}}`;
            wrong=[`\\frac{${k}}{s^2-${k*k}}`, `\\frac{s}{s^2+${k*k}}`, `\\frac{${k}}{s^2+${k*k}+1}`, `\\frac{${k}}{(s+${k})^2}`];
            latex=`Find \\( \\mathcal{L}\\{f(t)\\} \\) where \\( f(t)=\\sin(${angle}) \\).`;
            rungs=[
                "The transform is the integral of e^{-st} times the sine from zero to infinity.",
                "Integrating by parts twice returns the same integral, so it can be solved for.",
                "The result has the frequency in the numerator and s squared plus the frequency squared in the denominator."
            ];
            steps=[
                `$ \\mathcal{L}\\{\\sin(${angle})\\}=\\int_0^{\\infty} e^{-st}\\sin(${angle})\\,dt $.`,
                "Integrating by parts twice gives an equation for the integral itself.",
                `Solving it gives $ ${key} $, which is the answer.`
            ];
        }
        else{
            let k=randInt(rng, level, level+1);
            let angle=scaledVariable(k, "t");
            key=`\\frac{s}{s^2+${k*k}}`;
            wrong=[`\\frac{${k}}{s^2+${k*k}}`, `\\frac{s}{s^2-${k*k}}`, `\\frac{1}{s^2+${k*k}}`, `\\frac{s^2}{s^2+${k*k}}`];
            latex=`Find \\( \\mathcal{L}\\{f(t)\\} \\) where \\( f(t)=\\cos(${angle}) \\).`;
            rungs=[
                "The transform is the integral of e^{-st} times the cosine from zero to infinity.",
                "Integrating by parts twice returns the same integral, so it can be solved for.",
                "The result has s in the numerator and s squared plus the frequency squared in the denominator."
            ];
            steps=[
                `$ \\mathcal{L}\\{\\cos(${angle})\\}=\\int_0^{\\infty} e^{-st}\\cos(${angle})\\,dt $.`,
                "Integrating by parts twice gives an equation for the integral itself.",
                `Solving it gives $ ${key} $, which is the answer.`
            ];
        }
    }
    else if (branch==="inverse_transform"){
        let kinds=["exponential","power","sine","cosine"];
        let kind=kinds[Math.floor(rng()*kinds.length)];
        expectedFormat="Enter a function of t";
        misconception="Matching the numerator to the denominator without checking which table entry it is";
        if (kind==="exponential"){
            let a=randInt(rng, level, level+2);
            key=`e^{${a}t}`;
            wrong=[`e^{${-a}t}`, `(${a}+1)t e^{${a}t}`, `t e^{${a}t}`, `e^{${a+1}t}`];
            latex=`Find \\( \\mathcal{L}^{-1}\\{F(s)\\} \\) where \\( F(s)=\\frac{1}{s-${a}} \\).`;
            rungs=[
                "The denominator is s minus a constant, which is the transform of an exponential.",
                "The constant in the denominator is the exponent of the exponential.",
                "The numerator is one, so no extra factor appears."
            ];
            steps=[
                `The table gives $ \\mathcal{L}\\{e^{${a}t}\\}=\\frac{1}{s-${a}} $.`,
                `Reading it backwards gives $ ${key} $, which is the answer.`
            ];
        }
        else if (kind==="power"){
            let n=randInt(rng, 1, level+1);
            let factorial=1;
            for(let i=2; i<=n; i++) factorial*=i;
            key=`t^{${n}}`;
            wrong=[`t^{${n+1}}`, `${factorial+1}t^{${n}}`, `t^{${n-1}}`, `e^{${n}t}`];
            latex=`Find \\( \\mathcal{L}^{-1}\\{F(s)\\} \\) where \\( F(s)=\\frac{${factorial}}{s^{${n+1}}} \\).`;
            rungs=[
                "The denominator is a power of s, which is the transform of a power of t.",
                "The exponent of s is one more than the power of t.",
                "The numerator is the factorial that the table entry carries."
            ];
            steps=[
                `The table gives $ \\mathcal{L}\\{t^{${n}}\\} = \\frac{${factorial}}{s^{${n+1}}} $.`,
                `Reading it backwards gives $ ${key} $, which is the answer.`
            ];
        }
        else if (kind==="sine"){
            let k=randInt(rng, level, level+1);
            let angle=scaledVariable(k, "t");
            key=`\\sin(${angle})`;
            wrong=[`\\cos(${angle})`, `\\sin(${scaledVariable(k+1, "t")})`, `${k+1}\\sin(${angle})`, `e^{${k}t}`];
            latex=`Find \\( \\mathcal{L}^{-1}\\{F(s)\\} \\) where \\( F(s)=\\frac{${k}}{s^2+${k*k}} \\).`;
            rungs=[
                "The denominator is s squared plus a constant, which is the transform of a sine or cosine.",
                "The numerator is the frequency, not s, so the table entry is the sine.",
                "The square root of the constant is the frequency."
            ];
            steps=[
                `The table gives $ \\mathcal{L}\\{\\sin(${angle})\\} = \\frac{${k}}{s^2+${k*k}} $.`,
                `Reading it backwards gives $ ${key} $, which is the answer.`
            ];
        }
        else{
            let k=randInt(rng, level, level+1);
            let angle=scaledVariable(k, "t");
            key=`\\cos(${angle})`;
            wrong=[`\\sin(${angle})`, `\\cos(${scaledVariable(k+1, "t")})`, `${k+1}\\cos(${angle})`, `e^{${k}t}`];
            latex=`Find \\( \\mathcal{L}^{-1}\\{F(s)\\} \\) where \\( F(s)=\\frac{s}{s^2+${k*k}} \\).`;
            rungs=[
                "The denominator is s squared plus a constant, which is the transform of a sine or cosine.",
                "The numerator is s, not the frequency, so the table entry is the cosine.",
                "The square root of the constant is the frequency."
            ];
            steps=[
                `The table gives $ \\mathcal{L}\\{\\cos(${angle})\\} = \\frac{s}{s^2+${k*k}} $.`,
                `Reading it backwards gives $ ${key} $, which is the answer.`
            ];
        }
    }
    else if (branch==="first_order_ivp"){
        let a=randInt(rng, level, level+2);
        let y0=randInt(rng, 1, 4);
        key=joinTerms([signedTerm(y0, `e^{${-a}t}`)]);
        wrong=[joinTerms([signedTerm(y0, `e^{${a}t}`)]), joinTerms([signedTerm(-y0, `e^{${-a}t}`)]), `${y0}t e^{${-a}t}`, `${y0}e^{-t}`];
        latex=`Solve \\( y'+${a}y=0 \\), \\( y(0)=${y0} \\), using the Laplace transform.`;
        expectedFormat="Enter the solution as y = ...";
        rungs=[
            "Transform both sides, using that the transform of y' is s times the transform of y minus the initial value.",
            "Collect the terms in the transform of y and solve for it.",
            "Invert the resulting fraction, which is a single exponential."];
        steps=[
            `Transforming gives $ sY-${y0}+${a}Y=0 $.`,
            `So $ Y=\\frac{${y0}}{s+${a}} $.`,
            `Inverting gives $ ${key} $, which is the answer.`
        ];
        misconception="Transforming y' without subtracting the initial value";
    }
    else{
        let k=randInt(rng, level, level+1);
        let angle=scaledVariable(k, "t");
        let y0=randInt(rng, 1, 3);
        let slope=randInt(rng, -2, 2)||1;
        let sineCoefficient=slope;
        let sineBody=k===1?"\\sin("+angle+")":"\\frac{1}{"+k+"}\\sin("+angle+")";
        let cosineBody=k===1?"\\cos("+angle+")":"\\frac{1}{"+k+"}\\cos("+angle+")";
        key=joinTerms([signedTerm(y0, `\\cos(${angle})`), signedTerm(sineCoefficient, sineBody)]);
        wrong=[joinTerms([signedTerm(y0+1, `\\sin(${angle})`), signedTerm(sineCoefficient, cosineBody)]), joinTerms([signedTerm(y0, `\\cos(${angle})`), signedTerm(-sineCoefficient, sineBody)]), joinTerms([signedTerm(y0, `\\cos(${angle})`), signedTerm(slope+k, `\\sin(${angle})`)]), joinTerms([signedTerm(y0, `e^{${-k}t}`), signedTerm(sineCoefficient, `\\sin(${angle})`)])];
        latex=`Solve \\( y''+${k*k}y=0 \\), \\( y(0)=${y0} \\), \\( y'(0)=${slope} \\), using the Laplace transform.`;
        expectedFormat="Enter the solution as y = ...";
        rungs=[
            "Transform both sides, using that the transform of y'' carries both initial values.",
            "Collect the terms in the transform of y and solve for it.",
            "Invert the two fractions in s over s squared plus the frequency squared."];
        steps=[
            `Transforming gives $ (s^2+${k*k})Y-${y0}s-${slope}=0 $.`,
            `So $ Y=\\frac{${y0}s}{s^2+${k*k}}+\\frac{${slope}}{s^2+${k*k}} $.`,
            `Inverting gives $ ${key} $, which is the answer.`
        ];
        misconception="Dividing the sine term by the frequency twice, or forgetting to divide it at all";
    }
    return {
        latex,
        correct: key,
        choices: fourOptions(key, wrong),
        expectedFormat,
        subskill: branch,
        hints: {rungs, concede: "The answer is "+key+". Substitute it back or integrate the defining transform to check."},
        solution: steps,
        misconception
    };
}

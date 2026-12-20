/**
 * @file What the geometric series becomes when it is differentiated or
 * integrated term by term, and what happens to its radius of convergence.
 * @description A power series may be differentiated and integrated term by term
 * inside its interval of convergence, and the radius does not change. Each
 * branch asks for one coefficient of the resulting series, so the answer is a
 * single number or a single fraction rather than a whole series to typeset, and
 * the coefficient is read off the term the operation produces.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
export function generatePowerSeriesOperations(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["differentiate_term_by_term","integrate_term_by_term","radius_preserved"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let key="";
    let wrong:string[]=[];
    let latex="";
    let display="";
    let expectedFormat="";
    let rungs:string[]=[];
    let steps:string[]=[];
    let misconception="";
    switch(type){
        case "differentiate_term_by_term":{
            let k=randInt(rng, 1, wide?6:4);
            let coefficient=k+1;
            key=String(coefficient);
            wrong=[String(k), String(k+2), String(2*coefficient), String(k-1), "1"];
            latex=`Given \\( \\sum_{n=0}^{\\infty} x^{n} = \\frac{1}{1-x} \\) for \\( |x| < 1 \\), differentiate term by term and give the coefficient of \\( x^{${k}} \\) in the resulting series.`;
            display=`\\frac{d}{dx}\\left(\\sum_{n=0}^{\\infty} x^{n}\\right) = \\sum_{n=1}^{\\infty} n x^{n-1} = \\sum_{n=0}^{\\infty} (n+1)x^{n}`;
            expectedFormat="Enter a whole number";
            rungs=[
                "Differentiate the general term rather than the closed form: the derivative of x to the n is n times x to the n minus one.",
                `Re-index so the series is written in powers of x: the term in \\( x^{n} \\) of the derivative is \\( (n+1)x^{n} \\) because the original \\( x^{n+1} \\) differentiated to \\( (n+1)x^{n} \).`,
                `Set \\( n = ${k} \\) in that coefficient.`
            ];
            steps=[
                "The closed form is \\( \\frac{1}{1-x} \\), whose derivative is \\( \\frac{1}{(1-x)^{2}} \\).",
                `Term by term, \\( \\frac{d}{dx}x^{n} = n x^{n-1} \\), so the coefficient of \\( x^{n} \\) is \\( n+1 \\).`,
                `At \\( n = ${k} \\) that is \\( ${k} + 1 = ${coefficient} \\), and that is the answer.`
            ];
            misconception="Differentiating x to the n leaves a factor of n, not n minus one: the coefficient of x to the k is k plus one.";
            break;
        }
        case "integrate_term_by_term":{
            let k=randInt(rng, 2, wide?6:4);
            key=`1/${k}`;
            wrong=[`1/${k+1}`, `1/${k-1}`, String(k), `1/${k*k}`, String(k+1)];
            latex=`Given \\( \\sum_{n=0}^{\\infty} x^{n} = \\frac{1}{1-x} \\) for \\( |x| < 1 \\), integrate term by term and give the coefficient of \\( x^{${k}} \\) in the resulting series.`;
            display=`\\int \\sum_{n=0}^{\\infty} x^{n}\\,dx = \\sum_{n=0}^{\\infty} \\frac{x^{n+1}}{n+1} = -\\ln(1-x)`;
            expectedFormat="Enter a fraction like 1/3";
            rungs=[
                "Integrate the general term: the integral of x to the n is x to the n plus one over n plus one.",
                `The coefficient of \\( x^{k} \\) comes from the term with \\( n + 1 = ${k} \\), so it is \\( \\frac{1}{${k}} \\).`,
                "Write the coefficient as a fraction in lowest terms."
            ];
            steps=[
                "Term by term, \\( \\int x^{n}\\,dx = \\frac{x^{n+1}}{n+1} \\), so the coefficient of \\( x^{n+1} \\) is \\( \\frac{1}{n+1} \\).",
                `The power \\( x^{${k}} \\) is reached when \\( n + 1 = ${k} \\), that is \\( n = ${k-1} \\).`,
                `The coefficient is therefore \\( \\frac{1}{${k}} \\), and that is the answer.`
            ];
            misconception="The exponent increases after integration, so the coefficient of x to the k is one over k, not one over k plus one.";
            break;
        }
        default:{
            let a=randInt(rng, 2, wide?5:3);
            key=String(a);
            wrong=[String(a+1), String(a-1), String(a*a), "1", String(2*a)];
            latex=`The series \\( \\sum_{n=0}^{\\infty} \\frac{x^{n}}{${a}^{n}} \\) has radius of convergence \\( ${a} \\). What is the radius of convergence of the series obtained by differentiating it term by term?`;
            display=`\\sum_{n=1}^{\\infty} \\frac{n x^{n-1}}{${a}^{n}}`;
            expectedFormat="Enter a whole number";
            rungs=[
                "Term-by-term differentiation is allowed inside the interval of convergence, and it cannot create or destroy the distance to the nearest singular point.",
                "The differentiated series has the same radius as the original, even though its behavior at the endpoints may differ.",
                `The original radius is \\( ${a} \\), so the differentiated radius is the same.`
            ];
            steps=[
                `The original series is geometric with ratio \\( \\frac{x}{${a}} \\), so it converges exactly when \\( |x| < ${a} \\).`,
                "The derivative of a power series has the same radius of convergence, because the nth root of n tends to one and does not move the boundary.",
                `So the radius stays \\( ${a} \\), and that is the answer.`
            ];
            misconception="Differentiating can change what happens at the endpoints, but not the radius itself.";
            break;
        }
    }
    return{
        latex,
        correct: key,
        alternate: key,
        display,
        choices: fourOptions(key, wrong),
        expectedFormat,
        subskill: type,
        hints: {rungs, concede: "The answer is "+key+"."},
        solution: steps,
        misconception
    };
}

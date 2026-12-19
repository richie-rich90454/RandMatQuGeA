/**
 * @file Line integrals of a scalar field and of a vector field along a
 * parameterized curve.
 * @description The curve is always a straight ray from the origin with a
 * Pythagorean direction, so its speed is a whole number and the arc-length
 * element is exact: `ds = s \, dt` for the triple `(p, q, s)`. The vector-field
 * branches reuse the same curve, and the conservative branch integrates
 * `(2x, 2y)` between two integer points, so every answer is an integer or a
 * small reduced fraction.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{frac, hintLadder} from"./MvcUtils";

/** Directions whose speed is a whole number: p, q and the speed s. */
const TRIPLES: number[][]=[[3, 4, 5], [5, 12, 13], [1, 0, 1], [0, 1, 1]];

/**
 * Generates a line-integral question.
 *
 * @param difficulty - Widens the endpoint range when "hard".
 * @param rng - The injected random source.
 * @returns The generated question.
 */
export function generateMvcLineIntegral(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["scalar_line","work_line","conservative_line"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let triple=TRIPLES[Math.floor(rng()*TRIPLES.length)];
    let p=triple[0];
    let q=triple[1];
    let s=triple[2];
    let latex="";
    let key="";
    let wrong:string[]=[];
    let display="";
    let hints;
    let steps:string[]=[];
    let misconception="";
    let expectedFormat="Enter the exact value, as a fraction if needed";
    if (type==="scalar_line"){
        key=frac(s*(p+q), 2);
        latex=`Evaluate \\( \\int_C (x+y) \\, ds \\) along \\( \\mathbf{r}(t) = (${p}t, ${q}t) \\), \\( 0 \\le t \\le 1 \\).`;
        wrong=[frac(s*(p+q), 1), frac(s*(p-q), 2), frac(p+q, 2), frac(s*p*q, 2), frac(s*(p+q), 4)];
        display=`\\int_C (x+y) \\, ds = ${key}`;
        hints=hintLadder(
            "For a scalar line integral, substitute the curve into the integrand and multiply by the speed.",
            `Here \\( x+y = ${p+q}t \\) and the speed is \\( \\sqrt{${p}^{2}+${q}^{2}} = ${s} \\).`,
            "A common slip is leaving out the speed, which is the ds factor.",
            key
        );
        steps=[
            `On the curve $ x+y = ${p}t + ${q}t = ${p+q}t $, and $ ds = ${s} \\, dt $.`,
            `So $ \\int_C (x+y) \\, ds = \\int_0^1 ${p+q}t \\cdot ${s} \\, dt = ${s}(${p+q})\\cdot\\frac{1}{2} $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="forgetting the speed factor ds";
    }
    else if (type==="work_line"){
        key=frac(s*s, 2);
        latex=`Evaluate \\( \\int_C \\mathbf{F} \\cdot d\\mathbf{r} \\) for \\( \\mathbf{F}(x,y) = (x, y) \\) along \\( \\mathbf{r}(t) = (${p}t, ${q}t) \\), \\( 0 \\le t \\le 1 \\).`;
        wrong=[frac(s*s, 1), frac(p*p-q*q, 2), frac(p*q, 1), frac(s*s, 4), frac(s, 2)];
        display=`\\int_C \\mathbf{F} \\cdot d\\mathbf{r} = ${key}`;
        hints=hintLadder(
            "For a vector line integral, dot the field on the curve with the curve's derivative before integrating.",
            `On the curve \\( \\mathbf{F} = (${p}t, ${q}t) \\) and \\( \\mathbf{r}'(t) = (${p}, ${q}) \\), so the dot product is \\( ${p*p+q*q}t \\).`,
            "A common slip is using the speed instead of the derivative, which drops a factor here only when the direction is not a unit vector.",
            key
        );
        steps=[
            `On the curve, $ \\mathbf{F} = (${p}t, ${q}t) $ and $ d\\mathbf{r} = (${p}, ${q}) \\, dt $.`,
            `The dot product is $ ${p*p}t + ${q*q}t = ${p*p+q*q}t $, since $ ${p}^{2}+${q}^{2} = ${s*s} $.`,
            `Integrating from 0 to 1 gives $ ${key} $, and that is the answer.`
        ];
        misconception="dotting with the position instead of the velocity";
    }
    else{
        let a1=randInt(rng, -3, 3);
        let b1=randInt(rng, -3, 3);
        let a2=randInt(rng, wide?-5:-3, wide?5:3);
        let b2=randInt(rng, wide?-5:-3, wide?5:3);
        let start=a1*a1+b1*b1;
        let end=a2*a2+b2*b2;
        key=String(end-start);
        latex=`Let \\( \\mathbf{F}(x,y) = (2x, 2y) \\). Evaluate \\( \\int_C \\mathbf{F} \\cdot d\\mathbf{r} \\) from \\( A = (${a1}, ${b1}) \\) to \\( B = (${a2}, ${b2}) \\).`;
        wrong=[String(start-end), String((a2*a2-b2*b2)-(a1*a1-b1*b1)), String(start+end), String(end), String(start)];
        display=`\\int_C \\mathbf{F} \\cdot d\\mathbf{r} = ${key}`;
        hints=hintLadder(
            "The field is the gradient of a potential, so the integral depends only on the endpoints.",
            `A potential is \\( \\varphi = x^{2}+y^{2} \\), and the integral is \\( \\varphi(B)-\\varphi(A) \\).`,
            "A common slip is computing the potential at both ends and adding them instead of subtracting.",
            key
        );
        steps=[
            `$ \\mathbf{F} = \\nabla\\varphi $ with $ \\varphi = x^{2}+y^{2} $, so the integral is path-independent.`,
            `$ \\varphi(B) = ${a2}^{2}+${b2}^{2} = ${end} $ and $ \\varphi(A) = ${a1}^{2}+${b1}^{2} = ${start} $.`,
            `The difference is $ ${key} $, and that is the answer.`
        ];
        misconception="adding the endpoint potentials instead of subtracting";
        expectedFormat="Enter the exact value";
    }
    return {
        latex,
        correct:key,
        alternate:key,
        display,
        choices:fourOptions(key, wrong),
        expectedFormat,
        subskill:type,
        hints,
        solution:steps,
        misconception
    };
}

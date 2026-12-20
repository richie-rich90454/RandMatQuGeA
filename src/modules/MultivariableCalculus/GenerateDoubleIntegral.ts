/**
 * @file Double integrals over a rectangle and over a simple triangular region.
 * @description A polynomial integrand over the rectangle `[0, a] \times [0, b]`
 * or over the triangle `0 \le y \le x \le a` is integrated term by term, so the
 * answer is an exact integer or a small fraction. Rectangle side lengths are
 * even where the answer divides by two or four, which keeps the common case an
 * integer; the triangle keeps its exact sixth as a reduced fraction.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{frac, hintLadder} from"./MvcUtils";

/**
 * Generates a double-integral question.
 *
 * @param difficulty - Widens the side lengths when "hard".
 * @param rng - The injected random source.
 * @returns The generated question.
 */
export function generateMvcDoubleIntegral(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["rectangle_monomial","rectangle_sum","triangle_region"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let latex="";
    let key="";
    let wrong:string[]=[];
    let display="";
    let hints;
    let steps:string[]=[];
    let misconception="";
    if (type==="rectangle_monomial"){
        let a=2*randInt(rng, 1, wide?3:2);
        let b=2*randInt(rng, 1, wide?3:2);
        let k=randInt(rng, 1, 3);
        let value=k*a*a*b*b/4;
        key=String(value);
        latex=`Evaluate \\( \\iint_R ${k}xy \\, dA \\), where \\( R = [0,${a}] \\times [0,${b}] \\).`;
        wrong=[String(k*a*b), String(k*a*a*b/2), String(k*a*b*b/2), String(k*a*a*b*b/2), String(k*a*a*b*b/8)];
        display=`\\iint_R ${k}xy \\, dA = ${key}`;
        hints=hintLadder(
            "A double integral over a rectangle is an iterated integral, one variable at a time.",
            `Integrate \\( ${k}xy \\) in \\( y \\) from 0 to \\( ${b} \\), then in \\( x \\) from 0 to \\( ${a} \\).`,
            "A common slip is dividing by only one of the two powers after integrating.",
            key
        );
        steps=[
            `In $ y $: $ \\int_0^{${b}} ${k}xy \\, dy = ${k}x \\cdot \\frac{${b}^{2}}{2} = ${frac(k*b*b, 2)}x $.`,
            `In $ x $: $ \\int_0^{${a}} ${frac(k*b*b, 2)}x \\, dx = ${frac(k*b*b, 2)} \\cdot \\frac{${a}^{2}}{2} $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="forgetting to divide by two when integrating a first power";
    }
    else if (type==="rectangle_sum"){
        let a=2*randInt(rng, 1, wide?3:2);
        let b=2*randInt(rng, 1, wide?3:2);
        let c=randInt(rng, 1, 4);
        let d=randInt(rng, 1, 4);
        let value=c*a*a*b/2+d*a*b*b/2;
        key=String(value);
        latex=`Evaluate \\( \\iint_R (${c}x + ${d}y) \\, dA \\), where \\( R = [0,${a}] \\times [0,${b}] \\).`;
        wrong=[
            String(c*a*b*b/2+d*a*a*b/2),
            String(c*a*a*b/2-d*a*b*b/2),
            String(c*a*a*b+d*a*b*b),
            String(c*a*b/2+d*a*b/2),
            String(c*a*a*b/2)
        ];
        display=`\\iint_R (${c}x + ${d}y) \\, dA = ${key}`;
        hints=hintLadder(
            "Split the integral into its two terms and integrate each over the rectangle.",
            `The \\( x \\) term gives \\( ${c} \\cdot \\frac{${a}^{2}}{2} \\cdot ${b} \\), and the \\( y \\) term gives \\( ${d} \\cdot ${a} \\cdot \\frac{${b}^{2}}{2} \\).`,
            "A common slip is dividing by two twice, once for each variable, on the same term.",
            key
        );
        steps=[
            `The $ x $ term: $ \\int_0^{${a}} \\int_0^{${b}} ${c}x \\, dy \\, dx = ${c} \\cdot \\frac{${a}^{2}}{2} \\cdot ${b} = ${frac(c*a*a*b, 2)} $.`,
            `The $ y $ term: $ \\int_0^{${a}} \\int_0^{${b}} ${d}y \\, dy \\, dx = ${d} \\cdot ${a} \\cdot \\frac{${b}^{2}}{2} = ${frac(d*a*b*b, 2)} $.`,
            `Adding gives $ ${key} $, and that is the answer.`
        ];
        misconception="integrating a term in the wrong variable";
    }
    else{
        let a=randInt(rng, 1, wide?5:3);
        let k=randInt(rng, 1, 3);
        key=frac(k*a*a*a, 6);
        latex=`Evaluate \\( \\iint_T ${k}y \\, dA \\), where \\( T \\) is the triangle \\( 0 \\le x \\le ${a} \\), \\( 0 \\le y \\le x \\).`;
        wrong=[frac(k*a*a, 2), frac(k*a*a*a, 3), frac(k*a*a*a, 2), frac(k*a*a, 6), frac(k*a*a*a*a, 12), frac(k*a*a*a, 12)];
        display=`\\iint_T ${k}y \\, dA = ${key}`;
        hints=hintLadder(
            "The inner integral runs in y up to the slanted edge y equals x, and the outer one runs in x over the full width.",
            `Inner: \\( \\int_0^{x} ${k}y \\, dy = ${frac(k, 2)}x^{2} \\). Outer: integrate that from 0 to \\( ${a} \\).`,
            "A common slip is putting the triangle's height in the outer limit instead of x.",
            key
        );
        steps=[
            `For fixed $ x $, $ \\int_0^{x} ${k}y \\, dy = ${frac(k, 2)}x^{2} $.`,
            `Then $ \\int_0^{${a}} ${frac(k, 2)}x^{2} \\, dx = ${frac(k, 2)} \\cdot \\frac{${a}^{3}}{3} $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="using a constant upper limit for the inner integral";
    }
    return {
        latex,
        correct:key,
        alternate:key,
        display,
        choices:fourOptions(key, wrong),
        expectedFormat:"Enter the exact value, as a fraction if it is not an integer",
        subskill:type,
        hints,
        solution:steps,
        misconception
    };
}

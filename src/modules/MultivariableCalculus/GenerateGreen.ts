/**
 * @file Green's theorem in its circulation, flux and area forms.
 * @description The region is always the rectangle `[0, a] \times [0, b]` and the
 * field is linear, so the double integral of the relevant combination of
 * partials is a constant times the rectangle's area. The circulation form uses
 * `Q_x - P_y`, the flux form uses `P_x + Q_y`, and the area form integrates
 * `x \, dy - y \, dx` over half. Every answer is an integer.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{hintLadder} from"./MvcUtils";

/**
 * Generates a Green's theorem question.
 *
 * @param difficulty - Widens the rectangle when "hard".
 * @param rng - The injected random source.
 * @returns The generated question.
 */
export function generateMvcGreen(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["circulation","flux","area"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let a=randInt(rng, 1, wide?5:3);
    let b=randInt(rng, 1, wide?5:3);
    let p=randInt(rng, 1, 3);
    let q=p+randInt(rng, 1, 3);
    let area=a*b;
    let latex="";
    let key="";
    let wrong:string[]=[];
    let display="";
    let hints;
    let steps:string[]=[];
    let misconception="";
    if (type==="circulation"){
        key=String((q-p)*area);
        latex=`Use Green's theorem to evaluate \\( \\oint_C ${p}y \\, dx + ${q}x \\, dy \\) counterclockwise around the rectangle \\( [0,${a}] \\times [0,${b}] \\).`;
        wrong=[String((p+q)*area), String((p-q)*area), String(2*(q-p)*area), String(q*area), String((q-p)*a)];
        display=`\\oint_C ${p}y \\, dx + ${q}x \\, dy = ${key}`;
        hints=hintLadder(
            "Green's circulation form converts the boundary integral into the double integral of Q_x minus P_y.",
            `Here \\( P = ${p}y \\) and \\( Q = ${q}x \\), so \\( Q_x - P_y = ${q} - ${p} \\).`,
            "A common slip is using P_x plus Q_y, which is the flux form, or reversing the order of the subtraction.",
            key
        );
        steps=[
            `$ P = ${p}y $ gives $ P_y = ${p} $, and $ Q = ${q}x $ gives $ Q_x = ${q} $.`,
            `So $ Q_x - P_y = ${q-p} $, and integrating that over the rectangle gives $ ${q-p} \\cdot ${area} $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="using the flux combination for a circulation integral";
    }
    else if (type==="flux"){
        key=String((p+q)*area);
        latex=`Use the flux form of Green's theorem to evaluate \\( \\oint_C ${p}x \\, dy - ${q}y \\, dx \\) counterclockwise around the rectangle \\( [0,${a}] \\times [0,${b}] \\).`;
        wrong=[String((q-p)*area), String(2*(p+q)*area), String(p*q*area), String((p+q)*a), String(p*a+q*b)];
        display=`\\oint_C ${p}x \\, dy - ${q}y \\, dx = ${key}`;
        hints=hintLadder(
            "The flux form of Green's theorem is the double integral of the divergence, P_x plus Q_y.",
            `Here \\( P = ${p}x \\) and \\( Q = ${q}y \\), so \\( P_x + Q_y = ${p} + ${q} \\).`,
            "A common slip is using Q_x minus P_y, which is the circulation form, or subtracting one partial from the other.",
            key
        );
        steps=[
            `$ P = ${p}x $ gives $ P_x = ${p} $, and $ Q = ${q}y $ gives $ Q_y = ${q} $.`,
            `So $ P_x + Q_y = ${p+q} $, and integrating that over the rectangle gives $ ${p+q} \\cdot ${area} $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="using the circulation combination for a flux integral";
    }
    else{
        key=String(area);
        latex=`Use Green's theorem, \\( \\frac{1}{2}\\oint_C (x \\, dy - y \\, dx) \\), to find the area of the rectangle \\( [0,${a}] \\times [0,${b}] \\).`;
        wrong=[String(2*area), String(area+a+b), String(a+b), String(area*area), String(area+1)];
        display=`\\text{area} = ${key}`;
        hints=hintLadder(
            "This is Green's area formula: the boundary integral already equals twice the area.",
            `The rectangle has width \\( ${a} \\) and height \\( ${b} \\), so its area is their product.`,
            "A common slip is forgetting the factor of one half and reporting twice the area.",
            key
        );
        steps=[
            `Green's area formula gives $ A = \\frac{1}{2}\\oint_C (x \\, dy - y \\, dx) $.`,
            `For the rectangle $ [0,${a}] \\times [0,${b}] $ the enclosed area is $ ${a} \\cdot ${b} $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="dropping the factor of one half";
    }
    return {
        latex,
        correct:key,
        alternate:key,
        display,
        choices:fourOptions(key, wrong),
        expectedFormat:"Enter the exact value",
        subskill:type,
        hints,
        solution:steps,
        misconception
    };
}

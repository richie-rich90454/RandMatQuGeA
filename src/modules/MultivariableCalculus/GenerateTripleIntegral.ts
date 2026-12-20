/**
 * @file Triple integrals over a rectangular box and over a cylinder.
 * @description The box is a product of three intervals, so an integral of a
 * product separates into three one-variable integrals; the cylinder uses the
 * volume element `r \, dz \, dr \, d\\theta`, whose radial and angular parts give
 * `\pi R^2`. Box side lengths are even where the answer divides by eight, and
 * the cylindrical answer stays an exact multiple of pi.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{hintLadder, piMultiple} from"./MvcUtils";

/**
 * Generates a triple-integral question.
 *
 * @param difficulty - Widens the dimensions when "hard".
 * @param rng - The injected random source.
 * @returns The generated question.
 */
export function generateMvcTripleIntegral(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["box_volume","box_xyz","cylinder_volume"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let latex="";
    let key="";
    let wrong:string[]=[];
    let display="";
    let hints;
    let steps:string[]=[];
    let misconception="";
    if (type==="box_volume"){
        let a=randInt(rng, 1, wide?5:3);
        let b=randInt(rng, 1, wide?5:3);
        let c=randInt(rng, 1, wide?5:3);
        key=String(a*b*c);
        latex=`Evaluate \\( \\iiint_B 1 \\, dV \\) over the box \\( B = [0,${a}] \\times [0,${b}] \\times [0,${c}] \\).`;
        wrong=[String(a+b+c), String(2*a*b*c), String(a*b), String(a*b*c+1), String(a*c)];
        display=`\\iiint_B 1 \\, dV = ${key}`;
        hints=hintLadder(
            "Integrating the constant one over a solid gives its volume.",
            `Each variable contributes its own side length: \\( ${a} \\), \\( ${b} \\) and \\( ${c} \\).`,
            "A common slip is adding the side lengths instead of multiplying them.",
            key
        );
        steps=[
            `$ \\int_0^{${a}} \\int_0^{${b}} \\int_0^{${c}} 1 \\, dz \\, dy \\, dx = ${a} \\cdot ${b} \\cdot ${c} $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="adding side lengths instead of multiplying them";
    }
    else if (type==="box_xyz"){
        let a=2*randInt(rng, 1, wide?3:2);
        let b=2*randInt(rng, 1, wide?3:2);
        let c=2*randInt(rng, 1, wide?3:2);
        key=String(a*a*b*b*c*c/8);
        latex=`Evaluate \\( \\iiint_B xyz \\, dV \\) over the box \\( B = [0,${a}] \\times [0,${b}] \\times [0,${c}] \\).`;
        wrong=[
            String(a*b*c),
            String(a*a*b*b*c*c/4),
            String(a*a*b*b*c*c/2),
            String(a*a*b*b*c*c/16)
        ];
        display=`\\iiint_B xyz \\, dV = ${key}`;
        hints=hintLadder(
            "The integrand is a product and the region is a box, so the integral is the product of three separate integrals.",
            `Each factor contributes \\( \\frac{${a}^{2}}{2} \\), \\( \\frac{${b}^{2}}{2} \\) and \\( \\frac{${c}^{2}}{2} \\).`,
            "A common slip is forgetting one of the three divisions by two.",
            key
        );
        steps=[
            `$ \\int_0^{${a}} x \\, dx = \\frac{${a}^{2}}{2} $, and likewise for $ y $ and $ z $.`,
            `The product is $ \\frac{${a}^{2}}{2} \\cdot \\frac{${b}^{2}}{2} \\cdot \\frac{${c}^{2}}{2} $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="dividing by two once instead of once per variable";
    }
    else{
        let r=randInt(rng, 1, wide?4:2);
        let h=randInt(rng, 1, wide?5:3);
        key=piMultiple(r*r*h);
        latex=`Evaluate \\( \\iiint_C r \\, dz \\, dr \\, d\\theta \\) over the cylinder \\( 0 \\le \\theta \\le 2\\pi \\), \\( 0 \\le r \\le ${r} \\), \\( 0 \\le z \\le ${h} \\).`;
        wrong=[
            piMultiple(r*h),
            piMultiple(2*r*r*h),
            piMultiple(r*r*h, 2),
            piMultiple(r*r*h+1),
            piMultiple(r*r),
            piMultiple(r*r*h, 3),
            piMultiple(3*r*r*h)
        ];
        display=`\\iiint_C r \\, dz \\, dr \\, d\\theta = ${key}`;
        hints=hintLadder(
            "The cylindrical volume element is r dz dr dtheta; z integrates to the height.",
            `$ \\int_0^{${r}} r \\, dr = \\frac{${r}^{2}}{2} $, the height contributes \\( ${h} \\), and the angle contributes \\( 2\\pi \\).`,
            "A common slip is dropping the r from the volume element and getting a height times an angle only.",
            key
        );
        steps=[
            `$ \\int_0^{2\\pi} \\int_0^{${r}} \\int_0^{${h}} r \\, dz \\, dr \\, d\\theta = 2\\pi \\cdot \\frac{${r}^{2}}{2} \\cdot ${h} $.`,
            `So the value is $ \\pi \\cdot ${r*r} \\cdot ${h} $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="omitting the Jacobian factor r";
    }
    return {
        latex,
        correct:key,
        alternate:key,
        display,
        choices:fourOptions(key, wrong),
        expectedFormat:"Enter the exact value, as a multiple of π where it appears",
        subskill:type,
        hints,
        solution:steps,
        misconception
    };
}

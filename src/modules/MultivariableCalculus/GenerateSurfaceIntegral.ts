/**
 * @file Surface integrals and flux across a surface.
 * @description The slanted surface is the plane `z = (v/u)x` over a rectangle,
 * where `(u, v, w)` is a Pythagorean triple, so the surface element is exactly
 * `dS = (w/u) \, dA` and no radical survives. The flux branch crosses one face of
 * a box with a field that is linear in each coordinate, so the flux through that
 * face is the field component at the face times the face area. Every answer is
 * an integer or a small reduced fraction.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{frac, hintLadder} from"./MvcUtils";

/** Pythagorean triples: u, v and the hypotenuse w. */
const TRIPLES: number[][]=[[3, 4, 5], [4, 3, 5], [5, 12, 13]];

/**
 * Generates a surface-integral question.
 *
 * @param difficulty - Widens the rectangle when "hard".
 * @param rng - The injected random source.
 * @returns The generated question.
 */
export function generateMvcSurfaceIntegral(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["graph_area","flux_face","scalar_graph"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let a=randInt(rng, 1, wide?5:3);
    let b=randInt(rng, 1, wide?5:3);
    let triple=TRIPLES[Math.floor(rng()*TRIPLES.length)];
    let u=triple[0];
    let v=triple[1];
    let w=triple[2];
    let latex="";
    let key="";
    let wrong:string[]=[];
    let display="";
    let hints;
    let steps:string[]=[];
    let misconception="";
    if (type==="graph_area"){
        key=frac(w*a*b, u);
        latex=`Find the surface area of the part of the plane \\( z = \\frac{${v}}{${u}}x \\) above the rectangle \\( 0 \\le x \\le ${a} \\), \\( 0 \\le y \\le ${b} \\).`;
        wrong=[String(a*b), frac(w*a*b, 2*u), frac(v*a*b, u), frac(w*a*b, u*u), frac(w*a, u)];
        display=`\\text{surface area} = ${key}`;
        hints=hintLadder(
            "The area of a graph is the double integral of the surface element over its shadow in the plane.",
            `For \\( z = \\frac{${v}}{${u}}x \\), the slopes are \\( \\frac{${v}}{${u}} \\) and 0, so \\( dS = \\sqrt{1+\\frac{${v*v}}{${u*u}}} \\, dA = \\frac{${w}}{${u}} \\, dA \\).`,
            "A common slip is integrating the shadow's area and forgetting the surface element.",
            key
        );
        steps=[
            `$ dS = \\sqrt{1+\\left(\\frac{${v}}{${u}}\\right)^{2}} \\, dA = \\frac{${w}}{${u}} \\, dA $.`,
            `The shadow has area $ ${a} \\cdot ${b} = ${a*b} $.`,
            `So the surface area is $ \\frac{${w}}{${u}} \\cdot ${a*b} = ${key} $, and that is the answer.`
        ];
        misconception="using the area of the projection as the surface area";
    }
    else if (type==="flux_face"){
        let p=randInt(rng, 1, 3);
        let q=randInt(rng, 1, 3);
        let r=randInt(rng, 1, 3);
        let c=randInt(rng, 1, wide?4:3);
        key=String(r*c*a*b);
        latex=`Find the outward flux of \\( \\mathbf{F}(x,y,z) = (${p}x, ${q}y, ${r}z) \\) across the top face \\( z = ${c} \\) of the box \\( 0 \\le x \\le ${a} \\), \\( 0 \\le y \\le ${b} \\), \\( 0 \\le z \\le ${c} \\).`;
        wrong=[String(r*c*a), String(2*r*c*a*b), String(p*c*a*b), String(r*b*c), String(r*a*b)];
        display=`\\text{flux} = ${key}`;
        hints=hintLadder(
            "Flux across a face is the integral of the field's normal component over that face.",
            `On the top face the outward normal is k, so only the z component matters: \\( \\mathbf{F} \\cdot \\mathbf{n} = ${r}z = ${r} \\cdot ${c} \\).`,
            "A common slip is using the wrong component of the field for the face's normal.",
            key
        );
        steps=[
            `On $ z = ${c} $ with $ \\mathbf{n} = \\mathbf{k} $, $ \\mathbf{F} \\cdot \\mathbf{n} = ${r} \\cdot ${c} = ${r*c} $.`,
            `The face has area $ ${a} \\cdot ${b} = ${a*b} $.`,
            `The flux is $ ${r*c} \\cdot ${a*b} = ${key} $, and that is the answer.`
        ];
        misconception="using the x or y component of the field on a horizontal face";
    }
    else{
        key=frac(w*a*a*b, 2*u);
        latex=`Evaluate \\( \\iint_S x \\, dS \\) over the part of the plane \\( z = \\frac{${v}}{${u}}x \\) above the rectangle \\( 0 \\le x \\le ${a} \\), \\( 0 \\le y \\le ${b} \\).`;
        wrong=[frac(w*a*b, 2*u), frac(w*a*a*b, u), frac(v*a*a*b, 2*u), frac(w*a*a, 2*u), frac(w*a*a*b, 4*u)];
        display=`\\iint_S x \\, dS = ${key}`;
        hints=hintLadder(
            "Substitute the surface element and then integrate x over the rectangle.",
            `Here \\( dS = \\frac{${w}}{${u}} \\, dA \\), so the integral is \\( \\frac{${w}}{${u}} \\int_0^{${a}} \\int_0^{${b}} x \\, dy \\, dx \\).`,
            "A common slip is integrating x in y as well, which squares the y limit.",
            key
        );
        steps=[
            `$ dS = \\frac{${w}}{${u}} \\, dA $, so $ \\iint_S x \\, dS = \\frac{${w}}{${u}} \\int_0^{${a}} \\int_0^{${b}} x \\, dy \\, dx $.`,
            `$ \\int_0^{${a}} \\int_0^{${b}} x \\, dy \\, dx = \\frac{${a}^{2}}{2} \\cdot ${b} $.`,
            `So the value is $ ${key} $, and that is the answer.`
        ];
        misconception="treating x as a constant in the y integration";
    }
    return {
        latex,
        correct:key,
        alternate:key,
        display,
        choices:fourOptions(key, wrong),
        expectedFormat:"Enter the exact value, as a fraction if needed",
        subskill:type,
        hints,
        solution:steps,
        misconception
    };
}

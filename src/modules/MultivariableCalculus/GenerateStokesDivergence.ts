/**
 * @file Stokes' theorem and the divergence theorem.
 * @description The Stokes branch uses the field `(-y, x, 0)` on a circle of
 * radius `R`, whose curl is the constant `(0, 0, 2)`, so the circulation is
 * `2\pi R^2`, an exact multiple of pi. The divergence branch uses a linear field
 * on a box, whose divergence is the constant `p + q + r`, so the outward flux is
 * that constant times the box volume, an integer.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{hintLadder, piMultiple} from"./MvcUtils";

/**
 * Generates a Stokes or divergence theorem question.
 *
 * @param difficulty - Widens the radius and the box when "hard".
 * @param rng - The injected random source.
 * @returns The generated question.
 */
export function generateMvcStokesDivergence(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["stokes_circulation","divergence_flux"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let latex="";
    let key="";
    let wrong:string[]=[];
    let display="";
    let hints;
    let steps:string[]=[];
    let misconception="";
    if (type==="stokes_circulation"){
        let r=randInt(rng, 1, wide?4:2);
        key=piMultiple(2*r*r);
        latex=`Use Stokes' theorem to evaluate \\( \\oint_C \\mathbf{F} \\cdot d\\mathbf{r} \\) for \\( \\mathbf{F}(x,y,z) = (-y, x, 0) \\), where \\( C \\) is the circle of radius \\( ${r} \\) in the xy-plane, oriented counterclockwise viewed from above.`;
        wrong=[
            piMultiple(r*r),
            piMultiple(4*r*r),
            piMultiple(2*r),
            piMultiple(r*r, 2),
            piMultiple(2*r*r+1),
            piMultiple(3*r*r)
        ];
        display=`\\oint_C \\mathbf{F} \\cdot d\\mathbf{r} = ${key}`;
        hints=hintLadder(
            "Stokes' theorem turns the boundary integral into the flux of the curl through any surface it bounds.",
            `The curl of \\( (-y, x, 0) \\) is \\( (0, 0, 2) \\), and the disk of radius \\( ${r} \\) has area \\( \\pi ${r*r} \\).`,
            "A common slip is forgetting the factor of two in the curl, which comes from differentiating both components.",
            key
        );
        steps=[
            `$ \\nabla \\times \\mathbf{F} = (0, 0, 2) $.`,
            `The disk has normal $ \\mathbf{k} $ and area $ \\pi ${r*r} $, so the flux of the curl is $ 2 \\cdot \\pi ${r*r} $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="using the area of the disk without the constant curl magnitude";
    }
    else{
        let a=randInt(rng, 1, wide?4:3);
        let b=randInt(rng, 1, wide?4:3);
        let c=randInt(rng, 1, wide?4:3);
        let p=randInt(rng, 1, 3);
        let q=randInt(rng, 1, 3);
        let r=randInt(rng, 1, 3);
        let volume=a*b*c;
        key=String((p+q+r)*volume);
        latex=`Use the divergence theorem to find the outward flux of \\( \\mathbf{F}(x,y,z) = (${p}x, ${q}y, ${r}z) \\) across the boundary of the box \\( 0 \\le x \\le ${a} \\), \\( 0 \\le y \\le ${b} \\), \\( 0 \\le z \\le ${c} \\).`;
        wrong=[
            String((p+q+r)*a*b),
            String(2*(p+q+r)*volume),
            String(p*q*r*volume),
            String((p+q)*volume),
            String((p+q+r)*(a+b+c))
        ];
        display=`\\text{flux} = ${key}`;
        hints=hintLadder(
            "The divergence theorem replaces the flux through the closed boundary with the triple integral of the divergence.",
            `Here \\( \\nabla \\cdot \\mathbf{F} = ${p}+${q}+${r} = ${p+q+r} \\), and the box has volume \\( ${a} \\cdot ${b} \\cdot ${c} \\).`,
            "A common slip is integrating only one component of the field instead of summing all three.",
            key
        );
        steps=[
            `$ \\nabla \\cdot \\mathbf{F} = ${p}+${q}+${r} = ${p+q+r} $.`,
            `The box has volume $ ${a} \\cdot ${b} \\cdot ${c} = ${volume} $.`,
            `The flux is $ ${p+q+r} \\cdot ${volume} = ${key} $, and that is the answer.`
        ];
        misconception="summing the field components at a point instead of their partial derivatives";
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

/**
 * @file Double integrals in polar coordinates.
 * @description The area element is `r \, dr \, d\\theta`, so a radial integrand
 * over a disk or an annulus is a polynomial in `r` times the angular width, and
 * every answer is an exact multiple of pi. A wedge integrates `r^2` over a
 * quarter turn, which gives `\pi R^3/6`. No angle other than a full turn or a
 * quarter turn is used, because a rational multiple of pi is the only kind of
 * answer this subject keeps exact.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{hintLadder, piMultiple} from"./MvcUtils";

/**
 * Generates a polar double-integral question.
 *
 * @param difficulty - Widens the radii when "hard".
 * @param rng - The injected random source.
 * @returns The generated question.
 */
export function generateMvcPolarIntegral(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["disk","annulus","wedge_r2"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let latex="";
    let key="";
    let wrong:string[]=[];
    let display="";
    let hints;
    let steps:string[]=[];
    let misconception="";
    if (type==="disk"){
        let r=randInt(rng, 1, wide?4:2);
        key=piMultiple(r*r);
        latex=`Evaluate \\( \\iint_D r \\, dr \\, d\\theta \\) over the disk \\( D: r \\le ${r} \\).`;
        wrong=[
            piMultiple(2*r*r),
            piMultiple(r),
            piMultiple(r*r, 2),
            piMultiple(r*r, 3),
            piMultiple(r*r+1),
            piMultiple(3*r*r)
        ];
        display=`\\iint_D r \\, dr \\, d\\theta = ${key}`;
        hints=hintLadder(
            "In polar coordinates the area element is r dr dtheta, so do not forget the extra r.",
            `The inner integral is \\( \\int_0^{${r}} r \\, dr = \\frac{${r}^{2}}{2} \\), and the outer one is over a full turn.`,
            "A common slip is integrating over the disk without the angular factor of two pi.",
            key
        );
        steps=[
            `$ \\int_0^{2\\pi} \\int_0^{${r}} r \\, dr \\, d\\theta = \\int_0^{2\\pi} \\frac{${r}^{2}}{2} \\, d\\theta $.`,
            `The angle contributes $ 2\\pi $, giving $ 2\\pi \\cdot \\frac{${r}^{2}}{2} $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="dropping the Jacobian factor r";
    }
    else if (type==="annulus"){
        let inner=randInt(rng, 1, wide?3:2);
        let outer=inner+randInt(rng, 1, wide?3:2);
        key=piMultiple(outer*outer-inner*inner);
        latex=`Evaluate \\( \\iint_D r \\, dr \\, d\\theta \\) over the annulus \\( D: ${inner} \\le r \\le ${outer} \\).`;
        wrong=[
            piMultiple(outer*outer+inner*inner),
            piMultiple(outer*outer),
            piMultiple(inner*inner),
            piMultiple(2*(outer*outer-inner*inner)),
            piMultiple(outer-inner),
            piMultiple((outer-inner)*(outer-inner))
        ];
        display=`\\iint_D r \\, dr \\, d\\theta = ${key}`;
        hints=hintLadder(
            "The angular part is still a full turn; only the radial limits changed.",
            `The radial integral is \\( \\frac{${outer}^{2}}{2} - \\frac{${inner}^{2}}{2} \\).`,
            "A common slip is subtracting the squares inside the square root, or adding the two radii instead of their squares.",
            key
        );
        steps=[
            `$ \\int_0^{2\\pi} \\int_{${inner}}^{${outer}} r \\, dr \\, d\\theta = 2\\pi \\cdot \\frac{${outer}^{2}-${inner}^{2}}{2} $.`,
            `So the value is $ \\pi\\left(${outer}^{2}-${inner}^{2}\\right) $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="using the difference of radii instead of the difference of their squares";
    }
    else{
        let r=randInt(rng, 1, wide?4:2);
        key=piMultiple(r*r*r, 6);
        latex=`Evaluate \\( \\iint_D r^{2} \\, dr \\, d\\theta \\), where \\( D \\) is \\( 0 \\le \\theta \\le \\frac{\\pi}{2} \\), \\( 0 \\le r \\le ${r} \\).`;
        wrong=[
            piMultiple(r*r*r, 2),
            piMultiple(r*r*r, 3),
            piMultiple(r*r, 6),
            piMultiple(r*r*r, 12),
            piMultiple(r*r, 2),
            piMultiple(r*r*r*r, 8)
        ];
        display=`\\iint_D r^{2} \\, dr \\, d\\theta = ${key}`;
        hints=hintLadder(
            "Integrate in r first, keeping the angular width aside as a factor.",
            `$ \\int_0^{${r}} r^{2} \\, dr = \\frac{${r}^{3}}{3} $, and the angle contributes $ \\frac{\\pi}{2} $.`,
            "A common slip is using a full turn for the angle when the region is only a quarter of the disk.",
            key
        );
        steps=[
            `$ \\int_0^{\\pi/2} \\int_0^{${r}} r^{2} \\, dr \\, d\\theta = \\frac{\\pi}{2} \\cdot \\frac{${r}^{3}}{3} $.`,
            `Multiplying gives $ \\frac{\\pi ${r}^{3}}{6} $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="integrating over a full turn for a quarter-disk";
    }
    return {
        latex,
        correct:key,
        alternate:key,
        display,
        choices:fourOptions(key, wrong),
        expectedFormat:"Enter an exact multiple of π, for example 4π or 3π/2",
        subskill:type,
        hints,
        solution:steps,
        misconception
    };
}

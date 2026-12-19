/**
 * @file The gradient of a surface, the directional derivative at a point, and
 * the direction of steepest ascent.
 * @description The surface is `f(x, y) = ax^2 + bxy + cy^2` and the point is
 * `(p, 0)` with `p` nonzero, so the gradient there is `(2ap, bp)`: both
 * components are nonzero and one has even magnitude while the other has odd,
 * which keeps every offered alternative distinct. The directional derivative is
 * taken along a unit vector with denominator one or five, so its value is an
 * exact fraction and never a rounded radical.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt} from"../shared/Random.js";
import{frac, hintLadder, linearExpr} from"./MvcUtils";

/** Unit directions written with denominator five, so the dot product stays rational. */
const DIRECTIONS: number[][]=[[5, 0], [0, 5], [3, 4], [4, -3], [-5, 0], [0, -5]];

/**
 * Renders one component of a unit direction whose denominator is five.
 *
 * @param value - The numerator over five.
 * @returns The component as LaTeX.
 */
function fifth(value: number): string{
    if (value===0) return "0";
    if (value%5===0) return String(value/5);
    return `\\frac{${value}}{5}`;
}

/**
 * Generates a gradient, directional-derivative or steepest-ascent question.
 *
 * @param difficulty - Widens the coefficient range when "hard".
 * @param rng - The injected random source.
 * @returns The generated question.
 */
export function generateMvcGradient(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["gradient","directional_derivative","steepest_ascent"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let a=randInt(rng, 1, wide?4:2);
    let b=randInt(rng, 1, 5);
    if (b%2===0) b+=1;
    let c=randInt(rng, 1, wide?4:2);
    let px=randInt(rng, 1, 3)*(rng()<0.5?-1:1);
    let fx=linearExpr(2*a, b, 0);
    let fy=linearExpr(b, 2*c, 0);
    let gx=2*a*px;
    let gy=b*px;
    let surface=a+"x^{2} + "+b+"xy + "+c+"y^{2}";
    let key="";
    let latex="";
    let wrong:string[]=[];
    let display="";
    let hints;
    let steps:string[]=[];
    let misconception="";
    let expectedFormat="Enter the vector, for example (2, 3)";
    if (type==="gradient"){
        key=`(${fx}, ${fy})`;
        latex=`Let \\( f(x, y) = ${surface} \\). Write the gradient \\( \\nabla f \\).`;
        wrong=[
            `(${fy}, ${fx})`,
            `(${linearExpr(2*a, -b, 0)}, ${fy})`,
            `(${fx}, ${linearExpr(b, c, 0)})`,
            `(${linearExpr(a, b, 0)}, ${linearExpr(b, c, 0)})`
        ];
        display=`\\nabla f = ${key}`;
        hints=hintLadder(
            "The gradient is the vector of partial derivatives, in the order the variables are listed, x first.",
            `Compute \\( \\frac{\\partial f}{\\partial x} = ${fx} \\) and \\( \\frac{\\partial f}{\\partial y} = ${fy} \\).`,
            "A common slip is putting the y derivative first, or differentiating a term with respect to a letter it does not contain.",
            key
        );
        steps=[
            `Differentiating in $ x $ gives $ ${fx} $.`,
            `Differentiating in $ y $ gives $ ${fy} $.`,
            `Stacking them x then y gives $ \\nabla f = ${key} $, and that is the answer.`
        ];
        misconception="swapping the two components of the gradient";
        expectedFormat="Enter the vector, for example (2x + y, x + 3y)";
    }
    else if (type==="directional_derivative"){
        let direction=DIRECTIONS[Math.floor(rng()*DIRECTIONS.length)];
        let ux=direction[0];
        let uy=direction[1];
        let numerator=gx*ux+gy*uy;
        key=frac(numerator, 5);
        latex=`Let \\( f(x, y) = ${surface} \\). At the point \\( (${px}, 0) \\), compute the directional derivative of \\( f \\) in the direction of the unit vector \\( \\mathbf{u} = \\left( ${fifth(ux)}, ${fifth(uy)} \\right) \\).`;
        wrong=[
            frac(-numerator, 5),
            frac(gx*ux-gy*uy, 5),
            frac(gy*ux+gx*uy, 5),
            frac(numerator+5, 5),
            frac(numerator-5, 5),
            frac(gx*ux+gy*uy+5, 5)
        ];
        display=`D_{\\mathbf{u}} f = ${key}`;
        hints=hintLadder(
            "The directional derivative is the gradient dotted with the unit direction, evaluated at the point.",
            `At \\( (${px}, 0) \\) the gradient is \\( (${gx}, ${gy}) \\), and the direction is already a unit vector.`,
            "A common slip is using a non-unit direction, or dotting in the wrong order and subtracting the second product.",
            key
        );
        steps=[
            `At $ (${px}, 0) $, $ f_x = ${2*a}(${px}) + ${b}(0) = ${gx} $ and $ f_y = ${b}(${px}) + ${2*c}(0) = ${gy} $.`,
            `The directional derivative is $ D_{\\mathbf{u}} f = \\nabla f \\cdot \\mathbf{u} = ${gx}\\left(${fifth(ux)}\\right) + ${gy}\\left(${fifth(uy)}\\right) $.`,
            `That is $ \\frac{${gx*ux}+${gy*uy}}{5} = ${key} $, and that is the answer.`
        ];
        misconception="dotting with a direction that is not a unit vector";
        expectedFormat="Enter the exact value as a fraction if needed, for example 7/5";
    }
    else{
        key=`(${gx}, ${gy})`;
        latex=`Let \\( f(x, y) = ${surface} \\). At the point \\( (${px}, 0) \\), in which direction does \\( f \\) increase fastest? Give a vector.`;
        wrong=[`(${gy}, ${gx})`, `(${-gx}, ${gy})`, `(${gx}, ${-gy})`, `(${2*gx}, ${gy})`, `(${gx+1}, ${gy})`];
        display=`\\text{steepest ascent direction} = ${key}`;
        hints=hintLadder(
            "The direction of fastest increase is the gradient itself, evaluated at the point.",
            "Evaluate both partial derivatives at the point rather than leaving them as expressions.",
            "A common slip is taking the direction of fastest decrease, which is the negative of the gradient.",
            key
        );
        steps=[
            `At $ (${px}, 0) $, $ f_x = ${gx} $ and $ f_y = ${gy} $.`,
            `The gradient points in the direction of fastest increase, so the direction is $ (${gx}, ${gy}) $.`,
            `That is the answer.`
        ];
        misconception="reporting the negative of the gradient, which is steepest descent";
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

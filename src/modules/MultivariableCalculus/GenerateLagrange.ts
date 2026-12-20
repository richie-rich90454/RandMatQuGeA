/**
 * @file Constrained optimization with Lagrange multipliers.
 * @description The objective is `f(x, y) = xy` and the constraint is
 * `x + 2y = k`, with `k` a multiple of four. Setting the gradients parallel
 * gives `y = \lambda` and `x = 2\lambda`, so `x = 2y`; the constraint then fixes
 * `y = k/4` and `x = k/2`. The maximum value is `k^2/8`, which is an integer
 * because `k` is a multiple of four, and the multiplier is `k/4`. Every branch
 * is therefore exact.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{hintLadder} from"./MvcUtils";

/**
 * Generates a Lagrange-multiplier question.
 *
 * @param difficulty - Widens the constraint scale when "hard".
 * @param rng - The injected random source.
 * @returns The generated question.
 */
export function generateMvcLagrange(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["lagrange_point","lagrange_value","lagrange_multiplier"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let t=randInt(rng, 1, wide?6:3);
    let k=4*t;
    let px=2*t;
    let py=t;
    let value=2*t*t;
    let latex=`Maximize \\( f(x, y) = xy \\) subject to the constraint \\( x + 2y = ${k} \\).`;
    let key="";
    let wrong:string[]=[];
    let display="";
    let expectedFormat="Enter the exact value";
    let hints;
    let steps:string[]=[];
    let misconception="";
    if (type==="lagrange_point"){
        key=`(${px}, ${py})`;
        latex+=" At which point does the maximum occur?";
        wrong=[`(${py}, ${px})`, `(${px}, ${px})`, `(${py}, ${py})`, `(${k}, 0)`];
        display=`\\text{point} = ${key}`;
        hints=hintLadder(
            "A constrained maximum occurs where the gradients of the objective and the constraint are parallel.",
            `Here \\( \\nabla f = (y, x) \\) and \\( \\nabla g = (1, 2) \\), so \\( y = \lambda \\) and \\( x = 2\\lambda \\).`,
            "A common slip is solving the constraint for one variable but then swapping the two coordinates of the point.",
            key
        );
        steps=[
            `Set $ \\nabla f = \\lambda \\nabla g $: $ y = \\lambda $ and $ x = 2\\lambda $, so $ x = 2y $.`,
            `Substitute into $ x + 2y = ${k} $: $ 4y = ${k} $, so $ y = ${py} $ and $ x = ${px} $.`,
            `The maximizing point is $ ${key} $, and that is the answer.`
        ];
        misconception="swapping the coordinates after solving for one variable";
        expectedFormat="Enter the point, for example (4, 2)";
    }
    else if (type==="lagrange_value"){
        key=String(value);
        latex+=" What is the maximum value of \\( f \\)?";
        wrong=[String(4*t*t), String(t*t), String(2*t), String(value+1)];
        display=`f_{\\max} = ${key}`;
        hints=hintLadder(
            "The maximum value is the objective evaluated at the constrained critical point, not the multiplier.",
            `The critical point is \\( (${px}, ${py}) \\), so evaluate \\( xy \\) there.`,
            "A common slip is reporting the square of the point's coordinate instead of the product.",
            key
        );
        steps=[
            `The constrained critical point is $ (${px}, ${py}) $.`,
            `Evaluating the objective gives $ f(${px}, ${py}) = (${px})(${py}) = ${value} $.`,
            `So the maximum value is $ ${key} $, and that is the answer.`
        ];
        misconception="reporting the multiplier or a coordinate instead of the objective value";
    }
    else{
        key=String(t);
        latex+=" What is the Lagrange multiplier \\( \\lambda \\) at the maximum?";
        wrong=[String(2*t), String(4*t), String(t+1), String(t-1), String(3*t)];
        display=`\\lambda = ${key}`;
        hints=hintLadder(
            "The multiplier is the scalar that makes the two gradients equal, so read it off either component equation.",
            `From \\( \\nabla f = \\lambda \\nabla g \\) you get \\( y = \\lambda \\), and at the maximum \\( y = ${py} \\).`,
            "A common slip is using the x coordinate, which is twice the multiplier here.",
            key
        );
        steps=[
            `At the maximum $ \\nabla f = (${py}, ${px}) $ and $ \\nabla g = (1, 2) $.`,
            `Matching the first component gives $ \\lambda = ${py} $, and the second gives $ ${px} = 2\\lambda $, which agrees.`,
            `So $ \\lambda = ${key} $, and that is the answer.`
        ];
        misconception="reading the multiplier from the x coordinate, which is twice as large";
        expectedFormat="Enter the multiplier";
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

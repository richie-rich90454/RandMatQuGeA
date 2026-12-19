/**
 * @file Partial derivatives of a bivariate quadratic, first and second order,
 * including the mixed partial.
 * @description The surface is always `f(x, y) = ax^2 + bxy + cy^2`, with `b` odd
 * and `a` and `c` small, so the mixed coefficient can never equal twice either
 * square coefficient and the two first partials can never coincide. Every answer
 * is exact: the first partials are linear in `x` and `y`, and the second partials
 * are the constant coefficients. The prompt always names the derivative it wants,
 * because a question that does not is a question with two right answers.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{hintLadder, linearExpr} from"./MvcUtils";

/**
 * Writes the surface in a fixed form that keeps every coefficient, even one,
 * so the printed problem and the numbers behind the answer are read the same way.
 *
 * @param a - The coefficient of x squared.
 * @param b - The coefficient of xy.
 * @param c - The coefficient of y squared.
 * @returns The surface as LaTeX-free text.
 */
function surface(a: number, b: number, c: number): string{
    return a+"x^{2} + "+b+"xy + "+c+"y^{2}";
}

/**
 * Generates a partial-derivative question.
 *
 * @param difficulty - Widens the coefficient range when "hard".
 * @param rng - The injected random source.
 * @returns The generated question.
 */
export function generateMvcPartial(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["partial_x","partial_y","second_order","mixed_partial"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let a=randInt(rng, 1, wide?4:2);
    let b=randInt(rng, 1, 5);
    if (b%2===0) b+=1;
    let c=randInt(rng, 1, wide?4:2);
    let f=surface(a, b, c);
    let fx=linearExpr(2*a, b, 0);
    let fy=linearExpr(b, 2*c, 0);
    let key="";
    let latex="";
    let wrong:string[]=[];
    let display="";
    let hints;
    let steps:string[]=[];
    let misconception="";
    if (type==="partial_x"){
        key=fx;
        latex=`Let \\( f(x, y) = ${f} \\). Compute \\( \\frac{\\partial f}{\\partial x} \\), holding \\( y \\) constant.`;
        wrong=[linearExpr(2*a, 0, 0), fy, linearExpr(2*a, b, c), linearExpr(a, b, 0)];
        display=`\\frac{\\partial f}{\\partial x} = ${key}`;
        hints=hintLadder(
            "You are differentiating with respect to one letter, so the other letter is a constant, not a variable.",
            `The \\( x^{2} \\) term gives \\( ${2*a}x \\) and the mixed term gives \\( ${b}y \\); the pure \\( y^{2} \\) term gives nothing.`,
            "A common slip is keeping the mixed term's x instead of its y, or differentiating the y-only term.",
            key
        );
        steps=[
            `Hold $ y $ constant. The term $ ${a}x^{2} $ differentiates to $ ${2*a}x $ and $ ${b}xy $ differentiates to $ ${b}y $.`,
            `The term $ ${c}y^{2} $ contains no $ x $, so it contributes nothing.`,
            `So $ \\frac{\\partial f}{\\partial x} = ${key} $, and that is the answer.`
        ];
        misconception="treating y as a variable while differentiating with respect to x";
    }
    else if (type==="partial_y"){
        key=fy;
        latex=`Let \\( f(x, y) = ${f} \\). Compute \\( \\frac{\\partial f}{\\partial y} \\), holding \\( x \\) constant.`;
        wrong=[linearExpr(0, 2*c, 0), fx, linearExpr(b, 2*c, a), linearExpr(b, c, 0)];
        display=`\\frac{\\partial f}{\\partial y} = ${key}`;
        hints=hintLadder(
            "You are differentiating with respect to one letter, so the other letter is a constant, not a variable.",
            `The mixed term gives \\( ${b}x \\) and the \\( y^{2} \\) term gives \\( ${2*c}y \\); the pure \\( x^{2} \\) term gives nothing.`,
            "A common slip is differentiating the x-only term, or forgetting the factor of two on the square.",
            key
        );
        steps=[
            `Hold $ x $ constant. The term $ ${b}xy $ differentiates to $ ${b}x $ and $ ${c}y^{2} $ differentiates to $ ${2*c}y $.`,
            `The term $ ${a}x^{2} $ contains no $ y $, so it contributes nothing.`,
            `So $ \\frac{\\partial f}{\\partial y} = ${key} $, and that is the answer.`
        ];
        misconception="treating x as a variable while differentiating with respect to y";
    }
    else if (type==="second_order"){
        let wrtX=rng()<0.5;
        key=String(wrtX?2*a:2*c);
        latex=`Let \\( f(x, y) = ${f} \\). Compute \\( \\frac{\\partial^{2} f}{\\partial ${wrtX?"x":"y"}^{2}} \\).`;
        wrong=wrtX?[String(2*c), String(a), String(b), String(-2*a)]:[String(2*a), String(c), String(b), String(-2*c)];
        display=`\\frac{\\partial^{2} f}{\\partial ${wrtX?"x":"y"}^{2}} = ${key}`;
        hints=hintLadder(
            "A second partial is a partial of a partial: differentiate once, then differentiate that result again with respect to the same letter.",
            `The first derivative in ${wrtX?"x":"y"} is already linear, so the second is just its ${wrtX?"x":"y"} coefficient.`,
            "Do not differentiate with respect to the other letter; that would be the mixed partial.",
            key
        );
        steps=[
            `First, $ \\frac{\\partial f}{\\partial ${wrtX?"x":"y"}} = ${wrtX?fx:fy} $.`,
            `Differentiating that once more with respect to $ ${wrtX?"x":"y"} $ leaves $ ${key} $.`,
            `So the second partial is $ ${key} $, and that is the answer.`
        ];
        misconception="taking a second partial with respect to the other variable";
    }
    else{
        key=String(b);
        latex=`Let \\( f(x, y) = ${f} \\). Compute the mixed partial \\( \\frac{\\partial^{2} f}{\\partial x \\, \\partial y} \\).`;
        wrong=[String(2*a), String(2*c), String(a), String(-b)];
        display=`\\frac{\\partial^{2} f}{\\partial x \\, \\partial y} = ${key}`;
        hints=hintLadder(
            "Differentiate in y first, then in x, but for this surface the order does not matter.",
            `The mixed term \\( ${b}xy \\) differentiates to \\( ${b} \\) in either order.`,
            "The square terms disappear in the mixed partial, so do not keep a factor of two from them.",
            key
        );
        steps=[
            `$ \\frac{\\partial f}{\\partial y} = ${fy} $.`,
            `Differentiating that with respect to $ x $ leaves only the $ x $ coefficient of $ ${b}x $, which is $ ${b} $.`,
            `So the mixed partial is $ ${key} $, and that is the answer.`
        ];
        misconception="keeping a square term's coefficient in the mixed partial";
    }
    return {
        latex,
        correct:key,
        alternate:key,
        display,
        choices:fourOptions(key, wrong),
        expectedFormat:"Enter the expression, for example 2x + 3y",
        subskill:type,
        hints,
        solution:steps,
        misconception
    };
}

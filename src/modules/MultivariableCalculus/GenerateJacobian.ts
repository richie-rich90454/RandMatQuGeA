/**
 * @file Change of variables and the Jacobian determinant.
 * @description For a linear map the Jacobian is the determinant of its matrix,
 * computed exactly in integers. The third branch is the polar map, whose
 * Jacobian is `r`, the one change of variables every multivariable course uses.
 * A zero determinant is a legitimate answer and is not rejected, because the
 * question asks for the Jacobian, not for whether the map is invertible.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{det3, hintLadder, signedTerm} from"./MvcUtils";

/**
 * Writes a linear combination of three variables with signed terms.
 *
 * @param x - The coefficient of u.
 * @param y - The coefficient of v.
 * @param z - The coefficient of w.
 * @returns The expression as LaTeX-free text.
 */
function combination(x: number, y: number, z: number): string{
    let out=signedTerm("", x, "u");
    out=signedTerm(out, y, "v");
    return signedTerm(out, z, "w");
}

/**
 * Generates a Jacobian question.
 *
 * @param difficulty - Widens the matrix entries when "hard".
 * @param rng - The injected random source.
 * @returns The generated question.
 */
export function generateMvcJacobian(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["jacobian_2x2","jacobian_3x3","polar_jacobian"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let latex="";
    let key="";
    let wrong:string[]=[];
    let display="";
    let hints;
    let steps:string[]=[];
    let misconception="";
    if (type==="jacobian_2x2"){
        let a=randInt(rng, 1, wide?4:3);
        let b=randInt(rng, 1, wide?4:3);
        let c=randInt(rng, 1, wide?4:3);
        let d=randInt(rng, 1, wide?4:3);
        let j=a*d-b*c;
        key=String(j);
        latex=`Let \\( x = ${combination(a, b, 0)} \\) and \\( y = ${combination(c, d, 0)} \\). Find the Jacobian \\( \\frac{\\partial(x,y)}{\\partial(u,v)} \\).`;
        wrong=[String(a*d+b*c), String(b*c-a*d), String(a*c-b*d), String(a+b+c+d), String(a*d)];
        display=`\\frac{\\partial(x,y)}{\\partial(u,v)} = ${key}`;
        hints=hintLadder(
            "The Jacobian of a linear map is the determinant of its coefficient matrix, with the x row first.",
            `The matrix is \\( \\begin{pmatrix} ${a} & ${b} \\\\ ${c} & ${d} \\end{pmatrix} \\), so the determinant is \\( ${a} \\cdot ${d} - ${b} \\cdot ${c} \\).`,
            "A common slip is taking the diagonal product as the answer and ignoring the off-diagonal product.",
            key
        );
        steps=[
            `The coefficient matrix is $ \\begin{pmatrix} ${a} & ${b} \\\\ ${c} & ${d} \\end{pmatrix} $.`,
            `Its determinant is $ ${a} \\cdot ${d} - ${b} \\cdot ${c} = ${a*d} - ${b*c} $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="using only the main diagonal";
    }
    else if (type==="jacobian_3x3"){
        let a=randInt(rng, 1, wide?3:2);
        let b=randInt(rng, 0, wide?2:1);
        let c=randInt(rng, 0, wide?2:1);
        let d=randInt(rng, 0, wide?2:1);
        let e=randInt(rng, 1, wide?3:2);
        let f=randInt(rng, 0, wide?2:1);
        let g=randInt(rng, 0, wide?2:1);
        let h=randInt(rng, 0, wide?2:1);
        let i=randInt(rng, 1, wide?3:2);
        let j=det3([[a, b, c], [d, e, f], [g, h, i]]);
        key=String(j);
        latex=`Let \\( x = ${combination(a, b, c)} \\), \\( y = ${combination(d, e, f)} \\), \\( z = ${combination(g, h, i)} \\). Find the Jacobian \\( \\frac{\\partial(x,y,z)}{\\partial(u,v,w)} \\).`;
        wrong=[String(j+1), String(j-1), String(-j), String(a*e*i), String(a+e+i), String(a*b*c+d*e*f+g*h*i)];
        display=`\\frac{\\partial(x,y,z)}{\\partial(u,v,w)} = ${key}`;
        hints=hintLadder(
            "The Jacobian of a linear map is the determinant of its three by three coefficient matrix.",
            `The rows are the coefficients of u, v and w in x, then in y, then in z: \\( (${a},${b},${c}) \\), \\( (${d},${e},${f}) \\), \\( (${g},${h},${i}) \\).`,
            "A common slip is expanding along a column instead of a row, which flips a sign.",
            key
        );
        steps=[
            `The matrix is $ \\begin{pmatrix} ${a} & ${b} & ${c} \\\\ ${d} & ${e} & ${f} \\\\ ${g} & ${h} & ${i} \\end{pmatrix} $.`,
            `Expanding along the first row: $ ${a}\\left(${e}\\cdot${i}-${f}\\cdot${h}\\right) - ${b}\\left(${d}\\cdot${i}-${f}\\cdot${g}\\right) + ${c}\\left(${d}\\cdot${h}-${e}\\cdot${g}\\right) $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="dropping the alternating sign in the cofactor expansion";
    }
    else{
        key="r";
        latex=`For the polar change of variables \\( x = r\\cos\\theta \\), \\( y = r\\sin\\theta \\), find the Jacobian \\( \\frac{\\partial(x,y)}{\\partial(r,\\theta)} \\).`;
        wrong=["r^2", "1", "r cos θ", "r sin θ", "cos θ"];
        display=`\\frac{\\partial(x,y)}{\\partial(r,\\theta)} = ${key}`;
        hints=hintLadder(
            "Build the matrix of partials: x and y down the rows, r and theta across the columns.",
            `The entries are \\( x_r = \\cos\\theta \\), \\( x_\\theta = -r\\sin\\theta \\), \\( y_r = \\sin\\theta \\), \\( y_\\theta = r\\cos\\theta \\).`,
            "The determinant simplifies by the Pythagorean identity; it does not keep a theta.",
            key
        );
        steps=[
            `The matrix is $ \\begin{pmatrix} \\cos\\theta & -r\\sin\\theta \\\\ \\sin\\theta & r\\cos\\theta \\end{pmatrix} $.`,
            `Its determinant is $ r\\cos^{2}\\theta + r\\sin^{2}\\theta = r $.`,
            `That is $ ${key} $, and that is the answer.`
        ];
        misconception="keeping a trigonometric factor in the determinant";
    }
    return {
        latex,
        correct:key,
        alternate:key,
        display,
        choices:fourOptions(key, wrong),
        expectedFormat:"Enter the Jacobian",
        subskill:type,
        hints,
        solution:steps,
        misconception
    };
}

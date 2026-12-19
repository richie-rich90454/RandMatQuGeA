/**
 * @file Exact-arithmetic and LaTeX helpers shared by the multivariable calculus
 * generators.
 * @description Every answer in this subject is exact: an integer, a reduced
 * fraction, or a multiple of pi. These helpers are the one place a fraction or a
 * signed term is rendered, so the prompt, the key and the distractors can never
 * disagree about how a value is spelled. A determinant is computed here as well,
 * because the Jacobian branch needs the same expansion the answer does.
 */
import type{HintLadder}from"../../types/global";

/**
 * Returns the greatest common divisor of two integers, ignoring sign. Zero is
 * handled so that a caller reducing a fraction never divides by zero.
 *
 * @param a - The first integer.
 * @param b - The second integer.
 * @returns The non-negative greatest common divisor, or 1 when both are zero.
 */
export function gcd(a: number, b: number): number{
    a=Math.abs(a);
    b=Math.abs(b);
    while(b!==0){
        let t=a%b;
        a=b;
        b=t;
    }
    return a===0?1:a;
}

/**
 * Renders a fraction in lowest terms, moving a negative sign to the numerator
 * and dropping a denominator of one.
 *
 * @param numerator - The top of the fraction.
 * @param denominator - The bottom of the fraction. Must not be zero.
 * @returns The reduced fraction as plain text, for example "35/2" or "-4".
 */
export function frac(numerator: number, denominator: number): string{
    if (numerator===0) return "0";
    let sign=(numerator<0)!==(denominator<0)?-1:1;
    let n=Math.abs(numerator);
    let d=Math.abs(denominator);
    let g=gcd(n, d);
    n=n/g;
    d=d/g;
    if (d===1) return String(sign*n);
    return sign*n+"/"+d;
}

/**
 * Renders an exact multiple of pi as plain text, so the option set can compare
 * it by value rather than by spelling.
 *
 * @param coefficient - The rational coefficient of pi.
 * @param denominator - The denominator of that coefficient. Defaults to 1.
 * @returns The reduced multiple, for example "4π", "π" or "π/2".
 */
export function piMultiple(coefficient: number, denominator: number=1): string{
    if (coefficient===0) return "0";
    let sign=coefficient<0?-1:1;
    let n=Math.abs(coefficient);
    let d=denominator;
    let g=gcd(n, d);
    n=n/g;
    d=d/g;
    let head=sign<0?"-":"";
    let coefficientText=n===1?"":String(n);
    if (d===1) return head+coefficientText+"π";
    return head+coefficientText+"π/"+d;
}

/**
 * Appends a signed term to a LaTeX expression, carrying the sign in the
 * operator rather than inside the number and omitting a zero coefficient.
 *
 * @param out - The expression built so far.
 * @param magnitude - The signed coefficient.
 * @param body - What the coefficient multiplies, for example "x". Empty for a constant.
 * @returns The expression with the term appended.
 */
export function signedTerm(out: string, magnitude: number, body: string): string{
    if (magnitude===0) return out;
    let value=Math.abs(magnitude);
    let term=(value===1&&body!=="")?body:value+body;
    if (out==="") return (magnitude<0?"-":"")+term;
    return out+" "+(magnitude<0?"- ":"+ ")+term;
}

/**
 * Writes a linear expression in two variables with an optional constant, with
 * each sign carried by its operator.
 *
 * @param ax - The coefficient of x.
 * @param ay - The coefficient of y.
 * @param constant - The constant term. Zero leaves it out.
 * @returns The expression as LaTeX-free text, for example "2x - 3y + 1".
 */
export function linearExpr(ax: number, ay: number, constant: number): string{
    let out=signedTerm("", ax, "x");
    out=signedTerm(out, ay, "y");
    return signedTerm(out, constant, "");
}

/**
 * Computes the determinant of a three by three matrix given as rows.
 *
 * @param rows - Three rows of three entries.
 * @returns The determinant.
 */
export function det3(rows: number[][]): number{
    let a=rows[0][0];
    let b=rows[0][1];
    let c=rows[0][2];
    let d=rows[1][0];
    let e=rows[1][1];
    let f=rows[1][2];
    let g=rows[2][0];
    let h=rows[2][1];
    let i=rows[2][2];
    return a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
}

/**
 * Builds the hint ladder every generator in this subject uses: exactly three
 * rungs that each remove one source of being stuck, then a concession that gives
 * the answer.
 *
 * @param first - The rung for not knowing what is being asked.
 * @param second - The rung for not knowing which quantity to compute first.
 * @param third - The rung for a method that was applied wrongly.
 * @param answer - The key, given by the concession.
 * @returns The ladder.
 */
export function hintLadder(first: string, second: string, third: string, answer: string): HintLadder{
    return {rungs:[first, second, third], concede:"The answer is "+answer+"."};
}

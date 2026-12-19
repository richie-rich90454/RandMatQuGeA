/**
 * @file LaTeX rendering shared by the differential equations generators.
 * @description Every generator in this subject writes an equation, a solution or
 * an option set by hand, and the same three shapes recur: a signed term appended
 * to an expression, a polynomial in x, and an exponential with a coefficient.
 * Rendering them in one place keeps one spelling per value, which is what makes
 * two options in the same question compare as distinct rather than as the same
 * number written twice.
 */

/**
 * Renders one term with its leading sign, for appending to an expression that
 * already has a first term.
 *
 * @param coefficient - The coefficient, including its sign.
 * @param body - The part after the coefficient, for example `y'` or `e^{2x}`.
 * @returns The signed term, or an empty string when the coefficient is zero.
 */
export function signedTerm(coefficient: number, body: string): string{
    if (coefficient===0) return "";
    if (body==="") return (coefficient>0?"+":"")+coefficient;
    if (coefficient===1) return "+"+body;
    if (coefficient===-1) return "-"+body;
    return (coefficient>0?"+":"-")+Math.abs(coefficient)+body;
}

/**
 * Joins signed terms into one expression, dropping a leading plus sign and
 * skipping terms that contribute nothing.
 *
 * @param terms - The signed terms, in display order.
 * @returns The joined expression, or "0" when every term was empty.
 */
export function joinTerms(terms: string[]): string{
    let out="";
    for(let term of terms){
        if (term==="") continue;
        if (out===""&&term.startsWith("+")) out=term.slice(1);
        else out+=term;
    }
    return out===""?"0":out;
}

/**
 * Renders a polynomial in x from its coefficients, lowest power first.
 *
 * @param coefficients - `coefficients[i]` multiplies x to the power i.
 * @returns The polynomial as LaTeX.
 */
export function polyLatex(coefficients: number[]): string{
    let terms:string[]=[];
    for(let power=coefficients.length-1; power>=0; power--){
        let coefficient=coefficients[power];
        if (coefficient===0) continue;
        let body=power===0?"":power===1?"x":"x^{"+power+"}";
        terms.push(signedTerm(coefficient, body));
    }
    return joinTerms(terms);
}

/**
 * Renders a coefficient times an exponential.
 *
 * @param coefficient - The coefficient, including its sign.
 * @param exponent - The exponent, as LaTeX without the braces.
 * @returns The term as LaTeX, with a leading sign when the coefficient is negative.
 */
export function expTerm(coefficient: number, exponent: string): string{
    if (coefficient===0) return "0";
    let magnitude=Math.abs(coefficient);
    let head=magnitude===1?"":String(magnitude);
    let body="e^{"+exponent+"}";
    return (coefficient<0?"-":"")+head+body;
}

/**
 * Renders a coefficient times a variable without the coefficient of one, so an
 * exponent reads `x` rather than `1x`.
 *
 * @param coefficient - The coefficient, including its sign.
 * @param variable - The variable, for example `x` or `x^2`.
 * @returns The product as LaTeX.
 */
export function scaledVariable(coefficient: number, variable: string): string{
    if (coefficient===0) return "0";
    if (coefficient===1) return variable;
    if (coefficient===-1) return "-"+variable;
    return coefficient+variable;
}

/**
 * Renders a rational number as LaTeX, keeping an integer as an integer.
 *
 * @param numerator - The numerator.
 * @param denominator - The denominator, never zero.
 * @returns The fraction as LaTeX.
 */
export function fracLatex(numerator: number, denominator: number): string{
    if (denominator<0){
        numerator=-numerator;
        denominator=-denominator;
    }
    if (denominator===1) return String(numerator);
    return "\\frac{"+numerator+"}{"+denominator+"}";
}

/**
 * Renders a term with an optional coefficient in a fixed width, used inside a
 * differential equation where a bare `y` must not become `1y`.
 *
 * @param coefficient - The coefficient, including its sign.
 * @param body - The part after the coefficient.
 * @returns The term with its sign, or an empty string for zero.
 */
export function equationTerm(coefficient: number, body: string): string{
    return signedTerm(coefficient, body);
}

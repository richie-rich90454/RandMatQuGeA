/**
 * @file LaTeX construction helpers shared by every generator.
 * @description Guarantees that generated prompts are renderable LaTeX and that
 * a value is never printed in a form that disagrees with the value being
 * graded. Two rules are enforced here: a negative sign is never rendered as
 * ambiguous juxtaposition such as "x+-1" or "3x + -2", and a LaTeX dollar sign
 * is never embedded inside a math-mode delimiter.
 */
import{roundTo}from"./Numeric";

/**
 * Joins a term list with the correct sign, rendering subtraction properly.
 * A leading negative becomes an explicit minus and a plus sign is never
 * followed by another sign.
 *
 * @param terms - Signed term strings, in display order.
 * @param variable - An optional trailing variable term to place last.
 * @returns A correctly signed LaTeX expression.
 */
export function joinTerms(terms: string[], variable?: string): string{
    let out="";
    for(let i=0; i<terms.length; i++){
        let t=terms[i];
        if (i===0){
            out=t.startsWith("-")?"-"+t.slice(1):t;
        }
        else{
            out+=t.startsWith("-")?" - "+t.slice(1):" + "+t;
        }
    }
    if (variable!==undefined) out+=variable;
    return out;
}

/**
 * Formats a number for prompt display, dropping a redundant leading zero in the
 * fractional part and normalizing negative zero.
 *
 * @param value - The value to render.
 * @param decimals - Decimal places to keep. Defaults to 2.
 * @returns A compact numeric string.
 */
export function trimNum(value: number, decimals: number=2): string{
    if (!Number.isFinite(value)) return "0";
    // Rounding is delegated so that a printed coefficient and the value graded
    // can never disagree, which is the whole point of the shared module.
    let rounded=roundTo(value, decimals);
    if (Object.is(rounded, -0)) rounded=0;
    let s=rounded.toFixed(decimals);
    if (s.includes(".")){
        s=s.replace(/0+$/,"").replace(/\.$/,"");
    }
    return s===""||s==="-"?"0":s;
}

/**
 * Wraps a body in inline math delimiters, first stripping any dollar sign the
 * body already contains. A dollar inside math mode is a hard parse error in
 * both KaTeX and MathJax, and generators that interpolate a currency amount
 * into a prompt produce exactly that.
 *
 * @param body - The LaTeX body.
 * @returns The body wrapped in inline math delimiters.
 */
export function inlineMath(body: string): string{
    return "\\( "+body.replace(/\$/g,"")+" \\)";
}

/**
 * Wraps a body in display math delimiters, stripping any interior dollar sign.
 *
 * @param body - The LaTeX body.
 * @returns The body wrapped in display math delimiters.
 */
export function displayMath(body: string): string{
    return "\\[ "+body.replace(/\$/g,"")+" \\]";
}

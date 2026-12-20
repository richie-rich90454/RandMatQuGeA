/**
 * @file Shared helpers for the Differential Equations tests.
 * @description Converts the LaTeX this subject emits into mathjs syntax so a
 * proposed answer can be differentiated and substituted back into the printed
 * equation. The conversion is deliberately just enough for the generator output:
 * it matches balanced braces, so a fraction whose denominator contains an
 * exponential survives.
 */
import * as math from "mathjs";
import{seededRng}from"../../../main/core/Rng";

/**
 * Builds an rng whose first draw selects a named branch and whose later draws are
 * a seeded stream. Used to reach every branch deterministically instead of hoping
 * a seed lands on it.
 *
 * @param index - The branch index to select.
 * @param count - The number of branches.
 * @param seed - The seed for the remaining draws.
 * @returns The driven rng.
 */
export function branchRng(index: number, count: number, seed: number): ()=>number{
    let inner=seededRng(seed);
    let first=true;
    return ()=>{
        if (first){
            first=false;
            return (index+0.5)/count;
        }
        return inner();
    };
}

/**
 * Finds the index just past the brace group that starts at `start`.
 *
 * @param text - The text.
 * @param start - The index of the opening brace.
 * @returns The index just past the matching closing brace.
 */
function matchGroup(text: string, start: number): number{
    let depth=0;
    for(let i=start; i<text.length; i++){
        if (text[i]==="{") depth++;
        else if (text[i]==="}"){
            depth--;
            if (depth===0) return i+1;
        }
    }
    return text.length;
}

/**
 * Replaces every occurrence of a command with braced arguments.
 *
 * @param text - The text.
 * @param name - The command, including its backslash.
 * @param arity - How many braced arguments it takes.
 * @param build - Turns the arguments into the replacement.
 * @returns The text with the command replaced.
 */
function replaceCommand(text: string, name: string, arity: number, build: (args: string[])=>string): string{
    let index=text.indexOf(name);
    while(index>=0){
        let cursor=index+name.length;
        let args: string[]=[];
        let ok=true;
        for(let i=0; i<arity; i++){
            while(text[cursor]===" ") cursor++;
            if (text[cursor]!=="{"){
                ok=false;
                break;
            }
            let end=matchGroup(text, cursor);
            args.push(text.slice(cursor+1, end-1));
            cursor=end;
        }
        if (!ok){
            index=text.indexOf(name, index+1);
            continue;
        }
        text=text.slice(0, index)+build(args)+text.slice(cursor);
        index=text.indexOf(name);
    }
    return text;
}

/**
 * Replaces every superscript group with a parenthesized exponent.
 *
 * @param text - The text.
 * @returns The text with `^{...}` rewritten as `^(...)`.
 */
function replaceSuperscripts(text: string): string{
    let index=text.indexOf("^{");
    while(index>=0){
        let start=index+1;
        let end=matchGroup(text, start);
        text=text.slice(0, index)+"^("+text.slice(start+1, end-1)+")"+text.slice(end);
        index=text.indexOf("^{");
    }
    return text;
}

/**
 * Converts a LaTeX answer from this subject into mathjs syntax.
 *
 * @param latex - The LaTeX answer.
 * @returns A mathjs expression.
 */
export function deLatexToMath(latex: string): string{
    let text=latex.trim().replace(/^y\s*=\s*/, "");
    text=text.replace(/\\left|\\right/g, "");
    text=replaceCommand(text, "\\frac", 2, args=>"(("+args[0]+")/("+args[1]+"))");
    text=replaceCommand(text, "\\sqrt", 1, args=>"sqrt("+args[0]+")");
    text=replaceSuperscripts(text);
    text=text.replace(/\\sin/g, "sin");
    text=text.replace(/\\cos/g, "cos");
    text=text.replace(/\\ln/g, "log");
    text=text.replace(/\\pi/g, "pi");
    text=text.replace(/\\cdot/g, "*");
    text=text.replace(/\\,|\\;|\\!/g, " ");
    text=text.replace(/\\[a-zA-Z]+/g, "");
    text=text.replace(/[{}]/g, "");
    // A constant written next to a function is implicit multiplication to a
    // reader but a function name to the parser: C_1cos(x) is read as C_1cos.
    text=text.replace(/([A-Za-z0-9_)])\s*(sin|cos)\(/g, "$1*$2(");
    return text;
}

/**
 * Evaluates a mathjs expression at one point with named constants.
 *
 * @param expression - The expression.
 * @param scope - The values of its symbols.
 * @returns The numeric value.
 */
export function evaluateAt(expression: string, scope: Record<string, number>): number{
    return Number(math.evaluate(expression, scope));
}

/**
 * Differentiates a mathjs expression.
 *
 * @param expression - The expression.
 * @param variable - The variable to differentiate by.
 * @param order - How many times.
 * @returns The derivative as a string.
 */
export function derivativeOf(expression: string, variable: string, order: number=1): string{
    let result=expression;
    for(let i=0; i<order; i++) result=math.derivative(result, variable).toString();
    return result;
}

/**
 * Integrates a function on [0, T] with composite Simpson's rule.
 *
 * @param f - The integrand.
 * @param T - The right end point.
 * @param n - The number of subintervals, even.
 * @returns The approximation.
 */
export function integrate(f: (t: number)=>number, T: number, n: number=20000): number{
    let h=T/n;
    let total=f(0)+f(T);
    for(let i=1; i<n; i++) total+=f(i*h)*(i%2===0?2:4);
    return total*h/3;
}

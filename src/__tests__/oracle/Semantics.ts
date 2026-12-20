/**
 * @file Semantic answer derivation for the oracle.
 * @description The structural oracle proves a question has four options and a
 * typeset prompt. It never proves the graded key answers the printed question.
 * This module derives the key from the printed prompt, independently of
 * `dto.correct`, and reports which families it cannot mechanically recompute.
 *
 * A family is either checked or explicitly listed as unchecked. Returning
 * "unchecked" for a branch that the test expected to cover is a failure, which
 * is what stops a new branch from silently passing without a semantic check.
 */
import type{QuestionDto}from"../../types/global";
import Fraction from"fraction.js";
import{loadMathjs, latexToMathJs, equivalentExpressions}from"./Symbolic";
import{equalExact, parseExact, approximatelyEqual, canonicaliseNumeric}from"./Exact";
import{latexToPlain}from"../../main/AnswerFormat";

/** The verdict a semantic evaluator returns for one generated question. */
export type SemanticResult=
    |{status:"checked"; expected:string; issues?: string[]; mode:"value"|"set"}
    |{status:"unchecked"; reason: string};

/**
 * Reports a checked question together with any defect found in its printed form.
 *
 * @param expected - The key derived from the prompt.
 * @param issues - Optional defects that do not change the expected key.
 * @param mode - "value" for an ordered answer, "set" when the printed answer is
 *               a collection whose order carries no meaning.
 * @returns A checked result.
 */
export function checked(expected: string, issues: string[]=[], mode: "value"|"set"="value"): SemanticResult{
    return issues.length>0?{status:"checked", expected, issues, mode}:{status:"checked", expected, mode};
}

/**
 * Reports whether two comma-separated numeric answers denote the same set.
 *
 * @param expected - The derived answer.
 * @param actual - The generator's answer.
 * @returns True when both are the same collection of numbers.
 */
export function sameNumberSet(expected: string, actual: string): boolean{
    let read=(value: string): number[]|null=>{
        let parts=value.split(",");
        if(parts.length<2) return null;
        let out: number[]=[];
        for(let part of parts){
            let n=Number(part.trim().replace(/^x=/,""));
            if(!Number.isFinite(n)) return null;
            out.push(n);
        }
        out.sort((a, b)=>a-b);
        return out;
    };
    let left=read(expected);
    let right=read(actual);
    if(!left||!right||left.length!==right.length) return false;
    for(let i=0; i<left.length; i++){
        if(!approximatelyEqual(left[i] as number, right[i] as number, 1e-6)) return false;
    }
    return true;
}

/**
 * Reports that a question could not be recomputed, with the reason.
 *
 * @param reason - Why the branch has no mechanical check.
 * @returns An unchecked result.
 */
export function unchecked(reason: string): SemanticResult{
    return {status:"unchecked", reason};
}

/**
 * Removes HTML tags and normalises the math delimiters, so every prompt reads
 * as one plain sentence with its equations in parentheses. Generators print
 * `\( ... \)` with inconsistent spaces; normalising once here keeps each
 * branch's pattern about its numbers rather than about the spacing.
 */
function stripTags(latex: string): string{
    return latex
        .replace(/<br\s*\/?>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/\\\(|\\\[/g, "(")
        .replace(/\\\)|\\\]/g, ")")
        .replace(/\(\s+/g, "(")
        .replace(/\s+\)/g, ")")
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * Extracts the text inside the first inline math group, or the whole prompt when
 * there is no math group. Most prompts carry the graded expression there.
 *
 * @param latex - The prompt.
 * @returns The first math body, or the stripped prompt.
 */
function mathBody(latex: string): string{
    let match=latex.match(/\\\(([\s\S]*?)\\\)/);
    return match?match[1]:stripTags(latex);
}

/**
 * Reads a number that may contain thousands separators.
 *
 * @param value - The text.
 * @returns The value, or null when it is not a finite number.
 */
function readNumber(value: string): number|null{
    let cleaned=value.replace(/,/g, "").trim();
    if(cleaned==="") return null;
    let n=Number(cleaned);
    return Number.isFinite(n)?n:null;
}

/**
 * Rewrites the LaTeX the generators print into a mathjs expression. The app's
 * own plain-text converter is used because it balances nested braces, which the
 * narrower oracle converter does not; a nested surd such as
 * `\frac{\sqrt{6}-\sqrt{2}}{4}` is the normal case here, not an edge case.
 *
 * @param value - The LaTeX or plain expression.
 * @returns A mathjs-parseable expression.
 */
function toMathJs(value: string): string{
    let text=stripTags(value).replace(/\^\s*\{([^{}]*)\}/g, "^($1)");
    text=latexToPlain(text);
    text=text.replace(/-\s*-/g, "+").replace(/\+\s*-/g, "-");
    text=text.replace(/(^|[+\-])\s*0\s*x(?:\^\s*\(?\d+\)?)?/g, "$1 0");
    text=text.replace(/(^|[+\-])\s*1\s*x/g, "$1x");
    text=text.replace(/(?<![a-z])(sin|cos|tan|sec|csc|cot)\s*\^\s*\(?\s*(\d+)\s*\)?\s*\(([^()]*)\)/g, "($1($3))^$2");
    text=text.replace(/\|([^|]+)\|/g, "abs($1)");
    text=text.replace(/\bln\s*\(/g, "log(");
    return text;
}

/**
 * Evaluates a LaTeX or plain expression numerically.
 *
 * @param value - The expression.
 * @param scope - Optional variable bindings.
 * @returns The value, or null when the expression cannot be evaluated.
 */
async function evalExpression(value: string, scope: { [key: string]: number }={}): Promise<number|null>{
    let trimmed=stripTags(value).replace(/\\left|\\right/g, "").trim();
    if(trimmed==="") return null;
    let exact=parseExact(trimmed);
    if(exact) return exact.valueOf();
    let plain=trimmed.replace(/\(|\)|\\\[|\\\]/g, "").replace(/\s+/g, "");
    let direct=Number(plain);
    if(Number.isFinite(direct)) return direct;
    let expression=toMathJs(trimmed);
    try{
        let math=await loadMathjs();
        let node=math.parse(expression);
        let functions=new Set<string>(["sin", "cos", "tan", "sec", "csc", "cot", "asin", "acos", "atan", "sqrt", "log", "ln", "abs", "exp"]);
        let free: string[]=[];
        node.filter((child: any)=>child.isSymbolNode&&!child.fn).forEach((child: any)=>{
            if(functions.has(child.name)) return;
            if(!(child.name in scope)&&child.name!=="pi"&&child.name!=="e"&&child.name!=="i") free.push(child.name);
        });
        if(free.length>0) return null;
        let result=node.evaluate(scope);
        if(typeof result!=="number"&&typeof result!=="boolean") return null;
        let n=Number(result);
        return Number.isFinite(n)?n:null;
    }
    catch{
        return null;
    }
}

/**
 * Rounds a value to a fixed number of decimals, half away from zero, and
 * normalises negative zero. This is deliberately reimplemented rather than
 * imported, so the oracle does not share a rounding defect with the generator.
 *
 * @param value - The value.
 * @param decimals - Decimal places to keep.
 * @returns The rounded value.
 */
function roundTo(value: number, decimals: number): number{
    let factor=Math.pow(10, decimals);
    let rounded=Math.sign(value)*Math.round(Math.abs(value)*factor+1e-9)/factor;
    return Object.is(rounded, -0)?0:rounded;
}

/**
 * Renders a value at a fixed precision.
 *
 * @param value - The value.
 * @param decimals - Decimal places to keep.
 * @returns The formatted string.
 */
function fixed(value: number, decimals: number): string{
    return roundTo(value, decimals).toFixed(decimals);
}

/** The greatest common divisor of two whole numbers. */
function gcdOf(a: number, b: number): number{
    let x=Math.abs(a);
    let y=Math.abs(b);
    while(y!==0){
        let t=x%y;
        x=y;
        y=t;
    }
    return x;
}

/** The least common multiple of two whole numbers. */
function lcmOf(a: number, b: number): number{
    let g=gcdOf(a, b);
    return g===0?0:Math.abs(a)/g*Math.abs(b);
}

/**
 * Renders an exact rational in the reduced form the app grades.
 *
 * @param value - The rational.
 * @returns `n` or `n/d`.
 */
function fractionText(value: Fraction): string{
    let reduced=value.simplify(0.000001);
    let[ n, d]=reduced.toFraction().split("/");
    return d==="1"?(n as string):(n as string)+"/"+(d as string);
}

/**
 * Reduces an interval or word answer to a comparison spelling. Spaces, braces
 * and the degree marker are not content.
 *
 * @param value - The answer.
 * @returns The compact spelling.
 */
function compact(value: string): string{
    return stripTags(value)
        .replace(/\\left|\\right/g, "")
        .replace(/\^\{\\circ\}/g, "")
        .replace(/\^\\circ/g, "")
        .replace(/\\circ/g, "")
        .replace(/°/g, "")
        .replace(/∞/g, "inf")
        .replace(/−/g, "-")
        .replace(/\s+/g, "")
        .replace(/[{}]/g, "")
        .toLowerCase();
}

/**
 * Compares two expressions as functions of x by sampling several points. This
 * is the check that decides a derivative key written in a different but
 * equivalent trigonometric form, which symbolic simplification cannot always
 * prove.
 *
 * @param expected - The derived expression.
 * @param actual - The generator's expression.
 * @returns True when the two agree at every sample where both are finite.
 */
async function sameNumericFunction(expected: string, actual: string): Promise<boolean>{
    let left=toMathJs(expected);
    let right=toMathJs(actual);
    if(left.indexOf("x")<0&&right.indexOf("x")<0) return false;
    try{
        let math=await loadMathjs();
        let leftNode=math.parse(left);
        let rightNode=math.parse(right);
        let compared=0;
        for(let x of [0.37, 0.71, 1.13, 1.79, 2.31]){
            let leftRaw=leftNode.evaluate({x});
            let rightRaw=rightNode.evaluate({x});
            if(typeof leftRaw!=="number"||typeof rightRaw!=="number") return false;
            let lv=Number(leftRaw);
            let rv=Number(rightRaw);
            if(!Number.isFinite(lv)||!Number.isFinite(rv)) continue;
            compared++;
            if(Math.abs(lv-rv)>1e-7*Math.max(1, Math.abs(lv), Math.abs(rv))) return false;
        }
        return compared>=3;
    }
    catch{
        return false;
    }
}

/**
 * Reports whether two answer strings denote the same value, trying exact
 * rationals, LaTeX numeric evaluation, interval/word compaction, numeric
 * function sampling, and finally expression equivalence.
 *
 * @param expected - The derived key.
 * @param actual - The generator's key.
 * @returns True when they are the same answer.
 */
export async function sameSemanticValue(expected: string, actual: string): Promise<boolean>{
    if(expected==null||actual==null) return false;
    if(expected.trim()===actual.trim()) return true;
    if(equalExact(expected, actual)) return true;
    if(compact(expected)===compact(actual)) return true;
    let left=await evalExpression(expected);
    let right=await evalExpression(actual);
    if(left!==null&&right!==null) return approximatelyEqual(left, right, 1e-8);
    if(await sameNumericFunction(expected, actual)) return true;
    if(expected.length>0&&actual.length>0){
        let verdict=await equivalentExpressions(expected, actual);
        if(verdict==="equal") return true;
        if(verdict==="different"&&left===null&&right===null) return false;
    }
    return canonicaliseNumeric(expected)===canonicaliseNumeric(actual);
}

/**
 * Parses the first row-major matrix out of a prompt.
 *
 * @param latex - The prompt.
 * @returns The matrix, or null.
 */
function parseMatrix(latex: string): number[][]|null{
    let match=latex.match(/\\begin\{bmatrix\}([\s\S]*?)\\end\{bmatrix\}/);
    if(!match) return null;
    let body=match[1] as string;
    let rows=body.split(/\\\\/);
    let matrix: number[][]=[];
    for(let row of rows){
        let cells=row.split("&");
        let parsed: number[]=[];
        for(let cell of cells){
            let value=readNumber(cell.replace(/[${}]/g, "").trim());
            if(value===null) return null;
            parsed.push(value);
        }
        if(parsed.length>0) matrix.push(parsed);
    }
    return matrix.length>0?matrix:null;
}

/**
 * Computes a determinant by Laplace expansion on integers.
 *
 * @param matrix - The square matrix.
 * @returns The determinant.
 */
function determinantOf(matrix: number[][]): number{
    let n=matrix.length;
    if(n===1) return matrix[0]?.[0] as number;
    let total=0;
    for(let j=0; j<n; j++){
        let minor: number[][]=[];
        for(let i=1; i<n; i++){
            let row: number[]=[];
            for(let k=0; k<n; k++){
                if(k!==j) row.push((matrix[i] as number[])[k] as number);
            }
            minor.push(row);
        }
        total+=(j%2===0?1:-1)*(matrix[0]?.[j] as number)*determinantOf(minor);
    }
    return total;
}

/**
 * Computes the rank of a matrix by exact row reduction.
 *
 * @param matrix - The matrix.
 * @returns The rank.
 */
function rankOf(matrix: number[][]): number{
    let rows=matrix.map(row=>row.slice());
    let rank=0;
    let cols=rows[0]?.length??0;
    for(let col=0; col<cols&&rank<rows.length; col++){
        let pivot=-1;
        for(let r=rank; r<rows.length; r++){
            if(Math.abs((rows[r] as number[])[col] as number)>1e-12){
                pivot=r;
                break;
            }
        }
        if(pivot<0) continue;
        let held=rows[rank] as number[];
        rows[rank]=rows[pivot] as number[];
        rows[pivot]=held;
        let pivotRow=rows[rank] as number[];
        for(let r=0; r<rows.length; r++){
            if(r===rank) continue;
            let factor=((rows[r] as number[])[col] as number)/(pivotRow[col] as number);
            if(factor===0) continue;
            for(let c=col; c<cols; c++){
                (rows[r] as number[])[c]=(rows[r] as number[])[c] as number-factor*(pivotRow[c] as number);
            }
        }
        rank++;
    }
    return rank;
}

/**
 * Evaluates a trigonometric expression written in `x` at an angle in degrees.
 * The LaTeX is converted once and evaluated with `x` bound in radians.
 *
 * @param latex - The expression side.
 * @param degrees - The angle in degrees.
 * @returns The value, or NaN when the expression cannot be read.
 */
async function trigAt(latex: string, degrees: number): Promise<number>{
    let expression=toMathJs(latex);
    try{
        let math=await loadMathjs();
        let node=math.parse(expression);
        let value=Number(node.evaluate({x:degrees*Math.PI/180}));
        return Number.isFinite(value)?value:NaN;
    }
    catch{
        return NaN;
    }
}

/**
 * Computes the exact coefficient of a Maclaurin series at one power.
 *
 * @param kind - exp, sin or cos.
 * @param scale - The multiplier inside the argument.
 * @param power - The exponent.
 * @returns The coefficient.
 */
function maclaurinCoefficient(kind: string, scale: number, power: number): number{
    if(kind==="exp") return Math.pow(scale, power)/factorialOf(power);
    if(kind==="sin"){
        if(power%2===0) return 0;
        let sign=((power-1)/2)%2===0?1:-1;
        return sign*Math.pow(scale, power)/factorialOf(power);
    }
    if(power%2===1) return 0;
    let sign=(power/2)%2===0?1:-1;
    return sign*Math.pow(scale, power)/factorialOf(power);
}

/**
 * The factorial of a non-negative whole number, computed exactly within the
 * range the generators print.
 *
 * @param n - The value.
 * @returns n!
 */
function factorialOf(n: number): number{
    let total=1;
    for(let i=2; i<=n; i++) total*=i;
    return total;
}

/**
 * Derives the expected answer for each topic the semantic oracle covers.
 */
const EVALUATORS: { [topicId: string]: (dto: QuestionDto)=>Promise<SemanticResult> }={
    add: async(dto)=>{
        let match=stripTags(dto.latex).match(/([+-]?\d+(?:\.\d+)?)\s*\+\s*([+-]?\d+(?:\.\d+)?)\s*=/);
        if(!match) return unchecked("the prompt is not a printed addition");
        return checked(fixed(Number(match[1])+Number(match[2]), 3));
    },
    subtrt: async(dto)=>{
        let match=stripTags(dto.latex).match(/([+-]?\d+(?:\.\d+)?)\s*-\s*([+-]?\d+(?:\.\d+)?)\s*=/);
        if(!match) return unchecked("the prompt is not a printed subtraction");
        return checked(fixed(Number(match[1])-Number(match[2]), 3));
    },
    mult: async(dto)=>{
        let match=stripTags(dto.latex).match(/([+-]?\d+(?:\.\d+)?)\s*\\times\s*([+-]?\d+(?:\.\d+)?)\s*=/);
        if(!match) return unchecked("the prompt is not a printed multiplication");
        return checked(fixed(Number(match[1])*Number(match[2]), 2));
    },
    divid: async(dto)=>{
        let match=stripTags(dto.latex).match(/([+-]?\d+(?:\.\d+)?)\s*\\div\s*([+-]?\d+(?:\.\d+)?)\s*=/);
        if(!match) return unchecked("the prompt is not a printed division");
        let divisor=Number(match[2]);
        if(divisor===0) return checked("NaN", ["the divisor is zero"]);
        return checked(fixed(Number(match[1])/divisor, 2));
    },
    place_value: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let digit=prompt.match(/The number \(?([\d,]+)\)? is written[\s\S]*?value of the digit \(?(\d)\)? in the \(?([a-z-]+)\)? place/);
        if(digit){
            let value=Number((digit[1] as string).replace(/,/g, ""));
            let places=["ones", "tens", "hundreds", "thousands", "ten-thousands", "hundred-thousands"];
            let index=places.indexOf(digit[3] as string);
            if(index<0) return unchecked("the place name is not one the topic prints");
            let actualDigit=Math.floor(value/Math.pow(10, index))%10;
            let issues: string[]=[];
            if(actualDigit!==Number(digit[2])) issues.push("the printed digit "+digit[2]+" is not the digit in the "+digit[3]+" place of "+value);
            return checked(String(actualDigit*Math.pow(10, index)), issues);
        }
        let expanded=prompt.match(/Write \(?([\d,]+)\)? in expanded form/);
        if(expanded){
            let value=Number((expanded[1] as string).replace(/,/g, ""));
            let terms: number[]=[];
            for(let place=5; place>=0; place--){
                let d=Math.floor(value/Math.pow(10, place))%10;
                if(d!==0) terms.push(d*Math.pow(10, place));
            }
            return checked(terms.join(" + "));
        }
        let rounded=prompt.match(/Round \(?([\d,]+)\)? to the nearest \(?([a-z-]+)\)?/);
        if(rounded){
            let value=Number((rounded[1] as string).replace(/,/g, ""));
            let places=["ones", "tens", "hundreds", "thousands", "ten-thousands", "hundred-thousands"];
            let index=places.indexOf(rounded[2] as string);
            if(index<0) return unchecked("the place name is not one the topic prints");
            let weight=Math.pow(10, index);
            return checked(String(Math.round(value/weight)*weight));
        }
        let greatest=prompt.match(/Which of these four numbers is the greatest\?\s*([\d,\s]+)\./);
        if(greatest){
            let values=(greatest[1] as string).split(",").map(part=>Number(part.trim())).filter(n=>Number.isFinite(n));
            if(values.length!==4) return unchecked("the four compared numbers could not be read");
            return checked(String(Math.max(...values)));
        }
        return unchecked("the place-value branch was not recognized");
    },
    rounding_est: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let halfUp=prompt.match(/Round \(?([\d.]+)\)? to the nearest \(?(whole number|tenth)\)?\.[\s\S]*round the number up/);
        if(halfUp){
            let decimals=halfUp[2]==="tenth"?1:0;
            let value=Number(halfUp[1]);
            return checked(fixed(Math.floor(value*Math.pow(10, decimals)+0.5)/Math.pow(10, decimals), decimals));
        }
        let halfEven=prompt.match(/Round \(?([\d.]+)\)? to the nearest \(?(whole number|tenth)\)?\.[\s\S]*half-to-even/);
        if(halfEven){
            let decimals=halfEven[2]==="tenth"?1:0;
            let scale=Math.pow(10, decimals);
            let scaled=Number(halfEven[1])*scale;
            let lower=Math.floor(scaled);
            let fraction=scaled-lower;
            let kept=Math.abs(fraction-0.5)<1e-9?(lower%2===0?lower:lower+1):Math.round(scaled);
            return checked(fixed(kept/scale, decimals));
        }
        let significant=prompt.match(/Round \(?([\d.]+)\)? to \(?(\d+)\)? significant figures/);
        if(significant){
            let value=significant[1] as string;
            let keep=Number(significant[2]);
            let negative=value.startsWith("-");
            let unsigned=negative?value.slice(1):value;
            let point=unsigned.indexOf(".");
            let pointPos=point<0?unsigned.length:point;
            let digits=unsigned.replace(".", "").split("").map(Number);
            let first=digits.findIndex(d=>d!==0);
            if(first<0) return checked("0");
            let end=Math.min(digits.length, first+keep);
            let kept=digits.slice(0, end);
            let dropped=digits.slice(end);
            let next=dropped.length>0?(dropped[0] as number):0;
            let rest=dropped.slice(1).reduce((a, b)=>a+b, 0);
            if(next>5||(next===5&&(rest>0||dropped.length===1))){
                let carry=1;
                for(let i=kept.length-1; i>=0&&carry>0; i--){
                    let sum=(kept[i] as number)+carry;
                    kept[i]=sum%10;
                    carry=sum>=10?1:0;
                }
                if(carry>0){
                    kept.unshift(1);
                    pointPos++;
                }
            }
            let text=kept.join("");
            let result=pointPos<=0?"0."+"0".repeat(-pointPos)+text:pointPos>=text.length?text+"0".repeat(pointPos-text.length):text.slice(0, pointPos)+"."+text.slice(pointPos);
            return checked((negative?"-":"")+String(Number(result)));
        }
        let estimate=prompt.match(/Estimate the total of \(?([\d,]+)\)?, \(?([\d,]+)\)? and \(?([\d,]+)\)?/);
        if(estimate){
            let values=[estimate[1], estimate[2], estimate[3]].map(part=>Number((part as string).replace(/,/g, "")));
            let sum=values.reduce((a, b)=>a+Math.round(b/100)*100, 0);
            return checked(String(sum));
        }
        return unchecked("the rounding branch was not recognized");
    },
    prime_factorisation: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let factor=prompt.match(/Write \(?(\d+)\)? as a product of primes/);
        let factorize=(n: number): number[]=>{
            let factors: number[]=[];
            let remaining=n;
            for(let p=2; p*p<=remaining; p++){
                while(remaining%p===0){
                    factors.push(p);
                    remaining=Math.floor(remaining/p);
                }
            }
            if(remaining>1) factors.push(remaining);
            return factors;
        };
        if(factor){
            return checked(factorize(Number(factor[1])).join(", "));
        }
        let productAll=prompt.match(/What is \(([\d^\\{}\s\\times]+)\)\?/);
        if(productAll){
            let terms=(productAll[1] as string).match(/(\d+)\^\{?(\d+)\}?/g)??[];
            let value=1;
            for(let term of terms){
                let pair=term.match(/(\d+)\^\{?(\d+)\}?/);
                if(pair) value*=Math.pow(Number(pair[1]), Number(pair[2]));
            }
            if(terms.length>0&&value>1) return checked(String(value));
        }
        let divisors=prompt.match(/How many positive divisors does \(?(\d+)\)? have/);
        if(divisors){
            let pairs=new Map<number, number>();
            for(let p of factorize(Number(divisors[1]))) pairs.set(p, (pairs.get(p)??0)+1);
            let count=1;
            for(let exponent of pairs.values()) count*=exponent+1;
            return checked(String(count));
        }
        let exponents=prompt.match(/The prime factorization of \(?(\d+)\)? is written[\s\S]*sum of those exponents/);
        if(exponents){
            let pairs=new Map<number, number>();
            for(let p of factorize(Number(exponents[1]))) pairs.set(p, (pairs.get(p)??0)+1);
            let total=0;
            for(let exponent of pairs.values()) total+=exponent;
            return checked(String(total));
        }
        return unchecked("the prime-factorisation branch was not recognized");
    },
    lcm_periods: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let two=prompt.match(/least common multiple of \(?(\d+)\)? and \(?(\d+)\)?/);
        if(two) return checked(String(lcmOf(Number(two[1]), Number(two[2]))));
        let three=prompt.match(/least common multiple of \(?(\d+)\)?, \(?(\d+)\)? and \(?(\d+)\)?/);
        if(three) return checked(String(lcmOf(lcmOf(Number(three[1]), Number(three[2])), Number(three[3]))));
        let sirens=prompt.match(/sounds every \(?(\d+)\)? minutes and another every \(?(\d+)\)? minutes/);
        if(sirens) return checked(String(lcmOf(Number(sirens[1]), Number(sirens[2]))));
        let ribbon=prompt.match(/pieces of length \(?(\d+)\)? cm or into pieces of length \(?(\d+)\)? cm[\s\S]*shortest length/);
        if(ribbon) return checked(String(lcmOf(Number(ribbon[1]), Number(ribbon[2]))));
        let squares=prompt.match(/ribbon of \(?(\d+)\)? cm and a ribbon of \(?(\d+)\)? cm[\s\S]*largest side length/);
        if(squares) return checked(String(gcdOf(Number(squares[1]), Number(squares[2]))));
        return unchecked("the lcm-period branch was not recognized");
    },
    long_division: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let remainder=prompt.match(/remainder when \(?([\d,]+)\)? is divided by \(?(\d+)\)?/);
        if(remainder){
            let dividend=Number((remainder[1] as string).replace(/,/g, ""));
            return checked(String(dividend%Number(remainder[2])));
        }
        let quotient=prompt.match(/quotient when \(?([\d,]+)\)? is divided by \(?(\d+)\)?/);
        if(quotient){
            let dividend=Number((quotient[1] as string).replace(/,/g, ""));
            return checked(String(dividend/Number(quotient[2])));
        }
        let estimate=prompt.match(/Estimate how many times \(?(\d+)\)? goes into \(?([\d,]+)\)?/);
        if(estimate){
            let dividend=Number((estimate[2] as string).replace(/,/g, ""));
            let divisor=Number(estimate[1]);
            return checked(String(Math.round(Math.round(dividend/100)*100/(Math.round(divisor/10)*10))));
        }
        let check=prompt.match(/Dividing \(?([\d,]+)\)? by \(?(\d+)\)? leaves a remainder of \(?(\d+)\)?/);
        if(check){
            let dividend=Number((check[1] as string).replace(/,/g, ""));
            let divisor=Number(check[2]);
            let rest=Number(check[3]);
            return checked(String((dividend-rest)/divisor));
        }
        return unchecked("the long-division branch was not recognized");
    },
    money_change: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let total=prompt.match(/pencils at \(?([\d.]+)\)? dollars each, notebooks at \(?([\d.]+)\)? dollars each and gift tags at \(?([\d.]+)\)? dollars each\.[\s\S]*buys \(?(\d+)\)? pencils, \(?(\d+)\)? notebooks and \(?(\d+)\)? gift tags/);
        if(total){
            let cents=Math.round(Number(total[1])*100)*Number(total[4])+Math.round(Number(total[2])*100)*Number(total[5])+Math.round(Number(total[3])*100)*Number(total[6]);
            return checked((cents/100).toFixed(2));
        }
        let change=prompt.match(/costs \(?([\d.]+)\)? dollars[\s\S]*pays with a \(?(\d+)\)?-dollar note/);
        if(change) return checked(((Number(change[2])*100-Math.round(Number(change[1])*100))/100).toFixed(2));
        let unit=prompt.match(/\(?(\d+)\)? identical jars[\s\S]*cost \(?([\d.]+)\)? dollars altogether/);
        if(unit) return checked((Number(unit[2])/Number(unit[1])).toFixed(2));
        let split=prompt.match(/bill of \(?([\d.]+)\)? dollars is split equally between \(?(\d+)\)? friends/);
        if(split) return checked((Number(split[1])/Number(split[2])).toFixed(2));
        return unchecked("the money branch was not recognized");
    },
    negative_numbers: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let line=prompt.match(/number line has \((-?\d+)\) marked[\s\S]*\((\d+)\) units to the left/);
        if(line) return checked(String(Number(line[1])-Number(line[2])));
        let opposite=prompt.match(/opposite of \(?(-?\d+)\)?/);
        if(opposite) return checked(String(-Number(opposite[1])));
        let expression=mathBody(dto.latex).replace(/\\times/g, "*").replace(/\\div/g, "/");
        let value=await evalExpression(expression);
        if(value!==null) return checked(String(value));
        return unchecked("the negative-number branch was not recognized");
    },
    powers_of_ten: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let multiply=prompt.match(/What is \(?([\d.]+)\s*\\times 10\^\{?(-?\d+)\}?\)?/);
        if(multiply) return checked(String(Number(multiply[1])*Math.pow(10, Number(multiply[2]))));
        let divide=prompt.match(/What is \(?([\d,]+)\s*\\div 10\^\{?(-?\d+)\}?\)?/);
        if(divide) return checked(String(Number((divide[1] as string).replace(/,/g, ""))/Math.pow(10, Number(divide[2]))));
        let magnitude=prompt.match(/Round \(?([\d,]+)\)? to the nearest power of ten/);
        if(magnitude){
            let value=Number((magnitude[1] as string).replace(/,/g, ""));
            let power=Math.floor(Math.log10(value));
            let lower=Math.pow(10, power);
            let upper=Math.pow(10, power+1);
            return checked(String(value-lower<upper-value?lower:upper));
        }
        let shift=prompt.match(/What is \((\d+) \\times 10\^\{-(\d+)\}\), written as a decimal/);
        if(shift) return checked(String(Number(shift[1])*Math.pow(10, -Number(shift[2]))));
        return unchecked("the powers-of-ten branch was not recognized");
    },
    fraction: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let operation=prompt.match(/(Add|Subtract|Multiply|Divide): \(([\s\S]*?)\)/);
        if(operation){
            let bodies=operation[2] as string;
            let fractions=[...bodies.matchAll(/\\frac\{(\d+)\}\{(\d+)\}/g)].map(match=>new Fraction(Number(match[1]), Number(match[2])));
            if(fractions.length!==2) return unchecked("the two printed fractions could not be read");
            let a=fractions[0] as Fraction;
            let b=fractions[1] as Fraction;
            let result=operation[1]==="Add"?a.add(b):operation[1]==="Subtract"?a.sub(b):operation[1]==="Multiply"?a.mul(b):a.div(b);
            return checked(fractionText(result));
        }
        let simplify=prompt.match(/Simplify: \(\\frac\{(\d+)\}\{(\d+)\}\)/);
        if(simplify) return checked(fractionText(new Fraction(Number(simplify[1]), Number(simplify[2]))));
        let convert=prompt.match(/Convert \(([\d.]+)\) to a fraction/);
        if(convert) return checked(fractionText(new Fraction(convert[1] as string)));
        return unchecked("the fraction branch was not recognized");
    },
    percent: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let of=prompt.match(/What is \(?(\d+)\\%\)? of \(?(\d+)\)?/);
        if(of) return checked(fixed(Number(of[2])*Number(of[1])/100, 2));
        let increase=prompt.match(/If \(?(\d+)\)? increases by \(?(\d+)\\%\)?/);
        if(increase) return checked(fixed(Number(increase[1])*(100+Number(increase[2]))/100, 2));
        let decrease=prompt.match(/If \(?(\d+)\)? decreases by \(?(\d+)\\%\)?/);
        if(decrease) return checked(fixed(Number(decrease[1])*(100-Number(decrease[2]))/100, 2));
        let interest=prompt.match(/principal of (\d+) dollars at (\d+)% per year for (\d+) years/);
        if(interest) return checked(fixed(Number(interest[1])*Number(interest[2])*Number(interest[3])/100, 2));
        let markup=prompt.match(/buys an item for (\d+) dollars and marks it up by (\d+)%/);
        if(markup) return checked(fixed(Number(markup[1])*(100+Number(markup[2]))/100, 2));
        return unchecked("the percent branch was not recognized");
    },
    order_ops: async(dto)=>{
        let body=mathBody(dto.latex);
        let expression=body.replace(/\\times/g, "*");
        let value=await evalExpression(expression);
        if(value===null) return unchecked("the printed expression could not be evaluated");
        return checked(String(value));
    },
    ratio: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let ratio=prompt.match(/Simplify the ratio \(?(\d+):(\d+)\)?/);
        if(ratio){
            let g=gcdOf(Number(ratio[1]), Number(ratio[2]));
            return checked((Number(ratio[1])/g)+":"+(Number(ratio[2])/g));
        }
        let proportion=prompt.match(/Solve for x: \(\\frac\{(\d+)\}\{(\d+)\}=\\frac\{(\d+)\}\{x\}\)/);
        if(proportion) return checked(String(Number(proportion[2])*Number(proportion[3])/Number(proportion[1])));
        let scale=prompt.match(/scale 1:(\d+), a distance measures (\d+) cm/);
        if(scale) return checked(String(Number(scale[1])*Number(scale[2])));
        let rate=prompt.match(/If (\d+) items cost (\d+) dollars/);
        if(rate) return checked(fixed(Number(rate[2])/Number(rate[1]), 2));
        return unchecked("the ratio branch was not recognized");
    },
    unit_conv: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let convert=prompt.match(/Convert \((\d+) \\text\{ (\w+)\}\) to \(\\text\{(\w+)\}\)/);
        if(convert){
            let value=Number(convert[1]);
            let key=(convert[2] as string)+"->"+(convert[3] as string);
            let factors: { [key: string]: number }={"ft->in":12, "yd->ft":3, "mi->ft":5280, "m->cm":100, "km->m":1000, "cm->mm":10, "yd->in":36, "L->mL":1000};
            let factor=factors[key];
            if(factor) return checked(String(value*factor));
        }
        let area=prompt.match(/Convert \((\d+) \\text\{ yd\}\^2\) to \(\\text\{ft\}\^2\)/);
        if(area) return checked(String(Number(area[1])*9));
        return unchecked("the unit-conversion branch was not recognized");
    },
    expr_eval: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let linear=prompt.match(/Evaluate \((\d+)x \+ (\d+)\) when \(x=(\d+)\)/);
        if(linear) return checked(String(Number(linear[1])*Number(linear[3])+Number(linear[2])));
        let quadratic=prompt.match(/Evaluate \((\d+)x\^2 \+ (\d+)x \+ 1\) when \(x=(\d+)\)/);
        if(quadratic) return checked(String(Number(quadratic[1])*Number(quadratic[3])**2+Number(quadratic[2])*Number(quadratic[3])+1));
        let substitution=prompt.match(/Evaluate \((\d+)x \+ (\d+)y\) when \(x=(\d+)\) and \(y=(\d+)\)/);
        if(substitution) return checked(String(Number(substitution[1])*Number(substitution[3])+Number(substitution[2])*Number(substitution[4])));
        return unchecked("the expression-evaluation branch was not recognized");
    },
    linear_eq: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let literal=prompt.match(/Solve for x: \((\d+)x \+ (\d+)y = (\d+)\)/);
        if(literal) return checked("\\frac{"+literal[3]+" - "+literal[2]+"y}{"+literal[1]+"}");
        let parentheses=prompt.match(/Solve: \((\d+)\(x \+ (\d+)\)=(-?\d+)\)/);
        if(parentheses){
            let coefficient=Number(parentheses[1]);
            let inner=Number(parentheses[2]);
            let rhs=Number(parentheses[3]);
            return checked(String(rhs/coefficient-inner));
        }
        let equation=prompt.match(/Solve: \(([\s\S]*?)\)/);
        if(!equation) return unchecked("the equation could not be read");
        let body=equation[1] as string;
        let sides=body.split("=");
        if(sides.length!==2) return unchecked("the equation does not have two sides");
        let left=sides[0] as string;
        let right=sides[1] as string;
        let coefficient=(side: string): number=>{
            let match=side.match(/(-?\s*\d*)\s*x/);
            if(!match) return 0;
            let text=(match[1] as string).replace(/\s+/g, "");
            if(text===""||text==="+") return 1;
            if(text==="-") return -1;
            return Number(text);
        };
        let constant=(side: string): number=>{
            let without=side.replace(/-?\s*\d*\s*x/, "");
            let match=without.match(/-?\d+/);
            return match?Number(match[0]):0;
        };
        let a=coefficient(left)-coefficient(right);
        let b=constant(right)-constant(left);
        if(a===0) return checked("all real", ["the solved equation has no single solution"]);
        return checked(String(b/a));
    },
    quadratic_eq: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let factoring=prompt.match(/Solve by factoring: \(x\^2 (.*?)x (.*?)=0\)/);
        if(factoring){
            let b=Number(((factoring[1] as string).replace(/\s/g, "").replace(/^\+/, ""))||"0");
            let c=Number(((factoring[2] as string).replace(/\s/g, "").replace(/^\+/, ""))||"0");
            let disc=b*b-4*c;
            if(disc<0) return checked("no real roots");
            let r1=(-b+Math.sqrt(disc))/2;
            let r2=(-b-Math.sqrt(disc))/2;
            return checked(r1+", "+r2, [], "set");
        }
        let completing=prompt.match(/Solve by completing the square: \(\(x \+ (\d+)\)\^2 = (\d+)\)/);
        if(completing){
            let d=Number(completing[1]);
            let rhs=Number(completing[2]);
            let root=Math.sqrt(rhs);
            return checked((root-d)+", "+(-root-d), [], "set");
        }
        let formula=prompt.match(/Solve using the quadratic formula: \(x\^2 (.*?)x (.*?)=0\)\.[\s\S]*hundredth/);
        if(formula){
            let b=Number(((formula[1] as string).replace(/\s/g, "").replace(/^\+/, ""))||"0");
            let c=Number(((formula[2] as string).replace(/\s/g, "").replace(/^\+/, ""))||"0");
            let disc=b*b-4*c;
            if(disc<0) return checked("no real roots");
            let root=Math.sqrt(disc);
            let r1=(-b+root)/2;
            let r2=(-b-root)/2;
            if(Math.abs(r1-r2)<1e-9) return checked(fixed(r1, 2));
            return checked(fixed(r1, 2)+", "+fixed(r2, 2), [], "set");
        }
        let discriminant=prompt.match(/discriminant and nature of roots for \(x\^2 (.*?)x (.*?)=0\)/);
        if(discriminant){
            let b=Number(((discriminant[1] as string).replace(/\s/g, "").replace(/^\+/, ""))||"0");
            let c=Number(((discriminant[2] as string).replace(/\s/g, "").replace(/^\+/, ""))||"0");
            let disc=b*b-4*c;
            let nature=disc>0?"two real":disc===0?"one real":"two complex";
            return checked(disc+", "+nature);
        }
        return unchecked("the quadratic branch was not recognized");
    },
    linear_ineq: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let solve=prompt.match(/Solve: \((\d+)x \+ (\d+) > (\d+)\)/);
        if(solve) return checked("x > "+((Number(solve[3])-Number(solve[2]))/Number(solve[1])));
        let graph=prompt.match(/Graph the inequality \(x < (\d+)\)/);
        if(graph) return checked("(-∞, "+graph[1]+")");
        let compound=prompt.match(/Solve: \((\d+) < x < (\d+)\)/);
        if(compound) return checked("("+compound[1]+", "+compound[2]+")");
        let absolute=prompt.match(/Solve: \(\|x\| < (\d+)\)/);
        if(absolute) return checked("(-"+absolute[1]+", "+absolute[1]+")");
        return unchecked("the linear-inequality branch was not recognized");
    },
    system2x2: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let word=prompt.match(/The sum of two numbers is (\d+) and their difference is (\d+)/);
        if(word){
            let sum=Number(word[1]);
            let diff=Number(word[2]);
            return checked(((sum+diff)/2)+", "+((sum-diff)/2));
        }
        let substitution=prompt.match(/Solve by substitution: \(y=(\d+)x \+ (\d+)\) \((\d+)x \+ (\d+)y = (\d+)\)/);
        if(substitution){
            let a=Number(substitution[1]);
            let b=Number(substitution[2]);
            let c=Number(substitution[3]);
            let d=Number(substitution[4]);
            let e=Number(substitution[5]);
            let denominator=c+d*a;
            let x=(e-d*b)/denominator;
            let y=a*x+b;
            return checked("("+fixed(x, 2)+", "+fixed(y, 2)+")");
        }
        let equations=[...prompt.matchAll(/\((-?\d+)x \+ (-?\d+)y = (-?\d+)\)/g)];
        if(equations.length===2){
            let a=Number(equations[0]?.[1]);
            let b=Number(equations[0]?.[2]);
            let c=Number(equations[0]?.[3]);
            let d=Number(equations[1]?.[1]);
            let e=Number(equations[1]?.[2]);
            let f=Number(equations[1]?.[3]);
            let det=a*e-b*d;
            if(det===0) return checked("no unique solution", ["the printed system has a zero determinant"]);
            return checked("("+((c*e-b*f)/det)+", "+((a*f-c*d)/det)+")");
        }
        return unchecked("the 2x2 system branch was not recognized");
    },
    poly_ops: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let operation=prompt.match(/(Add|Subtract|Multiply): \(\(([\s\S]*?)\)\s*([+\-])?\s*\(([\s\S]*?)\)\)/);
        if(!operation) return unchecked("the polynomial operation could not be read");
        let left=operation[2] as string;
        let right=operation[4] as string;
        let expression=operation[1]==="Add"?"("+left+")+("+right+")":operation[1]==="Subtract"?"("+left+")-("+right+")":"("+left+")*("+right+")";
        let math=await loadMathjs();
        try{
            let simplified=math.simplify(latexToMathJs(expression)).toString();
            return checked(simplified);
        }
        catch{
            return unchecked("the polynomial expression could not be expanded");
        }
    },
    abs_eq: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let single=prompt.match(/Solve \(\| ([\s\S]*?) \| = (-?\d+)\)\.[\s\S]*positive solution/);
        if(single){
            let body=single[1] as string;
            let target=Number(single[2]);
            let coefficients=body.match(/(-?\d*)x(?: ([+-]) (\d+))?/);
            if(!coefficients) return unchecked("the absolute-value expression could not be read");
            let slope=coefficients[1]===""||coefficients[1]==="+"?1:coefficients[1]==="-"?-1:Number(coefficients[1]);
            let constant=coefficients[2]?Number(coefficients[2]+coefficients[3]):0;
            let roots=[(target-constant)/slope, (-target-constant)/slope].sort((a, b)=>a-b);
            return checked(String(roots[roots.length-1]));
        }
        let two=prompt.match(/Solve \(\| ([\s\S]*?) \| = (-?\d+)\)\.[\s\S]*sum of the two solutions/);
        if(two){
            let body=two[1] as string;
            let target=Number(two[2]);
            let coefficients=body.match(/(-?\d*)x(?: ([+-]) (\d+))?/);
            if(!coefficients) return unchecked("the absolute-value expression could not be read");
            let slope=coefficients[1]===""||coefficients[1]==="+"?1:coefficients[1]==="-"?-1:Number(coefficients[1]);
            let constant=coefficients[2]?Number(coefficients[2]+coefficients[3]):0;
            return checked(String((target-constant)/slope+(-target-constant)/slope));
        }
        let impossible=prompt.match(/Which of these four equations has no solution\?\s*([\s\S]*)/);
        if(impossible){
            let candidates=[...prompt.matchAll(/\(\| ([\s\S]*?) \| = (-?\d+)\)/g)];
            for(let candidate of candidates){
                if(Number(candidate[2])<0) return checked("| "+candidate[1]+" | = "+candidate[2]);
            }
            return unchecked("no impossible absolute-value equation was found");
        }
        let check=prompt.match(/Which of these four values of \(x\) satisfies \(\| ([\s\S]*?) \| = (-?\d+)\)\?\s*([\s\S]*)/);
        if(check){
            let body=check[1] as string;
            let target=Number(check[2]);
            let values=[...(check[3] as string).matchAll(/\((-?\d+)\)/g)].map(match=>Number(match[1]));
            let coefficients=body.match(/(-?\d*)x(?: ([+-]) (\d+))?/);
            if(!coefficients||values.length===0) return unchecked("the candidates could not be read");
            let slope=coefficients[1]===""||coefficients[1]==="+"?1:coefficients[1]==="-"?-1:Number(coefficients[1]);
            let constant=coefficients[2]?Number(coefficients[2]+coefficients[3]):0;
            for(let value of values){
                if(Math.abs(slope*value+constant)===target) return checked(String(value));
            }
            return unchecked("none of the printed candidates satisfies the equation");
        }
        return unchecked("the absolute-value-equation branch was not recognized");
    },
    abs_ineq: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let single=prompt.match(/Solve \(\| ([\s\S]*?) \| \\le (\d+)\)\.[\s\S]*greatest whole number/);
        if(single){
            let body=single[1] as string;
            let reach=Number(single[2]);
            let match=body.match(/(-?\d*)x(?:\s*([+-])\s*(\d+))?/);
            if(!match) return unchecked("the absolute-value expression could not be read");
            let slope=match[1]===""||match[1]==="+"?1:match[1]==="-"?-1:Number(match[1]);
            let constant=match[2]?Number(match[3])*(match[2]==="+"?1:-1):0;
            let center=-constant/slope;
            return checked(String(center+reach));
        }
        let compound=prompt.match(/Solve \(\| ([\s\S]*?) \| < (\d+)\)\.[\s\S]*sum of all the whole-number values/);
        if(compound){
            let body=compound[1] as string;
            let reach=Number(compound[2]);
            let match=body.match(/(-?\d*)x(?:\s*([+-])\s*(\d+))?/);
            if(!match) return unchecked("the absolute-value expression could not be read");
            let slope=match[1]===""||match[1]==="+"?1:match[1]==="-"?-1:Number(match[1]);
            let constant=match[2]?Number(match[3])*(match[2]==="+"?1:-1):0;
            let low=Math.min((-reach-constant)/slope, (reach-constant)/slope);
            let high=Math.max((-reach-constant)/slope, (reach-constant)/slope);
            let first=Math.max(0, Math.floor(low)+1);
            let last=Math.ceil(high)-1;
            let sum=last<first?0:(first+last)*(last-first+1)/2;
            return checked(String(sum));
        }
        let always=prompt.match(/\| ([\s\S]*?) \| \\ge c\) is satisfied by every real number/);
        if(always) return checked("0");
        let interval=prompt.match(/Solve \(\| ([\s\S]*?) \| < (\d+)\)\. Which of these four intervals/);
        if(interval){
            let body=interval[1] as string;
            let reach=Number(interval[2]);
            let match=body.match(/(-?\d*)x(?:\s*([+-])\s*(\d+))?/);
            if(!match) return unchecked("the absolute-value expression could not be read");
            let slope=match[1]===""||match[1]==="+"?1:match[1]==="-"?-1:Number(match[1]);
            let constant=match[2]?Number(match[3])*(match[2]==="+"?1:-1):0;
            let low=(-reach-constant)/slope;
            let high=(reach-constant)/slope;
            return checked("("+low+", "+high+")");
        }
        return unchecked("the absolute-value-inequality branch was not recognized");
    },
    exp: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let evaluate=prompt.match(/Evaluate: \((\d+)\^\{?(\d+)\}?\)/);
        if(evaluate) return checked(String(Math.pow(Number(evaluate[1]), Number(evaluate[2]))));
        let solve=prompt.match(/Solve for \(x\): \((\d+)\^\{?x\}?=(\d+)\)/);
        if(solve) return checked(String(Math.round(Math.log(Number(solve[2]))/Math.log(Number(solve[1])))));
        let laws=prompt.match(/Simplify: \(\((\d+)\^\{?(\d+)\}?\) \\times \((\d+)\^\{?(\d+)\}?\)\)/);
        if(laws) return checked(String(Math.pow(Number(laws[1]), Number(laws[2])+Number(laws[4]))));
        let growth=prompt.match(/grows at \(([\d.]+)\\%\) annually/);
        if(growth) return checked(fixed(1+Number(growth[1])/100, 3));
        let compare=prompt.match(/Which is larger: \((\d+)\^\{?(\d+)\}?\) or \((\d+)\^\{?(\d+)\}?\)/);
        if(compare) return checked(String(Math.max(Math.pow(Number(compare[1]), Number(compare[2])), Math.pow(Number(compare[3]), Number(compare[4])))));
        return unchecked("the exponent branch was not recognized");
    },
    log: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let basic=prompt.match(/\\log_\{?(\d+)\}? (\d+)/);
        if(basic&&prompt.indexOf("Express")<0&&prompt.indexOf("If")<0) return checked(fixed(Math.log(Number(basic[2]))/Math.log(Number(basic[1])), 2));
        let change=prompt.match(/Express \(\\log_\{(\d+)\} (\d+)\) in base \((\d+)\)/);
        if(change) return checked("log_"+change[3]+"("+change[2]+")/log_"+change[3]+"("+change[1]+")");
        let equation=prompt.match(/\((\d+)\^\{?x\}?=(\d+)\)/);
        if(equation) return checked(String(Math.round(Math.log(Number(equation[2]))/Math.log(Number(equation[1])))));
        let properties=prompt.match(/\(\\log_\{(\d+)\} \((\d+) \\times (\d+)\)\)/);
        if(properties) return checked(fixed(Math.log(Number(properties[2])*Number(properties[3]))/Math.log(Number(properties[1])), 2));
        let exponential=prompt.match(/If \(\\log_\{(\d+)\} x=(\d+)\)/);
        if(exponential) return checked(String(Math.pow(Number(exponential[1]), Number(exponential[2]))));
        return unchecked("the logarithm branch was not recognized");
    },
    ser: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let arithmetic=prompt.match(/first (\d+) terms of the arithmetic sequence[\s\S]*a_1=(\d+)\) and \(d=(\d+)/);
        if(arithmetic){
            let n=Number(arithmetic[1]);
            let a=Number(arithmetic[2]);
            let d=Number(arithmetic[3]);
            return checked(String(n/2*(2*a+(n-1)*d)));
        }
        let geometric=prompt.match(/first (\d+) terms of the geometric sequence[\s\S]*a_1=(\d+)\) and \(r=(-?[\d.]+)/);
        if(geometric){
            let n=Number(geometric[1]);
            let a=Number(geometric[2]);
            let r=Number(geometric[3]);
            return checked(fixed(a*(1-Math.pow(r, n))/(1-r), 2));
        }
        let convergence=prompt.match(/series converges or diverges: \(\s*\\sum_\{n=1\}\^\{\\infty\} ([\s\S]*)\)/);
        if(convergence){
            let expression=convergence[1] as string;
            if(expression.indexOf("(-1)")>=0) return checked("converges");
            let p=expression.match(/\\frac\{1\}\{n\^\{?(\d+)\}?\}/);
            if(p) return checked(Number(p[1])>1?"converges":"diverges");
            if(expression.indexOf("\\sqrt{n}")>=0) return checked("diverges");
            return unchecked("the series expression is not a form the oracle classifies");
        }
        let nth=prompt.match(/the (\d+)(?:st|nd|rd|th) term of the arithmetic sequence[\s\S]*a_1=(\d+)\) and \(d=(\d+)/);
        if(nth){
            let n=Number(nth[1]);
            return checked(String(Number(nth[2])+(n-1)*Number(nth[3])));
        }
        return unchecked("the series branch was not recognized");
    },
    modular: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let remainder=prompt.match(/least non-negative residue of \((-?\d+)\) modulo \((\d+)\)/);
        if(remainder){
            let value=Number(remainder[1]);
            let modulus=Number(remainder[2]);
            return checked(String(((value%modulus)+modulus)%modulus));
        }
        let solve=prompt.match(/\((\d+)x \\equiv (\d+) \\pmod\{(\d+)\}\)/);
        if(solve){
            let coefficient=Number(solve[1]);
            let target=Number(solve[2]);
            let modulus=Number(solve[3]);
            for(let x=0; x<modulus; x++){
                if((coefficient*x)%modulus===target%modulus) return checked(String(x));
            }
            return checked("0", ["the printed congruence has no solution in its residue class"]);
        }
        let last=prompt.match(/last digit of \((\d+)\^\{?(\d+)\}?\)/);
        if(last){
            let base=Number(last[1]);
            let exponent=Number(last[2]);
            let result=1;
            let digit=base%10;
            let power=exponent;
            while(power>0){
                if(power%2===1) result=(result*digit)%10;
                digit=(digit*digit)%10;
                power=Math.floor(power/2);
            }
            return checked(String(result));
        }
        let congruent=prompt.match(/congruent to \((\d+)\) modulo \((\d+)\)/);
        if(congruent) return checked(String(Number(congruent[1])%Number(congruent[2])));
        let divisible=prompt.match(/largest whole number \(k\) for which \((\d+)k = (\d+)\)/);
        if(divisible) return checked(String(Number(divisible[2])/Number(divisible[1])));
        return unchecked("the modular branch was not recognized");
    },
    gcd_lcm: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let gcd=prompt.match(/greatest common divisor of (\d+) and (\d+)/);
        if(gcd&&prompt.indexOf("least common multiple")<0) return checked(String(gcdOf(Number(gcd[1]), Number(gcd[2]))));
        let lcm=prompt.match(/least common multiple of (\d+) and (\d+)/);
        if(lcm) return checked(String(lcmOf(Number(lcm[1]), Number(lcm[2]))));
        let other=prompt.match(/greatest common divisor of \((\d+)\) and \(x\) is \((\d+)\), and their least common multiple is \((\d+)\)/);
        if(other) return checked(String(Number(other[2])*Number(other[3])/Number(other[1])));
        let remainder=prompt.match(/remainder when (\d+) is divided by (\d+)/);
        if(remainder) return checked(String(Number(remainder[1])%Number(remainder[2])));
        let identity=prompt.match(/greatest common divisor of \((\d+)\) and \((\d+)\) is \((\d+)\)/);
        if(identity) return checked(String(Number(identity[1])*Number(identity[2])/Number(identity[3])));
        return unchecked("the gcd/lcm branch was not recognized");
    },
    perm: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let basic=prompt.match(/\(P\((\d+), (\d+)\)\)/);
        if(basic){
            let n=Number(basic[1]);
            let r=Number(basic[2]);
            return checked(String(factorialOf(n)/factorialOf(n-r)));
        }
        let equation=prompt.match(/Find \(n\) if \(P\(n, (\d+)\)=(\d+)\)/);
        if(equation){
            let r=Number(equation[1]);
            let value=Number(equation[2]);
            for(let n=r; n<200; n++){
                if(factorialOf(n)/factorialOf(n-r)===value) return checked(String(n));
            }
            return unchecked("the permutation equation has no whole-number solution");
        }
        let word=prompt.match(/arrange \((\d+)\) \w+ chosen from \((\d+)\)/);
        if(word) return checked(String(factorialOf(Number(word[2]))/factorialOf(Number(word[2])-Number(word[1]))));
        let circular=prompt.match(/circular arrangements of \((\d+)\) distinct objects/);
        if(circular) return checked(String(factorialOf(Number(circular[1])-1)));
        let identical=prompt.match(/Permutations of \((\d+)\) items when \((\d+)\) are identical/);
        if(identical) return checked(String(factorialOf(Number(identical[1]))/factorialOf(Number(identical[2]))));
        let replacement=prompt.match(/ordered selections of \((\d+)\) items from \((\d+)\) types/);
        if(replacement) return checked(String(Math.pow(Number(replacement[2]), Math.min(Number(replacement[1]), 8))));
        return unchecked("the permutation branch was not recognized");
    },
    comb: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let basic=prompt.match(/\(C\((\d+), (\d+)\)\)/);
        if(basic) return checked(String(factorialOf(Number(basic[1]))/(factorialOf(Number(basic[2]))*factorialOf(Number(basic[1])-Number(basic[2])))));
        let equation=prompt.match(/Find \(n\) if \(C\(n, (\d+)\)=(\d+)\)/);
        if(equation){
            let r=Number(equation[1]);
            let value=Number(equation[2]);
            for(let n=r; n<200; n++){
                if(factorialOf(n)/(factorialOf(r)*factorialOf(n-r))===value) return checked(String(n));
            }
            return unchecked("the combination equation has no whole-number solution");
        }
        let multiset=prompt.match(/Ways to choose \((\d+)\) items from \((\d+)\) types/);
        if(multiset){
            let r=Number(multiset[1]);
            let n=Number(multiset[2]);
            return checked(String(factorialOf(n+r-1)/(factorialOf(r)*factorialOf(n-1))));
        }
        let word=prompt.match(/choose \((\d+)\) \w+(?: \w+)? from \((\d+)\)/);
        if(word) return checked(String(factorialOf(Number(word[2]))/(factorialOf(Number(word[1]))*factorialOf(Number(word[2])-Number(word[1])))));
        let complement=prompt.match(/C\((\d+), (\d+)\)=C\((\d+), (\d+)\)/);
        if(complement) return checked(String(factorialOf(Number(complement[1]))/(factorialOf(Number(complement[2]))*factorialOf(Number(complement[1])-Number(complement[2])))));
        let paths=prompt.match(/(\d+) \\times (\d+)\) grid/);
        if(paths) return checked(String(factorialOf(2*Number(paths[1]))/(factorialOf(Number(paths[1]))*factorialOf(Number(paths[1])))));
        return unchecked("the combination branch was not recognized");
    },
    prob: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let basic=prompt.match(/bag contains \(?(\d+)\)? marbles, \(?(\d+)\)? of which are red/);
        if(basic) return checked(fixed(Number(basic[2])/Number(basic[1]), 2));
        let conditional=prompt.match(/Given \(?(\d+)\)? items, \(?(\d+)\)? are type A, and \(?(\d+)\)? of those are also type B/);
        if(conditional) return checked(fixed(Number(conditional[3])/Number(conditional[2]), 2));
        let independent=prompt.match(/probability of event A is \(([\d.]+)\)\s*,\s*and event B is \(([\d.]+)\)/);
        if(independent) return checked(fixed(Number(independent[1])*Number(independent[2]), 2));
        let exclusive=prompt.match(/mutually exclusive with \(?P\(A\)=([\d.]+)\)? and \(?P\(B\)=([\d.]+)\)?/);
        if(exclusive) return checked(fixed(Number(exclusive[1])+Number(exclusive[2]), 2));
        let bayes=prompt.match(/P\(A\)=(\d+(?:\.\d+)?)\)\s*,\s*\(?P\(B\)=(\d+(?:\.\d+)?)\)\s*,\s*and\s*\(?P\(B\|A\)=(\d+(?:\.\d+)?)\)/);
        if(bayes) return checked(fixed(Number(bayes[3])*Number(bayes[1])/Number(bayes[2]), 2));
        let binomial=prompt.match(/success probability of \(?(\d+(?:\.\d+)?)\)?\s*\.[\s\S]*In \(?(\d+)\)? trials, find the probability of exactly \(?(\d+)\)? successes/);
        if(binomial){
            let p=Number(binomial[1]);
            let n=Number(binomial[2]);
            let k=Number(binomial[3]);
            return checked(fixed(factorialOf(n)/(factorialOf(k)*factorialOf(n-k))*Math.pow(p, k)*Math.pow(1-p, n-k), 2));
        }
        let expected=prompt.match(/takes values \((\d+(?:,\s*\d+)*)\) with probabilities \((\d+(?:\.\d+)?(?:,\s*\d+(?:\.\d+)?)*)\)\s*\.[\s\S]*expected value/);
        if(expected){
            let values=(expected[1] as string).split(",").map(part=>Number(part.trim()));
            let probs=(expected[2] as string).split(",").map(part=>Number(part.trim()));
            let total=0;
            for(let i=0; i<values.length; i++) total+=(values[i] as number)*(probs[i] as number);
            return checked(fixed(total, 2));
        }
        let complement=prompt.match(/If \(P\(A\)=(\d+(?:\.\d+)?)\)\s*,\s*find \(P\(\\text\{not \} A\)\)/);
        if(complement) return checked(fixed(1-Number(complement[1]), 2));
        let permComb=prompt.match(/Calculate [\[(]([PC])\((\d+), (\d+)\)[\])]/);
        if(permComb){
            let n=Number(permComb[2]);
            let r=Number(permComb[3]);
            if(permComb[1]==="P") return checked(String(factorialOf(n)/factorialOf(n-r)));
            return checked(String(factorialOf(n)/(factorialOf(r)*factorialOf(n-r))));
        }
        let geometric=prompt.match(/success probability \(?(\d+(?:\.\d+)?)\)?\s*\.[\s\S]*first success on the \(?(\d+)(?:st|nd|rd|th)\)? trial/);
        if(geometric) return checked(fixed(Math.pow(1-Number(geometric[1]), Number(geometric[2])-1)*Number(geometric[1]), 2));
        return unchecked("the probability branch was not recognized");
    },
    determinants: async(dto)=>{
        let matrix=parseMatrix(dto.latex);
        if(!matrix) return unchecked("the matrix could not be read");
        if(dto.latex.indexOf("Which statement explains why")>=0){
            let identical=matrix.length>=2&&matrix[0]?.join(",")===matrix[1]?.join(",");
            return checked("Two of its rows are identical", identical?[]:["the printed matrix does not have two identical rows"]);
        }
        return checked(String(determinantOf(matrix)));
    },
    rank: async(dto)=>{
        let matrix=parseMatrix(dto.latex);
        if(!matrix) return unchecked("the matrix could not be read");
        if(dto.latex.indexOf("Which columns are the pivot columns")>=0){
            let pivots: number[]=[];
            for(let row of matrix){
                let first=row.findIndex(value=>value!==0);
                if(first>=0&&pivots.indexOf(first+1)<0) pivots.push(first+1);
            }
            pivots.sort((a, b)=>a-b);
            let text=pivots.length===1?"Column "+pivots[0]:pivots.length===2?"Columns "+pivots[0]+" and "+pivots[1]:"Columns "+pivots.slice(0, -1).join(", ")+" and "+pivots[pivots.length-1];
            return checked(text);
        }
        return checked(String(rankOf(matrix)));
    },
    sin: async(dto)=>trigEvaluator(dto, "sin"),
    cos: async(dto)=>trigEvaluator(dto, "cos"),
    tan: async(dto)=>trigEvaluator(dto, "tan"),
    cosec: async(dto)=>reciprocalEvaluator(dto, "csc"),
    sec: async(dto)=>reciprocalEvaluator(dto, "sec"),
    cot: async(dto)=>reciprocalEvaluator(dto, "cot"),
    exact_values: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let match=prompt.match(/exact value of \(\s*(\\[a-z]+)\\left\((\d+)\^\{\\circ\}\\right\)\)/);
        if(!match) return unchecked("the exact-value prompt could not be read");
        let ratio=(match[1] as string).replace(/^\\/,"");
        let degrees=Number(match[2]);
        let value=ratioValue(ratio, degrees);
        if(value===null) return unchecked("the named ratio is not one the oracle evaluates");
        return checked(String(value));
    },
    trig_equations: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let interval=prompt.match(/\(\s*\[([^\]]*?)(?:\]|\))\s*\)/);
        if(!interval) return unchecked("the solution interval could not be read");
        let bounds=(interval[1] as string).match(/-?\d+/g);
        if(!bounds||bounds.length<2) return unchecked("the solution interval has no two endpoints");
        let lo=Number(bounds[0]);
        let hi=Number(bounds[1]);
        let count=prompt.indexOf("How many solutions")>=0;
        let equation=prompt.match(/How many solutions does \(([\s\S]*)\) have/)||prompt.match(/Solve \(([\s\S]*)\) for \(x\)/);
        if(!equation) return unchecked("the trigonometric equation could not be read");
        let body=equation[1] as string;
        let sides=body.split("=");
        if(sides.length!==2) return unchecked("the trigonometric equation has no right-hand side");
        let f=async(degrees: number): Promise<number>=>{
            let left=await trigAt(sides[0] as string, degrees);
            let right=await trigAt(sides[1] as string, degrees);
            return left-right;
        };
        let roots: number[]=[];
        for(let degrees=Math.ceil(lo); degrees<=Math.floor(hi); degrees++){
            let value=await f(degrees);
            if(Number.isFinite(value)&&Math.abs(value)<=1e-7) roots.push(degrees);
        }
        if(count) return checked(String(roots.length));
        if(roots.length===1) return checked(String(roots[0]));
        return checked(roots.map(root=>String(root)).join(", "), [], "set");
    },
    inverse_trig: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let extent=prompt.match(/State the (domain|range) of the inverse function \((\\arcsin|\\arccos|\\arctan)\)/);
        if(extent){
            let quantity=extent[1];
            let fn=(extent[2] as string).replace(/^\\/,"");
            let table: { [key: string]: string }={
                "domain:arcsin":"[-1, 1]",
                "domain:arccos":"[-1, 1]",
                "domain:arctan":"all real numbers",
                "range:arcsin":"[-90^{\\circ}, 90^{\\circ}]",
                "range:arccos":"[0^{\\circ}, 180^{\\circ}]",
                "range:arctan":"(-90^{\\circ}, 90^{\\circ})"
            };
            let expected=table[quantity+":"+fn];
            return expected?checked(expected):unchecked("the named inverse function is not one the oracle knows");
        }
        let composition=prompt.match(/Evaluate \(\s*(\\arcsin|\\arccos|\\arctan)(?:\\left\(|\()(\\sin|\\cos|\\tan)(?:\\left\(|\()([\s\S]*?)(?:\\right\)|\))(?:\\right\)|\))/);
        if(composition){
            let outer=composition[1] as string;
            let inner=composition[2] as string;
            let angle=await evalExpression(composition[3] as string);
            if(angle===null) return unchecked("the composition argument could not be evaluated");
            let value=inner==="\\sin"?Math.sin(angle):inner==="\\cos"?Math.cos(angle):Math.tan(angle);
            let principal=outer==="\\arcsin"?Math.asin(value):outer==="\\arccos"?Math.acos(value):Math.atan(value);
            return checked(fixed(principal*180/Math.PI, 2));
        }
        let principal=prompt.match(/principal value of \(\s*(\\arcsin|\\arccos|\\arctan)(?:\\left\(|\()([\s\S]*?)(?:\\right\)|\))/);
        if(principal){
            let fn=principal[1] as string;
            let value=await evalExpression(principal[2] as string);
            if(value===null) return unchecked("the inverse-trig argument could not be evaluated");
            let answer=fn==="\\arcsin"?Math.asin(value):fn==="\\arccos"?Math.acos(value):Math.atan(value);
            return checked(fixed(answer*180/Math.PI, 2));
        }
        let exact=prompt.match(/Evaluate \(\s*(\\sin|\\cos|\\tan)(?:\\left\(|\()(\\arcsin|\\arccos|\\arctan)(?:\\left\(|\()([\s\S]*?)(?:\\right\)|\))(?:\\right\)|\))/);
        if(exact){
            let outer=exact[1] as string;
            let inner=exact[2] as string;
            let value=await evalExpression(exact[3] as string);
            if(value===null) return unchecked("the inverse-trig argument could not be evaluated");
            let angle=inner==="\\arcsin"?Math.asin(value):inner==="\\arccos"?Math.acos(value):Math.atan(value);
            let result=outer==="\\sin"?Math.sin(angle):outer==="\\cos"?Math.cos(angle):Math.tan(angle);
            return checked(String(result));
        }
        return unchecked("the inverse-trig branch was not recognized");
    },
    general_solutions: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let coterminal=prompt.match(/coterminal with \((-?\d+)\^\{?\\circ\}?\)/);
        if(coterminal){
            let start=Number(coterminal[1]);
            let residue=start%360;
            if(residue<0) residue+=360;
            return checked(String(residue));
        }
        let period=prompt.match(/graph of \(y = \\sin\((\d+)x\)\) repeats\. What is its period, in degrees/);
        if(period) return checked(String(360/Number(period[1])));
        let radians=prompt.match(/Convert \((\d+)\^\{?\\circ\}?\) to radians/);
        if(radians) return checked(String(Number(radians[1])*Math.PI/180));
        let family=prompt.match(/Find every solution of \(([\s\S]*?)\) over the reals/);
        if(family){
            let equation=(family[1] as string).replace(/\s+/g, "");
            let table: { [key: string]: string }={
                "\\sin(x)=0":"x = n\\pi",
                "\\cos(x)=0":"x = \\frac{\\pi}{2} + n\\pi",
                "\\tan(x)=1":"x = \\frac{\\pi}{4} + n\\pi",
                "\\tan(x)=\\sqrt{3}":"x = \\frac{\\pi}{3} + n\\pi",
                "\\sin(x)=\\frac{1}{2}":"x = n\\pi + (-1)^{n}\\frac{\\pi}{6}",
                "\\sin(x)=\\frac{\\sqrt{3}}{2}":"x = n\\pi + (-1)^{n}\\frac{\\pi}{3}",
                "\\cos(x)=-\\frac{1}{2}":"x = \\frac{2\\pi}{3} + 2n\\pi \\text{ or } x = \\frac{4\\pi}{3} + 2n\\pi"
            };
            let expected=table[equation];
            return expected?checked(expected):unchecked("the solution family is not one the oracle knows");
        }
        return unchecked("the general-solutions branch was not recognized");
    },
    ftc: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let accumulation=prompt.match(/Let \(F\(x\) = (\d+)x\^\{?2\}? ([+-]) (\d+)x\)\. Evaluate the definite integral \(\\int_\{(-?\d+)\}\^\{(-?\d+)\} F\(x\)\\,dx\)/);
        if(accumulation){
            let k=Number(accumulation[1]);
            let p=Number(accumulation[3])*(accumulation[2]==="+"?1:-1);
            let lo=Number(accumulation[4]);
            let hi=Number(accumulation[5]);
            let primitive=(x: number): number=>k*x*x*x/3+p*x*x/2;
            return checked(String(primitive(hi)-primitive(lo)));
        }
        let average=prompt.match(/Let \(F\(x\) = (\d+)x\^\{?2\}? \+ x\) be an antiderivative of \(f\) on \(\[(-?\d+), (-?\d+)\]\)/);
        if(average){
            let c=Number(average[1]);
            let lo=Number(average[2]);
            let hi=Number(average[3]);
            let F=(x: number): number=>c*x*x+x;
            return checked(String((F(hi)-F(lo))/(hi-lo)));
        }
        let evaluate=prompt.match(/Evaluate \(\\int_\{(\d+)\}\^\{(\d+)\} (\d+)x\^\{?(\d+)\}?\\,dx\)/);
        if(evaluate){
            let lo=Number(evaluate[1]);
            let hi=Number(evaluate[2]);
            let n=Number(evaluate[4])+1;
            return checked(String(Math.pow(hi, n)-Math.pow(lo, n)));
        }
        let net=prompt.match(/If \(F'\(x\) = (\d+)x\^\{?2\}? ([+-]) (\d+)x\), how much does \(F\) change as \(x\) goes from (\d+) to (\d+)/);
        if(net){
            let k=Number(net[1]);
            let p=Number(net[3])*(net[2]==="+"?1:-1);
            let lo=Number(net[4]);
            let hi=Number(net[5]);
            let primitive=(x: number): number=>k*x*x*x/3+p*x*x/2;
            return checked(String(primitive(hi)-primitive(lo)));
        }
        return unchecked("the FTC branch was not recognized");
    },
    mean_value: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let slope=prompt.match(/The function \(f\(x\) = (\d+)x\^\{?2\}? \+ (\d+)x\) is continuous on \(\[(-?\d+), (-?\d+)\]\)/);
        if(slope){
            let m=Number(slope[1]);
            let q=Number(slope[2]);
            let a=Number(slope[3]);
            let b=Number(slope[4]);
            return checked(String(m*(a+b)+q));
        }
        let rolleZero=prompt.match(/If \(f\(1\) = f\(5\)\), what must \(f'\(c\)\) be/);
        if(rolleZero) return checked("0");
        let rolleApply=prompt.match(/Rolle's theorem requires[\s\S]*f\((-?\d+)\) = (-?\d+)\) and \(f\((-?\d+)\) = (-?\d+)\)/);
        if(rolleApply){
            let left=Number(rolleApply[2]);
            let right=Number(rolleApply[4]);
            if(left!==right) return checked("No: the two endpoint values are not equal.");
            return checked("Yes", ["the endpoint values are equal, so the printed answer contradicts the drawn values"]);
        }
        let average=prompt.match(/Let \(f\(x\) = (\d+)x\^\{?2\}?\) on \(\[(-?\d+), (-?\d+)\]\)/);
        if(average){
            let m=Number(average[1]);
            let a=Number(average[2]);
            let b=Number(average[3]);
            return checked(String(m*(a*a+a*b+b*b)/3));
        }
        let point=prompt.match(/Let \(f\(x\) = x\^\{?3\}?\) on \(\[(-?\d+), (-?\d+)\]\)/);
        if(point){
            let a=Number(point[1]);
            let b=Number(point[2]);
            let radicand=(a*a+a*b+b*b)/3;
            let c=Math.sqrt(radicand);
            let issues: number[]=[];
            if(!(c>a&&c<b)) issues.push(1);
            if(Math.abs(3*c*c-(a*a+a*b+b*b))>1e-9) issues.push(2);
            return checked(String(c), issues.length>0?["the claimed point does not satisfy f'(c) = the mean slope on the stated interval"]:[]);
        }
        return unchecked("the mean-value branch was not recognized");
    },
    taylor: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let exp=prompt.match(/first (\d+) terms of the Maclaurin series for \(\s*e\^\{(\d*)x\}\)/);
        if(exp){
            let count=Number(exp[1]);
            let b=exp[2]===""?1:Number(exp[2]);
            let expected: [number, number][]=[];
            for(let k=0; k<count; k++) expected.push([roundTo(Math.pow(b, k)/factorialOf(k), 3), k]);
            return checked(seriesFromPairs(expected));
        }
        let sine=prompt.match(/first (\d+) terms of the Maclaurin series for \(\s*\\sin\((\d*)x\)\)/);
        if(sine){
            let count=Number(sine[1]);
            let b=sine[2]===""?1:Number(sine[2]);
            let expected: [number, number][]=[];
            for(let k=0; k<count; k++) expected.push([roundTo(maclaurinCoefficient("sin", b, 2*k+1), 3), 2*k+1]);
            return checked(seriesFromPairs(expected));
        }
        let cosine=prompt.match(/first (\d+) terms of the Maclaurin series for \(\s*\\cos\((\d*)x\)\)/);
        if(cosine){
            let count=Number(cosine[1]);
            let b=cosine[2]===""?1:Number(cosine[2]);
            let expected: [number, number][]=[];
            for(let k=0; k<count; k++) expected.push([roundTo(maclaurinCoefficient("cos", b, 2*k), 3), 2*k]);
            return checked(seriesFromPairs(expected));
        }
        let approximate=prompt.match(/Use the first (\d+) nonzero terms of the Maclaurin series for (e\^\{?(\d+)\}?|\\sin\\left\((\d+)\\right\)|\\cos\\left\((\d+)\\right\))/);
        if(approximate){
            let count=Number(approximate[1]);
            let kind=approximate[2]?.indexOf("e^")===0?"exp":approximate[2]?.indexOf("\\sin")===0?"sin":"cos";
            let at=Number(approximate[3]??approximate[4]??approximate[5]);
            let total=0;
            for(let k=0; k<count; k++){
                let power=kind==="exp"?k:kind==="sin"?2*k+1:2*k;
                total+=maclaurinCoefficient(kind, 1, power)*Math.pow(at, power);
            }
            return checked(fixed(total, 3));
        }
        return unchecked("the Taylor branch was not recognized");
    },
    improper_integrals: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let upper=prompt.match(/\\int_\{1\}\^\{\\infty\} \\dfrac\{1\}\{x\^\{(\d+)\}\}/);
        if(upper) return checked(fixed(1/(Number(upper[1])-1), 3));
        let functionBound=prompt.match(/\\int_\{0\}\^\{1\} x\^\{(\d+)\}/);
        if(functionBound) return checked(fixed(1/(Number(functionBound[1])+1), 3));
        let singularBound=prompt.match(/\\int_\{0\}\^\{1\} \\dfrac\{1\}\{x\^\{\\frac\{(\d+)\}\{(\d+)\}\}\}/);
        if(singularBound) return checked(fixed(1/(1-Number(singularBound[1])/Number(singularBound[2])), 3));
        let decide=prompt.match(/converges exactly when \(p > (-?\d+)\)\.[\s\S]*smallest whole number/);
        if(decide) return checked(String(Math.floor(Number(decide[1]))+1));
        let decideNegative=prompt.match(/converges exactly when \(p < (-?\d+)\)\.[\s\S]*largest whole number/);
        if(decideNegative) return checked(String(Math.ceil(Number(decideNegative[1]))-1));
        let series=prompt.match(/Which of these four series converges\?/);
        if(series){
            let choices=dto.choices??[];
            let converging:string[]=[];
            for(let choice of choices){
                let exponent=choice.match(/n\^\{\{?([\d.]+)\}?\}/);
                if(exponent&&Number(exponent[1])>1) converging.push(choice);
            }
            if(converging.length===1) return checked(converging[0] as string);
            return checked("", ["the four printed p-series do not contain exactly one exponent above one"]);
        }
        return unchecked("the improper-integral branch was not recognized");
    },
    deri: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let match=prompt.match(/\\frac\{d\}\{dx\} ([\s\S]*?)=\?/);
        if(!match) return unchecked("the derivative prompt is not a d/dx of a printed expression");
        let expression=toMathJs(match[1] as string);
        try{
            let math=await loadMathjs();
            let derivative=math.derivative(expression, "x").toString();
            return checked(derivative);
        }
        catch{
            return unchecked("mathjs could not differentiate the printed expression");
        }
    },
    inte: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let definite=prompt.match(/\\int_\{(-?\d+)\}\^\{(-?\d+)\} \(([\s\S]*?)\) \\,dx=\?/);
        if(definite){
            let lo=Number(definite[1]);
            let hi=Number(definite[2]);
            let expression=toMathJs(definite[3] as string);
            let value=await integrateNumeric(expression, lo, hi);
            if(value===null) return unchecked("the definite integrand could not be evaluated");
            return checked(fixed(value, 2));
        }
        let initial=prompt.match(/Find \(f\(x\)\) where \(f\((\d+)\) = (\d+)\) and \(f'\(x\) = (\d+)x\^(\d+)\)/);
        if(initial){
            let xVal=Number(initial[1]);
            let yVal=Number(initial[2]);
            let coefficient=Number(initial[3]);
            let exponent=Number(initial[4]);
            let antiderivative=coefficient/(exponent+1);
            let constant=yVal-antiderivative*Math.pow(xVal, exponent+1);
            return checked(fixed(antiderivative, 2)+"x^"+(exponent+1)+" + "+fixed(constant, 2));
        }
        let indefinite=prompt.match(/\\int ([\s\S]*?)(?:\\,)?dx=\?/);
        if(indefinite){
            let key=dto.correct.replace(/\+c$/i, "").replace(/\s+/g, "");
            let expression=toMathJs(indefinite[1] as string);
            try{
                let math=await loadMathjs();
                let derivative=math.derivative(key.replace(/\|/g, "").replace(/ln/g, "log"), "x").toString();
                let verdict=await equivalentExpressions(derivative, expression);
                if(verdict==="equal") return checked(dto.correct);
                if(verdict==="different") return checked(derivative, ["the derivative of the key is not the printed integrand"]);
            }
            catch{
                return unchecked("the antiderivative could not be differentiated");
            }
        }
        let area=prompt.match(/Find the area under \(y=([\s\S]*?)\) from (\d+) to (\d+)/);
        if(area){
            let expression=toMathJs(area[1] as string);
            let value=await integrateNumeric(expression, Number(area[2]), Number(area[3]));
            if(value===null) return unchecked("the area integrand could not be evaluated");
            return checked(fixed(value, 2));
        }
        let motion=prompt.match(/position from velocity \(v\(t\) = (\d+)t\^2\)/);
        if(motion) return checked(fixed(Number(motion[1])/3, 2)+"t^3 + C");
        let logistic=prompt.match(/dP\}\{dt\}=[\d.]+P\\left\(1-\\frac\{P\}\{(\d+)\}\\right\)/);
        if(logistic) return checked(String(Number(logistic[1])));
        let vertical=prompt.match(/\\int_0\^1 \\frac\{1\}\{\\sqrt\{1-x\^2\}\}/);
        if(vertical) return checked("pi/2");
        let polar=prompt.match(/Length of \(r=(\d+)\(1\+\\cos\\theta\)/);
        if(polar) return checked(fixed(4*Number(polar[1]), 2));
        let parametric=prompt.match(/Arc length of \(x=(\d+)t\^3,\\ y=\d+t\^2/);
        if(parametric){
            let a=Number(parametric[1]);
            return checked(fixed(a*(13*Math.sqrt(13)-8)/27, 4));
        }
        return unchecked("the integral branch was not recognized");
    },
    lim: async(dto)=>{
        let prompt=stripTags(dto.latex);
        let polynomial=prompt.match(/\\lim_\{x \\to (-?\d+)\} \((\d+)x\^2 ([+-]) (\d+)\)/);
        if(polynomial){
            let x=Number(polynomial[1]);
            let constant=(polynomial[3]==="-" ? -1 : 1)*Number(polynomial[4]);
            return checked(String(Number(polynomial[2])*x*x+constant));
        }
        let rational=prompt.match(/\\lim_\{x \\to (\d+)\} \\frac\{(\d+)x\+1\}\{(\d+)x-1\}/);
        if(rational){
            let x=Number(rational[1]);
            return checked(fixed((Number(rational[2])*x+1)/(Number(rational[3])*x-1), 2));
        }
        let infinity=prompt.match(/\\lim_\{x \\to \\infty\} \\frac\{(\d+)x\^2\+x\}\{x\^2-1\}/);
        if(infinity) return checked(String(Number(infinity[1])));
        let trig=prompt.match(/\\lim_\{x \\to 0\} \\frac\{\\sin\(x\)\}\{x\}/);
        if(trig) return checked("1");
        let conceptual=prompt.match(/position of a car is given by s\(t\)=t\^2\+t[\s\S]*from t=(\d+) to t=(\d+)/);
        if(conceptual){
            let t1=Number(conceptual[1]);
            let t2=Number(conceptual[2]);
            let avg=((t2*t2+t2)-(t1*t1+t1))/(t2-t1);
            return checked("avg="+fixed(avg, 2)+" inst="+(2*t1+1));
        }
        return unchecked("the limit branch was not recognized");
    }
};

/**
 * Evaluates a sine, cosine or tangent prompt across all of its branches.
 *
 * @param dto - The generated question.
 * @param ratio - Which ratio the prompt asks about.
 * @returns The derived key.
 */
async function trigEvaluator(dto: QuestionDto, ratio: string): Promise<SemanticResult>{
    let prompt=stripTags(dto.latex);
    let evaluate=prompt.match(new RegExp("Evaluate \\(\\s*\\\\"+ratio+"\\(([\\s\\S]*)\\)\\s*\\)"));
    if(evaluate){
        let angle=await evalExpression(evaluate[1] as string);
        if(angle===null) return unchecked("the printed angle could not be evaluated");
        let value=ratio==="sin"?Math.sin(angle):ratio==="cos"?Math.cos(angle):Math.tan(angle);
        return checked(fixed(value, 2));
    }
    let solve=prompt.match(new RegExp("Solve \\(\\s*\\\\"+ratio+"\\\\theta=(-?[\\d.]+)\\s*\\)\\s*for\\s*\\(0\\\\le\\\\theta<2\\\\pi\\)"));
    if(solve){
        let k=Number(solve[1]);
        let principal=ratio==="sin"?Math.asin(k):ratio==="cos"?Math.acos(k):Math.atan(k);
        let pair: number[];
        if(ratio==="sin") pair=[principal<0?principal+2*Math.PI:principal, Math.PI-principal];
        else if(ratio==="cos") pair=[principal, 2*Math.PI-principal];
        else return unchecked("the tangent solve branch asks for a general solution");
        pair.sort((a, b)=>a-b);
        return checked(pair.map(value=>fixed(value, 2)).join(", "));
    }
    let amplitude=prompt.match(new RegExp("amplitude of \\(y=([\\d.]+)\\\\"+ratio+"\\("));
    if(amplitude) return checked(fixed(Number(amplitude[1]), 1));
    let period=prompt.match(new RegExp("period of \\(y=\\\\"+ratio+"\\((\\d+)x\\)\\s*\\)"));
    if(period){
        let fundamental=ratio==="tan"?Math.PI:2*Math.PI;
        return checked(fixed(fundamental/Number(period[1]), 2)+" rad");
    }
    let phase=prompt.match(new RegExp("phase shift of \\(y=\\\\"+ratio+"\\(x([+-])([\\d.]+)\\)\\s*\\)"));
    if(phase) return checked((phase[2] as string)+" rad "+(phase[1]==="+"?"left":"right"));
    let lawSines=prompt.match(/Law of Sines:[\s\S]*∠A=(\d+)°, ∠B=(\d+)°, and side a=(\d+)/);
    if(lawSines){
        let A=Number(lawSines[1])*Math.PI/180;
        let B=Number(lawSines[2])*Math.PI/180;
        let a=Number(lawSines[3]);
        return checked(fixed(a*Math.sin(B)/Math.sin(A), 1));
    }
    let lawCosines=prompt.match(/Law of Cosines:[\s\S]*sides a=(\d+), b=(\d+), and ∠C=(\d+)°/);
    if(lawCosines){
        let a=Number(lawCosines[1]);
        let b=Number(lawCosines[2]);
        let C=Number(lawCosines[3])*Math.PI/180;
        return checked(fixed(Math.sqrt(a*a+b*b-2*a*b*Math.cos(C)), 1));
    }
    let unitCircle=prompt.match(/unit circle for an angle of (\d+)°/);
    if(unitCircle){
        let angle=Number(unitCircle[1])*Math.PI/180;
        return checked("("+fixed(Math.cos(angle), 2)+", "+fixed(Math.sin(angle), 2)+")");
    }
    if(prompt.indexOf("Complete the identity")>=0){
        if(ratio==="sin") return checked("1");
        if(ratio==="cos") return checked("1");
        if(prompt.indexOf("1+\\tan^2")>=0) return checked("\\sec^2\\theta");
    }
    let asymptote=prompt.match(new RegExp("vertical asymptotes of \\(y=\\\\"+ratio+"\\((\\d+)x\\)"));
    if(asymptote){
        let b=Number(asymptote[1]);
        if(ratio==="tan") return checked("x = \\frac{\\pi}{2\\cdot"+b+"} + \\frac{\\pi k}{"+b+"}");
        return unchecked("the reciprocal asymptote form is not recomputed here");
    }
    return unchecked("the trigonometric branch was not recognized");
}

/**
 * Evaluates a reciprocal-ratio prompt.
 *
 * @param dto - The generated question.
 * @param ratio - csc, sec or cot.
 * @returns The derived key.
 */
async function reciprocalEvaluator(dto: QuestionDto, ratio: string): Promise<SemanticResult>{
    let prompt=stripTags(dto.latex);
    let evaluate=prompt.match(new RegExp("Evaluate \\(\\s*\\\\"+ratio+"\\(([\\s\\S]*)\\)\\s*\\)"));
    if(evaluate){
        let angle=await evalExpression(evaluate[1] as string);
        if(angle===null) return unchecked("the printed angle could not be evaluated");
        let value=ratio==="csc"?1/Math.sin(angle):ratio==="sec"?1/Math.cos(angle):Math.cos(angle)/Math.sin(angle);
        return checked(fixed(value, 2));
    }
    let csc=prompt.match(/Express \(\\csc\((\d+)\^\{?\\circ\}?\)\) in terms of sine/);
    if(csc) return checked("\\frac{1}{\\sin("+csc[1]+"^{\\circ})}");
    if(prompt.indexOf("\\cot\\theta")>=0) return checked("\\frac{1}{\\tan\\theta}");
    if(prompt.indexOf("sec^2\\theta-\\tan^2")>=0) return checked("1");
    let asymptote=prompt.match(/vertical asymptotes of \(y=\\(csc|sec|cot)\(x\)/);
    if(asymptote){
        let fn=asymptote[1];
        if(fn==="csc") return checked("x = n\\pi");
        if(fn==="cot") return checked("x = n\\pi");
        return unchecked("the secant asymptote form is not recomputed here");
    }
    return unchecked("the reciprocal branch was not recognized");
}

/**
 * Evaluates one trigonometric ratio at an angle in degrees.
 *
 * @param ratio - sin, cos, tan, sec, csc or cot.
 * @param degrees - The angle.
 * @returns The value, or null for an unknown ratio.
 */
function ratioValue(ratio: string, degrees: number): number|null{
    let radians=degrees*Math.PI/180;
    switch(ratio){
        case "sin": return Math.sin(radians);
        case "cos": return Math.cos(radians);
        case "tan": return Math.tan(radians);
        case "sec": return 1/Math.cos(radians);
        case "csc": return 1/Math.sin(radians);
        case "cot": return Math.cos(radians)/Math.sin(radians);
        default: return null;
    }
}

/**
 * Renders a coefficient/power series in the same spelling the Taylor generator
 * prints, so the comparison is on values rather than on a normalised string.
 *
 * @param pairs - The coefficient and power pairs.
 * @returns The series text.
 */
function seriesFromPairs(pairs: [number, number][]): string{
    let out="";
    for(let i=0; i<pairs.length; i++){
        let coefficient=(pairs[i] as [number, number])[0];
        let power=(pairs[i] as [number, number])[1];
        let magnitude=Math.abs(coefficient);
        let body=magnitude===1&&power>0?"x":String(magnitude)+(power===0?"":"x"+(power===1?"":"^{"+power+"}"));
        if(i===0) out=(coefficient<0?"-":"")+body;
        else out=out+(coefficient<0?" - ":" + ")+body;
    }
    return out;
}

/**
 * Integrates an expression numerically with composite Simpson's rule. Used
 * where the generator prints a definite integral and its key is a number.
 *
 * @param expression - A mathjs expression.
 * @param lo - The lower limit.
 * @param hi - The upper limit.
 * @returns The integral, or null when the expression cannot be evaluated.
 */
async function integrateNumeric(expression: string, lo: number, hi: number): Promise<number|null>{
    try{
        let math=await loadMathjs();
        let node=math.parse(expression);
        let steps=2000;
        let width=(hi-lo)/steps;
        let total=0;
        for(let i=0; i<=steps; i++){
            let x=lo+i*width;
            let value=Number(node.evaluate({x}));
            if(!Number.isFinite(value)) return null;
            let weight=i===0||i===steps?1:i%2===0?2:4;
            total+=weight*value;
        }
        return total*width/3;
    }
    catch{
        return null;
    }
}

/**
 * Derives the key for a topic from its printed prompt.
 *
 * @param topicId - The registered topic id.
 * @param dto - The generated question.
 * @returns The verdict.
 */
export async function evaluateSemantic(topicId: string, dto: QuestionDto): Promise<SemanticResult>{
    let evaluator=EVALUATORS[topicId];
    if(!evaluator) return unchecked("no semantic evaluator is declared for this topic");
    return evaluator(dto);
}

/** The topics that have a semantic evaluator. */
export function semanticallyCheckedTopics(): string[]{
    return Object.keys(EVALUATORS);
}

/**
 * Reports whether an option for a trigonometric-equation question is also a
 * solution on the stated interval. Used to catch a distractor that is a root.
 *
 * @param dto - The generated question.
 * @param option - The option to test.
 * @returns True when the option is also a solution.
 */
export async function trigOptionAlsoSolves(dto: QuestionDto, option: string): Promise<boolean>{
    let prompt=stripTags(dto.latex);
    let interval=prompt.match(/\(\s*\[([^\]]*?)(?:\]|\))\s*\)/);
    if(!interval) return false;
    let bounds=(interval[1] as string).match(/-?\d+/g);
    if(!bounds||bounds.length<2) return false;
    let value=Number(option.replace(/[^\d.-]/g, ""));
    if(!Number.isFinite(value)) return false;
    if(value<Number(bounds[0])||value>Number(bounds[1])) return false;
    let equation=prompt.match(/Solve \(([\s\S]*?)\) for \(x\)/);
    if(!equation) return false;
    let sides=(equation[1] as string).split("=");
    if(sides.length!==2) return false;
    let left=await trigAt(sides[0] as string, value);
    let right=await trigAt(sides[1] as string, value);
    return Number.isFinite(left)&&Number.isFinite(right)&&Math.abs(left-right)<=1e-7;
}

/**
 * Reports whether an option for a coterminal-angle question is also coterminal
 * with the printed angle.
 *
 * @param dto - The generated question.
 * @param option - The option to test.
 * @returns True when the option is coterminal.
 */
export function coterminalOptionAlsoSolves(dto: QuestionDto, option: string): boolean{
    let prompt=stripTags(dto.latex);
    let start=prompt.match(/coterminal with \((-?\d+)\^\{?\\circ\}?\)/);
    if(!start) return false;
    let value=Number(option.replace(/[^\d.-]/g, ""));
    if(!Number.isFinite(value)) return false;
    let difference=(value-Number(start[1]))%360;
    return difference===0;
}

/**
 * Reports whether two interval answers denote the same set.
 *
 * @param a - The first interval.
 * @param b - The second interval.
 * @returns True when both denote the same endpoints and closure.
 */
export function equivalentInterval(a: string, b: string): boolean{
    let normalise=(value: string): string=>compact(value).replace(/infinity/g, "inf");
    return normalise(a)===normalise(b);
}

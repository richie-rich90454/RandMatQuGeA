/**
 * @file Shared assertions and independent arithmetic for the Multivariable
 * Calculus tests.
 * @description The helpers here deliberately re-implement the small amount of
 * arithmetic a generator does rather than importing it, so a test compares the
 * generator against a second derivation and not against itself.
 */
import{expect} from"vitest";
import type{QuestionDto,RngFn}from"../../../types/global";
import{seededRng}from"../../../main/core/Rng";

/**
 * Asserts the multiple-choice contract: four options, the key first, no repeats
 * and no unusable value.
 *
 * @param dto - The generated question.
 */
export function expectContract(dto: QuestionDto): void{
    expect(Array.isArray(dto.choices)).toBe(true);
    let choices=dto.choices!;
    expect(choices).toHaveLength(4);
    expect(choices[0]).toBe(dto.correct);
    expect(new Set(choices).size).toBe(4);
    for(let choice of choices){
        expect(choice.trim()).not.toBe("");
        expect(choice).not.toMatch(/NaN|Infinity/);
    }
}

/**
 * Asserts the fields every generator in this subject must supply.
 *
 * @param dto - The generated question.
 */
export function expectShape(dto: QuestionDto): void{
    expect(typeof dto.latex).toBe("string");
    expect(dto.latex.length).toBeGreaterThan(0);
    expect(typeof dto.correct).toBe("string");
    expect(dto.correct.length).toBeGreaterThan(0);
    expect(typeof dto.expectedFormat).toBe("string");
    expect(typeof dto.subskill).toBe("string");
    expect(dto.hints?.rungs).toHaveLength(3);
    expect(dto.hints?.concede).toContain(dto.correct);
    expect(dto.solution!.length).toBeGreaterThan(0);
}

/**
 * Collects the sub-skills a generator reports over every difficulty and a range
 * of seeds.
 *
 * @param generate - The generator.
 * @param seeds - How many seeds per difficulty.
 * @returns The set of sub-skills seen.
 */
export function subskillsSeen(generate: (d?: string, r?: RngFn)=>QuestionDto, seeds: number=60): Set<string>{
    let seen=new Set<string>();
    for(let difficulty of ["easy","medium","hard"]){
        for(let seed=1; seed<=seeds; seed++){
            let dto=generate(difficulty, seededRng(seed));
            if(dto.subskill) seen.add(dto.subskill);
        }
    }
    return seen;
}

/**
 * Asserts that the generator reaches every declared branch and nothing else.
 *
 * @param generate - The generator.
 * @param expected - The branch names.
 */
export function expectBranches(generate: (d?: string, r?: RngFn)=>QuestionDto, expected: string[]): void{
    expect([...subskillsSeen(generate)].sort()).toEqual([...expected].sort());
}

/**
 * Asserts that the same seed reproduces the same question.
 *
 * @param generate - The generator.
 */
export function expectDeterministic(generate: (d?: string, r?: RngFn)=>QuestionDto): void{
    for(let difficulty of ["easy","medium","hard"]){
        for(let seed=1; seed<=10; seed++){
            expect(generate(difficulty, seededRng(seed))).toEqual(generate(difficulty, seededRng(seed)));
        }
    }
}

/**
 * Runs the contract and shape checks over many seeds.
 *
 * @param generate - The generator.
 */
export function expectWellFormed(generate: (d?: string, r?: RngFn)=>QuestionDto): void{
    for(let difficulty of ["easy","medium","hard"]){
        for(let seed=1; seed<=40; seed++){
            let dto=generate(difficulty, seededRng(seed));
            expectShape(dto);
            expectContract(dto);
        }
    }
}

/**
 * Independent greatest common divisor.
 *
 * @param a - The first integer.
 * @param b - The second integer.
 * @returns The greatest common divisor, or 1 when both are zero.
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
 * Independent reduction of a fraction to lowest terms.
 *
 * @param n - The numerator.
 * @param d - The denominator.
 * @returns The reduced fraction as text.
 */
export function reduce(n: number, d: number): string{
    if(n===0) return "0";
    let sign=(n<0)!==(d<0)?-1:1;
    let g=gcd(n, d);
    let rn=Math.abs(n)/g;
    let rd=Math.abs(d)/g;
    if(rd===1) return String(sign*rn);
    return sign*rn+"/"+rd;
}

/**
 * Independent formatting of an exact multiple of pi.
 *
 * @param coefficient - The coefficient.
 * @param denominator - The denominator. Defaults to 1.
 * @returns The multiple as text.
 */
export function piText(coefficient: number, denominator: number=1): string{
    if(coefficient===0) return "0";
    let sign=coefficient<0?-1:1;
    let g=gcd(coefficient, denominator);
    let n=Math.abs(coefficient)/g;
    let d=denominator/g;
    let head=sign<0?"-":"";
    let body=n===1?"":String(n);
    if(d===1) return head+body+"π";
    return head+body+"π/"+d;
}

/**
 * Independent signed-token formatter matching the house expression style.
 *
 * @param ax - The x coefficient.
 * @param ay - The y coefficient.
 * @param constant - The constant.
 * @returns The expression as text.
 */
export function lin(ax: number, ay: number, constant: number): string{
    let out="";
    let terms: [number, string][]=[[ax, "x"], [ay, "y"], [constant, ""]];
    for(let [coefficient, body] of terms){
        if(coefficient===0) continue;
        let value=Math.abs(coefficient);
        let piece=(value===1&&body!=="")?body:value+body;
        if(out==="") out=(coefficient<0?"-":"")+piece;
        else out+=(coefficient<0?" - ":" + ")+piece;
    }
    return out;
}

/**
 * Reads the coefficients of `u`, `v` and `w` out of a linear combination
 * written in the house style.
 *
 * @param expression - The combination, for example "2u - 3v".
 * @returns The coefficient of each letter.
 */
export function parseCombination(expression: string): {u: number, v: number, w: number}{
    let result={u:0, v:0, w:0};
    let normalized=expression.replace(/ - /g, " + -");
    for(let token of normalized.split(" + ")){
        let match=token.match(/^(-?\d*)([uvw])$/);
        if(!match) continue;
        let raw=match[1];
        let coefficient=raw===""||raw==="+"?1:raw==="-"?-1:Number(raw);
        result[match[2] as "u"|"v"|"w"]=coefficient;
    }
    return result;
}

/**
 * Independent three by three determinant.
 *
 * @param m - The matrix as rows.
 * @returns The determinant.
 */
export function det3(m: number[][]): number{
    return m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])
        -m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])
        +m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
}

/**
 * Independent one-component reader for a direction printed with denominator
 * five, for example "3/5" rendered as a LaTeX fraction.
 *
 * @param text - The component as it appears in the prompt.
 * @returns The numerator over five.
 */
export function fifthNumerator(text: string): number{
    let fraction=text.match(/\\frac\{(-?\d+)\}\{5\}/);
    if(fraction) return Number(fraction[1]);
    return Number(text)*5;
}

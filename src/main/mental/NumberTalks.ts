/**
 * @file Deterministic number talks: a short string of related expressions.
 * @description A number talk is not a set of independent problems. Every
 * expression in one talk is a variation on the same structure, so the learner
 * computes the first and then reasons about how each change moves the answer.
 * The structure is returned as prose because that is the point of the talk, and
 * each expression names the strategies it invites so the reasoning can be
 * explained in the same vocabulary the strategy registry uses.
 */
import type{RngFn}from"../../types/global";
import{randInt}from"../core/Rng";
import{pick}from"../core/Rng";
export interface NumberTalkExpression{
    expression: string;
    answer: number;
    strategyIds: string[];
}
export interface NumberTalk{
    expressions: NumberTalkExpression[];
    structure: string;
}
/**
 * Builds a talk where doubling one factor doubles each product.
 * @param rng - The seeded random source.
 * @param count - The number of expressions.
 * @returns The talk.
 */
function doublingTalk(rng: RngFn, count: number): NumberTalk{
    let a=randInt(rng, 2, 12);
    let b=randInt(rng, 2, 12);
    let expressions: NumberTalkExpression[]=[];
    for (let i=0; i<count; i++){
        expressions.push({expression:`${a}*${b}`, answer:a*b, strategyIds:["doubling_halving"]});
        b*=2;
    }
    return{expressions, structure:"Doubling one factor doubles the product."};
}
/**
 * Builds a talk on products equidistant from a square.
 * @param rng - The seeded random source.
 * @param count - The number of expressions.
 * @returns The talk.
 */
function squareTalk(rng: RngFn, count: number): NumberTalk{
    let base=Math.max(count, 5);
    let n=randInt(rng, base, base+10);
    let expressions: NumberTalkExpression[]=[];
    for (let i=0; i<count; i++){
        let left=n-i;
        let right=n+i;
        expressions.push({expression:`${left}*${right}`, answer:left*right, strategyIds:["difference_of_squares"]});
    }
    return{expressions, structure:"Each product sits the same distance either side of a square: (n-d)(n+d)=n^2-d^2."};
}
/**
 * Builds a talk that rewrites each product against one hundred.
 * @param rng - The seeded random source.
 * @param count - The number of expressions.
 * @returns The talk.
 */
function compensationTalk(rng: RngFn, count: number): NumberTalk{
    let b=randInt(rng, 2, 9);
    let expressions: NumberTalkExpression[]=[];
    for (let i=0; i<count; i++){
        let a=100-(i+1);
        expressions.push({expression:`${a}*${b}`, answer:a*b, strategyIds:["compensation","near_100"]});
    }
    return{expressions, structure:"Each product is one hundred times the number minus a small multiple of it."};
}
/**
 * Builds a talk on the 25, 50 and 100 family.
 * @param rng - The seeded random source.
 * @param count - The number of expressions.
 * @returns The talk.
 */
function twentyFiveTalk(rng: RngFn, count: number): NumberTalk{
    let b=4*randInt(rng, 1, 6);
    let expressions: NumberTalkExpression[]=[];
    for (let i=0; i<count; i++){
        let a=25*Math.pow(2, i);
        expressions.push({expression:`${a}*${b}`, answer:a*b, strategyIds:["x5_x25_x50","doubling_halving"]});
    }
    return{expressions, structure:"25 times a multiple of 4 is a whole number of hundreds; doubling the 25 doubles the product."};
}
let themes: ((rng: RngFn, count: number)=>NumberTalk)[]=[doublingTalk, squareTalk, compensationTalk, twentyFiveTalk];
/**
 * Builds one number talk using only the injected RNG.
 * @param rng - The seeded random source.
 * @param size - How many expressions to include; values below one become one.
 * @returns The expressions and the structure that relates them.
 */
export function buildNumberTalk(rng: RngFn, size=4): NumberTalk{
    let count=Math.floor(size);
    if (!Number.isFinite(count)||count<1) count=1;
    let theme=pick(rng, themes);
    return theme(rng, count);
}

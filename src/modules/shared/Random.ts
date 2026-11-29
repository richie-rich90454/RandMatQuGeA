/**
 * @file Random sampling primitives that keep generators deterministic and in-domain.
 * @description Every generator takes an injected `rng` and draws only from it, so
 * a seed reproduces a question exactly. These helpers add the rejection sampling
 * that generators need in order to stay inside a valid domain: a nonzero divisor,
 * or a value quantised to the precision the prompt prints. Rejection consumes
 * further draws from the same stream, so a rejected sample simply advances the
 * sequence rather than re-seeding it.
 */

/** A seeded PRNG, as passed to every generator. */
export type RngFn=() => number;

/**
 * Draws a whole number in the inclusive range [min, max].
 *
 * @param rng - The injected random source.
 * @param min - Lower bound, inclusive.
 * @param max - Upper bound, inclusive.
 * @returns An integer in the range.
 */
export function randInt(rng: RngFn, min: number, max: number): number{
    if (max<min){
        let t=min;
        min=max;
        max=t;
    }
    return min+Math.floor(rng()*(max-min+1));
}

/**
 * Draws a whole number that is a multiple of `step` in the inclusive range.
 * Used wherever a percentage, ratio or money amount must divide exactly.
 *
 * @param rng - The injected random source.
 * @param min - Lower bound, inclusive. Rounded up to the next multiple of step.
 * @param max - Upper bound, inclusive.
 * @param step - The granularity. Must be positive.
 * @returns A multiple of step within the range.
 */
export function randStep(rng: RngFn, min: number, max: number, step: number): number{
    if (step<=0) return randInt(rng, min, max);
    let lo=Math.ceil(min/step);
    let hi=Math.floor(max/step);
    if (hi<lo) return min;
    return (lo+Math.floor(rng()*(hi-lo+1)))*step;
}

/**
 * Draws a value with a fixed number of decimal places, quantised so that the
 * printed form and the graded value are the same number.
 *
 * @param rng - The injected random source.
 * @param min - Lower bound, inclusive.
 * @param max - Upper bound, inclusive.
 * @param decimals - Decimal places to keep. Defaults to 2.
 * @returns A quantised value within the range.
 */
export function randDecimal(rng: RngFn, min: number, max: number, decimals: number=2): number{
    let factor=Math.pow(10, decimals);
    let raw=min+rng()*(max-min);
    let rounded=Math.round(raw*factor)/factor;
    if (Object.is(rounded, -0)) return 0;
    return Math.min(max, Math.max(min, rounded));
}

/**
 * Draws a value in the range [min, max] excluding zero, which every divisor,
 * base and logarithm argument requires.
 *
 * @param rng - The injected random source.
 * @param min - Lower bound, inclusive.
 * @param max - Upper bound, inclusive.
 * @param decimals - Decimal places to keep. Defaults to 2.
 * @returns A non-zero quantised value.
 */
export function randNonZero(rng: RngFn, min: number, max: number, decimals: number=2): number{
    for(let i=0; i<64; i++){
        let v=randDecimal(rng, min, max, decimals);
        if (v!==0) return v;
    }
    return max>=1?max:min;
}

/**
 * Draws a value from a list.
 *
 * @param rng - The injected random source.
 * @param items - The list to draw from. Must not be empty.
 * @returns One of the items.
 */
export function pick<T>(rng: RngFn, items: T[]): T{
    if (items.length===0) throw new Error("pick: empty list");
    return items[Math.floor(rng()*items.length)];
}

/**
 * Draws `count` distinct values from a list, preserving the list's order.
 *
 * @param rng - The injected random source.
 * @param items - The list to draw from.
 * @param count - How many distinct values to take.
 * @returns The chosen values, in list order.
 */
export function pickMany<T>(rng: RngFn, items: T[], count: number): T[]{
    let n=Math.min(count, items.length);
    let indices: number[]=[];
    for(let i=0; i<items.length; i++) indices.push(i);
    shuffle(rng, indices);
    indices=indices.slice(0, n);
    indices.sort((a, b)=>a-b);
    return indices.map(i=>items[i]);
}

/**
 * Shuffles an array in place using Fisher-Yates driven by the injected source.
 *
 * @param rng - The injected random source.
 * @param items - The array to shuffle.
 * @returns The same array, shuffled.
 */
export function shuffle<T>(rng: RngFn, items: T[]): T[]{
    for(let i=items.length-1; i>0; i--){
        let j=Math.floor(rng()*(i+1));
        let t=items[i];
        items[i]=items[j];
        items[j]=t;
    }
    return items;
}

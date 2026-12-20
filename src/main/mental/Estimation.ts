/**
 * @file The four estimation answer modes and their deterministic builders.
 * @description Estimation is graded differently from an exact question: the
 * learner may be asked for the closest estimate, for a range that contains the
 * answer, for whether the answer is over or under a landmark, or for its order of
 * magnitude. Each mode therefore carries its own kind of key. `accepted` holds the
 * answers a grader takes, except in range mode, where it holds the inclusive
 * bounds [low, high], and `tolerance` holds how far a numeric estimate may stray.
 * Every builder draws only from the injected RNG so a worksheet reproduces.
 */
import type{RngFn}from"../../types/global";
import{randInt}from"../core/Rng";
export type EstimationMode="closest"|"range"|"over_under"|"order_of_magnitude";
export interface EstimationQuestion{
    mode: EstimationMode;
    operands: number[];
    operation: "+"|"*";
    prompt: string;
    exact: number;
    estimate: number;
    accepted: (number|string)[];
    tolerance: number;
}
function nudgeOffBoundary(a: number, b: number, isBoundary: (sum: number)=>boolean): [number, number]{
    if (!isBoundary(a+b)) return [a, b];
    if (b<89) return [a, b+1];
    return [a+1, b];
}
/**
 * Builds a nearest-hundred estimate of an addition.
 * @param rng - The seeded random source.
 * @returns A closest-estimate question.
 */
function buildClosest(rng: RngFn): EstimationQuestion{
    let first=randInt(rng, 25, 89);
    let second=randInt(rng, 25, 89);
    let[a, b]=nudgeOffBoundary(first, second, sum=>sum%100===50);
    let exact=a+b;
    let estimate=Math.round(exact/100)*100;
    return{
        mode:"closest",
        operands:[a, b],
        operation:"+",
        prompt:`Estimate ${a}+${b} to the nearest hundred.`,
        exact,
        estimate,
        accepted:[estimate],
        tolerance:50
    };
}
/**
 * Builds a question asking which hundred-wide range contains an addition.
 * @param rng - The seeded random source.
 * @returns A range question whose accepted answers are the inclusive bounds.
 */
function buildRange(rng: RngFn): EstimationQuestion{
    let first=randInt(rng, 25, 89);
    let second=randInt(rng, 25, 89);
    let[a, b]=nudgeOffBoundary(first, second, sum=>sum%100===0);
    let exact=a+b;
    let low=Math.floor(exact/100)*100;
    let high=low+100;
    return{
        mode:"range",
        operands:[a, b],
        operation:"+",
        prompt:`Estimate ${a}+${b}: between which hundreds does the exact answer lie?`,
        exact,
        estimate:low,
        accepted:[low, high],
        tolerance:0
    };
}
/**
 * Builds an over-or-under question around a rounded product.
 * @param rng - The seeded random source.
 * @returns An over/under question whose accepted answer is "over" or "under".
 */
function buildOverUnder(rng: RngFn): EstimationQuestion{
    let a=randInt(rng, 3, 12);
    let b=randInt(rng, 12, 89);
    let exact=a*b;
    let estimate=Math.round(exact/10)*10;
    if (estimate===exact) estimate+=10;
    let answer=exact>estimate?"over":"under";
    return{
        mode:"over_under",
        operands:[a, b],
        operation:"*",
        prompt:`Is ${a}*${b} over or under ${estimate}?`,
        exact,
        estimate,
        accepted:[answer],
        tolerance:0
    };
}
/**
 * Builds a question asking for the power of ten at or below an addition.
 * @param rng - The seeded random source.
 * @returns An order-of-magnitude question.
 */
function buildOrderOfMagnitude(rng: RngFn): EstimationQuestion{
    let a=randInt(rng, 25, 89);
    let b=randInt(rng, 25, 89);
    let exact=a+b;
    let estimate=Math.pow(10, Math.floor(Math.log10(exact)));
    return{
        mode:"order_of_magnitude",
        operands:[a, b],
        operation:"+",
        prompt:`${a}+${b} is of the order of which power of ten?`,
        exact,
        estimate,
        accepted:[estimate],
        tolerance:0
    };
}
let builders: Record<EstimationMode, (rng: RngFn)=>EstimationQuestion>={
    closest:buildClosest,
    range:buildRange,
    over_under:buildOverUnder,
    order_of_magnitude:buildOrderOfMagnitude
};
/**
 * Builds one estimation question for a mode using only the injected RNG.
 * @param mode - The answer mode to build for.
 * @param rng - The seeded random source.
 * @returns The question, with its exact answer and its accepted answers or tolerance.
 */
export function buildEstimation(mode: EstimationMode, rng: RngFn): EstimationQuestion{
    let build=builders[mode];
    if (build===undefined) throw new Error(`Unknown estimation mode: ${mode}`);
    return build(rng);
}

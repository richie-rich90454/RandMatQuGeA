/**
 * @file Shared arithmetic for the Statistics generators.
 * @description The helpers every statistics topic needs: summary measures of a
 * short data set, the quartile convention used for the 1.5 IQR rule, a difficulty
 * span, and the one constructor for a three-rung hint ladder. They are pure and
 * take the injected random source from the caller, never the global one.
 */
import type{HintLadder}from"../../types/global";

/**
 * The arithmetic mean of a list.
 * @param values - The values.
 * @returns The mean, or 0 for an empty list.
 */
export function meanOf(values: number[]): number{
    if (values.length===0) return 0;
    let sum=0;
    for(let value of values) sum+=value;
    return sum/values.length;
}

/**
 * The median of an already sorted list.
 * @param sorted - The values in ascending order.
 * @returns The middle value, the average of the two middle values for an even
 * length, or 0 for an empty list.
 */
export function medianOf(sorted: number[]): number{
    let n=sorted.length;
    if (n===0) return 0;
    if (n%2===1) return sorted[(n-1)/2];
    return (sorted[n/2-1]+sorted[n/2])/2;
}

/**
 * The three quartiles of an already sorted list, using the median-of-halves
 * convention with the median excluded from both halves on an odd length.
 * @param sorted - The values in ascending order.
 * @returns The first quartile, the median and the third quartile.
 */
export function quartiles(sorted: number[]): {q1: number; median: number; q3: number}{
    let median=medianOf(sorted);
    let half=Math.floor(sorted.length/2);
    let lower=sorted.slice(0, half);
    let upper=sorted.slice(sorted.length-half);
    return {q1: medianOf(lower), median, q3: medianOf(upper)};
}

/**
 * A data set rendered for a prompt, comma separated.
 * @param values - The values.
 * @returns The values as text.
 */
export function dataList(values: number[]): string{
    return values.join(", ");
}

/**
 * Clamps a value into an inclusive range.
 * @param value - The value.
 * @param min - Lower bound.
 * @param max - Upper bound.
 * @returns The clamped value.
 */
export function clamp(value: number, min: number, max: number): number{
    return Math.min(max, Math.max(min, value));
}

/**
 * Selects the magnitude for a difficulty, so every topic produces measurably
 * different output at easy, medium and hard.
 * @param difficulty - The difficulty name.
 * @param easy - The easy magnitude.
 * @param medium - The medium magnitude.
 * @param hard - The hard magnitude.
 * @returns The magnitude for the difficulty, medium by default.
 */
export function span(difficulty: string|undefined, easy: number, medium: number, hard: number): number{
    if (difficulty==="easy") return easy;
    if (difficulty==="hard") return hard;
    return medium;
}

/**
 * Builds the hint ladder the contract requires: exactly three rungs that name a
 * decision without performing it, then a concession that gives the answer.
 * @param first - The first rung.
 * @param second - The second rung.
 * @param third - The third rung.
 * @param concede - The concession, which states the answer.
 * @returns The hint ladder.
 */
export function hintLadder(first: string, second: string, third: string, concede: string): HintLadder{
    return {rungs:[first, second, third], concede};
}

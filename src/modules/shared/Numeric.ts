/**
 * @file Number formatting and exact-arithmetic helpers shared by every generator.
 * @description The single place where a numeric value is rounded, rendered and
 * compared. Generators must never call toFixed directly, because a value that is
 * printed in the prompt and graded from the unrounded form produces an answer the
 * learner cannot derive. Round once through this module, then use the same value
 * for the prompt, the key and the distractors.
 */

/**
 * Rounds a value to a fixed number of decimal places, returning a number.
 * Negative zero is normalized to zero so that two equal values never format
 * differently, which would create duplicate multiple-choice options.
 *
 * @param value - The value to round.
 * @param decimals - Decimal places to keep. Defaults to 2.
 * @returns The rounded value, with -0 normalized to 0.
 */
export function roundTo(value: number, decimals: number=2): number{
    if (!Number.isFinite(value)) return value;
    let factor=Math.pow(10, decimals);
    let scaled=value*factor;
    // The nudge is applied to the scaled value, not to the product of the
    // scaled value and the factor. Multiplying by the factor a second time
    // divided it straight back out, so roundTo(2.5, 2) returned 250.
    //
    // It is relative to the scaled magnitude and directed by the sign, because
    // a fixed nudge cannot cover the representation error of a large scaled
    // value, and only a sign-directed nudge rounds a negative half away from
    // zero. That is what makes 1.005 render as 1.01 and -2.345 as -2.35 rather
    // than as 1 and -2.34.
    let nudge=Number.EPSILON*Math.max(Math.abs(scaled), 1)*Math.sign(value);
    let rounded=Math.round(scaled+nudge)/factor;
    if (Object.is(rounded, -0)) return 0;
    return rounded;
}

/**
 * Rounds a value and formats it for display, guaranteeing that the string a
 * generator prints and the number it graded are the same value.
 *
 * @param value - The value to render.
 * @param decimals - Decimal places to keep. Defaults to 2.
 * @returns The formatted string, with trailing zeros preserved so that a
 *          displayed value is never shorter than the precision being graded.
 */
export function fmt(value: number, decimals: number=2): string{
    if (!Number.isFinite(value)) return "NaN";
    return roundTo(value, decimals).toFixed(decimals);
}

/**
 * Formats a value for display, dropping trailing zeros. Use this when the
 * question reads better without them, for example an integer answer.
 *
 * @param value - The value to render.
 * @param decimals - Maximum decimal places to keep. Defaults to 2.
 * @returns The formatted string with no trailing fractional zeros.
 */
export function fmtTrim(value: number, decimals: number=2): string{
    if (!Number.isFinite(value)) return "NaN";
    return String(roundTo(value, decimals));
}

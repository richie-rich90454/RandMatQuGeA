/**
 * @file The catalog of mental-math strategies.
 * @description A strategy is the reason a fact is worth knowing, not just the fact
 * itself: "make ten" explains 8+5 as 8+2+3, where "count up" only explains it as
 * five steps. Every drill and number talk names the strategies it invites by id,
 * and this registry is the single place those ids are defined, so a generator
 * cannot invent one that no lesson teaches. An id may appear in more than one
 * family (compensation serves addition and subtraction), because the idea is the
 * same even when the operation is not; lookup resolves an id to its first entry.
 */
export type StrategyPhase="counting"|"deriving"|"mastery";
export interface Strategy{
    id: string;
    label: string;
    phase: StrategyPhase;
    family: string;
    steps: string[];
    rationale: string;
}
/**
 * The phases from first exposure to fluent use, in the order a learner moves
 * through them.
 */
export let phaseOrder: readonly StrategyPhase[]=Object.freeze(["counting","deriving","mastery"]);
/**
 * Builds one frozen strategy entry.
 * @param id - The stable strategy id.
 * @param label - The human-readable name.
 * @param phase - The phase the strategy belongs to.
 * @param family - The operation family it is taught under.
 * @param steps - The steps a learner performs.
 * @param rationale - Why the strategy works.
 * @returns A frozen strategy.
 */
function entry(id: string, label: string, phase: StrategyPhase, family: string, steps: string[], rationale: string): Strategy{
    return Object.freeze({id, label, phase, family, steps, rationale});
}
let registry: readonly Strategy[]=Object.freeze([
    entry("make_ten", "Make ten", "deriving", "addition", ["Split the second addend so the first reaches ten.", "Add the ten.", "Add what is left."], "Ten is the anchor every other addition fact can be rebuilt from."),
    entry("doubles", "Doubles", "deriving", "addition", ["Recall the double of the smaller number.", "Adjust by the difference."], "Doubles are the facts most easily stored, so the rest are grown from them."),
    entry("near_doubles", "Near doubles", "deriving", "addition", ["Double the smaller addend.", "Add one more."], "A fact one away from a double costs one extra step rather than a new memory."),
    entry("bridging", "Bridging ten", "deriving", "addition", ["Break the second addend at the ten.", "Add up to the next ten.", "Add the remainder."], "Crossing a ten is the step where counting on stops being reliable."),
    entry("compensation", "Compensation", "deriving", "addition", ["Round one addend to a friendly number.", "Add the friendly number.", "Take back the amount that was added."], "Adjusting a rounded number is faster than adding the exact one."),
    entry("left_to_right", "Left to right", "mastery", "addition", ["Add the largest place values first.", "Carry each partial sum forward."], "Reading the most significant digits first keeps the running total close to the answer."),
    entry("constant_difference", "Constant difference", "mastery", "addition", ["Shift both numbers by the same amount.", "Compute the easier pair."], "The difference of two numbers does not change when both move by the same amount."),
    entry("count_up", "Count up", "counting", "subtraction", ["Start at the subtrahend.", "Count forward to the minuend."], "Subtraction is the distance between two numbers, which is easiest to walk."),
    entry("compensation", "Compensation", "deriving", "subtraction", ["Round the subtrahend.", "Subtract the rounded value.", "Add back the extra."], "Subtracting a friendly number and correcting is faster than borrowing across places."),
    entry("partial_products", "Partial products", "deriving", "multiplication", ["Split one factor by place value.", "Multiply each part.", "Add the partial products."], "The distributive law turns one hard product into two easy ones."),
    entry("doubling_halving", "Doubling and halving", "deriving", "multiplication", ["Double one factor.", "Halve the other.", "Multiply the new pair."], "The product is unchanged when one factor doubles and the other halves."),
    entry("x5_x25_x50", "Times 5, 25 and 50", "mastery", "multiplication", ["Rewrite 5 as 10/2, 25 as 100/4 and 50 as 100/2.", "Multiply by the power of ten.", "Divide by the small factor."], "Each factor is a power of ten over a divisor, and powers of ten cost nothing."),
    entry("difference_of_squares", "Difference of squares", "mastery", "multiplication", ["Find the midpoint of the factors.", "Square it.", "Subtract the square of the distance."], "(n-d)(n+d)=n^2-d^2 replaces a product with a square and a small subtraction."),
    entry("near_100", "Near 100", "mastery", "multiplication", ["Write the factor as 100 minus a small amount.", "Multiply the small amount.", "Subtract from 100 times the other factor."], "A factor close to 100 is cheapest to handle as 100 with a correction."),
    entry("compatible_numbers", "Compatible numbers", "deriving", "division", ["Round the dividend to a multiple of the divisor.", "Divide the friendly number.", "Correct by the remainder."], "A divisor that divides a nearby round number removes the long division."),
    entry("divisibility_rules", "Divisibility rules", "mastery", "division", ["Test the digit sum for 3 and 9.", "Test the last digit for 2 and 5.", "Decide whether the divisor can go in at all."], "Knowing a factor is present is often enough to simplify before dividing."),
    entry("benchmark_fractions", "Benchmark fractions", "deriving", "fractions", ["Compare the fraction to 0, 1/2 and 1.", "Place it between two benchmarks.", "Estimate or compute from there."], "Half and one are the anchors that make a fraction's size visible."),
    entry("percent_anchors", "Percent anchors", "deriving", "percents", ["Break the percent into 10%, 5% and 1% anchors.", "Compute each anchor of the base.", "Add the parts."], "Every percent is a sum of a few anchors that are easy to take."),
    entry("rounding", "Rounding", "deriving", "estimation", ["Round each number to a leading place.", "Compute with the rounded numbers."], "Rounding keeps the leading digits and discards the noise that makes mental work slow."),
    entry("front_end", "Front end", "deriving", "estimation", ["Work with the leftmost digits first.", "Refine with the next place if needed."], "The leading digits determine the size of the answer, which is usually the point."),
    entry("clustering", "Clustering", "deriving", "estimation", ["Notice several addends near one value.", "Multiply that value by the count.", "Adjust for the drift."], "A cluster of similar addends is one multiplication plus a small correction."),
    entry("compatible_numbers", "Compatible numbers", "deriving", "estimation", ["Change the numbers to a pair that works easily together.", "Compute the easy pair."], "Estimation is about the size of the answer, so numbers may be bent toward each other."),
    entry("benchmark", "Benchmark", "deriving", "estimation", ["Find a nearby landmark such as 1/2, 100 or 30.", "Compare the quantity to it."], "A benchmark turns an absolute value into a quick relation."),
    entry("adjust", "Adjust", "mastery", "estimation", ["Estimate with rounded numbers.", "Track whether each rounding went up or down.", "Adjust the estimate in the net direction."], "Rounding error has a sign, so it can be corrected instead of ignored.")
]);
let byId: Map<string, Strategy>=new Map();
for (let item of registry){
    if (!byId.has(item.id)) byId.set(item.id, item);
}
/**
 * Looks up one strategy by id.
 * @param id - The strategy id.
 * @returns The first registered strategy with that id, or undefined when the id is unknown.
 */
export function strategy(id: string): Strategy|undefined{
    return byId.get(id);
}
/**
 * Lists the strategies taught under one family, in registry order.
 * @param family - The family id, such as "addition".
 * @returns The matching strategies, or an empty array when the family is unknown.
 */
export function strategiesForFamily(family: string): Strategy[]{
    return registry.filter(s=>s.family===family);
}
/**
 * Lists every distinct strategy, one per id.
 * @returns The strategies in registry order, with shared ids kept once.
 */
export function allStrategies(): Strategy[]{
    return Array.from(byId.values());
}

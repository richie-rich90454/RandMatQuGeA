/**
 * @file The deterministic arithmetic drills behind the mental-math path.
 * @description A fact family is a bounded drill: add and subtract within twenty,
 * multiply and divide to twelve. Every question is drawn only from the injected
 * RNG, and it carries the phase of the strategy the fact invites, so a doubles
 * fact is practiced as deriving rather than as counting. The strategy id is part
 * of the result because the phase is not a separate decision: it is read from the
 * registry, and a caller that wants to explain the question needs the id too.
 */
import type{RngFn}from"../../types/global";
import{randInt}from"../core/Rng";
import{strategy}from"./Strategies";
import type{StrategyPhase}from"./Strategies";
export type FactOperation="addition"|"subtraction"|"multiplication"|"division";
export interface FactFamily{
    id: string;
    label: string;
    operation: FactOperation;
    max: number;
}
export interface FactQuestion{
    operands: number[];
    operation: FactOperation;
    answer: number;
    strategyId: string;
    phase: StrategyPhase;
}
let families: readonly FactFamily[]=Object.freeze([
    Object.freeze({id:"add_within_20", label:"Addition within 20", operation:"addition", max:20}),
    Object.freeze({id:"sub_within_20", label:"Subtraction within 20", operation:"subtraction", max:20}),
    Object.freeze({id:"mul_to_12", label:"Multiplication to 12", operation:"multiplication", max:12}),
    Object.freeze({id:"div_to_12", label:"Division to 12", operation:"division", max:12})
]);
/**
 * Chooses the strategy a fact invites, by the shape of its operands.
 * @param operation - The operation being practiced.
 * @param operands - The two printed operands.
 * @returns A strategy id that exists in the registry.
 */
function invitedStrategy(operation: FactOperation, operands: number[]): string{
    let a=operands[0];
    let b=operands[1];
    if (operation==="addition"){
        if (a===b) return "doubles";
        if (Math.abs(a-b)===1) return "near_doubles";
        if (a+b===10) return "make_ten";
        if (a<10&&b<10&&a+b>10) return "bridging";
        return "left_to_right";
    }
    if (operation==="subtraction"){
        if (b===10||b%10===0) return "compensation";
        return "count_up";
    }
    if (operation==="multiplication"){
        if (a===b) return "partial_products";
        if (a===5||b===5||a===25||b===25||a===50||b===50) return "x5_x25_x50";
        if (Math.abs(a-b)===2) return "difference_of_squares";
        return "partial_products";
    }
    if (b===2||b===3||b===5||b===9||b===10) return "divisibility_rules";
    return "compatible_numbers";
}
/**
 * Assembles a question and reads its phase from the invited strategy.
 * @param operands - The two printed operands.
 * @param operation - The operation being practiced.
 * @param answer - The exact answer.
 * @returns The complete question.
 */
function question(operands: number[], operation: FactOperation, answer: number): FactQuestion{
    let strategyId=invitedStrategy(operation, operands);
    return{operands, operation, answer, strategyId, phase:strategy(strategyId)!.phase};
}
/**
 * Lists the drill families, from easiest to hardest.
 * @returns A fresh array of the four families.
 */
export function factFamilies(): FactFamily[]{
    return families.slice();
}
/**
 * Draws one drill question from a family using only the injected RNG.
 * @param family - The family to draw from.
 * @param rng - The seeded random source.
 * @returns A question whose answer is exact for its printed operands.
 */
export function buildFactQuestion(family: FactFamily, rng: RngFn): FactQuestion{
    if (family.operation==="addition"){
        let a=randInt(rng, 1, family.max-1);
        let b=randInt(rng, 1, family.max-a);
        return question([a, b], "addition", a+b);
    }
    if (family.operation==="subtraction"){
        let a=randInt(rng, 2, family.max);
        let b=randInt(rng, 1, a-1);
        return question([a, b], "subtraction", a-b);
    }
    if (family.operation==="multiplication"){
        let a=randInt(rng, 1, family.max);
        let b=randInt(rng, 1, family.max);
        return question([a, b], "multiplication", a*b);
    }
    let divisor=randInt(rng, 1, family.max);
    let quotient=randInt(rng, 1, family.max);
    return question([divisor*quotient, divisor], "division", quotient);
}

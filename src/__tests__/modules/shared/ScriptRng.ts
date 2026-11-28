import{expect}from"vitest";
import type{RngFn, QuestionDto}from"../../../types/global";

/**
 * A deterministic RNG that returns the given values in order, then repeats the
 * last one. Lets a test pick a generator's branch and every draw inside it.
 */
export function scripted(values: number[], fallback: number=0.5): RngFn{
    let index=0;
    return ()=>{
        if (index<values.length){
            let value=values[index] as number;
            index++;
            return value;
        }
        return fallback;
    };
}

/**
 * An RNG whose first draw selects one branch of a generator that picks from a
 * list of `count` types, followed by the supplied draws.
 */
export function branchRng(index: number, count: number, rest: number[]=[], fallback: number=0.5): RngFn{
    return scripted([(index+0.5)/count, ...rest], fallback);
}

/**
 * A deterministic RNG that returns the same value for every draw.
 */
export function constant(value: number): RngFn{
    return ()=>value;
}

/**
 * Asserts the option-set shape every generator must meet, for text or numeric
 * options.
 */
export function expectOptions(dto: QuestionDto, count: number=4): void{
    expect(typeof dto.latex).toBe("string");
    expect(dto.latex.length).toBeGreaterThan(0);
    expect(typeof dto.correct).toBe("string");
    expect(dto.correct.length).toBeGreaterThan(0);
    let choices=dto.choices as string[];
    expect(Array.isArray(choices)).toBe(true);
    expect(choices.length).toBe(count);
    expect(choices[0]).toBe(dto.correct);
    expect(new Set(choices).size).toBe(count);
    for(let choice of choices){
        expect(typeof choice).toBe("string");
        expect(choice.length).toBeGreaterThan(0);
    }
}

/**
 * Asserts the structural contract every multiple-choice generator must meet.
 * A prime list, a sentence or an equation is a legitimate text answer, so the
 * numeric-option check applies only when the key itself is a number.
 */
export function expectMcq(dto: QuestionDto, count: number=4): void{
    expectOptions(dto, count);
    if (!Number.isFinite(Number(dto.correct))) return;
    for(let choice of dto.choices as string[]){
        expect(Number.isFinite(Number(choice))).toBe(true);
    }
}

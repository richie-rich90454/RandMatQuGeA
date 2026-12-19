/**
 * @file Shared assertions for the Statistics generator tests.
 * @description The contract every generator must satisfy is the same one the
 * oracle enforces: a well-formed DTO, four distinct options with exactly one
 * correct, a three-rung hint ladder and a worked solution. The per-topic files
 * add the semantic check that recomputes the answer from the printed prompt.
 */
import{expect}from"vitest";
import{seededRng}from"../../../main/core/Rng";
import type{QuestionDto, RngFn}from"../../../types/global";

/** A generator under test. */
export type Generator=(difficulty?: string, rng?: RngFn)=>QuestionDto;

/** The difficulties every topic is driven at. */
export const DIFFICULTIES=["easy", "medium", "hard"];

/**
 * Runs a generator over every difficulty and a range of seeds.
 * @param generate - The generator.
 * @param seeds - How many seeds per difficulty.
 * @param difficulties - The difficulties to drive.
 * @returns Every generated question.
 */
export function drive(generate: Generator, seeds: number=60, difficulties: string[]=DIFFICULTIES): QuestionDto[]{
    let out: QuestionDto[]=[];
    for(let difficulty of difficulties){
        for(let seed=1; seed<=seeds; seed++) out.push(generate(difficulty, seededRng(seed)));
    }
    return out;
}

/**
 * The identity an option is compared by: a number by value, anything else by
 * lower-cased trimmed text.
 * @param option - The option.
 * @returns The identity.
 */
export function optionKey(option: string): string{
    let text=option.trim().toLowerCase();
    if(/^[+-]?(\d+\.?\d*|\.\d+)$/.test(text)) return "n:"+String(Number(text));
    return "t:"+text;
}

/**
 * Asserts the DTO contract and the option contract.
 * @param dto - The generated question.
 */
export function expectContract(dto: QuestionDto): void{
    expect(dto.latex.length).toBeGreaterThan(0);
    expect(dto.correct.length).toBeGreaterThan(0);
    expect(dto.expectedFormat?.length??0).toBeGreaterThan(0);
    expect(dto.subskill?.length??0).toBeGreaterThan(0);
    expect(dto.hints?.rungs).toHaveLength(3);
    expect(dto.hints?.concede.length??0).toBeGreaterThan(0);
    expect(dto.solution?.length??0).toBeGreaterThan(0);
    if (dto.choices){
        expect(dto.choices).toHaveLength(4);
        let keys=dto.choices.map(optionKey);
        expect(new Set(keys).size).toBe(4);
        expect(dto.choices).toContain(dto.correct);
    }
}

/**
 * Asserts that the same seed and difficulty reproduce the same question.
 * @param generate - The generator.
 * @param difficulty - The difficulty.
 * @param seed - The seed.
 */
export function expectDeterministic(generate: Generator, difficulty: string="medium", seed: number=7): void{
    expect(generate(difficulty, seededRng(seed))).toEqual(generate(difficulty, seededRng(seed)));
}

/**
 * Collects the sub-skills a generator reaches across seeds.
 * @param generate - The generator.
 * @param seeds - How many seeds to try.
 * @returns The sub-skills seen.
 */
export function subskillsSeen(generate: Generator, seeds: number=400): Set<string>{
    let seen=new Set<string>();
    for(let seed=1; seed<=seeds; seed++){
        let dto=generate("medium", seededRng(seed));
        if (dto.subskill) seen.add(dto.subskill);
    }
    return seen;
}

/**
 * Asserts that a generator reaches every branch it declares.
 * @param generate - The generator.
 * @param expected - The sub-skills that must appear.
 */
export function expectBranches(generate: Generator, expected: string[]): void{
    let seen=subskillsSeen(generate);
    for(let name of expected) expect(seen.has(name), "missing branch "+name).toBe(true);
}

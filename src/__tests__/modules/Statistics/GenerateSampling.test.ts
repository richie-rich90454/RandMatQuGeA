/**
 * @file Tests for generateSampling.
 * @description Determinism, the option contract, every branch, and a check
 * that each scenario's wording actually carries its graded answer.
 */
import{describe,it,expect}from"vitest";
import{generateSampling}from"../../../modules/Statistics/GenerateSampling";
import{expectContract, expectDeterministic, expectBranches, drive}from"./StatTestSupport";
import type{QuestionDto}from"../../../types/global";

/**
 * The answer a reader should derive from the scenario text.
 * @param dto - The generated question.
 * @returns The expected answer.
 */
function expectedAnswer(dto: QuestionDto): string{
    let text=dto.latex;
    if (dto.subskill==="sampling_method"){
        if (text.includes("random number generator")) return "simple random sample";
        if (text.includes("by grade level")) return "stratified sample";
        if (text.includes("classrooms")) return "cluster sample";
        return "systematic sample";
    }
    if (dto.subskill==="bias_source"){
        if (text.includes("mailed")) return "nonresponse bias";
        if (text.includes("posted online")) return "voluntary response bias";
        if (text.includes("only at a gym")) return "undercoverage bias";
        return "response bias";
    }
    if (dto.subskill==="experiment_design"){
        if (text.includes("randomly assigned to the treatment")) return "randomization";
        if (text.includes("grouped by age")) return "blocking";
        if (text.includes("Pairs")) return "matched pairs";
        return "control";
    }
    if (text.includes("randomly assign")) return "an experiment, which can establish causation";
    return "an observational study, which cannot establish causation";
}

describe("generateSampling",()=>{
    it("is deterministic for a fixed seed",()=>{
        for(let seed=1; seed<=20; seed++) expectDeterministic(generateSampling, "hard", seed);
    });
    it("satisfies the DTO and option contract",()=>{
        for(let dto of drive(generateSampling)) expectContract(dto);
    });
    it("reaches every branch",()=>{
        expectBranches(generateSampling, ["sampling_method", "bias_source", "experiment_design", "causal_claim"]);
    });
    it("grades the answer the scenario describes",()=>{
        let checked=0;
        for(let dto of drive(generateSampling)){
            expect(dto.correct).toBe(expectedAnswer(dto));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("offers every category exactly once for a word question",()=>{
        for(let dto of drive(generateSampling)){
            expect(dto.choices).toHaveLength(4);
            expect(new Set(dto.choices).size).toBe(4);
        }
    });
});

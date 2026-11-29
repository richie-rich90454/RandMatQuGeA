/**
 * @vitest-environment jsdom
 */
import {describe,it,expect,vi} from "vitest";
import{
    getMaxCoeff,
    latexToPlain,
    trigFunctions,
    expFunctions,
    logFunctions,
    trigIntegrals,
    generateDerivative,
    generateIntegral,
    generateLimit,
    generateRelatedRates,
    generateLimitsContinuity,
    generateApplicationsDiff,
    generateIntegrationAdvanced,
    generateGraphicalCalculus,
    generateParametricPolarVector,
    generateSequencesSeries,
}from "../../../modules/Calculus/index";
describe("index barrel",()=>{
    it("re-exports the utilities, tables and generators",()=>{
        expect(typeof getMaxCoeff).toBe("function");
        expect(typeof latexToPlain).toBe("function");
        expect(Array.isArray(trigFunctions)).toBe(true);
        expect(Array.isArray(expFunctions)).toBe(true);
        expect(Array.isArray(logFunctions)).toBe(true);
        expect(Array.isArray(trigIntegrals)).toBe(true);
        expect(typeof generateDerivative).toBe("function");
        expect(typeof generateIntegral).toBe("function");
        expect(typeof generateLimit).toBe("function");
        expect(typeof generateRelatedRates).toBe("function");
        expect(typeof generateLimitsContinuity).toBe("function");
        expect(typeof generateApplicationsDiff).toBe("function");
        expect(typeof generateIntegrationAdvanced).toBe("function");
        expect(typeof generateGraphicalCalculus).toBe("function");
        expect(typeof generateParametricPolarVector).toBe("function");
        expect(typeof generateSequencesSeries).toBe("function");
    });
});
describe("index barrel — DTO return",()=>{
    it("should return QuestionDto with correct/alternate",()=>{
        const rng=vi.fn()
            .mockReturnValueOnce(0.1)
            .mockReturnValueOnce(0.1)
            .mockReturnValueOnce(0.3)
            .mockReturnValue(0.5);
        const dto=generateDerivative(undefined, rng);
        expect(dto).toBeDefined();
        expect(dto).toHaveProperty("correct");
        expect(dto).toHaveProperty("alternate");
        expect(typeof dto.correct).toBe("string");
    });
    it("should return QuestionDto with expectedFormat",()=>{
        const rng=vi.fn()
            .mockReturnValueOnce(0.1)
            .mockReturnValueOnce(0.1)
            .mockReturnValueOnce(0.3)
            .mockReturnValue(0.5);
        const dto=generateDerivative(undefined, rng);
        expect(dto.expectedFormat).toBeDefined();
        expect(typeof dto.expectedFormat).toBe("string");
    });
    it("should handle easy difficulty",()=>{
        const rng=vi.fn()
            .mockReturnValueOnce(0.1)
            .mockReturnValueOnce(0.1)
            .mockReturnValueOnce(0.3)
            .mockReturnValue(0.5);
        const dto=generateDerivative("easy", rng);
        expect(dto).toBeDefined();
        expect(dto).toHaveProperty("correct");
    });
    it("should handle medium difficulty",()=>{
        const rng=vi.fn()
            .mockReturnValueOnce(0.1)
            .mockReturnValueOnce(0.1)
            .mockReturnValueOnce(0.3)
            .mockReturnValue(0.5);
        const dto=generateDerivative("medium", rng);
        expect(dto).toBeDefined();
        expect(dto).toHaveProperty("correct");
    });
    it("should handle hard difficulty",()=>{
        const rng=vi.fn()
            .mockReturnValueOnce(0.1)
            .mockReturnValueOnce(0.1)
            .mockReturnValueOnce(0.3)
            .mockReturnValue(0.5);
        const dto=generateDerivative("hard", rng);
        expect(dto).toBeDefined();
        expect(dto).toHaveProperty("correct");
    });
});

/**
 * @vitest-environment jsdom
 */
import {describe,it,expect} from "vitest";
import {generateLogarithm} from "../../../../modules/Algebra/advanced/GenerateLogarithm";
import {seededRng} from "../../../../main/core/Rng";
function sequence(values: number[]): ()=>number{
    let index=0;
    return ()=>values[index++]??0;
}
describe("generateLogarithm",()=>{
    it("returns a QuestionDto with required fields",()=>{
        const dto=generateLogarithm("medium", seededRng(42));
        expect(dto).toHaveProperty("latex");
        expect(dto).toHaveProperty("correct");
        expect(dto).toHaveProperty("alternate");
        expect(typeof dto.latex).toBe("string");
        expect(dto.latex.length).toBeGreaterThan(0);
        expect(typeof dto.correct).toBe("string");
        expect(dto.correct.length).toBeGreaterThan(0);
    });
    it("returns expectedFormat string",()=>{
        const dto=generateLogarithm("medium", seededRng(42));
        expect(dto.expectedFormat).toBeDefined();
        expect(typeof dto.expectedFormat).toBe("string");
    });
    it("returns choices array",()=>{
        const dto=generateLogarithm("medium", seededRng(42));
        expect(Array.isArray(dto.choices)).toBe(true);
        expect(dto.choices!.length).toBeGreaterThanOrEqual(1);
    });
    it("should handle easy difficulty",()=>{
        const dto=generateLogarithm("easy", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle medium difficulty",()=>{
        const dto=generateLogarithm("medium", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle hard difficulty",()=>{
        const dto=generateLogarithm("hard", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("returns deterministic output for same seed",()=>{
        const dto1=generateLogarithm("medium", seededRng(42));
        const dto2=generateLogarithm("medium", seededRng(42));
        expect(dto1).toEqual(dto2);
    });
    it("produces different output for different seeds",()=>{
        const dto1=generateLogarithm("medium", seededRng(42));
        const dto2=generateLogarithm("medium", seededRng(99));
        expect(dto1).not.toEqual(dto2);
    });
    it("keys the expression that the change-of-base prompt asks for",()=>{
        const dto=generateLogarithm("medium", sequence([0.3,0,0,0.4]));
        expect(dto.latex).toContain("Express");
        expect(dto.correct).toContain("log_");
        expect(dto.display).toBe(dto.correct);
    });
});

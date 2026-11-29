/**
 * @vitest-environment jsdom
 */
import {describe,it,expect} from "vitest";
import {generateLinearWordProblem} from "../../../../modules/Algebra/advanced/GenerateLinearWordProblem";
import {seededRng} from "../../../../main/core/Rng";
function sequence(values: number[]): ()=>number{
    let index=0;
    return ()=>values[index++]??0;
}
describe("generateLinearWordProblem",()=>{
    it("returns a QuestionDto with required fields",()=>{
        const dto=generateLinearWordProblem("medium", seededRng(42));
        expect(dto).toHaveProperty("latex");
        expect(dto).toHaveProperty("correct");
        expect(dto).toHaveProperty("alternate");
        expect(typeof dto.latex).toBe("string");
        expect(dto.latex.length).toBeGreaterThan(0);
        expect(typeof dto.correct).toBe("string");
        expect(dto.correct.length).toBeGreaterThan(0);
    });
    it("returns expectedFormat string",()=>{
        const dto=generateLinearWordProblem("medium", seededRng(42));
        expect(dto.expectedFormat).toBeDefined();
        expect(typeof dto.expectedFormat).toBe("string");
    });
    it("returns choices array",()=>{
        const dto=generateLinearWordProblem("medium", seededRng(42));
        expect(Array.isArray(dto.choices)).toBe(true);
        expect(dto.choices!.length).toBeGreaterThanOrEqual(1);
    });
    it("should handle easy difficulty",()=>{
        const dto=generateLinearWordProblem("easy", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle medium difficulty",()=>{
        const dto=generateLinearWordProblem("medium", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle hard difficulty",()=>{
        const dto=generateLinearWordProblem("hard", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("returns deterministic output for same seed",()=>{
        const dto1=generateLinearWordProblem("medium", seededRng(42));
        const dto2=generateLinearWordProblem("medium", seededRng(42));
        expect(dto1).toEqual(dto2);
    });
    it("produces different output for different seeds",()=>{
        const dto1=generateLinearWordProblem("medium", seededRng(42));
        const dto2=generateLinearWordProblem("medium", seededRng(99));
        expect(dto1).not.toEqual(dto2);
    });
    it("keys the mixture amount exactly as the printed values give it",()=>{
        const dto=generateLinearWordProblem("medium", sequence([0.99,0.3,0.2]));
        const printed=dto.latex.match(/A (\d+) gallon mixture contains (\d+)%/);
        expect(printed).not.toBeNull();
        const total=Number(printed![1]);
        const percent=Number(printed![2]);
        expect(Number(dto.correct)).toBe(total*percent/100);
        expect(Number.isInteger(total*percent/100)).toBe(true);
    });
});

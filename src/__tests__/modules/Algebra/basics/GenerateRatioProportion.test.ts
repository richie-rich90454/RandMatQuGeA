/**
 * @vitest-environment jsdom
 */
import {describe,it,expect} from "vitest";
import {generateRatioProportion} from "../../../../modules/Algebra/basics/GenerateRatioProportion";
import {seededRng} from "../../../../main/core/Rng";
function sequence(values: number[]): ()=>number{
    let index=0;
    return ()=>values[index++]??0;
}
describe("generateRatioProportion",()=>{
    it("returns a QuestionDto with required fields",()=>{
        const dto=generateRatioProportion("medium", seededRng(42));
        expect(dto).toHaveProperty("latex");
        expect(dto).toHaveProperty("correct");
        expect(dto).toHaveProperty("alternate");
        expect(typeof dto.latex).toBe("string");
        expect(dto.latex.length).toBeGreaterThan(0);
        expect(typeof dto.correct).toBe("string");
        expect(dto.correct.length).toBeGreaterThan(0);
    });
    it("returns expectedFormat string",()=>{
        const dto=generateRatioProportion("medium", seededRng(42));
        expect(dto.expectedFormat).toBeDefined();
        expect(typeof dto.expectedFormat).toBe("string");
    });
    it("returns choices array",()=>{
        const dto=generateRatioProportion("medium", seededRng(42));
        expect(Array.isArray(dto.choices)).toBe(true);
        expect(dto.choices!.length).toBeGreaterThanOrEqual(1);
    });
    it("should handle easy difficulty",()=>{
        const dto=generateRatioProportion("easy", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle medium difficulty",()=>{
        const dto=generateRatioProportion("medium", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle hard difficulty",()=>{
        const dto=generateRatioProportion("hard", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("returns deterministic output for same seed",()=>{
        const dto1=generateRatioProportion("medium", seededRng(42));
        const dto2=generateRatioProportion("medium", seededRng(42));
        expect(dto1).toEqual(dto2);
    });
    it("produces different output for different seeds",()=>{
        const dto1=generateRatioProportion("medium", seededRng(42));
        const dto2=generateRatioProportion("medium", seededRng(99));
        expect(dto1).not.toEqual(dto2);
    });
    it("prices one item by dividing the cost by the quantity",()=>{
        const dto=generateRatioProportion("medium", sequence([0.8,0.5,0.5]));
        expect(dto.latex).toContain("70 items cost 7 dollars");
        expect(dto.correct).toBe("0.10");
    });
    it("keys a proportion solution that is a whole number",()=>{
        const dto=generateRatioProportion("medium", sequence([0.3,0.2,0.6,0]));
        expect(dto.correct).toBe("5");
        expect(Number.isInteger(Number(dto.correct))).toBe(true);
    });
});

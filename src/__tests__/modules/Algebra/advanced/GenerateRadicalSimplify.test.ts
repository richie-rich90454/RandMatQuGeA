/**
 * @vitest-environment jsdom
 */
import {describe,it,expect} from "vitest";
import {generateRadicalSimplify} from "../../../../modules/Algebra/advanced/GenerateRadicalSimplify";
import {seededRng} from "../../../../main/core/Rng";
function sequence(values: number[]): ()=>number{
    let index=0;
    return ()=>values[index++]??0;
}
describe("generateRadicalSimplify",()=>{
    it("returns a QuestionDto with required fields",()=>{
        const dto=generateRadicalSimplify("medium", seededRng(42));
        expect(dto).toHaveProperty("latex");
        expect(dto).toHaveProperty("correct");
        expect(dto).toHaveProperty("alternate");
        expect(typeof dto.latex).toBe("string");
        expect(dto.latex.length).toBeGreaterThan(0);
        expect(typeof dto.correct).toBe("string");
        expect(dto.correct.length).toBeGreaterThan(0);
    });
    it("returns expectedFormat string",()=>{
        const dto=generateRadicalSimplify("medium", seededRng(42));
        expect(dto.expectedFormat).toBeDefined();
        expect(typeof dto.expectedFormat).toBe("string");
    });
    it("returns choices array",()=>{
        const dto=generateRadicalSimplify("medium", seededRng(42));
        expect(Array.isArray(dto.choices)).toBe(true);
        expect(dto.choices!.length).toBeGreaterThanOrEqual(1);
    });
    it("should handle easy difficulty",()=>{
        const dto=generateRadicalSimplify("easy", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle medium difficulty",()=>{
        const dto=generateRadicalSimplify("medium", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle hard difficulty",()=>{
        const dto=generateRadicalSimplify("hard", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("returns deterministic output for same seed",()=>{
        const dto1=generateRadicalSimplify("medium", seededRng(42));
        const dto2=generateRadicalSimplify("medium", seededRng(42));
        expect(dto1).toEqual(dto2);
    });
    it("produces different output for different seeds",()=>{
        const dto1=generateRadicalSimplify("medium", seededRng(42));
        const dto2=generateRadicalSimplify("medium", seededRng(99));
        expect(dto1).not.toEqual(dto2);
    });
    it("does not offer the unsimplified root when it equals the key",()=>{
        const dto=generateRadicalSimplify("medium", sequence([0.6,0.05,0]));
        expect(dto.correct).toBe("2");
        expect(dto.choices).not.toContain("\\sqrt{4}");
        expect(dto.choices!.filter(choice=>choice==="2")).toHaveLength(1);
    });
    it("offers four distinct options when equal coefficients would collapse two",()=>{
        const dto=generateRadicalSimplify("easy", seededRng(27));
        expect(dto.choices).toHaveLength(4);
        expect(new Set(dto.choices).size).toBe(4);
    });
    it("simplifies the quotient when the radicands have a common square factor",()=>{
        const dto=generateRadicalSimplify("medium", sequence([0.7,0.05,0]));
        expect(dto.correct).toBe("\\frac{\\sqrt{2}}{2}");
        expect(dto.choices).toContain(dto.correct);
        expect(dto.choices).not.toContain("\\sqrt{4}");
    });
});

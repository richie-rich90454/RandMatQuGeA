/**
 * @vitest-environment jsdom
 */
import {describe,it,expect} from "vitest";
import {generateExponent} from "../../../../modules/Algebra/advanced/GenerateExponent";
import {seededRng} from "../../../../main/core/Rng";
function sequence(values: number[]): ()=>number{
    let index=0;
    return ()=>values[index++]??0;
}
describe("generateExponent",()=>{
    it("returns a QuestionDto with required fields",()=>{
        const dto=generateExponent("medium", seededRng(42));
        expect(dto).toHaveProperty("latex");
        expect(dto).toHaveProperty("correct");
        expect(dto).toHaveProperty("alternate");
        expect(typeof dto.latex).toBe("string");
        expect(dto.latex.length).toBeGreaterThan(0);
        expect(typeof dto.correct).toBe("string");
        expect(dto.correct.length).toBeGreaterThan(0);
    });
    it("returns expectedFormat string",()=>{
        const dto=generateExponent("medium", seededRng(42));
        expect(dto.expectedFormat).toBeDefined();
        expect(typeof dto.expectedFormat).toBe("string");
    });
    it("returns choices array",()=>{
        const dto=generateExponent("medium", seededRng(42));
        expect(Array.isArray(dto.choices)).toBe(true);
        expect(dto.choices!.length).toBeGreaterThanOrEqual(1);
    });
    it("should handle easy difficulty",()=>{
        const dto=generateExponent("easy", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle medium difficulty",()=>{
        const dto=generateExponent("medium", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle hard difficulty",()=>{
        const dto=generateExponent("hard", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("returns deterministic output for same seed",()=>{
        const dto1=generateExponent("medium", seededRng(42));
        const dto2=generateExponent("medium", seededRng(42));
        expect(dto1).toEqual(dto2);
    });
    it("produces different output for different seeds",()=>{
        const dto1=generateExponent("medium", seededRng(42));
        const dto2=generateExponent("medium", seededRng(99));
        expect(dto1).not.toEqual(dto2);
    });
    it("does not offer an integer exponent twice in decimal form",()=>{
        const dto=generateExponent("medium", sequence([0.3,0,0]));
        expect(dto.correct).toBe("2");
        expect(dto.choices!.filter(choice=>Number(choice)===2)).toHaveLength(1);
    });
    it("does not offer a growth factor twice at different precision",()=>{
        const dto=generateExponent("medium", sequence([0.7,0,0,0]));
        expect(dto.correct).toBe("1.050");
        expect(dto.choices!.filter(choice=>Number(choice)===1.05)).toHaveLength(1);
    });
    it("does not ask which expression is larger when the two are equal",()=>{
        const dto=generateExponent("medium", sequence([0.9,0,0,0,0]));
        expect(dto.latex).toContain("Which is larger");
        expect(dto.correct).toBe("8");
    });
});

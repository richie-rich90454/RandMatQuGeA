/**
 * @vitest-environment jsdom
 */
import {describe,it,expect} from "vitest";
import {generateSeries} from "../../../../modules/Algebra/advanced/GenerateSeries";
import {seededRng} from "../../../../main/core/Rng";
function sequence(values: number[]): ()=>number{
    let index=0;
    return ()=>values[index++]??0;
}
describe("generateSeries",()=>{
    it("returns a QuestionDto with required fields",()=>{
        const dto=generateSeries("medium", seededRng(42));
        expect(dto).toHaveProperty("latex");
        expect(dto).toHaveProperty("correct");
        expect(dto).toHaveProperty("alternate");
        expect(typeof dto.latex).toBe("string");
        expect(dto.latex.length).toBeGreaterThan(0);
        expect(typeof dto.correct).toBe("string");
        expect(dto.correct.length).toBeGreaterThan(0);
    });
    it("returns expectedFormat string",()=>{
        const dto=generateSeries("medium", seededRng(42));
        expect(dto.expectedFormat).toBeDefined();
        expect(typeof dto.expectedFormat).toBe("string");
    });
    it("returns choices array",()=>{
        const dto=generateSeries("medium", seededRng(42));
        expect(Array.isArray(dto.choices)).toBe(true);
        expect(dto.choices!.length).toBeGreaterThanOrEqual(1);
    });
    it("should handle easy difficulty",()=>{
        const dto=generateSeries("easy", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle medium difficulty",()=>{
        const dto=generateSeries("medium", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle hard difficulty",()=>{
        const dto=generateSeries("hard", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("returns deterministic output for same seed",()=>{
        const dto1=generateSeries("medium", seededRng(42));
        const dto2=generateSeries("medium", seededRng(42));
        expect(dto1).toEqual(dto2);
    });
    it("produces different output for different seeds",()=>{
        const dto1=generateSeries("medium", seededRng(42));
        const dto2=generateSeries("medium", seededRng(99));
        expect(dto1).not.toEqual(dto2);
    });
    it("computes a geometric sum from the ratio the prompt prints",()=>{
        const dto=generateSeries("medium", sequence([0.3,0,0.6,0.005,0.9]));
        const a1=Number(dto.latex.match(/a_1=(\d+)/)![1]);
        const r=Number(dto.latex.match(/r=(-?[\d.]+)/)![1]);
        const n=Number(dto.latex.match(/first (\d+) terms/)![1]);
        const sum=a1*(1-Math.pow(r,n))/(1-r);
        expect(dto.correct).toBe(sum.toFixed(2));
    });
    it("tops up a geometric option set whose rounded distractors collapse",()=>{
        const dto=generateSeries("easy", seededRng(18));
        expect(dto.choices).toHaveLength(4);
        expect(new Set(dto.choices).size).toBe(4);
    });
    it("offers exactly one of the two convergence verdicts",()=>{
        const dto=generateSeries("medium", sequence([0.5,0]));
        expect(dto.correct).toBe("converges");
        expect(dto.choices).not.toContain("absolutely convergent");
        expect(dto.choices).not.toContain("conditionally convergent");
        expect(dto.choices).toContain("diverges");
    });
});

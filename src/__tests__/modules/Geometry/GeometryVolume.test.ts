/**
 * @vitest-environment jsdom
 */
import {describe,it,expect} from "vitest";
import {generateVolumeSphere} from "../../../modules/Geometry/GeometryVolume.js";
import {seededRng} from "../../../main/core/Rng";
describe("generateVolumeSphere",()=>{
    it("returns a QuestionDto with required fields",()=>{
        const dto=generateVolumeSphere("medium", seededRng(42));
        expect(dto).toHaveProperty("latex");
        expect(dto).toHaveProperty("correct");
        expect(dto).toHaveProperty("alternate");
        expect(typeof dto.latex).toBe("string");
        expect(dto.latex.length).toBeGreaterThan(0);
        expect(typeof dto.correct).toBe("string");
        expect(dto.correct.length).toBeGreaterThan(0);
    });
    it("returns expectedFormat string",()=>{
        const dto=generateVolumeSphere("medium", seededRng(42));
        expect(dto.expectedFormat).toBeDefined();
        expect(typeof dto.expectedFormat).toBe("string");
    });
    it("returns choices array",()=>{
        const dto=generateVolumeSphere("medium", seededRng(42));
        expect(Array.isArray(dto.choices)).toBe(true);
        expect(dto.choices!.length).toBeGreaterThanOrEqual(1);
    });
    it("should handle easy difficulty",()=>{
        const dto=generateVolumeSphere("easy", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle medium difficulty",()=>{
        const dto=generateVolumeSphere("medium", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("should handle hard difficulty",()=>{
        const dto=generateVolumeSphere("hard", seededRng(42));
        expect(dto.correct).toBeDefined();
    });
    it("returns deterministic output for same seed",()=>{
        const dto1=generateVolumeSphere("medium", seededRng(42));
        const dto2=generateVolumeSphere("medium", seededRng(42));
        expect(dto1).toEqual(dto2);
    });
    it("produces different output for different seeds",()=>{
        const dto1=generateVolumeSphere("medium", seededRng(42));
        const dto2=generateVolumeSphere("medium", seededRng(99));
        expect(dto1).not.toEqual(dto2);
    });
});

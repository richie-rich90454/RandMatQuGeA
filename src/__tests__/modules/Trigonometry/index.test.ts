/**
 * @vitest-environment jsdom
 */
import {describe,it,expect,vi} from "vitest";
import * as trig from "../../../modules/Trigonometry/index.js";
describe("Trigonometry index exports",()=>{
    it("re-exports the public generators and helpers",()=>{
        expect(typeof trig.generateSin).toBe("function");
        expect(typeof trig.generateCosine).toBe("function");
        expect(typeof trig.generateTangent).toBe("function");
        expect(typeof trig.generateCosecant).toBe("function");
        expect(typeof trig.formatPiFraction).toBe("function");
    });
});
describe("Trigonometry index functions",()=>{
    it("should return a QuestionDto with correct answer",()=>{
        const rng=vi.fn().mockReturnValue(0.5);
        const dto=trig.generateSin("medium", rng);
        expect(dto).toBeDefined();
        expect(dto.correct).toBeDefined();
        expect(dto.choices).toBeDefined();
    });
    it("should return a QuestionDto with expectedFormat",()=>{
        const rng=vi.fn().mockReturnValue(0.5);
        const dto=trig.generateSin("medium", rng);
        expect(dto.expectedFormat).toBeDefined();
    });
    it("should handle easy difficulty",()=>{
        const rng=vi.fn().mockReturnValue(0.5);
        const dto=trig.generateSin("easy", rng);
        expect(dto.correct).toBeDefined();
    });
    it("should handle medium difficulty",()=>{
        const rng=vi.fn().mockReturnValue(0.5);
        const dto=trig.generateSin("medium", rng);
        expect(dto.correct).toBeDefined();
    });
    it("should handle hard difficulty",()=>{
        const rng=vi.fn().mockReturnValue(0.5);
        const dto=trig.generateSin("hard", rng);
        expect(dto.correct).toBeDefined();
    });
});
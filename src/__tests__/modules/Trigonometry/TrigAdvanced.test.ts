/**
 * @vitest-environment jsdom
 */
import {describe,it,expect,vi} from "vitest";
import {seededRng} from "../../../main/core/Rng";
import {generateTrigGraphs} from "../../../modules/Trigonometry/TrigAdvanced.js";
describe("generateTrigGraphs",()=>{
    it("generates sine type question",()=>{
        const rng=vi.fn().mockReturnValueOnce(0.01).mockReturnValue(0.5);
        const dto=generateTrigGraphs("medium", rng);
        expect(dto.latex).toBeDefined();
        expect(dto.correct).toBeDefined();
        expect(dto.choices).toBeDefined();
    });
    it("generates cosine type question",()=>{
        const rng=vi.fn().mockReturnValueOnce(0.4).mockReturnValue(0.5);
        const dto=generateTrigGraphs("medium", rng);
        expect(dto.latex).toBeDefined();
        expect(dto.correct).toBeDefined();
    });
    it("generates tangent type question",()=>{
        const rng=vi.fn().mockReturnValueOnce(0.8).mockReturnValue(0.5);
        const dto=generateTrigGraphs("medium", rng);
        expect(dto.latex).toBeDefined();
        expect(dto.correct).toBeDefined();
    });
    it("returns deterministic output for same seed",()=>{
        const dto1=generateTrigGraphs("medium", seededRng(42));
        const dto2=generateTrigGraphs("medium", seededRng(42));
        expect(dto1).toEqual(dto2);
    });
    it("handles easy difficulty",()=>{
        const rng=vi.fn().mockReturnValue(0.5);
        const dto=generateTrigGraphs("easy", rng);
        expect(dto.correct).toBeDefined();
    });
    it("handles hard difficulty",()=>{
        const rng=vi.fn().mockReturnValue(0.5);
        const dto=generateTrigGraphs("hard", rng);
        expect(dto.correct).toBeDefined();
    });
    it("includes choices array with correct answer",()=>{
        const rng=vi.fn().mockReturnValue(0.5);
        const dto=generateTrigGraphs("medium", rng);
        expect(Array.isArray(dto.choices)).toBe(true);
        expect(dto.choices).toContain(dto.correct);
    });
});
describe("Trigonometry advanced - comprehensive edge cases",()=>{
    it("all generators should produce non-empty latex",()=>{
        const gens=[generateTrigGraphs];
        for(const gen of gens){
            const rng=vi.fn().mockReturnValue(0.5);
            const dto=gen("medium", rng);
            expect(dto.latex.length).toBeGreaterThan(0);
        }
    });
    it("all generators should include correct answer in choices",()=>{
        const gens=[generateTrigGraphs];
        for(const gen of gens){
            const rng=vi.fn().mockReturnValue(0.5);
            const dto=gen("medium", rng);
            expect(dto.choices).toContain(dto.correct);
        }
    });
    it("should not crash on repeated generate calls",()=>{
        for(let i=0;i<30;i++){
            const rng=vi.fn().mockReturnValue(i/30);
            const dto=generateTrigGraphs("medium", rng);
            expect(dto.correct).toBeDefined();
        }
    });
});

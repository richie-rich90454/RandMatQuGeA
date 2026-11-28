/**
 * @vitest-environment jsdom
 */
import{describe,it,expect}from"vitest";
import{seededRng}from"../../../main/core/Rng";
import{generateSolvingTrigEquations}from"../../../modules/Trigonometry/GenerateTrigEquations";
import{generateTrigIdentities}from"../../../modules/Trigonometry/GenerateTrigIdentities";
import{generateCosecant,generateSecant,generateCotangent}from"../../../modules/Trigonometry/TrigReciprocal";
import{generateInverseTrigonometry}from"../../../modules/Trigonometry/GenerateInverseTrig";
import{generateTrigGraphs}from"../../../modules/Trigonometry/TrigAdvanced";
import{generateExactValues}from"../../../modules/Trigonometry/GenerateExactValues";
import{generateTangent}from"../../../modules/Trigonometry/TrigBasic";
describe("trigonometric equations",()=>{
    it("seed 35 medium keys cos x = sqrt(3)/2 to 30 degrees",()=>{
        let dto=generateSolvingTrigEquations("medium", seededRng(35));
        expect(dto.latex).toContain("\\cos(x) = \\frac{\\sqrt{3}}{2}");
        expect(dto.correct).toBe("30");
    });
    it("seed 80 hard counts two solutions of cos^2 x = cos x on a half turn",()=>{
        let dto=generateSolvingTrigEquations("hard", seededRng(80));
        expect(dto.latex).toContain("[0^{\\circ}, 180^{\\circ}]");
        expect(dto.latex).toContain("\\cos^{2}(x) = \\cos(x)");
        expect(dto.correct).toBe("2");
    });
});
describe("trigonometric identities",()=>{
    it("seed 30 hard only rewrites a ratio by its reciprocal",()=>{
        let dto=generateTrigIdentities("hard", seededRng(30));
        expect(dto.latex).toContain("Express");
        let pair=dto.latex.match(/Express .*?\\\( (\\[a-z]+)\\theta .*?\\\( (\\[a-z]+)\\theta/);
        expect(pair).not.toBeNull();
        let valid=new Set(["sec:cos", "csc:sin", "cot:tan", "tan:cot", "cos:sec", "sin:csc"]);
        expect(valid.has(pair![1].slice(1)+":"+pair![2].slice(1))).toBe(true);
    });
});
describe("reciprocal values at undefined angles",()=>{
    it("seed 32 medium never grades sec(3pi/2)",()=>{
        let dto=generateSecant("medium", seededRng(32));
        expect(dto.latex).toContain("\\sec");
        expect(Math.abs(Number(dto.correct))).toBeLessThanOrEqual(2);
        for(let choice of dto.choices!) expect(Math.abs(Number(choice))).toBeLessThan(100);
    });
    it("seed 35 medium never grades csc(pi)",()=>{
        let dto=generateCosecant("medium", seededRng(35));
        expect(dto.latex).toContain("\\csc");
        expect(dto.correct).toBe("-2.00");
        for(let choice of dto.choices!) expect(Math.abs(Number(choice))).toBeLessThan(100);
    });
    it("seed 35 medium never grades cot(pi)",()=>{
        let dto=generateCotangent("medium", seededRng(35));
        expect(dto.latex).toContain("\\cot");
        expect(dto.correct).toBe("1.73");
        for(let choice of dto.choices!) expect(Math.abs(Number(choice))).toBeLessThan(100);
    });
});
describe("inverse trigonometric values",()=>{
    it("seed 24 medium keys tan(arccos(sqrt(3)/2)) to sqrt(3)/3",()=>{
        let dto=generateInverseTrigonometry("medium", seededRng(24));
        expect(dto.latex).toContain("\\tan\\left(\\arccos");
        expect(dto.correct).toBe("\\frac{\\sqrt{3}}{3}");
    });
    it("seed 10 hard keys arctan(tan(-3pi/4)) to +45",()=>{
        let dto=generateInverseTrigonometry("hard", seededRng(10));
        expect(dto.latex).toContain("-\\frac{3\\pi}{4}");
        expect(dto.correct).toBe("45");
    });
});
describe("display fields",()=>{
    it("seed 1 medium prints a period without a stray backslash",()=>{
        let dto=generateTrigGraphs("medium", seededRng(1));
        expect(dto.latex).toContain("period of the graphed");
        expect(dto.display).toBe("π");
    });
});
describe("base tangent questions",()=>{
    it("seed 12 medium asks for the general solution its key gives",()=>{
        let dto=generateTangent("medium", seededRng(12));
        expect(dto.latex).toContain("general solution");
        expect(dto.correct).toContain("\\pi n");
    });
});
describe("exact values",()=>{
    it("seed 9 hard states the negative sign of sec(135)",()=>{
        let dto=generateExactValues("hard", seededRng(9));
        expect(dto.latex).toContain("\\sec\\left(135");
        expect(dto.solution!.join(" ")).toContain("\\sec is negative");
    });
});

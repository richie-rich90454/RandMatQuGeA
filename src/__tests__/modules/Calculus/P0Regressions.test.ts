/**
 * @vitest-environment jsdom
 */
import{describe,it,expect,vi}from"vitest";
import{seededRng}from"../../../main/core/Rng";
import{generateFundamentalTheorem}from"../../../modules/Calculus/GenerateFundamentalTheorem";
import{generateIntegrationAdvanced}from"../../../modules/Calculus/CalculusIntegrationAdvanced";
import{generateGraphicalCalculus}from"../../../modules/Calculus/CalculusGraphical";
import{generateSequencesSeries}from"../../../modules/Calculus/CalculusSequencesSeries";
import{generateImproperIntegrals}from"../../../modules/Calculus/GenerateImproperIntegrals";
import{generateApplicationsDiff}from"../../../modules/Calculus/CalculusApplicationsDiff";
import{generateIntegral}from"../../../modules/Calculus/CalculusIntegrals";
import{generateLimit}from"../../../modules/Calculus/CalculusLimitsRelated";
import{generateLimitsContinuity}from"../../../modules/Calculus/CalculusLimitsContinuity";
import{generateLHospital}from"../../../modules/Calculus/GenerateLHospital";
describe("fundamental theorem net change",()=>{
    it("seed 4 medium grades the antiderivative of F', not F",()=>{
        let dto=generateFundamentalTheorem("medium", seededRng(4));
        expect(dto.subskill).toBe("net_change");
        expect(dto.latex).toContain("F'(x) = 3x^{2} + 2x");
        expect(dto.correct).toBe("34");
        expect(dto.display).toBe("G(3) - G(1) = 34");
        expect(dto.solution![2]).toContain("36 - 2 = 34");
    });
});
describe("advanced integration",()=>{
    it("seed 9 medium doubles the semicircle volume",()=>{
        let dto=generateIntegrationAdvanced("medium", seededRng(9));
        expect(dto.latex).toContain("semicircles");
        expect(dto.correct).toBe(((2*Math.PI/15)*Math.pow(5, 2.5)).toFixed(2));
    });
    it("keys the radius-4 semicircle to 13.40",()=>{
        let rng=vi.fn().mockReturnValueOnce(0.18).mockReturnValueOnce(0.7);
        let dto=generateIntegrationAdvanced("medium", rng);
        expect(dto.latex).toContain("semicircles");
        expect(dto.correct).toBe("13.40");
    });
    it("seed 36 medium grades the printed parametric curve without a scaling",()=>{
        let dto=generateIntegrationAdvanced("medium", seededRng(36));
        expect(dto.latex).toContain("x=t^3");
        expect(dto.correct).toBe(((13*Math.sqrt(13)-8)/27).toFixed(4));
    });
    it("seed 11 medium keys trig substitution for the radical integral",()=>{
        let dto=generateIntegrationAdvanced("medium", seededRng(11));
        expect(dto.latex).toContain("Best technique");
        expect(dto.correct).toBe("Trig substitution");
    });
    it("seed 14 medium prints an exact partial-fraction root",()=>{
        let dto=generateIntegrationAdvanced("medium", seededRng(14));
        expect(dto.latex).toContain("x^2-9");
        expect(dto.correct).toContain("(x-3)/(x+3)");
        expect(dto.correct).not.toContain("1.73");
    });
});
describe("graphical calculus",()=>{
    it("seed 103 medium keys the rule the prompt's function needs",()=>{
        let dto=generateGraphicalCalculus("medium", seededRng(103));
        expect(dto.latex).toContain("Which rule");
        expect(dto.correct).toBe("A");
        expect(dto.display).toContain("Product and chain");
    });
    it("seed 30 medium keys the slope field the prompt describes",()=>{
        let dto=generateGraphicalCalculus("medium", seededRng(30));
        expect(dto.latex).toContain("horizontal lines at y=0 and y=2");
        expect(dto.correct).toBe("A");
        expect(dto.display).toContain("y(2-y)");
    });
    it("seed 7 medium prints the function whose limit it asks for",()=>{
        let dto=generateGraphicalCalculus("medium", seededRng(7));
        expect(dto.latex).toContain("\\text{For } f(x)=");
    });
    it("seed 58 medium prints the integrand in the accumulation question",()=>{
        let dto=generateGraphicalCalculus("medium", seededRng(58));
        expect(dto.latex).toContain("\\int_");
        expect(dto.latex).toContain("^x t\\,dt");
        expect(dto.latex).not.toContain("f(t)");
    });
    it("seed 6 medium prints the function whose sign decides the interval",()=>{
        let dto=generateGraphicalCalculus("medium", seededRng(6));
        expect(dto.latex).toContain("f(t)=-(t-1)(t-3)");
        expect(dto.correct).toBe("(1, 3)");
    });
});
describe("sequences and series",()=>{
    it("seed 12 medium offers four distinct classifications",()=>{
        let dto=generateSequencesSeries("medium", seededRng(12));
        expect(dto.latex).toContain("classify");
        expect(dto.choices).not.toContain("absolutely convergent");
        expect(new Set(dto.choices).size).toBe(dto.choices!.length);
    });
    it("seed 30 medium does not offer the cosine series twice",()=>{
        let dto=generateSequencesSeries("medium", seededRng(30));
        expect(dto.latex).toContain("cos x");
        expect(dto.choices).not.toContain("1 - x^2/2 + x^4/24 - ...");
    });
    it("seed 36 medium does not offer a reindexed copy of the key",()=>{
        let dto=generateSequencesSeries("medium", seededRng(36));
        expect(dto.latex).toContain("x e^{5x}");
        expect(dto.choices).not.toContain("∑_{n=1}^∞ 5^{n-1} x^n/(n-1)!");
    });
});
describe("improper integrals",()=>{
    it("seed 4 medium offers no convergent loser",()=>{
        let dto=generateImproperIntegrals("medium", seededRng(4));
        expect(dto.latex).toContain("Which of these four");
        let divergent=dto.choices!.filter(choice=>{
            let match=choice.match(/n\^\{([\d.]+)\}/);
            return !match||Number(match[1])<=1;
        });
        expect(divergent).toHaveLength(3);
    });
});
describe("mean value theorem",()=>{
    it("seed 8 medium asks for the only point in the stated interval",()=>{
        let dto=generateApplicationsDiff("medium", seededRng(8));
        expect(dto.latex).toContain("on } [0,1]");
        expect(dto.correct).toBe((1/Math.sqrt(3)).toFixed(2));
        expect(dto.choices).not.toContain("-0.58");
    });
});
describe("integral keys are exact",()=>{
    it("seed 46 medium prints integer antiderivative coefficients",()=>{
        let dto=generateIntegral("medium", seededRng(46));
        expect(dto.latex).toContain("\\int (");
        expect(dto.correct).not.toMatch(/\d\.\d/);
    });
    it("seed 12 medium prints the exact substitution factor",()=>{
        let dto=generateIntegral("medium", seededRng(12));
        expect(dto.correct).toBe("1(1x+2)^5+c");
    });
    it("seed 18 medium prints the exact definite integral",()=>{
        let dto=generateIntegral("medium", seededRng(18));
        expect(dto.correct).toBe("216");
    });
    it("seed 212 medium satisfies its own initial condition",()=>{
        let dto=generateIntegral("medium", seededRng(212));
        let condition=dto.latex.match(/f\((\d+)\) = (\d+)/);
        let answer=dto.correct.match(/^(\d+)x\^(\d+)\+(-?\d+)$/);
        expect(condition).not.toBeNull();
        expect(answer).not.toBeNull();
        let x=Number(condition![1]);
        let y=Number(condition![2]);
        let value=Number(answer![1])*Math.pow(x, Number(answer![2]))+Number(answer![3]);
        expect(value).toBe(y);
    });
});
describe("local prompt and display defects",()=>{
    it("seed 4 medium does not print the conceptual answer in the prompt",()=>{
        let dto=generateLimit("medium", seededRng(4));
        expect(dto.latex).toContain("(a) Find the average velocity");
        expect(dto.latex).not.toContain("Average velocity:");
        expect(dto.latex).not.toContain("avg=");
    });
    it("seed 18 medium prints the exact removable-discontinuity root",()=>{
        let dto=generateLimitsContinuity("medium", seededRng(18));
        expect(dto.latex).toContain("\\frac{4x^2-36}{x-3}");
        expect(dto.correct).toBe("removable");
    });
    it("seed 9 medium prints the l'Hopital answer at the graded precision",()=>{
        let dto=generateLHospital("medium", seededRng(9));
        expect(dto.correct).toBe("0.50");
        expect(dto.display).toContain(dto.correct);
    });
});

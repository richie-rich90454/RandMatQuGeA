/**
 * @vitest-environment jsdom
 */
import{describe,it,expect}from"vitest";
import{topicRegistry}from"../../../main/services/TopicRegistry";
import"../../../modules/Calculus/RegisterTopics";
import{generateDerivative}from"../../../modules/Calculus/CalculusDerivatives";
import{generateIntegral}from"../../../modules/Calculus/CalculusIntegrals";
import{generateRelatedRates}from"../../../modules/Calculus/CalculusLimitsRelated";
import{generateLimitsContinuity}from"../../../modules/Calculus/CalculusLimitsContinuity";
import{generateIntegrationAdvanced}from"../../../modules/Calculus/CalculusIntegrationAdvanced";
import{generateGraphicalCalculus}from"../../../modules/Calculus/CalculusGraphical";
import{generateParametricPolarVector}from"../../../modules/Calculus/CalculusParametricPolarVector";
import{generatePartialDerivatives}from"../../../modules/Calculus/GeneratePartialDerivatives";
import{latexToPlain}from"../../../modules/Calculus/CalculusUtils";
function seq(...values: number[]): () => number{
    let index=0;
    return ()=>{
        let value=values[Math.min(index, values.length-1)];
        index++;
        return value;
    };
}
describe("calculus topic registration",()=>{
    it("registers every calculus topic with the calculus scope",()=>{
        let ids=["deri", "inte", "lim", "relRates", "limits_continuity", "applications_diff", "integration_advanced", "graphical_calculus", "parametric_polar", "sequences_series", "div_curl", "ftc", "improper_integrals", "lhopital", "mean_value", "optimization", "param_curves", "partial_derivatives", "taylor", "trapezoidal_rule", "power_series_operations", "vector_motion"];
        for(let id of ids){
            expect(topicRegistry.getTopic(id)?.scope).toBe("calculus");
        }
        expect(topicRegistry.getScopeCount("calculus")).toBe(ids.length);
    });
    it("registers the generator function name each topic calls",()=>{
        expect(topicRegistry.getTopic("deri")?.fn).toBe("generateDerivative");
        expect(topicRegistry.getTopic("ftc")?.fn).toBe("generateFundamentalTheorem");
        expect(topicRegistry.getTopic("taylor")?.fn).toBe("generateTaylor");
    });
});
describe("derivative polynomial fallbacks",()=>{
    it("writes a unit chain-rule factor for a trig chain and an exponential chain",()=>{
        let trig=generateDerivative("medium", seq(0.5, 0.1, 0.0, 0.0, 0.0));
        expect(trig.latex).toContain("\\sin(1x+0)");
        expect(trig.correct).not.toContain("*1");
        let exponential=generateDerivative("medium", seq(0.5, 0.4, 0.0, 0.0));
        expect(exponential.latex).toContain("e^{1x+0}");
        expect(exponential.correct).toBe("e^(1x+0)");
    });
    it("fills missing polynomial exponents from zero when the draw repeats",()=>{
        let dto=generateDerivative("medium", seq(0.0, 0.9, 0.0));
        expect(dto.latex).toContain("1x^{4}+1x^{3}+1x^{2}+1x+1");
        expect(dto.correct).toBe("4x^3+3x^2+2x+1");
    });
    it("drops a leading coefficient that would fall to zero",()=>{
        let dto=generateDerivative("medium", seq(0.0, 0.05, 0.13, 0.05, 0.05, 0.5));
        expect(dto.latex).toContain("1x+51");
        expect(dto.correct).toBe("1");
        expect(dto.choices).toContain("1");
    });
    it("offers the bare number when the second derivative constant hits zero",()=>{
        let dto=generateDerivative("medium", seq(0.62, 0.1, 0.1));
        expect(dto.latex).toContain("\\frac{d^{2}}{dx^{2}}");
        expect(dto.correct).toBe("4");
    });
});
describe("integral polynomial and area branches",()=>{
    it("fills missing integral exponents from zero when the draw repeats",()=>{
        let dto=generateIntegral("medium", seq(0.0, 0.9, 0.0));
        expect(dto.correct).toBe("1x^5+1x^4+1x^3+1x^2+1x+c");
    });
    it("computes the area under sin x from its antiderivative",()=>{
        let dto=generateIntegral("medium", seq(0.47, 0.47));
        expect(dto.latex).toContain("y=sin(x)");
        expect(dto.correct).toBe((1-Math.cos(2)).toFixed(2));
    });
});
describe("related rates untested shapes",()=>{
    it("solves the advanced ladder with the angle rate",()=>{
        let dto=generateRelatedRates("medium", seq(0.4));
        expect(dto.correct).toContain("dy/dt=-0.58");
        expect(dto.correct).toContain("dtheta/dt=-0.0833");
    });
    it("solves the streetlight shadow for the tip and the shadow length",()=>{
        let dto=generateRelatedRates("medium", seq(0.7));
        expect(dto.correct).toBe("tip=7.14 L=2.14");
    });
    it("solves the leaking cone for the falling level",()=>{
        let dto=generateRelatedRates("medium", seq(0.8));
        expect(dto.correct).toBe((-2/(Math.PI*2.4*2.4)).toFixed(4));
    });
    it("solves the two-vehicle distance rate",()=>{
        let dto=generateRelatedRates("medium", seq(0.9));
        expect(dto.correct).toBe("-78.00");
        expect(dto.latex).toContain("Car A travels west");
    });
});
describe("limits and continuity branches",()=>{
    it("keys the squeeze-procedure selection to the named option",()=>{
        let dto=generateLimitsContinuity("medium", seq(0.87));
        expect(dto.latex).toContain("Which procedure is most efficient");
        expect(dto.correct).toBe("Squeeze theorem");
    });
    it("keys the instantaneous-rate branch to the exact derivative",()=>{
        let dto=generateLimitsContinuity("medium", seq(0.95));
        expect(dto.correct).toContain("avg=6.10 inst=6");
    });
    it("uses a sign-change interval for the intermediate value theorem",()=>{
        let dto=generateLimitsContinuity("medium", seq(0.8, 0.0, 0.0));
        expect(dto.latex).toContain("x^3-1x-1");
        expect(dto.correct).toBe("f(1)<0, f(2)>0");
    });
    it("falls back to a verified interval when every draw keeps one sign",()=>{
        let dto=generateLimitsContinuity("medium", seq(0.8));
        expect(dto.latex).toContain("x^3-2x-1");
        expect(dto.correct).toBe("f(1)<0, f(2)>0");
    });
});
describe("advanced integration degenerate interval",()=>{
    it("moves a unit interval up when both endpoints draw one",()=>{
        let dto=generateIntegrationAdvanced("medium", seq(0.0));
        expect(dto.latex).toContain("[1,2]");
        expect(dto.correct).toBe((7/3/1).toFixed(2));
    });
    it("moves a unit interval down when the endpoints draw above one",()=>{
        let dto=generateIntegrationAdvanced("hard", seq(0.0, 0.2));
        expect(dto.latex).toContain("[2,3]");
        expect(dto.correct).toBe((19/3).toFixed(2));
    });
});
describe("advanced integration divergent improper integral",()=>{
    it("keys the exponent-one integral to diverges",()=>{
        let dto=generateIntegrationAdvanced("medium", seq(0.47, 0.0));
        expect(dto.latex).toContain("\\frac{1}{x^{1}}");
        expect(dto.correct).toBe("diverges");
        expect(dto.expectedFormat).toBe("Enter number or 'diverges'");
    });
});
describe("graphical calculus slope-field reasoning",()=>{
    it("asks for the long-term behaviour of the named slope field",()=>{
        let dto=generateGraphicalCalculus("medium", seq(0.87, 0.5));
        expect(dto.latex).toContain("Long-term behavior");
        expect(dto.correct).toBe("y grows like quadratic");
        expect(dto.choices).toHaveLength(4);
    });
});
describe("parametric-polar fallback",()=>{
    it("forces the outer radius below the inner one when the draws collide",()=>{
        let dto=generateParametricPolarVector("medium", seq(0.9));
        expect(dto.latex).toContain("r=5+1\\cos\\theta");
        expect(dto.correct).toBe((2*5*1+Math.PI/4).toFixed(3));
    });
});
describe("calculus utilities",()=>{
    it("converts an indexed square root without leaving a root command",()=>{
        expect(latexToPlain("\\sqrt[3]{8}")).toBe("(8)^(1/(3))");
        expect(latexToPlain("\\sqrt[3]{\\frac{8}{27}}")).toBe("((8)/(27))^(1/(3))");
    });
});
describe("partial derivatives tangent plane",()=>{
    it("rejects a point whose height is zero and uses the next draw",()=>{
        let dto=generatePartialDerivatives("medium", seq(0.8, 0.9, 0.9, 0.9, 0.6, 0.2, 0.9, 0.9));
        expect(dto.correct).toBe("z = 81 + 27(x - 3) + 27(y - 3)");
    });
    it("falls back to the first corner when every drawn point is degenerate",()=>{
        let dto=generatePartialDerivatives("medium", seq(0.8, 0.5));
        expect(dto.correct).toBe("z = 7 + 7(x - 1) + 7(y - 1)");
    });
});

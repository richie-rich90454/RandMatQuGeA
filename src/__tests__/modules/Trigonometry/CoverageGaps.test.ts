/**
 * @vitest-environment jsdom
 */
import{describe,it,expect}from"vitest";
import{generateAmbiguousCase}from"../../../modules/Trigonometry/GenerateAmbiguousCase";
import{generateGeneralSolutions}from"../../../modules/Trigonometry/GenerateGeneralSolutions";
import{generateLawOfCosines}from"../../../modules/Trigonometry/GenerateLawOfCosines";
import{generateElevationDepression,generateSumDifference,generateDoubleAngle}from"../../../modules/Trigonometry/TrigAnalytic";
import{generateSin,generateCosine,generateTangent}from"../../../modules/Trigonometry/TrigBasic";
import{piLabel,periodPool}from"../../../modules/Trigonometry/TrigUtils";
function seq(...values: number[]): () => number{
    let index=0;
    return ()=>{
        let value=values[Math.min(index, values.length-1)];
        index++;
        return value;
    };
}
function firstThenCycle(first: number, values: number[]): () => number{
    let index=0;
    return ()=>{
        if(index===0){
            index++;
            return first;
        }
        let value=values[(index-1)%values.length];
        index++;
        return value;
    };
}
describe("coterminal angle guards",()=>{
    it("nudges a whole-turn draw off the turn boundary",()=>{
        let dto=generateGeneralSolutions("medium", seq(0.2, 0.6));
        expect(dto.latex).toContain("coterminal");
        expect(dto.correct).toBe("37");
    });
    it("drops a candidate that is congruent to the reduced angle",()=>{
        let dto=generateGeneralSolutions("medium", seq(0.2, 0.65));
        expect(dto.correct).toBe("90");
        expect(dto.choices).not.toContain("90.00");
    });
});
describe("general solutions radian family",()=>{
    it("writes a numerator of one as a bare pi",()=>{
        let dto=generateGeneralSolutions("medium", seq(0.8, 0.0));
        expect(dto.correct).toBe("\\frac{\\pi}{6}");
        expect(dto.alternate).toBe("π/6");
    });
});
describe("cosine rule fallback",()=>{
    it("uses the verified 5-8-7 triangle when no draw is exact",()=>{
        let dto=generateLawOfCosines("medium", seq(0.0));
        expect(dto.latex).toContain("a = 5");
        expect(dto.latex).toContain("b = 8");
        expect(dto.correct).toBe("7");
    });
});
describe("ambiguous case fallbacks",()=>{
    it("uses the verified two-triangle draw when the search is exhausted",()=>{
        let dto=generateAmbiguousCase("medium", firstThenCycle(0.1, [0.99, 0, 0.01, 0]));
        expect(dto.latex).toContain("a = 11");
        expect(dto.latex).toContain("b = 14");
        expect(dto.correct).toBe("2");
    });
    it("uses the small-side draw for the obtuse no-triangle case",()=>{
        let dto=generateAmbiguousCase("medium", seq(0.6, 0.17, 0.0, 0.99, 0.5, 0.5, 0.5));
        expect(dto.latex).toContain("a = 14");
        expect(dto.correct).toBe("0");
    });
    it("draws the smaller side from the hard range for the no-triangle case",()=>{
        let dto=generateAmbiguousCase("hard", seq(0.6, 0.17, 0.0, 0.99, 0.5, 0.5, 0.5));
        expect(dto.latex).toContain("a = 17");
        expect(dto.correct).toBe("0");
    });
});
describe("base trig solve zero draws",()=>{
    it("substitutes a positive sine value when the draw lands on zero",()=>{
        let dto=generateSin(undefined, seq(0.2, 0.5));
        expect(dto.latex).toContain("0.50");
        expect(dto.correct).toBe("0.52, 2.62");
    });
    it("substitutes a positive cosine value when the draw lands on zero",()=>{
        let dto=generateCosine(undefined, seq(0.2, 0.5));
        expect(dto.latex).toContain("0.50");
        expect(dto.correct).toBe("1.05, 5.24");
    });
    it("substitutes half the span when the tangent draw lands on zero",()=>{
        let dto=generateTangent(undefined, seq(0.3, 0.5));
        expect(dto.latex).toContain("2.50");
        expect(dto.correct).toBe("1.19+\\pi n");
    });
});
describe("trig utilities",()=>{
    it("prints a two-pi numerator as a reduced fraction",()=>{
        expect(piLabel(120)).toBe("\\frac{2\\pi}{3}");
    });
    it("prints a bare pi numerator when the coefficient is one",()=>{
        expect(piLabel(90)).toBe("\\frac{\\pi}{2}");
    });
    it("skips a non-finite period instead of offering Infinity",()=>{
        let pool=periodPool(2*Math.PI, 0, 2);
        expect(pool.length).toBeGreaterThan(0);
        for(let value of pool) expect(Number.isFinite(Number(value))).toBe(true);
        expect(pool).not.toContain("Infinity");
    });
});
describe("elevation collision guard",()=>{
    it("keeps the four distinct readings when the half height equals the drop",()=>{
        let dto=generateElevationDepression("hard", seq(0.1, 0.0, 0.145));
        expect(dto.correct).toBe("2.01");
        expect(dto.choices).toHaveLength(4);
        expect(new Set(dto.choices).size).toBe(4);
    });
});
describe("sum and double angle tangent guards",()=>{
    it("redraws the tangent sum whose angles add to a right angle",()=>{
        let dto=generateSumDifference("medium", seq(0.9, 0.2, 0.98, 0.98));
        expect(dto.latex).not.toContain("tan(45^{\\circ} + 45^{\\circ})");
        expect(dto.latex).toContain("tan(30^{\\circ} + 30^{\\circ})");
        expect(Number.isFinite(Number(dto.correct))).toBe(true);
    });
    it("redraws the tangent double angle at forty-five degrees",()=>{
        let dto=generateDoubleAngle("medium", seq(0.9, 0.98));
        expect(dto.latex).not.toContain("2 \\cdot 45");
        expect(dto.latex).toContain("2 \\cdot 30");
        expect(Number.isFinite(Number(dto.correct))).toBe(true);
    });
});

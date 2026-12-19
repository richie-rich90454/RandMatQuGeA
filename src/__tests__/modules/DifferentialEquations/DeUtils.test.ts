import{describe,it,expect}from"vitest";
import{equationTerm, expTerm, fracLatex, joinTerms, polyLatex, scaledVariable, signedTerm}from"../../../modules/DifferentialEquations/DeUtils";

describe("signedTerm",()=>{
    it("drops a zero term",()=>{
        expect(signedTerm(0, "x")).toBe("");
    });
    it("writes a bare coefficient when there is no body",()=>{
        expect(signedTerm(1, "")).toBe("+1");
        expect(signedTerm(-1, "")).toBe("-1");
        expect(signedTerm(3, "")).toBe("+3");
    });
    it("omits a coefficient of one or minus one",()=>{
        expect(signedTerm(1, "x")).toBe("+x");
        expect(signedTerm(-1, "x")).toBe("-x");
    });
    it("keeps a larger coefficient with its sign",()=>{
        expect(signedTerm(2, "x")).toBe("+2x");
        expect(signedTerm(-2, "x")).toBe("-2x");
    });
});

describe("joinTerms",()=>{
    it("returns zero when there is nothing to join",()=>{
        expect(joinTerms([])).toBe("0");
        expect(joinTerms(["", ""])).toBe("0");
    });
    it("drops the leading plus sign",()=>{
        expect(joinTerms(["+x", "-1"])).toBe("x-1");
    });
    it("keeps a leading term that has no sign",()=>{
        expect(joinTerms(["2x", "+1"])).toBe("2x+1");
    });
});

describe("polyLatex",()=>{
    it("returns zero for the zero polynomial",()=>{
        expect(polyLatex([0, 0])).toBe("0");
    });
    it("writes each power with its coefficient",()=>{
        expect(polyLatex([1, 2, 3])).toBe("3x^{2}+2x+1");
    });
    it("omits a coefficient of one and a zero coefficient",()=>{
        expect(polyLatex([0, 1, -1])).toBe("-x^{2}+x");
    });
    it("keeps negative coefficients in place",()=>{
        expect(polyLatex([-3, 0, 2])).toBe("2x^{2}-3");
    });
});

describe("expTerm",()=>{
    it("returns zero for a zero coefficient",()=>{
        expect(expTerm(0, "x")).toBe("0");
    });
    it("omits a coefficient of one",()=>{
        expect(expTerm(1, "x")).toBe("e^{x}");
    });
    it("keeps a negative sign",()=>{
        expect(expTerm(-1, "x")).toBe("-e^{x}");
        expect(expTerm(-2, "x")).toBe("-2e^{x}");
    });
    it("keeps a positive coefficient",()=>{
        expect(expTerm(2, "x")).toBe("2e^{x}");
    });
});

describe("fracLatex",()=>{
    it("keeps an integer as an integer",()=>{
        expect(fracLatex(3, 1)).toBe("3");
        expect(fracLatex(-3, -1)).toBe("3");
    });
    it("moves the sign to the numerator",()=>{
        expect(fracLatex(1, -2)).toBe("\\frac{-1}{2}");
    });
    it("writes a proper fraction",()=>{
        expect(fracLatex(2, 3)).toBe("\\frac{2}{3}");
    });
});

describe("scaledVariable",()=>{
    it("returns zero for a zero coefficient",()=>{
        expect(scaledVariable(0, "x")).toBe("0");
    });
    it("omits a coefficient of one or minus one",()=>{
        expect(scaledVariable(1, "x")).toBe("x");
        expect(scaledVariable(-1, "x")).toBe("-x");
    });
    it("keeps a larger coefficient",()=>{
        expect(scaledVariable(4, "x")).toBe("4x");
    });
});

describe("equationTerm",()=>{
    it("is the signed term",()=>{
        expect(equationTerm(-2, "y")).toBe("-2y");
    });
});

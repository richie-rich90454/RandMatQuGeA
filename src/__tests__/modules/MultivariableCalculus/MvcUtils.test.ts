import{describe,it,expect}from"vitest";
import{gcd, frac, piMultiple, signedTerm, linearExpr, det3, hintLadder}from"../../../modules/MultivariableCalculus/MvcUtils";

describe("gcd",()=>{
    it("reduces a common factor",()=>{
        expect(gcd(12, 18)).toBe(6);
    });
    it("ignores sign",()=>{
        expect(gcd(-4, 6)).toBe(2);
    });
    it("returns 1 when both inputs are zero",()=>{
        expect(gcd(0, 0)).toBe(1);
    });
    it("returns the other input when one is zero",()=>{
        expect(gcd(0, 5)).toBe(5);
    });
});

describe("frac",()=>{
    it("keeps an already reduced fraction",()=>{
        expect(frac(35, 2)).toBe("35/2");
    });
    it("drops a denominator of one",()=>{
        expect(frac(4, 2)).toBe("2");
    });
    it("collapses a zero numerator",()=>{
        expect(frac(0, 5)).toBe("0");
    });
    it("moves a negative sign to the numerator",()=>{
        expect(frac(2, -4)).toBe("-1/2");
    });
    it("keeps a negative integer",()=>{
        expect(frac(-6, 3)).toBe("-2");
    });
});

describe("piMultiple",()=>{
    it("prints a bare pi",()=>{
        expect(piMultiple(1)).toBe("π");
    });
    it("prints a negative pi",()=>{
        expect(piMultiple(-1)).toBe("-π");
    });
    it("prints a whole coefficient",()=>{
        expect(piMultiple(4)).toBe("4π");
    });
    it("reduces a rational coefficient",()=>{
        expect(piMultiple(4, 2)).toBe("2π");
    });
    it("prints a half",()=>{
        expect(piMultiple(1, 2)).toBe("π/2");
    });
    it("prints zero",()=>{
        expect(piMultiple(0)).toBe("0");
    });
    it("keeps the sign of a negative fraction",()=>{
        expect(piMultiple(-4, 3)).toBe("-4π/3");
    });
});

describe("signedTerm",()=>{
    it("starts a positive expression",()=>{
        expect(signedTerm("", 2, "x")).toBe("2x");
    });
    it("drops a leading one",()=>{
        expect(signedTerm("", -1, "x")).toBe("-x");
    });
    it("keeps a constant one",()=>{
        expect(signedTerm("", 1, "")).toBe("1");
    });
    it("joins a negative term with a minus",()=>{
        expect(signedTerm("2x", -3, "y")).toBe("2x - 3y");
    });
    it("skips a zero term",()=>{
        expect(signedTerm("2x", 0, "y")).toBe("2x");
    });
});

describe("linearExpr",()=>{
    it("assembles a signed linear form",()=>{
        expect(linearExpr(2, -3, 1)).toBe("2x - 3y + 1");
    });
    it("prints nothing when every coefficient is zero",()=>{
        expect(linearExpr(0, 0, 0)).toBe("");
    });
});

describe("det3",()=>{
    it("reads the identity as one",()=>{
        expect(det3([[1, 0, 0], [0, 1, 0], [0, 0, 1]])).toBe(1);
    });
    it("expands a general matrix",()=>{
        expect(det3([[1, 2, 3], [4, 5, 6], [7, 8, 10]])).toBe(-3);
    });
});

describe("hintLadder",()=>{
    it("keeps exactly three rungs and concedes the answer",()=>{
        let ladder=hintLadder("one", "two", "three", "7");
        expect(ladder.rungs).toEqual(["one", "two", "three"]);
        expect(ladder.concede).toContain("7");
    });
});

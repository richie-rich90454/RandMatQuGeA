/**
 * @file Distributions.test.ts
 * @description Unit tests for the statistics distribution helpers: reference
 * values, symmetry, monotonicity, CDF/quantile round trips, degenerate inputs
 * and the convergence guards of the continued fractions.
 */
import{describe,it,expect}from"vitest";
import{
    standardNormalPdf,
    standardNormalCdf,
    normalPdf,
    normalCdf,
    normalBetween,
    inverseStandardNormal,
    inverseNormal,
    studentTPdf,
    studentTCdf,
    studentTQuantile,
    chiSquarePdf,
    chiSquareCdf,
    chiSquareQuantile,
    binomialPmf,
    binomialCdf,
    geometricPmf,
    geometricCdf,
    regularizedIncompleteBeta,
    regularizedIncompleteGamma
}from"../../../main/statistics/Distributions.js";
describe("standardNormalPdf",()=>{
    it("returns the density at the mean",()=>{
        expect(standardNormalPdf(0)).toBeCloseTo(0.3989422804014327,12);
    });
    it("is symmetric",()=>{
        expect(standardNormalPdf(-1.3)).toBeCloseTo(standardNormalPdf(1.3),15);
    });
    it("returns 0 for NaN and for infinity",()=>{
        expect(standardNormalPdf(NaN)).toBe(0);
        expect(standardNormalPdf(Infinity)).toBe(0);
        expect(standardNormalPdf(-Infinity)).toBe(0);
    });
});
describe("standardNormalCdf",()=>{
    it("matches the classic 1.96 table value",()=>{
        expect(standardNormalCdf(1.96)).toBeCloseTo(0.9750021048517795,12);
    });
    it("is exactly one half at zero",()=>{
        expect(standardNormalCdf(0)).toBe(0.5);
    });
    it("is symmetric about zero",()=>{
        expect(standardNormalCdf(-1.5)).toBeCloseTo(1-standardNormalCdf(1.5),14);
    });
    it("keeps relative accuracy in the lower tail",()=>{
        expect(standardNormalCdf(-3)).toBeCloseTo(0.0013498980316300946,14);
    });
    it("returns 0 for NaN, 0 at -Infinity and 1 at Infinity",()=>{
        expect(standardNormalCdf(NaN)).toBe(0);
        expect(standardNormalCdf(-Infinity)).toBe(0);
        expect(standardNormalCdf(Infinity)).toBe(1);
    });
    it("is monotone",()=>{
        let previous=standardNormalCdf(-4);
        for (let x=-4; x<=4; x+=0.25){
            let current=standardNormalCdf(x);
            expect(current).toBeGreaterThanOrEqual(previous);
            previous=current;
        }
    });
});
describe("normalPdf and normalCdf",()=>{
    it("scales and shifts the standard normal",()=>{
        expect(normalPdf(10,2,10)).toBeCloseTo(0.19947114020071635,12);
        expect(normalCdf(10,2,12)).toBeCloseTo(0.8413447460685429,12);
        expect(normalCdf(10,2,10)).toBe(0.5);
    });
    it("returns 0 for a non-positive or non-finite standard deviation",()=>{
        expect(normalPdf(0,0,1)).toBe(0);
        expect(normalCdf(0,-1,1)).toBe(0);
        expect(normalPdf(0,Infinity,1)).toBe(0);
        expect(normalCdf(0,NaN,1)).toBe(0);
    });
    it("returns 0 for a NaN mean or point",()=>{
        expect(normalPdf(NaN,1,0)).toBe(0);
        expect(normalCdf(0,1,NaN)).toBe(0);
    });
});
describe("normalBetween",()=>{
    it("integrates the density between two bounds",()=>{
        expect(normalBetween(0,1,-1,1)).toBeCloseTo(0.6826894921370859,12);
    });
    it("is 0 for an empty interval or an invalid scale",()=>{
        expect(normalBetween(0,1,1,-1)).toBe(0);
        expect(normalBetween(0,1,NaN,1)).toBe(0);
        expect(normalBetween(0,0,-1,1)).toBe(0);
    });
});
describe("inverseStandardNormal",()=>{
    it("inverts the 0.975 table value",()=>{
        expect(inverseStandardNormal(0.975)).toBeCloseTo(1.959963984540054,9);
    });
    it("round trips through the CDF",()=>{
        for (let p of [0.001,0.01,0.25,0.5,0.75,0.99,0.999]){
            expect(standardNormalCdf(inverseStandardNormal(p))).toBeCloseTo(p,9);
        }
    });
    it("clamps probabilities at and outside the boundaries",()=>{
        expect(inverseStandardNormal(0)).toBeCloseTo(inverseStandardNormal(1e-12),3);
        expect(inverseStandardNormal(1)).toBeCloseTo(inverseStandardNormal(1-1e-12),3);
        expect(inverseStandardNormal(-1)).toBe(inverseStandardNormal(0));
        expect(inverseStandardNormal(2)).toBe(inverseStandardNormal(1));
    });
    it("returns 0 for NaN",()=>{
        expect(inverseStandardNormal(NaN)).toBe(0);
    });
});
describe("inverseNormal",()=>{
    it("scales and shifts the probit",()=>{
        expect(inverseNormal(10,2,0.975)).toBeCloseTo(13.919927969080108,9);
    });
    it("returns 0 for an invalid scale or a NaN mean",()=>{
        expect(inverseNormal(10,0,0.5)).toBe(0);
        expect(inverseNormal(NaN,1,0.5)).toBe(0);
    });
});
describe("studentTPdf",()=>{
    it("equals the Cauchy density at zero for one degree of freedom",()=>{
        expect(studentTPdf(1,0)).toBeCloseTo(0.3183098861837907,12);
    });
    it("is symmetric",()=>{
        expect(studentTPdf(7,-2)).toBeCloseTo(studentTPdf(7,2),15);
    });
    it("tends to 0 in the tails",()=>{
        expect(studentTPdf(3,Infinity)).toBe(0);
    });
    it("returns 0 for an invalid df or a NaN point",()=>{
        expect(studentTPdf(0,1)).toBe(0);
        expect(studentTPdf(Infinity,1)).toBe(0);
        expect(studentTPdf(5,NaN)).toBe(0);
    });
});
describe("studentTCdf",()=>{
    it("is one half at zero for every df",()=>{
        expect(studentTCdf(1,0)).toBe(0.5);
        expect(studentTCdf(30,0)).toBe(0.5);
    });
    it("matches the Cauchy CDF for one degree of freedom",()=>{
        expect(studentTCdf(1,1)).toBeCloseTo(0.75,12);
        expect(studentTCdf(1,-1)).toBeCloseTo(0.25,12);
    });
    it("is symmetric",()=>{
        expect(studentTCdf(12,-2.1)).toBeCloseTo(1-studentTCdf(12,2.1),12);
    });
    it("reaches the limits at infinity",()=>{
        expect(studentTCdf(5,-Infinity)).toBe(0);
        expect(studentTCdf(5,Infinity)).toBe(1);
    });
    it("returns 0 for an invalid df or a NaN point",()=>{
        expect(studentTCdf(-1,0)).toBe(0);
        expect(studentTCdf(Infinity,0)).toBe(0);
        expect(studentTCdf(5,NaN)).toBe(0);
    });
});
describe("studentTQuantile",()=>{
    it("matches the 0.975 table value for 10 degrees of freedom",()=>{
        expect(studentTQuantile(10,0.975)).toBeCloseTo(2.228138852,8);
    });
    it("matches the 0.975 table value for 1 degree of freedom",()=>{
        expect(studentTQuantile(1,0.975)).toBeCloseTo(12.706204736174698,8);
    });
    it("round trips through the CDF",()=>{
        for (let p of [0.05,0.25,0.5,0.8,0.95]){
            expect(studentTCdf(9,studentTQuantile(9,p))).toBeCloseTo(p,6);
        }
    });
    it("clamps probabilities at the boundaries",()=>{
        expect(studentTQuantile(5,0)).toBeCloseTo(studentTQuantile(5,1e-12),3);
        expect(studentTQuantile(5,1)).toBeCloseTo(studentTQuantile(5,1-1e-12),3);
    });
    it("returns 0 for an invalid df or a NaN probability",()=>{
        expect(studentTQuantile(0,0.5)).toBe(0);
        expect(studentTQuantile(Infinity,0.5)).toBe(0);
        expect(studentTQuantile(5,NaN)).toBe(0);
    });
});
describe("chiSquarePdf",()=>{
    it("matches the closed forms for 1 and 2 degrees of freedom",()=>{
        expect(chiSquarePdf(2,1)).toBeCloseTo(0.3032653298563167,12);
        expect(chiSquarePdf(1,1)).toBeCloseTo(0.24197072451914337,12);
    });
    it("returns 0 outside the support and at infinity",()=>{
        expect(chiSquarePdf(3,0)).toBe(0);
        expect(chiSquarePdf(3,-1)).toBe(0);
        expect(chiSquarePdf(3,Infinity)).toBe(0);
    });
    it("returns 0 for an invalid df",()=>{
        expect(chiSquarePdf(0,1)).toBe(0);
        expect(chiSquarePdf(Infinity,1)).toBe(0);
    });
});
describe("chiSquareCdf",()=>{
    it("matches the exponential CDF for 2 degrees of freedom",()=>{
        expect(chiSquareCdf(2,2)).toBeCloseTo(1-Math.exp(-1),12);
    });
    it("matches the 0.95 table value for 5 degrees of freedom",()=>{
        expect(chiSquareCdf(5,11.07049769)).toBeCloseTo(0.95,8);
    });
    it("returns 0 below the support and 1 at infinity",()=>{
        expect(chiSquareCdf(5,0)).toBe(0);
        expect(chiSquareCdf(5,-3)).toBe(0);
        expect(chiSquareCdf(5,Infinity)).toBe(1);
        expect(chiSquareCdf(5,NaN)).toBe(0);
    });
    it("returns 0 for an invalid df",()=>{
        expect(chiSquareCdf(0,1)).toBe(0);
        expect(chiSquareCdf(Infinity,1)).toBe(0);
    });
});
describe("chiSquareQuantile",()=>{
    it("matches the 0.95 table value for 5 degrees of freedom",()=>{
        expect(chiSquareQuantile(5,0.95)).toBeCloseTo(11.07049769,7);
    });
    it("round trips through the CDF",()=>{
        for (let p of [0.05,0.25,0.5,0.9]){
            expect(chiSquareCdf(4,chiSquareQuantile(4,p))).toBeCloseTo(p,6);
        }
    });
    it("clamps probabilities at the boundaries",()=>{
        expect(chiSquareQuantile(3,0)).toBeCloseTo(chiSquareQuantile(3,1e-12),3);
        expect(chiSquareQuantile(3,1)).toBeCloseTo(chiSquareQuantile(3,1-1e-12),3);
    });
    it("returns 0 for an invalid df or a NaN probability",()=>{
        expect(chiSquareQuantile(0,0.5)).toBe(0);
        expect(chiSquareQuantile(Infinity,0.5)).toBe(0);
        expect(chiSquareQuantile(3,NaN)).toBe(0);
    });
});
describe("binomialPmf",()=>{
    it("computes the fair coin mass at five of ten",()=>{
        expect(binomialPmf(10,0.5,5)).toBeCloseTo(0.24609375,12);
    });
    it("handles degenerate success probabilities",()=>{
        expect(binomialPmf(10,0,0)).toBe(1);
        expect(binomialPmf(10,0,1)).toBe(0);
        expect(binomialPmf(10,1,10)).toBe(1);
        expect(binomialPmf(10,1,0)).toBe(0);
    });
    it("returns 0 outside the support",()=>{
        expect(binomialPmf(10,0.5,-1)).toBe(0);
        expect(binomialPmf(10,0.5,11)).toBe(0);
        expect(binomialPmf(10,0.5,1.5)).toBe(0);
    });
    it("returns 0 for invalid parameters",()=>{
        expect(binomialPmf(2.5,0.5,1)).toBe(0);
        expect(binomialPmf(-1,0.5,0)).toBe(0);
        expect(binomialPmf(10,1.5,5)).toBe(0);
        expect(binomialPmf(10,NaN,5)).toBe(0);
    });
});
describe("binomialCdf",()=>{
    it("sums the lower tail of a fair coin",()=>{
        expect(binomialCdf(10,0.5,5)).toBeCloseTo(0.623046875,12);
    });
    it("counts a non-integer threshold up to its floor",()=>{
        expect(binomialCdf(10,0.5,5.9)).toBeCloseTo(binomialCdf(10,0.5,5),12);
    });
    it("saturates at both ends",()=>{
        expect(binomialCdf(10,0.5,-1)).toBe(0);
        expect(binomialCdf(10,0.5,10)).toBe(1);
        expect(binomialCdf(10,0.5,20)).toBe(1);
    });
    it("handles degenerate success probabilities",()=>{
        expect(binomialCdf(10,0,5)).toBe(1);
        expect(binomialCdf(10,1,5)).toBe(0);
        expect(binomialCdf(10,1,10)).toBe(1);
    });
    it("returns 0 for invalid parameters",()=>{
        expect(binomialCdf(2.5,0.5,1)).toBe(0);
        expect(binomialCdf(-1,0.5,0)).toBe(0);
        expect(binomialCdf(10,1.5,5)).toBe(0);
        expect(binomialCdf(10,0.5,NaN)).toBe(0);
    });
});
describe("geometricPmf",()=>{
    it("computes the mass of the fourth trial",()=>{
        expect(geometricPmf(0.25,4)).toBeCloseTo(0.10546875,12);
    });
    it("handles a certain success",()=>{
        expect(geometricPmf(1,1)).toBe(1);
        expect(geometricPmf(1,2)).toBe(0);
    });
    it("returns 0 outside the support or for an invalid probability",()=>{
        expect(geometricPmf(0.5,0)).toBe(0);
        expect(geometricPmf(0.5,2.5)).toBe(0);
        expect(geometricPmf(-0.1,1)).toBe(0);
        expect(geometricPmf(1.5,1)).toBe(0);
    });
});
describe("geometricCdf",()=>{
    it("computes the mass up to the fourth trial",()=>{
        expect(geometricCdf(0.25,4)).toBeCloseTo(0.68359375,12);
    });
    it("floors a non-integer threshold",()=>{
        expect(geometricCdf(0.25,4.9)).toBeCloseTo(geometricCdf(0.25,4),12);
    });
    it("returns 0 below the support or for invalid input",()=>{
        expect(geometricCdf(0.25,0)).toBe(0);
        expect(geometricCdf(0.25,NaN)).toBe(0);
        expect(geometricCdf(1.5,3)).toBe(0);
    });
    it("reaches 1 as the threshold grows",()=>{
        expect(geometricCdf(0.5,Infinity)).toBe(1);
        expect(geometricCdf(1,3)).toBe(1);
    });
});
describe("regularizedIncompleteBeta",()=>{
    it("is the identity CDF for a = b = 1",()=>{
        expect(regularizedIncompleteBeta(1,1,0.3)).toBeCloseTo(0.3,14);
        expect(regularizedIncompleteBeta(1,1,0.5)).toBeCloseTo(0.5,14);
    });
    it("matches known closed forms",()=>{
        expect(regularizedIncompleteBeta(2,1,0.5)).toBeCloseTo(0.25,14);
        expect(regularizedIncompleteBeta(2,2,0.5)).toBeCloseTo(0.5,14);
    });
    it("satisfies the symmetry identity",()=>{
        expect(regularizedIncompleteBeta(3,5,0.2)).toBeCloseTo(1-regularizedIncompleteBeta(5,3,0.8),12);
    });
    it("is 0 at the lower boundary and 1 at the upper boundary",()=>{
        expect(regularizedIncompleteBeta(2,3,0)).toBe(0);
        expect(regularizedIncompleteBeta(2,3,1)).toBe(1);
    });
    it("returns 0 for invalid shape parameters or NaN",()=>{
        expect(regularizedIncompleteBeta(0,3,0.5)).toBe(0);
        expect(regularizedIncompleteBeta(2,0,0.5)).toBe(0);
        expect(regularizedIncompleteBeta(Infinity,3,0.5)).toBe(0);
        expect(regularizedIncompleteBeta(2,Infinity,0.5)).toBe(0);
        expect(regularizedIncompleteBeta(2,3,NaN)).toBe(0);
    });
    it("stays finite and in range when the symmetry complement rounds to one",()=>{
        let value=regularizedIncompleteBeta(1,1e301,1e-300);
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
    });
    it("stays finite when the continued fraction exhausts its iterations",()=>{
        let value=regularizedIncompleteBeta(0.01,10,0.1);
        expect(Number.isFinite(value)).toBe(true);
    });
    it("handles parameters that drive the fraction through zero",()=>{
        for (let value of [regularizedIncompleteBeta(0.01,10,0.9),regularizedIncompleteBeta(0.01,1000,0.1),regularizedIncompleteBeta(0.01,10000,0.01)]){
            expect(value).toBeGreaterThanOrEqual(0);
            expect(value).toBeLessThanOrEqual(1);
        }
    });
});
describe("regularizedIncompleteGamma",()=>{
    it("matches the exponential CDF for a = 1",()=>{
        expect(regularizedIncompleteGamma(1,1)).toBeCloseTo(1-Math.exp(-1),14);
        expect(regularizedIncompleteGamma(1,3)).toBeCloseTo(1-Math.exp(-3),14);
    });
    it("is the error function at a = 1/2",()=>{
        expect(regularizedIncompleteGamma(0.5,0.5)).toBeCloseTo(0.6826894921370859,14);
    });
    it("evaluates a shape below one half",()=>{
        expect(regularizedIncompleteGamma(0.25,0.5)).toBeCloseTo(0.8464864041916776,10);
    });
    it("is 0 at the lower boundary and 1 at infinity",()=>{
        expect(regularizedIncompleteGamma(2,0)).toBe(0);
        expect(regularizedIncompleteGamma(2,Infinity)).toBe(1);
    });
    it("returns 0 for an invalid shape parameter or NaN",()=>{
        expect(regularizedIncompleteGamma(0,1)).toBe(0);
        expect(regularizedIncompleteGamma(Infinity,1)).toBe(0);
        expect(regularizedIncompleteGamma(2,NaN)).toBe(0);
    });
    it("stays finite when the series exhausts its iterations",()=>{
        expect(Number.isFinite(regularizedIncompleteGamma(1e6,1e6))).toBe(true);
    });
    it("stays finite when the continued fraction exhausts its iterations",()=>{
        expect(Number.isFinite(regularizedIncompleteGamma(1e6,1e6+1))).toBe(true);
    });
});

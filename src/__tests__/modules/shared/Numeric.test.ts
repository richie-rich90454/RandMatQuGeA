import{describe,it,expect}from"vitest";
import{roundTo,fmt,fmtTrim}from"../../../modules/shared/Numeric";
describe("non-finite answers",()=>{
    it("never turns a missing value into a plausible zero",()=>{
        expect(fmt(NaN)).toBe("NaN");
        expect(fmt(Infinity)).toBe("NaN");
        expect(fmt(-Infinity)).toBe("NaN");
        expect(fmtTrim(NaN)).toBe("NaN");
        expect(fmtTrim(Infinity)).toBe("NaN");
    });
    it("leaves a non-finite value non-finite rather than rounding it",()=>{
        expect(roundTo(NaN)).toBeNaN();
        expect(roundTo(Infinity)).toBe(Infinity);
        expect(roundTo(-Infinity)).toBe(-Infinity);
    });
});
describe("rounding",()=>{
    it("rounds half away from zero, including the representation-error cases",()=>{
        expect(roundTo(1.005,2)).toBe(1.01);
        expect(roundTo(-2.345,2)).toBe(-2.35);
        expect(roundTo(2.5,0)).toBe(3);
        expect(roundTo(-2.5,0)).toBe(-3);
    });
    it("normalises negative zero",()=>{
        expect(Object.is(roundTo(-0.001,2),0)).toBe(true);
    });
});
describe("display formatting",()=>{
    it("keeps the requested places so the display matches the graded value",()=>{
        expect(fmt(1.5,2)).toBe("1.50");
        expect(fmt(2,0)).toBe("2");
    });
    it("drops trailing zeros where the question reads better without them",()=>{
        expect(fmtTrim(1.5,2)).toBe("1.5");
        expect(fmtTrim(2.000,2)).toBe("2");
        expect(fmtTrim(-0.001,2)).toBe("0");
    });
});

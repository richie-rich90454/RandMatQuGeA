import{describe,it,expect}from"vitest";
import{fmt,fmtTrim}from"../../../modules/shared/Numeric";
describe("non-finite answers",()=>{
    it("never turns a missing value into a plausible zero",()=>{
        expect(fmt(NaN)).toBe("NaN");
        expect(fmt(Infinity)).toBe("NaN");
        expect(fmt(-Infinity)).toBe("NaN");
        expect(fmtTrim(NaN)).toBe("NaN");
        expect(fmtTrim(Infinity)).toBe("NaN");
    });
});

import{describe,it,expect}from"vitest";
import{joinTerms,trimNum,inlineMath,displayMath}from"../../../modules/shared/Latex";
describe("joinTerms",()=>{
    it("renders a signed term list without a double sign",()=>{
        expect(joinTerms(["a","-b","c"])).toBe("a - b + c");
    });
    it("renders a leading negative as a minus rather than a negative term",()=>{
        expect(joinTerms(["-a","b"])).toBe("-a + b");
    });
    it("appends the variable term last",()=>{
        expect(joinTerms(["3"],"x")).toBe("3x");
        expect(joinTerms(["-3"],"x")).toBe("-3x");
        expect(joinTerms([],"x")).toBe("x");
    });
    it("answers an empty expression for an empty list",()=>{
        expect(joinTerms([])).toBe("");
    });
});
describe("trimNum",()=>{
    it("keeps the requested places but drops trailing zeros",()=>{
        expect(trimNum(1.5,2)).toBe("1.5");
        expect(trimNum(1.230,2)).toBe("1.23");
        expect(trimNum(2,0)).toBe("2");
    });
    it("rounds through the one shared decision",()=>{
        expect(trimNum(1.005,2)).toBe("1.01");
        expect(trimNum(-2.345,2)).toBe("-2.35");
    });
    it("never prints negative zero",()=>{
        expect(trimNum(-0.001,2)).toBe("0");
    });
    it("never turns a missing value into a plausible number",()=>{
        expect(trimNum(NaN)).toBe("0");
        expect(trimNum(Infinity)).toBe("0");
        expect(trimNum(-Infinity)).toBe("0");
    });
});
describe("math delimiters",()=>{
    it("wraps a body in inline delimiters and strips a dollar it contains",()=>{
        expect(inlineMath("x+1")).toBe("\\( x+1 \\)");
        expect(inlineMath("\\$5")).toBe("\\( \\5 \\)");
    });
    it("wraps a body in display delimiters and strips a dollar it contains",()=>{
        expect(displayMath("x^2")).toBe("\\[ x^2 \\]");
        expect(displayMath("\\$5")).toBe("\\[ \\5 \\]");
    });
});

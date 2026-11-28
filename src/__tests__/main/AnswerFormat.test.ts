import{describe,it,expect}from"vitest";
import{latexToPlain,canonicalWordToken,canonicalWordSet,equivalentWordAnswers,sameNumericValue,canonicalNumeric,isNumericText,isFiniteNumberText}from"../../main/AnswerFormat";
describe("latexToPlain nested fractions and roots",()=>{
    it("converts a reciprocal of a trig ratio carrying a degree mark",()=>{
        expect(latexToPlain("\\frac{1}{\\sin(30^{\\circ})}")).toBe("(1)/(sin(30))");
    });
    it("converts a half-angle surd with nested roots",()=>{
        expect(latexToPlain("\\frac{\\sqrt{6}-\\sqrt{2}}{4}")).toBe("(sqrt(6)-sqrt(2))/(4)");
    });
    it("converts a fraction nested inside a fraction",()=>{
        expect(latexToPlain("\\frac{\\frac{1}{2}}{3}")).toBe("((1)/(2))/(3)");
    });
    it("converts a root around a fraction",()=>{
        expect(latexToPlain("\\sqrt{\\frac{1}{2}}")).toBe("sqrt((1)/(2))");
    });
    it("converts arbitrarily deep nesting",()=>{
        expect(latexToPlain("\\frac{1}{\\frac{2}{\\frac{3}{4}}}")).toBe("(1)/((2)/((3)/(4)))");
    });
});
describe("latexToPlain notation",()=>{
    it("separates a Greek name from the function before it",()=>{
        expect(latexToPlain("\\cos\\theta").replace(/\s+/g," ").trim()).toBe("cos theta");
        expect(latexToPlain("\\frac{\\pi}{2}").replace(/\s+/g,"")).toBe("(pi)/(2)");
    });
    it("maps relation commands and infinity to readable operators",()=>{
        expect(latexToPlain("x\\leq5")).toBe("x<=5");
        expect(latexToPlain("x\\geq5")).toBe("x>=5");
        expect(latexToPlain("x\\neq5")).toBe("x!=5");
        expect(latexToPlain("\\infty")).toBe("inf");
    });
    it("maps vector angle brackets",()=>{
        expect(latexToPlain("\\langle1,2\\rangle")).toBe("[1,2]");
    });
    it("maps a bracketed root and a Greek letter",()=>{
        expect(latexToPlain("\\sqrt[3]{8}")).toBe("(8)^(1/(3))");
        expect(latexToPlain("π").trim()).toBe("pi");
        expect(latexToPlain("\\theta").trim()).toBe("theta");
    });
});
describe("numeric value identity",()=>{
    it("reads a flattened fraction as the rational it denotes",()=>{
        expect(isNumericText("(1)/(2)")).toBe(true);
        expect(canonicalNumeric("(1)/(2)")).toBe(canonicalNumeric("0.5"));
    });
    it("compares a fraction and a decimal at the displayed precision",()=>{
        expect(sameNumericValue("1/3","0.334")).toBe(true);
        expect(sameNumericValue("1/3","0.34")).toBe(false);
    });
    it("rejects non-strings and empty numeric text",()=>{
        expect(isFiniteNumberText(null as any)).toBe(false);
        expect(isFiniteNumberText("   ")).toBe(false);
        expect(isFiniteNumberText("1.5")).toBe(true);
        expect(isFiniteNumberText("abc")).toBe(false);
        expect(isNumericText(null as any)).toBe(false);
        expect(canonicalNumeric(null as any)).toBe("");
    });
    it("returns the trimmed spelling for text it cannot read as a rational",()=>{
        expect(canonicalNumeric("0x10")).toBe("0x10");
        expect(canonicalNumeric("1e101")).toBe("1e101");
        expect(canonicalNumeric("1/0")).toBe("1/0");
    });
    it("reads a leading plus sign and a positive exponent",()=>{
        expect(canonicalNumeric("+5")).toBe("5/1");
        expect(canonicalNumeric("1e2")).toBe("100/1");
    });
    it("reads a leading-dot decimal and a negative denominator as one rational",()=>{
        expect(canonicalNumeric(".5")).toBe("1/2");
        expect(canonicalNumeric("1/-2")).toBe("-1/2");
        expect(canonicalNumeric("-1/-2")).toBe("1/2");
        expect(canonicalNumeric("1e-3")).toBe("1/1000");
    });
    it("keeps the sign of a negative fraction",()=>{
        // A fraction whose sign was parsed before the slash used to canonicalise
        // as its positive counterpart, so -1/2 and 1/2 were one answer.
        expect(canonicalNumeric("-1/2")).toBe("-1/2");
        expect(sameNumericValue("-1/2","1/2")).toBe(false);
        expect(sameNumericValue("-1/2","-0.5")).toBe(true);
    });
    it("compares equal values whose spellings canonicalise differently",()=>{
        expect(sameNumericValue("1000.","1000")).toBe(true);
        expect(sameNumericValue("1/0","0.5")).toBe(false);
        expect(sameNumericValue("abc","0.5")).toBe(false);
        expect(isNumericText("")).toBe(false);
    });
});
describe("latexToPlain malformed input",()=>{
    it("returns empty for a non-string",()=>{
        expect(latexToPlain(null as any)).toBe("");
        expect(latexToPlain(42 as any)).toBe("");
    });
    it("leaves an unterminated fraction as the words it holds",()=>{
        expect(latexToPlain("\\frac{1")).toBe("frac1");
        expect(latexToPlain("\\frac{1}{2")).toBe("frac12");
        expect(latexToPlain("\\frac")).toBe("frac");
        expect(latexToPlain("\\frac{1}")).toBe("frac1");
    });
    it("leaves an unterminated root as the words it holds",()=>{
        expect(latexToPlain("\\sqrt")).toBe("sqrt");
        expect(latexToPlain("\\sqrt{")).toBe("sqrt");
        expect(latexToPlain("\\sqrt[3")).toBe("sqrt[3");
        expect(latexToPlain("\\sqrt[3]x")).toBe("sqrt[3]x");
    });
    it("gives up after the bounded number of passes rather than looping",()=>{
        let fraction="\\frac{1}{2}";
        for(let i=0;i<9;i++) fraction="\\frac{1}{"+fraction+"}";
        expect(latexToPlain(fraction)).toContain("frac");
        let root="\\sqrt{2}";
        for(let i=0;i<9;i++) root="\\sqrt{"+root+"}";
        expect(latexToPlain(root)).toContain("sqrt");
    });
});
describe("word-level answer equivalence",()=>{
    it("canonicalises case, separators and plurals to one stem",()=>{
        expect(canonicalWordToken("Whole Numbers")).toBe("whole");
        expect(canonicalWordToken("whole-number")).toBe("whole");
        expect(canonicalWordToken("INTEGERS")).toBe("integer");
        expect(canonicalWordToken("irrational")).toBe("irrational");
    });
    it("returns empty for a non-string token or set",()=>{
        expect(canonicalWordToken(null as any)).toBe("");
        expect(canonicalWordSet(null as any)).toBe("");
    });
    it("strips a trailing s when the stem is a graded base but not a listed plural",()=>{
        expect(canonicalWordToken("positives")).toBe("positive");
        expect(canonicalWordToken("negatives")).toBe("negative");
        expect(canonicalWordToken("classes")).toBe("classes");
    });
    it("rejects non-strings and tokenless lists",()=>{
        expect(equivalentWordAnswers(null as any, "whole")).toBe(false);
        expect(equivalentWordAnswers("whole", 3 as any)).toBe(false);
        expect(equivalentWordAnswers("", "whole")).toBe(false);
        expect(equivalentWordAnswers("whole", "  ")).toBe(false);
        expect(equivalentWordAnswers(", ;", "whole")).toBe(false);
    });
    it("treats a spacing variant as the same words but a digit or symbol as not words",()=>{
        expect(equivalentWordAnswers("whole"," whole ")).toBe(true);
        expect(equivalentWordAnswers("x1","x2")).toBe(false);
        expect(equivalentWordAnswers("a+","a")).toBe(false);
        expect(equivalentWordAnswers("abc,def","def,abc")).toBe(false);
    });
    it("canonicalises a set list independently of order",()=>{
        expect(canonicalWordSet("Whole Numbers, Integers, Rational, Real")).toBe("integer,rational,real,whole");
        expect(canonicalWordSet("real, rational, integer, whole")).toBe("integer,rational,real,whole");
    });
    it("treats a restated key as the same answer",()=>{
        expect(equivalentWordAnswers("whole, integer, rational, real", "Whole Numbers, Integers, Rational, Real")).toBe(true);
        expect(equivalentWordAnswers("even", "Evens")).toBe(true);
        expect(equivalentWordAnswers("whole-number", "whole number")).toBe(true);
    });
    it("keeps genuinely different sets apart",()=>{
        expect(equivalentWordAnswers("integer, rational, real", "whole, integer, rational, real")).toBe(false);
        expect(equivalentWordAnswers("even", "odd")).toBe(false);
    });
    it("never equates a number with a word",()=>{
        expect(equivalentWordAnswers("0", "zero")).toBe(false);
        expect(equivalentWordAnswers("0.50", "0.5")).toBe(false);
    });
});

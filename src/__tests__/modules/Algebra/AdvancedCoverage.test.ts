/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generateExponent}from"../../../modules/Algebra/advanced/GenerateExponent.js";
import{generateFactorial}from"../../../modules/Algebra/advanced/GenerateFactorial.js";
import{generateLinearWordProblem}from"../../../modules/Algebra/advanced/GenerateLinearWordProblem.js";
import{generateLogarithm}from"../../../modules/Algebra/advanced/GenerateLogarithm.js";
import{generateRadicalSimplify}from"../../../modules/Algebra/advanced/GenerateRadicalSimplify.js";
import{generateRationalExponents}from"../../../modules/Algebra/advanced/GenerateRationalExponents.js";
import{generateRoot}from"../../../modules/Algebra/advanced/GenerateRoot.js";
import{generateSeries}from"../../../modules/Algebra/advanced/GenerateSeries.js";
import{generateVariation}from"../../../modules/Algebra/advanced/GenerateVariation.js";
import{branchRng,scripted,constant,expectOptions,expectMcq}from"../shared/ScriptRng";
const DIFFICULTIES=["easy","medium","hard"] as const;
function checkAll(generator: (difficulty?: string, rng?: ()=>number)=>any, branchCount: number, label: string, numeric: boolean, strictOptions: boolean=true){
    for(let index=0; index<branchCount; index++){
        for(let difficulty of DIFFICULTIES){
            let dto=generator(difficulty, branchRng(index, branchCount, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
            if (!strictOptions) expect(dto.correct.length).toBeGreaterThan(0);
            else if (numeric) expectMcq(dto);
            else expectOptions(dto);
            expect(typeof dto.latex).toBe("string");
        }
    }
    it(label+" accepts an omitted difficulty",()=>{
        let dto=generator(undefined, branchRng(0, branchCount));
        expect(dto.correct.length).toBeGreaterThan(0);
    });
}
describe("generateExponent coverage",()=>{
    checkAll(generateExponent, 5, "generateExponent", true);
    it("keys an evaluated power",()=>{
        let dto=generateExponent("medium", branchRng(0, 5, [0.5, 0.5]));
        expect(dto.correct).toBe("256");
        expect(dto.latex).toContain("Evaluate");
    });
    it("keys the exponent in a solve question",()=>{
        let dto=generateExponent("medium", branchRng(1, 5, [0.5, 0.5]));
        expect(dto.correct).toBe("4");
    });
    it("adds exponents in the laws branch",()=>{
        let dto=generateExponent("medium", branchRng(2, 5, [0.5, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("4096");
        expect(dto.alternate).toBe("4^6");
    });
    it("keys the growth factor to three places",()=>{
        let dto=generateExponent("medium", branchRng(3, 5, [0.5]));
        expect(dto.correct).toBe("1.150");
        expect(dto.expectedFormat).toContain("decimal");
    });
    it("redraws an equal comparison and steps past the collision",()=>{
        let dto=generateExponent("medium", scripted([0.9], 0.5));
        expect(dto.correct).toBe("243");
        expect(dto.latex).toContain("Which is larger");
    });
    it("steps an exponent of five back to two after a collision",()=>{
        let dto=generateExponent("medium", scripted([0.9, 0.9, 0.75, 0.9, 0.75], 0.75));
        expect(dto.correct).toBe("1024");
        expect(dto.latex).toContain("Which is larger");
    });
});
describe("generateFactorial coverage",()=>{
    checkAll(generateFactorial, 5, "generateFactorial", true, false);
    it("prime branch offers four options",()=>{
        let dto=generateFactorial("medium", branchRng(4, 5, [0.5]));
        expect(dto.choices?.length).toBe(4);
    });
    it("keys n factorial",()=>{
        let dto=generateFactorial("medium", branchRng(0, 5, [0.5]));
        expect(dto.correct).toBe("40320");
        expect(dto.latex).toContain("Calculate");
    });
    it("keys a factorial quotient",()=>{
        let dto=generateFactorial("medium", branchRng(1, 5, [0.5, 0.5]));
        expect(dto.latex).toContain("Simplify");
        expect(Number(dto.correct)).toBeGreaterThan(0);
    });
    it("keys n from the printed factorial",()=>{
        let dto=generateFactorial("medium", branchRng(2, 5, [0.5]));
        expect(dto.correct).toBe("8");
        expect(dto.latex).toContain("Solve for");
    });
    it("keys a Stirling estimate",()=>{
        let dto=generateFactorial("medium", branchRng(3, 5, [0.5]));
        expect(dto.expectedFormat).toContain("rounded whole number");
        expect(Number(dto.correct)).toBeGreaterThan(0);
    });
    it("counts a prime exponent by repeated division",()=>{
        let dto=generateFactorial("medium", branchRng(4, 5, [0.5, 0.5, 0.0]));
        expect(dto.correct).toBe("7");
        expect(dto.latex).toContain("prime factorization");
    });
});
describe("generateLinearWordProblem coverage",()=>{
    checkAll(generateLinearWordProblem, 5, "generateLinearWordProblem", true);
    it("falls back to the generic format when the type draw is out of range",()=>{
        let dto=generateLinearWordProblem("medium", constant(1));
        expect(dto.expectedFormat).toBe("Enter a number");
        expect(dto.choices).toEqual([]);
    });
    it("keys the smaller consecutive integer",()=>{
        let dto=generateLinearWordProblem("medium", branchRng(0, 5, [0.5]));
        expect(dto.correct).toBe("11");
        expect(dto.latex).toContain("consecutive integers");
    });
    it("totals quarters and dimes in cents",()=>{
        let dto=generateLinearWordProblem("medium", branchRng(1, 5, [0.5, 0.5]));
        expect(dto.correct).toBe("140");
        expect(dto.expectedFormat).toBe("Enter a number (cents)");
    });
    it("multiplies rate by time",()=>{
        let dto=generateLinearWordProblem("medium", branchRng(2, 5, [0.5, 0.5]));
        expect(dto.correct).toBe("105");
        expect(dto.expectedFormat).toBe("Enter a number (miles)");
    });
    it("subtracts the past age",()=>{
        let dto=generateLinearWordProblem("medium", branchRng(3, 5, [0.5, 0.5]));
        expect(dto.correct).toBe("16");
        expect(dto.expectedFormat).toBe("Enter a number");
    });
    it("takes a whole-number percentage of a mixture",()=>{
        let dto=generateLinearWordProblem("medium", branchRng(4, 5, [0.5, 0.5]));
        expect(dto.correct).toBe("12");
        expect(dto.expectedFormat).toBe("Enter a number (gallons)");
    });
});
describe("generateLogarithm coverage",()=>{
    checkAll(generateLogarithm, 5, "generateLogarithm", false);
    it("keys a base-ten logarithm",()=>{
        let dto=generateLogarithm("medium", branchRng(0, 5, [0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("3.00");
        expect(dto.latex).toContain("\\log_");
    });
    it("keys a change-of-base expression",()=>{
        let dto=generateLogarithm("medium", branchRng(1, 5, [0.5, 0.5, 0.5]));
        expect(dto.correct).toContain("log_");
        expect(dto.expectedFormat).toContain("log_");
    });
    it("keys the exponent in an exponential equation",()=>{
        let dto=generateLogarithm("medium", branchRng(2, 5, [0.5, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("3");
    });
    it("keys the logarithm of a product",()=>{
        let dto=generateLogarithm("medium", branchRng(3, 5, [0.5, 0.5, 0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("\\times");
        expect(Number(dto.correct)).toBeGreaterThan(0);
    });
    it("keys the exponential form",()=>{
        let dto=generateLogarithm("medium", branchRng(4, 5, [0.5, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("64");
        expect(dto.alternate).toBe("4^3");
    });
});
describe("generateRadicalSimplify coverage",()=>{
    checkAll(generateRadicalSimplify, 6, "generateRadicalSimplify", false);
    it("simplifies a square factor and falls back from a squareful radicand",()=>{
        let dto=generateRadicalSimplify("medium", branchRng(0, 6, [0.5], 0.5));
        expect(dto.correct).toBe("11\\sqrt{2}");
        expectOptions(dto);
    });
    it("raises equal coefficient draws in addition",()=>{
        let dto=generateRadicalSimplify("medium", branchRng(1, 6, [0.5, 0.5], 0.5));
        expect(dto.correct).toBe("13\\sqrt{2}");
        expectOptions(dto);
    });
    it("keys the coefficient sum in addition",()=>{
        let dto=generateRadicalSimplify("medium", scripted([0.25, 0.0, 0.5]));
        expect(dto.correct).toBe("13\\sqrt{2}");
        expectOptions(dto);
    });
    it("keys the coefficient difference in subtraction",()=>{
        let dto=generateRadicalSimplify("medium", scripted([0.45, 0.0, 0.5]));
        expect(dto.correct).toBe("-9\\sqrt{2}");
        expectOptions(dto);
    });
    it("raises equal coefficient draws in subtraction",()=>{
        let dto=generateRadicalSimplify("medium", branchRng(2, 6, [0.5, 0.5], 0.5));
        expect(dto.correct).toBe("9\\sqrt{2}");
        expectOptions(dto);
    });
    it("simplifies a product including a perfect square and one",()=>{
        let dto=generateRadicalSimplify("medium", scripted([0.65, 0.0, 0.0]));
        expect(dto.correct).toBe("\\sqrt{2}");
        expect(dto.choices).toContain("1");
        expect(dto.choices).toContain("2");
        expectOptions(dto);
    });
    it("keys the simplified quotient of two non-square radicands",()=>{
        let dto=generateRadicalSimplify("medium", scripted([0.75, 0.1, 0.15]));
        expect(dto.correct).toBe("\\frac{\\sqrt{15}}{5}");
        expectOptions(dto);
    });
    it("redraws an equal-radicand quotient to a square-free product",()=>{
        let dto=generateRadicalSimplify("medium", scripted([0.75, 0.2, 0.15], 0.05));
        expect(dto.correct).toBe("\\frac{\\sqrt{6}}{3}");
        expectOptions(dto);
    });
    it("redraws perfect-square radicands until the guard is spent",()=>{
        let dto=generateRadicalSimplify("medium", scripted([0.75, 0.15], 0.15));
        expect(dto.correct).toContain("\\frac");
        expectOptions(dto);
    });
    it("falls back to a square-free pair after the guard is spent",()=>{
        let dto=generateRadicalSimplify("medium", scripted([0.75, 0.12], 0.12));
        expect(dto.correct).toBe("\\frac{\\sqrt{6}}{3}");
        expectOptions(dto);
    });
    it("rationalizes a fixed non-square",()=>{
        let dto=generateRadicalSimplify("medium", branchRng(5, 6));
        expect(dto.correct).toBe("\\frac{\\sqrt{2}}{2}");
        expectOptions(dto);
    });
});
describe("generateRationalExponents coverage",()=>{
    checkAll(generateRationalExponents, 3, "generateRationalExponents", false);
    it("keys a radical form",()=>{
        let dto=generateRationalExponents("medium", branchRng(0, 3, [0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("\\sqrt[3]{x^{3}}");
        expect(dto.expectedFormat).toContain("sqrt");
    });
    it("keys a rational exponent",()=>{
        let dto=generateRationalExponents("medium", branchRng(1, 3, [0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("x^{3/3}");
    });
    it("evaluates to two decimals",()=>{
        let dto=generateRationalExponents("medium", branchRng(2, 3, [0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("4.00");
        expect(dto.expectedFormat).toBe("Enter a decimal number");
    });
});
describe("generateRoot coverage",()=>{
    for(let rootIndex of [0, 1, 2, 3, 4, 5]){
        it("renders the root form for draw "+rootIndex,()=>{
            let dto=generateRoot("medium", scripted([rootIndex/6, 0.5]));
            expect(dto.latex).toContain("\\sqrt");
            expectMcq(dto);
        });
    }
    it("omits the index for a square root",()=>{
        let dto=generateRoot("medium", scripted([0.0, 0.5]));
        expect(dto.latex).toContain("\\sqrt{");
        expect(dto.latex).not.toContain("\\sqrt[");
    });
    it("prints the index for a higher root",()=>{
        let dto=generateRoot("medium", scripted([0.9, 0.5]));
        expect(dto.latex).toContain("\\sqrt[");
    });
    it("accepts an omitted difficulty",()=>{
        expectMcq(generateRoot(undefined, constant(0.5)));
    });
});
describe("generateSeries coverage",()=>{
    checkAll(generateSeries, 4, "generateSeries", false);
    it("keys an arithmetic sum",()=>{
        let dto=generateSeries("medium", branchRng(0, 4, [0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("arithmetic sequence");
        expect(Number(dto.correct)).toBeGreaterThan(0);
    });
    it("keys a geometric sum with a negative ratio",()=>{
        let dto=generateSeries("medium", branchRng(1, 4, [0.5, 0.1, 0.5]));
        expect(dto.latex).toContain("geometric sequence");
        expect(Number(dto.correct)).toBeGreaterThan(0);
    });
    it("keys a geometric sum with a positive ratio",()=>{
        let dto=generateSeries("medium", branchRng(1, 4, [0.5, 0.9, 0.5]));
        expect(dto.latex).toContain("r=");
        expectMcq(dto);
    });
    it("classifies each convergence series",()=>{
        let verdicts=["converges", "diverges", "converges"];
        for(let index=0; index<3; index++){
            let dto=generateSeries("medium", scripted([0.625, (index+0.1)/3]));
            expect(dto.correct).toBe(verdicts[index]);
            expectOptions(dto);
        }
    });
    it("keys the nth arithmetic term",()=>{
        let dto=generateSeries("medium", branchRng(3, 4, [0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("term of the arithmetic sequence");
        expect(Number(dto.correct)).toBeGreaterThan(0);
    });
});
describe("generateVariation coverage",()=>{
    checkAll(generateVariation, 3, "generateVariation", true, false);
    it("direct variation offers four options",()=>{
        let dto=generateVariation("medium", constant(0.5));
        expect(dto.choices?.length).toBe(4);
    });
    it("keys a direct variation",()=>{
        let dto=generateVariation("medium", branchRng(0, 3, [0.5, 0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("varies directly");
        expect(dto.choices).toContain(dto.correct);
    });
    it("keys an inverse variation",()=>{
        let dto=generateVariation("medium", branchRng(1, 3, [0.5, 0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("varies inversely");
        expect(dto.choices).toContain(dto.correct);
    });
    it("keys a joint variation",()=>{
        let dto=generateVariation("medium", branchRng(2, 3, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("varies jointly");
        expect(dto.correct).toBe("6.00");
        expect(dto.choices).toContain(dto.correct);
    });
});
describe("generateExponent compare branch reachability",()=>{
    it("reports the larger of two unequal powers",()=>{
        let dto=generateExponent("medium", scripted([0.95, 0.5, 0.5, 0.0, 0.9, 0.0, 0.9]));
        expect(dto.correct).toBe("1024");
    });
    it("steps an equal exponent up when the redraw still collides",()=>{
        let dto=generateExponent("medium", scripted([0.95, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("243");
    });
    it("wraps a colliding exponent of five back to two",()=>{
        let dto=generateExponent("medium", scripted([0.95, 0.5, 0.5, 0.75, 0.75, 0.75, 0.75]));
        expect(dto.correct).toBe("1024");
    });
});
describe("generateRadicalSimplify fallback and divide",()=>{
    it("falls back to a different coefficient when the add redraw keeps colliding",()=>{
        let dto=generateRadicalSimplify("medium", scripted([0.2, 0.5]));
        expect(dto.correct).toBe("13\\sqrt{2}");
    });
    it("falls back to three when the colliding add coefficient is two",()=>{
        let dto=generateRadicalSimplify("medium", scripted([0.2, 0.0], 0.0));
        expect(dto.correct).toBe("5\\sqrt{2}");
    });
    it("falls back to a different coefficient when the subtract redraw keeps colliding",()=>{
        let dto=generateRadicalSimplify("medium", scripted([0.4, 0.5]));
        expect(dto.correct).toBe("9\\sqrt{2}");
    });
    it("falls back to three when the colliding subtract coefficient is two",()=>{
        let dto=generateRadicalSimplify("medium", scripted([0.4, 0.0], 0.0));
        expect(dto.correct).toBe("-1\\sqrt{2}");
    });
    it("rationalizes the quotient over the denominator",()=>{
        let dto=generateRadicalSimplify("hard", scripted([0.7, 0.05, 0.325]));
        expect(dto.correct).toBe("\\frac{\\sqrt{462}}{22}");
    });
});
describe("generateRationalExponents duplicate options",()=>{
    it("keeps four options when two exponent candidates collides",()=>{
        let dto=generateRationalExponents("medium", scripted([0.5, 0.5, 0.0, 0.0]));
        expect(dto.choices?.length).toBe(4);
    });
});

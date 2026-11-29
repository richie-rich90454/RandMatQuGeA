/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generatePrimeFactorisation}from"../../../modules/Arithmetic/GeneratePrimeFactorisation.js";
import{branchRng,scripted,constant,expectOptions,expectMcq}from"../shared/ScriptRng";
const DIFFICULTIES=["easy","medium","hard"] as const;
let branches=["factor_a_small_number","build_a_product","count_divisors","total_exponent"];
describe("generatePrimeFactorisation branch selection",()=>{
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generatePrimeFactorisation("medium", branchRng(index, branches.length, [0.5, 0.5, 0.5, 0.5]));
            expect(dto.subskill).toBe(branches[index]);
            expectOptions(dto);
        });
    }
});
describe("generatePrimeFactorisation factor_a_small_number",()=>{
    it("lists a repeated prime once per occurrence",()=>{
        let dto=generatePrimeFactorisation("medium", scripted([0.125, 0.0, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("5, 5, 5");
        expect(dto.latex).toContain("125");
        expect(dto.solution?.[0]).toContain("divides by 5 3 times");
        expectOptions(dto);
    });
    it("lists distinct primes in order",()=>{
        let dto=generatePrimeFactorisation("easy", scripted([0.125, 0.0, 0.0, 0.5, 0.99]));
        expect(dto.correct).toBe("2, 3, 5");
        expect(dto.latex).toContain("30");
        expect(dto.solution?.[0]).toContain("divides by 2 1 times");
        expectOptions(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" prime pool",()=>{
            expectOptions(generatePrimeFactorisation(difficulty, branchRng(0, 4, [0.5, 0.5, 0.5, 0.5, 0.5])));
        });
    }
});
describe("generatePrimeFactorisation build_a_product",()=>{
    it("multiplies distinct prime powers",()=>{
        let dto=generatePrimeFactorisation("easy", scripted([0.375, 0.0, 0.0, 0.5, 0.99]));
        expect(dto.correct).toBe("30");
        expect(dto.latex).toContain("2^{1}");
        expectMcq(dto);
    });
    it("offers a shifted product as a distractor",()=>{
        let dto=generatePrimeFactorisation("medium", scripted([0.375, 0.0, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("125");
        expect(dto.choices).toContain("25");
        expect(dto.choices).toContain("625");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" prime pool",()=>{
            expectMcq(generatePrimeFactorisation(difficulty, branchRng(1, 4, [0.5, 0.5, 0.5, 0.5, 0.5])));
        });
    }
});
describe("generatePrimeFactorisation count_divisors",()=>{
    it("multiplies one more than each exponent",()=>{
        let dto=generatePrimeFactorisation("medium", scripted([0.625, 0.0, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("4");
        expect(dto.latex).toContain("How many positive divisors");
        expect(dto.solution?.[1]).toContain("4");
        expectMcq(dto);
    });
    it("counts divisors of a product of distinct primes",()=>{
        let dto=generatePrimeFactorisation("easy", scripted([0.625, 0.0, 0.0, 0.5, 0.99]));
        expect(dto.correct).toBe("8");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" exponent range",()=>{
            expectMcq(generatePrimeFactorisation(difficulty, branchRng(2, 4, [0.5, 0.5, 0.5, 0.5, 0.5])));
        });
    }
});
describe("generatePrimeFactorisation total_exponent",()=>{
    it("sums repeated exponents",()=>{
        let dto=generatePrimeFactorisation("medium", scripted([0.875, 0.0, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("3");
        expect(dto.latex).toContain("sum of those exponents");
        expectMcq(dto);
    });
    it("sums exponents of a product of distinct primes",()=>{
        let dto=generatePrimeFactorisation("easy", scripted([0.875, 0.0, 0.0, 0.5, 0.99]));
        expect(dto.correct).toBe("3");
        expectMcq(dto);
    });
    for(let difficulty of DIFFICULTIES){
        it("draws the "+difficulty+" exponent range",()=>{
            expectMcq(generatePrimeFactorisation(difficulty, branchRng(3, 4, [0.5, 0.5, 0.5, 0.5, 0.5])));
        });
    }
});
describe("generatePrimeFactorisation determinism",()=>{
    it("returns the same question for the same stream",()=>{
        let first=generatePrimeFactorisation("medium", scripted([0.1, 0.2, 0.3]));
        let second=generatePrimeFactorisation("medium", scripted([0.1, 0.2, 0.3]));
        expect(first).toEqual(second);
    });
    it("returns a question for a constant stream",()=>{
        expectMcq(generatePrimeFactorisation("hard", constant(0.5)));
    });
});

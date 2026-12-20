/**
 * @vitest-environment jsdom
 * @file Named-seed regressions for the audited discrete mathematics defects.
 */
import{describe,it,expect}from"vitest";
import{seededRng}from"../../../main/core/Rng";
import{generatePigeonhole}from"../../../modules/DiscreteMathematics/GeneratePigeonhole";
import{generateCountingAdvanced}from"../../../modules/DiscreteMathematics/GenerateCountingAdvanced";
import{generateBooleanAlgebra}from"../../../modules/DiscreteMathematics/GenerateBooleanAlgebra";
import{generateBinomialTheorem}from"../../../modules/DiscreteMathematics/DiscreteSequenceSeries";
import{generateModular}from"../../../modules/DiscreteMathematics/GenerateModular";
import{generateProbability}from"../../../modules/DiscreteMathematics/DiscreteProbability";
import{generateGcdLcm}from"../../../modules/DiscreteMathematics/GenerateGcdLcm";
import{generateLogicEquivalences}from"../../../modules/DiscreteMathematics/GenerateLogicEquivalences";
import{nCr}from"../../../modules/DiscreteMathematics/DiscreteUtils.js";

describe("discrete mathematics P0 regressions",()=>{
    it("counts every hole holding one fewer pigeon, not one fewer hole (easy seed 8)",()=>{
        let dto=generatePigeonhole("easy", seededRng(8));
        expect(dto.subskill).toBe("into_the_pigeons");
        let printed=dto.latex.match(/into \\\( (\d+) \\\) pigeonholes.*at least \\\( (\d+) \\\)/);
        expect(printed).not.toBeNull();
        let holes=Number(printed![1]);
        let perHole=Number(printed![2]);
        expect(dto.correct).toBe(String(holes*(perHole-1)+1));
        expect(dto.display).toBe(`${holes} \\times (${perHole} - 1) + 1 = ${dto.correct}`);
    });
    it("counts stars and bars with at least one sweet each (easy seed 20)",()=>{
        let dto=generateCountingAdvanced("easy", seededRng(20));
        expect(dto.subskill).toBe("stars_and_bars");
        let printed=dto.latex.match(/\\\( (\d+) \\\) identical sweets.*\\\( (\d+) \\\) children/);
        expect(printed).not.toBeNull();
        let items=Number(printed![1]);
        let boxes=Number(printed![2]);
        expect(items).toBeGreaterThanOrEqual(boxes);
        expect(dto.correct).toBe(String(nCr(items-1, boxes-1)));
    });
    it("replaces the expression that reduced to a different function (easy seed 8)",()=>{
        let dto=generateBooleanAlgebra("easy", seededRng(8));
        expect(dto.subskill).toBe("simplify_an_expression");
        expect(dto.latex).toContain("\\( AAB \\)");
        expect(dto.correct).toBe("AB");
    });
    it("drops a real consensus term rather than a term that is not implied (easy seed 10)",()=>{
        let dto=generateBooleanAlgebra("easy", seededRng(10));
        expect(dto.subskill).toBe("minimize_by_consensus");
        expect(dto.latex).toContain("\\( AB' + A'C + B'C \\)");
        expect(dto.correct).toBe("AB' + A'C");
    });
    it("takes the binomial sign from the power of the second term (easy seed 24)",()=>{
        let dto=generateBinomialTheorem("easy", seededRng(24));
        expect(dto.latex).toContain("x^{1}");
        expect(dto.latex).toContain("(1x - 1)^3");
        expect(dto.correct).toBe("3");
    });
    it("computes a last digit by modular exponentiation, not a double (easy seed 6)",()=>{
        let dto=generateModular("easy", seededRng(6));
        expect(dto.latex).toContain("67^{10}");
        expect(dto.correct).toBe("9");
    });
});
describe("discrete mathematics P1 regressions",()=>{
    it("draws a whole number of marbles in the basic probability branch (easy seed 7)",()=>{
        let dto=generateProbability("easy", seededRng(7));
        let printed=dto.latex.match(/contains <span class="math">\\\(([\d.]+)\\\)<\/span> marbles, <span class="math">\\\((\d+)\\\)<\/span> of which are red/);
        expect(printed).not.toBeNull();
        let total=Number(printed![1]);
        let favorable=Number(printed![2]);
        expect(Number.isInteger(total)).toBe(true);
        expect(dto.correct).toBe((favorable/total).toFixed(2));
    });
    it("draws a whole number of items in the conditional probability branch (easy seed 8)",()=>{
        let dto=generateProbability("easy", seededRng(8));
        let printed=dto.latex.match(/Given <span class="math">\\\(([\d.]+)\\\)<\/span> items, <span class="math">\\\((\d+)\\\)<\/span> are type A, and <span class="math">\\\((\d+)\\\)<\/span> of those/);
        expect(printed).not.toBeNull();
        let total=Number(printed![1]);
        let eventA=Number(printed![2]);
        let eventB=Number(printed![3]);
        expect(Number.isInteger(total)).toBe(true);
        expect(dto.correct).toBe((eventB/eventA).toFixed(2));
    });
    it("makes the other gcd unknown recoverable from the printed lcm (easy seed 6)",()=>{
        let dto=generateGcdLcm("easy", seededRng(6));
        let printed=dto.latex.match(/greatest common divisor of \\\( (\d+) \\\) and \\\( x \\\) is \\\( (\d+) \\\), and their least common multiple is \\\( (\d+) \\\)/);
        expect(printed).not.toBeNull();
        let a=Number(printed![1]);
        let common=Number(printed![2]);
        let least=Number(printed![3]);
        expect(Number(dto.correct)).toBe(common*least/a);
    });
    it("does not key the hard distributive expansion back to its source (hard seed 18)",()=>{
        let dto=generateLogicEquivalences("hard", seededRng(18));
        expect(dto.subskill).toBe("distributive_law");
        let source=dto.latex.match(/Expand \\\( (.*?) \\\) by the distributive law/);
        expect(source).not.toBeNull();
        expect(dto.correct).not.toBe(source![1]);
        expect(dto.correct).toContain(" ∨ ");
    });
});

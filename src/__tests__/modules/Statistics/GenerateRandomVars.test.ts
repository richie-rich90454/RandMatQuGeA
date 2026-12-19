/**
 * @file Tests for generateRandomVars.
 * @description Determinism, the option contract, every branch, and an
 * independent recomputation of each answer from the printed distribution or
 * parameters. The binomial is recomputed from the formula, not the helper.
 */
import{describe,it,expect}from"vitest";
import{generateRandomVars}from"../../../modules/Statistics/GenerateRandomVars";
import{fmt, roundTo}from"../../../modules/shared/Numeric";
import{expectContract, expectDeterministic, expectBranches, drive}from"./StatTestSupport";

/**
 * Reads the distribution printed in a prompt.
 * @param text - The prompt.
 * @returns The values and probabilities.
 */
function distributionIn(text: string): {values: number[]; probs: number[]}{
    let match=text.match(/values ([-\d, ]+) with probabilities ([-\d., ]+)\./);
    if (!match) throw new Error("no distribution in "+text);
    return{values:match[1].split(",").map(Number), probs:match[2].split(",").map(Number)};
}

/**
 * The binomial coefficient.
 * @param n - The total.
 * @param k - The chosen count.
 * @returns n choose k, or 0 outside the range.
 */
function choose(n: number, k: number): number{
    if (k<0||k>n) return 0;
    let result=1;
    for(let i=0; i<k; i++) result=result*(n-i)/(i+1);
    return result;
}

describe("generateRandomVars",()=>{
    it("is deterministic for a fixed seed",()=>{
        for(let seed=1; seed<=20; seed++) expectDeterministic(generateRandomVars, "hard", seed);
    });
    it("satisfies the DTO and option contract",()=>{
        for(let dto of drive(generateRandomVars)) expectContract(dto);
    });
    it("reaches every branch",()=>{
        expectBranches(generateRandomVars, ["expected_value", "random_variable_sd", "combine_random_vars", "binomial_probability", "geometric_probability"]);
    });
    it("weights each value by its probability for the mean",()=>{
        let checked=0;
        for(let dto of drive(generateRandomVars)){
            if (dto.subskill!=="expected_value") continue;
            let {values, probs}=distributionIn(dto.latex);
            let mean=0;
            for(let i=0; i<values.length; i++) mean+=values[i]*probs[i];
            expect(dto.correct).toBe(fmt(roundTo(mean, 2), 2));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("takes the square root of the weighted squared deviations for the standard deviation",()=>{
        let checked=0;
        for(let dto of drive(generateRandomVars)){
            if (dto.subskill!=="random_variable_sd") continue;
            let {values, probs}=distributionIn(dto.latex);
            let mean=0;
            for(let i=0; i<values.length; i++) mean+=values[i]*probs[i];
            let variance=0;
            for(let i=0; i<values.length; i++) variance+=probs[i]*(values[i]-mean)*(values[i]-mean);
            expect(dto.correct).toBe(fmt(roundTo(Math.sqrt(variance), 2), 2));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("adds variances for independent random variables",()=>{
        let checked=0;
        for(let dto of drive(generateRandomVars)){
            if (dto.subskill!=="combine_random_vars") continue;
            let printed=dto.latex.match(/standard deviations \\\( (\d+) \\\) and \\\( (\d+) \\\)/);
            expect(printed).not.toBeNull();
            let sx=Number(printed![1]);
            let sy=Number(printed![2]);
            expect(dto.correct).toBe(fmt(roundTo(Math.sqrt(sx*sx+sy*sy), 2), 2));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("uses the binomial formula for exactly k successes",()=>{
        let checked=0;
        for(let dto of drive(generateRandomVars)){
            if (dto.subskill!=="binomial_probability") continue;
            let printed=dto.latex.match(/n=(\d+).*p=([\d.]+).*P\(X=(\d+)\)/);
            expect(printed).not.toBeNull();
            let n=Number(printed![1]);
            let p=Number(printed![2]);
            let k=Number(printed![3]);
            let expected=choose(n, k)*Math.pow(p, k)*Math.pow(1-p, n-k);
            // The distribution helper evaluates through log-gamma, so a value on a
            // rounding boundary can differ in the last printed digit; the tolerance
            // is the width of one printed unit.
            expect(Math.abs(Number(dto.correct)-expected)).toBeLessThan(2e-4);
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("multiplies the failures before the first success",()=>{
        let checked=0;
        for(let dto of drive(generateRandomVars)){
            if (dto.subskill!=="geometric_probability") continue;
            let printed=dto.latex.match(/p=([\d.]+).*trial \\\( (\d+)/);
            expect(printed).not.toBeNull();
            let p=Number(printed![1]);
            let k=Number(printed![2]);
            let expected=Math.pow(1-p, k-1)*p;
            expect(dto.correct).toBe(fmt(roundTo(expected, 4), 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
});

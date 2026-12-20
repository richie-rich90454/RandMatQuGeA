/**
 * @file Tests for generateNormal.
 * @description Determinism, the option contract, every branch, and a
 * recomputation of each area or percentile from the printed parameters.
 */
import{describe,it,expect}from"vitest";
import{generateNormal}from"../../../modules/Statistics/GenerateNormal";
import{fmt, roundTo}from"../../../modules/shared/Numeric";
import{normalCdf, normalBetween, inverseNormal, standardNormalCdf}from"../../../main/statistics/Distributions";
import{expectContract, expectDeterministic, expectBranches, drive}from"./StatTestSupport";

describe("generateNormal",()=>{
    it("is deterministic for a fixed seed",()=>{
        for(let seed=1; seed<=20; seed++) expectDeterministic(generateNormal, "hard", seed);
    });
    it("satisfies the DTO and option contract",()=>{
        for(let dto of drive(generateNormal)) expectContract(dto);
    });
    it("reaches every branch",()=>{
        expectBranches(generateNormal, ["normal_probability", "inverse_normal", "binomial_normal_approximation"]);
    });
    it("computes the normal area from the printed mean and standard deviation",()=>{
        let checked=0;
        for(let dto of drive(generateNormal)){
            if (dto.subskill!=="normal_probability") continue;
            let printed=dto.latex.match(/mean \\\( (\d+) \\\) and standard deviation \\\( (\d+) \\\)/);
            let mean=Number(printed![1]);
            let sd=Number(printed![2]);
            let expected=0;
            let between=dto.latex.match(/between \\\( (-?[\d.]+) \\\) and \\\( (-?[\d.]+) \\\)/);
            if (between){
                expected=roundTo(normalBetween(mean, sd, Number(between[1]), Number(between[2])), 4);
            }
            else{
                let one=dto.latex.match(/(less than|greater than) \\\( (-?[\d.]+) \\\)/);
                let below=normalCdf(mean, sd, Number(one![2]));
                expected=roundTo(one![1]==="less than"?below:1-below, 4);
            }
            expect(dto.correct).toBe(fmt(expected, 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("inverts the normal percentile from the printed parameters",()=>{
        let checked=0;
        for(let dto of drive(generateNormal)){
            if (dto.subskill!=="inverse_normal") continue;
            let printed=dto.latex.match(/mean \\\( (\d+) \\\) and standard deviation \\\( (\d+) \\\).*lowest \\\( (\d+) \\\) percent/);
            let mean=Number(printed![1]);
            let sd=Number(printed![2]);
            let p=Number(printed![3])/100;
            expect(dto.correct).toBe(fmt(roundTo(inverseNormal(mean, sd, p), 2), 2));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("applies the continuity correction to the binomial approximation",()=>{
        let checked=0;
        for(let dto of drive(generateNormal)){
            if (dto.subskill!=="binomial_normal_approximation") continue;
            let printed=dto.latex.match(/n=(\d+).*p=([\d.]+).*P\(X [^)]*?(\d+)\)/);
            let n=Number(printed![1]);
            let p=Number(printed![2]);
            let k=Number(printed![3]);
            let mean=n*p;
            let sd=Math.sqrt(n*p*(1-p));
            expect(dto.correct).toBe(fmt(roundTo(standardNormalCdf((k+0.5-mean)/sd), 4), 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
});

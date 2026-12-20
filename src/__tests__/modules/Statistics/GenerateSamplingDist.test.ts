/**
 * @file Tests for generateSamplingDist.
 * @description Determinism, the option contract, every branch, and a
 * recomputation of each standard error, condition decision and tail probability
 * from the printed values.
 */
import{describe,it,expect}from"vitest";
import{generateSamplingDist}from"../../../modules/Statistics/GenerateSamplingDist";
import{fmt, roundTo}from"../../../modules/shared/Numeric";
import{standardNormalCdf}from"../../../main/statistics/Distributions";
import{expectContract, expectDeterministic, expectBranches, drive}from"./StatTestSupport";

/**
 * The large-counts decision for a proportion.
 * @param n - The sample size.
 * @param p - The proportion.
 * @returns The matching option text.
 */
function countsAnswer(n: number, p: number): string{
    let np=roundTo(n*p, 6);
    let nq=roundTo(n*(1-p), 6);
    if (np<10) return "no, since np is less than 10";
    if (nq<10) return "no, since n(1-p) is less than 10";
    return "yes, since both np and n(1-p) are at least 10";
}

describe("generateSamplingDist",()=>{
    it("is deterministic for a fixed seed",()=>{
        for(let seed=1; seed<=20; seed++) expectDeterministic(generateSamplingDist, "hard", seed);
    });
    it("satisfies the DTO and option contract",()=>{
        for(let dto of drive(generateSamplingDist)) expectContract(dto);
    });
    it("reaches every branch",()=>{
        expectBranches(generateSamplingDist, ["proportion_se", "mean_se", "clt_condition", "conditions_proportion", "proportion_probability", "mean_probability"]);
    });
    it("computes the standard error of a proportion",()=>{
        let checked=0;
        for(let dto of drive(generateSamplingDist)){
            if (dto.subskill!=="proportion_se") continue;
            let printed=dto.latex.match(/n=(\d+).*p=([\d.]+)/);
            let n=Number(printed![1]);
            let p=Number(printed![2]);
            expect(dto.correct).toBe(fmt(roundTo(Math.sqrt(p*(1-p)/n), 4), 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("computes the standard error of a mean",()=>{
        let checked=0;
        for(let dto of drive(generateSamplingDist)){
            if (dto.subskill!=="mean_se") continue;
            let printed=dto.latex.match(/n=(\d+).*\\sigma=(\d+)/);
            let n=Number(printed![1]);
            let sigma=Number(printed![2]);
            expect(dto.correct).toBe(fmt(roundTo(sigma/Math.sqrt(n), 3), 3));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("states the central limit theorem condition",()=>{
        for(let dto of drive(generateSamplingDist)){
            if (dto.subskill!=="clt_condition") continue;
            expect(dto.correct).toBe("the population is normal, or the sample size is at least 30");
        }
    });
    it("decides the large-counts condition from np and n(1-p)",()=>{
        let checked=0;
        for(let dto of drive(generateSamplingDist)){
            if (dto.subskill!=="conditions_proportion") continue;
            let printed=dto.latex.match(/n=(\d+).*p=([\d.]+)/);
            let n=Number(printed![1]);
            let p=Number(printed![2]);
            expect(dto.correct).toBe(countsAnswer(n, p));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("computes the upper-tail probability for a sample proportion",()=>{
        let checked=0;
        for(let dto of drive(generateSamplingDist)){
            if (dto.subskill!=="proportion_probability") continue;
            let printed=dto.latex.match(/n=(\d+).*p=([\d.]+).*greater than \\\( ([\d.]+)/);
            let n=Number(printed![1]);
            let p=Number(printed![2]);
            let x=Number(printed![3]);
            let se=Math.sqrt(p*(1-p)/n);
            expect(dto.correct).toBe(fmt(roundTo(1-standardNormalCdf((x-p)/se), 4), 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("computes the lower-tail probability for a sample mean",()=>{
        let checked=0;
        for(let dto of drive(generateSamplingDist)){
            if (dto.subskill!=="mean_probability") continue;
            let printed=dto.latex.match(/n=(\d+).*mean \\\( (\d+) \\\) and standard deviation \\\( (\d+) \\\).*less than \\\( ([\d.]+)/);
            let n=Number(printed![1]);
            let mean=Number(printed![2]);
            let sigma=Number(printed![3]);
            let x=Number(printed![4]);
            let se=sigma/Math.sqrt(n);
            expect(dto.correct).toBe(fmt(roundTo(standardNormalCdf((x-mean)/se), 4), 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
});

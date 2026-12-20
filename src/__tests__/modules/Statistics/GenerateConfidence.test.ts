/**
 * @file Tests for generateConfidence.
 * @description Determinism, the option contract, every branch, and a
 * recomputation of each margin of error, required sample size and interpretation
 * from the printed values.
 */
import{describe,it,expect}from"vitest";
import{generateConfidence}from"../../../modules/Statistics/GenerateConfidence";
import{fmt, roundTo}from"../../../modules/shared/Numeric";
import{studentTQuantile}from"../../../main/statistics/Distributions";
import{expectContract, expectDeterministic, expectBranches, drive}from"./StatTestSupport";

/** The four procedures, spelled as the generator spells them. */
const PROCEDURES=["one-sample z interval for a proportion", "one-sample t interval for a mean", "two-sample t interval for a difference of means", "chi-square test for independence"];

describe("generateConfidence",()=>{
    it("is deterministic for a fixed seed",()=>{
        for(let seed=1; seed<=20; seed++) expectDeterministic(generateConfidence, "hard", seed);
    });
    it("satisfies the DTO and option contract",()=>{
        for(let dto of drive(generateConfidence)) expectContract(dto);
    });
    it("reaches every branch",()=>{
        expectBranches(generateConfidence, ["z_interval_proportion", "t_interval_mean", "choose_procedure", "sample_size_proportion", "interpret_interval"]);
    });
    it("uses 1.96 for the proportion margin of error",()=>{
        let checked=0;
        for(let dto of drive(generateConfidence)){
            if (dto.subskill!=="z_interval_proportion") continue;
            let printed=dto.latex.match(/n=(\d+).*\\hat\{p\}=([\d.]+)/);
            let n=Number(printed![1]);
            let phat=Number(printed![2]);
            expect(dto.correct).toBe(fmt(roundTo(1.96*Math.sqrt(phat*(1-phat)/n), 4), 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("uses the t critical value for the mean margin of error",()=>{
        let checked=0;
        for(let dto of drive(generateConfidence)){
            if (dto.subskill!=="t_interval_mean") continue;
            let printed=dto.latex.match(/n=(\d+).*\\bar\{x\}=(-?[\d.]+).*s=(-?[\d.]+)/);
            let n=Number(printed![1]);
            let s=Number(printed![3]);
            let tStar=studentTQuantile(n-1, 0.975);
            expect(dto.correct).toBe(fmt(roundTo(tStar*s/Math.sqrt(n), 3), 3));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("selects the procedure the scenario calls for",()=>{
        let checked=0;
        for(let dto of drive(generateConfidence)){
            if (dto.subskill!=="choose_procedure") continue;
            let text=dto.latex;
            let expected=text.includes("owns a car")?PROCEDURES[0]:text.includes("commute times")?PROCEDURES[1]:text.includes("Two independent random samples")?PROCEDURES[2]:PROCEDURES[3];
            expect(dto.correct).toBe(expected);
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("solves for the sample size and rounds up",()=>{
        let checked=0;
        for(let dto of drive(generateConfidence)){
            if (dto.subskill!=="sample_size_proportion") continue;
            let printed=dto.latex.match(/margin of error of \\\( ([\d.]+) \\\)/);
            let me=Number(printed![1]);
            expect(dto.correct).toBe(String(Math.ceil(Math.pow(1.96/me, 2)*0.25)));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("interprets the interval as a statement about the parameter",()=>{
        let checked=0;
        for(let dto of drive(generateConfidence)){
            if (dto.subskill!=="interpret_interval") continue;
            let printed=dto.latex.match(/interval for a (proportion|mean) is \\\( \((-?[\d.]+), (-?[\d.]+)\) \\\)/);
            let parameter=printed![1];
            let lower=Number(printed![2]);
            let upper=Number(printed![3]);
            let digits=parameter==="proportion"?2:1;
            expect(dto.correct).toBe(`We are 95 percent confident that the true ${parameter} lies between ${fmt(lower, digits)} and ${fmt(upper, digits)}.`);
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
});

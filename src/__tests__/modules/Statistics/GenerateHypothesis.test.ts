/**
 * @file Tests for generateHypothesis.
 * @description Determinism, the option contract, every branch, and a
 * recomputation of each p-value and conclusion from the printed statistics.
 */
import{describe,it,expect}from"vitest";
import{generateHypothesis}from"../../../modules/Statistics/GenerateHypothesis";
import{fmt, roundTo}from"../../../modules/shared/Numeric";
import{standardNormalCdf, studentTCdf}from"../../../main/statistics/Distributions";
import{expectContract, expectDeterministic, expectBranches, drive}from"./StatTestSupport";

/** The two possible conclusions, spelled as the generator spells them. */
const REJECT="reject H0; there is convincing evidence for Ha";
const FAIL="fail to reject H0; there is not convincing evidence for Ha";

describe("generateHypothesis",()=>{
    it("is deterministic for a fixed seed",()=>{
        for(let seed=1; seed<=20; seed++) expectDeterministic(generateHypothesis, "hard", seed);
    });
    it("satisfies the DTO and option contract",()=>{
        for(let dto of drive(generateHypothesis)) expectContract(dto);
    });
    it("reaches every branch",()=>{
        expectBranches(generateHypothesis, ["z_test_proportion", "t_test_mean", "conclusion", "type_one_error", "type_two_error", "power"]);
    });
    it("computes the one- or two-sided z p-value from p0, p-hat and n",()=>{
        let checked=0;
        for(let dto of drive(generateHypothesis)){
            if (dto.subskill!=="z_test_proportion") continue;
            let printed=dto.latex.match(/H_0: p=([\d.]+).*\\hat\{p\}=([\d.]+).*n=(\d+)/);
            let p0=Number(printed![1]);
            let phat=Number(printed![2]);
            let n=Number(printed![3]);
            let z=(phat-p0)/Math.sqrt(p0*(1-p0)/n);
            let twoSided=dto.latex.includes("\\neq");
            let expected=roundTo(Math.min(1, twoSided?2*(1-standardNormalCdf(Math.abs(z))):1-standardNormalCdf(z)), 4);
            expect(dto.correct).toBe(fmt(expected, 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("computes the two-sided t p-value from the printed summary",()=>{
        let checked=0;
        for(let dto of drive(generateHypothesis)){
            if (dto.subskill!=="t_test_mean") continue;
            let printed=dto.latex.match(/H_0: \\mu=(-?\d+).*\\bar\{x\}=(-?[\d.]+).*s=(-?[\d.]+).*n=(\d+)/);
            let mu0=Number(printed![1]);
            let xbar=Number(printed![2]);
            let s=Number(printed![3]);
            let n=Number(printed![4]);
            let t=(xbar-mu0)/(s/Math.sqrt(n));
            expect(dto.correct).toBe(fmt(roundTo(2*(1-studentTCdf(n-1, Math.abs(t))), 4), 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("rejects only when the p-value is below alpha",()=>{
        let checked=0;
        for(let dto of drive(generateHypothesis)){
            if (dto.subskill!=="conclusion") continue;
            let printed=dto.latex.match(/p-value of \\\( ([\d.]+) \\\).*\\alpha=([\d.]+)/);
            let p=Number(printed![1]);
            let alpha=Number(printed![2]);
            expect(dto.correct).toBe(p<alpha?REJECT:FAIL);
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("matches each error name to its definition",()=>{
        let checked=0;
        for(let dto of drive(generateHypothesis)){
            if (!["type_one_error", "type_two_error", "power"].includes(dto.subskill??"")) continue;
            let target=dto.latex.match(/describes the (Type I error|Type II error|power)/)![1];
            let expected=target==="Type I error"?"rejecting H0 when it is true":target==="Type II error"?"failing to reject H0 when it is false":"rejecting H0 when it is false";
            expect(dto.correct).toBe(expected);
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
});

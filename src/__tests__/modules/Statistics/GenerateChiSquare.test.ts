/**
 * @file Tests for generateChiSquare.
 * @description Determinism, the option contract, every branch, and a
 * recomputation of each statistic, expected count, degrees of freedom and
 * p-value from the printed counts.
 */
import{describe,it,expect}from"vitest";
import{generateChiSquare}from"../../../modules/Statistics/GenerateChiSquare";
import{fmt, roundTo}from"../../../modules/shared/Numeric";
import{chiSquareCdf}from"../../../main/statistics/Distributions";
import{expectContract, expectDeterministic, expectBranches, drive}from"./StatTestSupport";

describe("generateChiSquare",()=>{
    it("is deterministic for a fixed seed",()=>{
        for(let seed=1; seed<=20; seed++) expectDeterministic(generateChiSquare, "hard", seed);
    });
    it("satisfies the DTO and option contract",()=>{
        for(let dto of drive(generateChiSquare)) expectContract(dto);
    });
    it("reaches every branch",()=>{
        expectBranches(generateChiSquare, ["goodness_of_fit", "expected_count", "degrees_of_freedom", "p_value"]);
    });
    it("sums the standardized squared deviations for goodness of fit",()=>{
        let checked=0;
        let proportions=[0.1, 0.2, 0.3, 0.4];
        for(let dto of drive(generateChiSquare)){
            if (dto.subskill!=="goodness_of_fit") continue;
            let printed=dto.latex.match(/n=(\d+).*observed counts are ([\d, ]+)\./);
            let n=Number(printed![1]);
            let observed=printed![2].split(",").map(Number);
            let statistic=0;
            for(let i=0; i<proportions.length; i++){
                let expected=n*proportions[i];
                statistic+=(observed[i]-expected)*(observed[i]-expected)/expected;
            }
            expect(dto.correct).toBe(fmt(roundTo(statistic, 3), 3));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("computes an expected count as row times column over total",()=>{
        let checked=0;
        for(let dto of drive(generateChiSquare)){
            if (dto.subskill!=="expected_count") continue;
            let printed=dto.latex.match(/Group A: (\d+) low, (\d+) medium, (\d+) high\. Group B: (\d+) low, (\d+) medium, (\d+) high/);
            let a=Number(printed![1])+Number(printed![2])+Number(printed![3]);
            let low=Number(printed![1])+Number(printed![4]);
            let total=a+Number(printed![4])+Number(printed![5])+Number(printed![6]);
            expect(dto.correct).toBe(fmt(roundTo(a*low/total, 2), 2));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("multiplies one less than the rows by one less than the columns",()=>{
        let checked=0;
        for(let dto of drive(generateChiSquare)){
            if (dto.subskill!=="degrees_of_freedom") continue;
            let printed=dto.latex.match(/with \\\( (\d+) \\\) rows and \\\( (\d+) \\\) columns/);
            expect(dto.correct).toBe(String((Number(printed![1])-1)*(Number(printed![2])-1)));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("takes the p-value as the upper tail of the chi-square CDF",()=>{
        let checked=0;
        for(let dto of drive(generateChiSquare)){
            if (dto.subskill!=="p_value") continue;
            let printed=dto.latex.match(/statistic \\\( ([\d.]+) \\\) with \\\( (\d+) \\\)/);
            let statistic=Number(printed![1]);
            let df=Number(printed![2]);
            expect(dto.correct).toBe(fmt(roundTo(1-chiSquareCdf(df, statistic), 4), 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
});

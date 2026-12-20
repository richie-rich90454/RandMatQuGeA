/**
 * @file Tests for generateDescribe.
 * @description Determinism, the option contract, every branch, and a
 * recomputation of each answer from the values the prompt prints.
 */
import{describe,it,expect}from"vitest";
import{generateDescribe,medianOfSorted}from"../../../modules/Statistics/GenerateDescribe";
import{fmt, roundTo}from"../../../modules/shared/Numeric";
import{expectContract, expectDeterministic, expectBranches, drive}from"./StatTestSupport";

/**
 * Parses a comma-separated integer list.
 * @param text - The list.
 * @returns The values.
 */
function parseList(text: string): number[]{
    return text.split(",").map(part=>Number(part.trim()));
}

/**
 * The mean of a list.
 * @param values - The values.
 * @returns The mean.
 */
function mean(values: number[]): number{
    return values.reduce((a, b)=>a+b, 0)/values.length;
}

/**
 * The median of a list.
 * @param values - The values.
 * @returns The median.
 */
function median(values: number[]): number{
    let sorted=values.slice().sort((a, b)=>a-b);
    return sorted[Math.floor(sorted.length/2)];
}

describe("generateDescribe",()=>{
    it("is deterministic for a fixed seed",()=>{
        for(let seed=1; seed<=20; seed++) expectDeterministic(generateDescribe, "hard", seed);
    });
    it("satisfies the DTO and option contract",()=>{
        for(let dto of drive(generateDescribe)) expectContract(dto);
    });
    it("reaches every branch",()=>{
        expectBranches(generateDescribe, ["z_score", "percentile", "iqr_fence", "empirical_rule", "shape"]);
    });
    it("computes the z-score from the printed mean, standard deviation and value",()=>{
        let checked=0;
        for(let dto of drive(generateDescribe)){
            if (dto.subskill!=="z_score") continue;
            let printed=dto.latex.match(/mean \\\( (-?\d+) \\\) and standard deviation \\\( (\d+) \\\).*value \\\( (-?\d+) \\\)/);
            expect(printed).not.toBeNull();
            let meanValue=Number(printed![1]);
            let sd=Number(printed![2]);
            let value=Number(printed![3]);
            expect(dto.correct).toBe(fmt(roundTo((value-meanValue)/sd, 2), 2));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("computes the percentile rank by counting values at or below the printed one",()=>{
        let checked=0;
        for(let dto of drive(generateDescribe)){
            if (dto.subskill!=="percentile") continue;
            let printed=dto.latex.match(/data set ([-\d, ]+), what percentile is the value (-?\d+)/);
            expect(printed).not.toBeNull();
            let values=parseList(printed![1]);
            let value=Number(printed![2]);
            let below=values.filter(other=>other<=value).length;
            expect(Number(dto.correct)).toBe(Math.round((below/values.length)*100));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("computes the upper fence from the printed quartiles",()=>{
        let checked=0;
        for(let dto of drive(generateDescribe)){
            if (dto.subskill!=="iqr_fence") continue;
            let printed=dto.latex.match(/first quartile is \\\( (-?[\d.]+) \\\) and the third quartile is \\\( (-?[\d.]+) \\\)/);
            expect(printed).not.toBeNull();
            let q1=Number(printed![1]);
            let q3=Number(printed![2]);
            expect(dto.correct).toBe(fmt(roundTo(q3+1.5*(q3-q1), 1), 1));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("reads the empirical-rule percent from the printed interval",()=>{
        let checked=0;
        for(let dto of drive(generateDescribe)){
            if (dto.subskill!=="empirical_rule") continue;
            let printed=dto.latex.match(/mean \\\( (\d+) \\\) and standard deviation \\\( (\d+) \\\).*between \\\( (-?\d+) \\\) and \\\( (-?\d+) \\\)/);
            expect(printed).not.toBeNull();
            let meanValue=Number(printed![1]);
            let sd=Number(printed![2]);
            let upper=Number(printed![4]);
            let k=Math.round((upper-meanValue)/sd);
            let percents=[68, 95, 99.7];
            expect(dto.correct).toBe(fmt(percents[k-1], k===3?1:0));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("names the shape the printed data actually has",()=>{
        let checked=0;
        for(let dto of drive(generateDescribe)){
            if (dto.subskill!=="shape") continue;
            let printed=dto.latex.match(/distribution ([-\d, ]+)\./);
            expect(printed).not.toBeNull();
            let values=parseList(printed![1]);
            let m=mean(values);
            let med=median(values);
            let expected=m>med?"skewed right":m<med?"skewed left":"roughly symmetric";
            expect(dto.correct).toBe(expected);
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("averages the two middle values for an even-length list",()=>{
        expect(medianOfSorted([1,2,3,4])).toBe(2.5);
        expect(medianOfSorted([3,1,2])).toBe(2);
    });
});

/**
 * @file Tests for generateRegressionInference.
 * @description Determinism, the option contract, every branch, and a
 * recomputation of the interval margin, the slope test p-value and the standard
 * error of the slope from the printed values.
 */
import{describe,it,expect}from"vitest";
import{generateRegressionInference}from"../../../modules/Statistics/GenerateRegressionInference";
import{fmt, roundTo}from"../../../modules/shared/Numeric";
import{studentTQuantile, studentTCdf}from"../../../main/statistics/Distributions";
import{expectContract, expectDeterministic, expectBranches, drive}from"./StatTestSupport";

/** A point. */
interface Point{
    x: number;
    y: number;
}

/**
 * Every point in a prompt.
 * @param text - The prompt.
 * @returns The points.
 */
function pointsIn(text: string): Point[]{
    let points: Point[]=[];
    let pattern=/\((-?\d+), (-?\d+)\)/g;
    let match=pattern.exec(text);
    while(match){
        points.push({x:Number(match[1]), y:Number(match[2])});
        match=pattern.exec(text);
    }
    return points;
}

describe("generateRegressionInference",()=>{
    it("is deterministic for a fixed seed",()=>{
        for(let seed=1; seed<=20; seed++) expectDeterministic(generateRegressionInference, "hard", seed);
    });
    it("satisfies the DTO and option contract",()=>{
        for(let dto of drive(generateRegressionInference)) expectContract(dto);
    });
    it("reaches every branch",()=>{
        expectBranches(generateRegressionInference, ["slope_t_interval", "slope_t_test", "se_from_data"]);
    });
    it("multiplies the t critical value by the standard error",()=>{
        let checked=0;
        for(let dto of drive(generateRegressionInference)){
            if (dto.subskill!=="slope_t_interval") continue;
            let printed=dto.latex.match(/n=(\d+).*SE\(b_1\)=([\d.]+)/);
            let n=Number(printed![1]);
            let se=Number(printed![2]);
            expect(dto.correct).toBe(fmt(roundTo(studentTQuantile(n-2, 0.975)*se, 3), 3));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("doubles the upper tail of t for the slope test",()=>{
        let checked=0;
        for(let dto of drive(generateRegressionInference)){
            if (dto.subskill!=="slope_t_test") continue;
            let printed=dto.latex.match(/n=(\d+).*b_1=(-?[\d.]+).*SE\(b_1\)=([\d.]+)/);
            let n=Number(printed![1]);
            let b1=Number(printed![2]);
            let se=Number(printed![3]);
            let t=b1/se;
            expect(dto.correct).toBe(fmt(roundTo(2*(1-studentTCdf(n-2, Math.abs(t))), 4), 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("derives the standard error of the slope from the printed points",()=>{
        let checked=0;
        for(let dto of drive(generateRegressionInference)){
            if (dto.subskill!=="se_from_data") continue;
            let points=pointsIn(dto.latex);
            expect(points.length).toBe(5);
            let xbar=points.reduce((sum, point)=>sum+point.x, 0)/points.length;
            let ybar=points.reduce((sum, point)=>sum+point.y, 0)/points.length;
            let sxy=0;
            let sxx=0;
            for(let point of points){
                sxy+=(point.x-xbar)*(point.y-ybar);
                sxx+=(point.x-xbar)*(point.x-xbar);
            }
            let slope=sxy/sxx;
            let intercept=ybar-slope*xbar;
            let sse=0;
            for(let point of points){
                let residual=point.y-(intercept+slope*point.x);
                sse+=residual*residual;
            }
            let residualSe=Math.sqrt(sse/(points.length-2));
            expect(dto.correct).toBe(fmt(roundTo(residualSe/Math.sqrt(sxx), 3), 3));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
});

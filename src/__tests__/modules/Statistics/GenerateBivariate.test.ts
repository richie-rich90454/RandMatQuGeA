/**
 * @file Tests for generateBivariate.
 * @description Determinism, the option contract, every branch, and a
 * recomputation of each answer from the printed points or summary statistics.
 */
import{describe,it,expect}from"vitest";
import{generateBivariate,correlationOf as bivariateCorrelation,slopeOf as bivariateSlope,drawPoints as bivariateDrawPoints}from"../../../modules/Statistics/GenerateBivariate";
import{fmt, roundTo}from"../../../modules/shared/Numeric";
import{expectContract, expectDeterministic, expectBranches, drive}from"./StatTestSupport";

/** A point. */
interface Point{
    x: number;
    y: number;
}

/**
 * Every coordinate pair in a string.
 * @param text - The text.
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

/**
 * The least-squares slope.
 * @param points - The points.
 * @returns The slope.
 */
function slopeOf(points: Point[]): number{
    let mx=points.reduce((sum, point)=>sum+point.x, 0)/points.length;
    let my=points.reduce((sum, point)=>sum+point.y, 0)/points.length;
    let sxy=0;
    let sxx=0;
    for(let point of points){
        sxy+=(point.x-mx)*(point.y-my);
        sxx+=(point.x-mx)*(point.x-mx);
    }
    return sxx===0?0:sxy/sxx;
}

/**
 * The Pearson correlation.
 * @param points - The points.
 * @returns The correlation.
 */
function correlationOf(points: Point[]): number{
    let mx=points.reduce((sum, point)=>sum+point.x, 0)/points.length;
    let my=points.reduce((sum, point)=>sum+point.y, 0)/points.length;
    let sxy=0;
    let sxx=0;
    let syy=0;
    for(let point of points){
        sxy+=(point.x-mx)*(point.y-my);
        sxx+=(point.x-mx)*(point.x-mx);
        syy+=(point.y-my)*(point.y-my);
    }
    return sxy/Math.sqrt(sxx*syy);
}

describe("generateBivariate",()=>{
    it("is deterministic for a fixed seed",()=>{
        for(let seed=1; seed<=20; seed++) expectDeterministic(generateBivariate, "hard", seed);
    });
    it("satisfies the DTO and option contract",()=>{
        for(let dto of drive(generateBivariate)) expectContract(dto);
    });
    it("reaches every branch",()=>{
        expectBranches(generateBivariate, ["correlation", "slope", "residual", "r_squared", "prediction", "influential"]);
    });
    it("recomputes the correlation from the printed points",()=>{
        let checked=0;
        for(let dto of drive(generateBivariate)){
            if (dto.subskill!=="correlation") continue;
            let points=pointsIn(dto.latex);
            expect(points.length).toBe(5);
            expect(dto.correct).toBe(fmt(roundTo(correlationOf(points), 3), 3));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("recomputes the slope from the printed summary statistics",()=>{
        let checked=0;
        for(let dto of drive(generateBivariate)){
            if (dto.subskill!=="slope") continue;
            let r=Number(dto.latex.match(/r=(-?[\d.]+)/)![1]);
            let sx=Number(dto.latex.match(/s_x=(-?[\d.]+)/)![1]);
            let sy=Number(dto.latex.match(/s_y=(-?[\d.]+)/)![1]);
            expect(dto.correct).toBe(fmt(roundTo(r*sy/sx, 3), 3));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("recomputes the residual from the printed line and point",()=>{
        let checked=0;
        for(let dto of drive(generateBivariate)){
            if (dto.subskill!=="residual") continue;
            let line=dto.latex.match(/\\hat\{y\}=(-?\d+)([+-])(\d+)x/);
            expect(line).not.toBeNull();
            let a=Number(line![1]);
            let b=(line![2]==="-"?-1:1)*Number(line![3]);
            let point=pointsIn(dto.latex)[0];
            expect(dto.correct).toBe(String(point.y-(a+b*point.x)));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("recomputes r squared from the printed correlation",()=>{
        let checked=0;
        for(let dto of drive(generateBivariate)){
            if (dto.subskill!=="r_squared") continue;
            let r=Number(dto.latex.match(/r=(-?[\d.]+)/)![1]);
            expect(dto.correct).toBe(fmt(roundTo(r*r*100, 1), 1));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("recomputes the prediction from the printed line",()=>{
        let checked=0;
        for(let dto of drive(generateBivariate)){
            if (dto.subskill!=="prediction") continue;
            let line=dto.latex.match(/\\hat\{y\}=(-?\d+)([+-])(\d+)x/);
            let a=Number(line![1]);
            let b=(line![2]==="-"?-1:1)*Number(line![3]);
            let x=Number(dto.latex.match(/x=(\d+)/)![1]);
            expect(dto.correct).toBe(String(a+b*x));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("names the point whose removal changes the slope the most",()=>{
        let checked=0;
        for(let dto of drive(generateBivariate)){
            if (dto.subskill!=="influential") continue;
            let points: Point[]=[];
            let labels: string[]=[];
            let pattern=/([A-D])\((-?\d+), (-?\d+)\)/g;
            let match=pattern.exec(dto.latex);
            while(match){
                labels.push(match[1]);
                points.push({x:Number(match[2]), y:Number(match[3])});
                match=pattern.exec(dto.latex);
            }
            expect(points.length).toBe(4);
            let whole=slopeOf(points);
            let bestIndex=0;
            let bestChange=-1;
            for(let i=0; i<points.length; i++){
                let change=Math.abs(whole-slopeOf(points.filter((_point, index)=>index!==i)));
                if (change>bestChange){
                    bestChange=change;
                    bestIndex=i;
                }
            }
            expect(dto.correct).toBe(labels[bestIndex]);
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("returns zero correlation and slope when a variable does not vary",()=>{
        expect(bivariateCorrelation([{x:1,y:2},{x:1,y:5}])).toBe(0);
        expect(bivariateCorrelation([{x:1,y:2},{x:2,y:2}])).toBe(0);
        expect(bivariateSlope([{x:2,y:1},{x:2,y:4}])).toBe(0);
    });
    it("keeps a single drawn point from collapsing to a constant y value",()=>{
        let points=bivariateDrawPoints(()=>0.5,1,1);
        expect(points).toHaveLength(1);
        expect(points[0].y).toBe(3);
    });
});

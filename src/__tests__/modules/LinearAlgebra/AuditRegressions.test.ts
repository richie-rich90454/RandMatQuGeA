/**
 * @vitest-environment jsdom
 * @file Named-seed regressions for the audited linear algebra defects.
 */
import{describe,it,expect}from"vitest";
import{seededRng}from"../../../main/core/Rng";
import{generateLinearIndependence}from"../../../modules/LinearAlgebra/GenerateLinearIndependence";
import{generateVector}from"../../../modules/LinearAlgebra/LinearAlgebraVector";
import{generateMatrix}from"../../../modules/LinearAlgebra/LinearAlgebraMatrix";
import{generateSystem3x3,generateRowEchelon3x3,generatePlane3D,generateVector3D,generateLine3D,generateLinearProgramming}from"../../../modules/LinearAlgebra/LinearAlgebraAdvanced";

describe("linear algebra P0 regressions",()=>{
    it("keys a span of three planar vectors as two dimensions (easy seed 20)",()=>{
        let dto=generateLinearIndependence("easy", seededRng(20));
        expect(dto.subskill).toBe("dimension");
        expect(dto.correct).toBe("2");
        expect(dto.latex).toContain("\\begin{bmatrix}");
    });
    it("asks for a combination of one vector whose span is a line (easy seed 7)",()=>{
        let dto=generateLinearIndependence("easy", seededRng(7));
        expect(dto.subskill).toBe("linear_combination");
        expect(dto.latex).toContain("linear combination of \\( u \\).");
        expect(dto.latex).not.toContain("\\( w \\)");
        let u=dto.latex.match(/u = \\begin{bmatrix} (-?\d+) \\\\ (-?\d+) \\end{bmatrix}/);
        expect(u).not.toBeNull();
        let ux=Number(u![1]);
        let uy=Number(u![2]);
        let multiples=(dto.choices??[]).filter(option=>{
            let vector=option.match(/^\((-?\d+), (-?\d+)\)$/);
            if (!vector) return false;
            let vx=Number(vector[1]);
            let vy=Number(vector[2]);
            return ux*vy-uy*vx===0;
        });
        expect(multiples).toEqual([dto.correct]);
    });
    it("never offers a coterminal angle as a De Moivre distractor (easy seed 2)",()=>{
        let dto=generateVector("easy", seededRng(2));
        expect(dto.latex).toContain("De Moivre");
        let answer=dto.correct.match(/^([\d.]+) \\operatorname\{cis\} (\d+)/);
        expect(answer).not.toBeNull();
        let radius=Number(answer![1]);
        let angle=Number(answer![2]);
        let sameRadius=(dto.choices??[]).filter(option=>option!==dto.correct&&Number(option.match(/^([\d.]+) \\operatorname\{cis\}/)![1])===radius);
        expect(sameRadius.length).toBeGreaterThan(0);
        for (let option of sameRadius){
            let other=Number(option.match(/cis\}? (\d+)/)![1]);
            expect(((other-angle)%360+360)%360).not.toBe(0);
        }
    });
});
describe("linear algebra P1 regressions",()=>{
    it("prints a system whose stated solution solves it exactly (easy seed 6)",()=>{
        let dto=generateMatrix("easy", seededRng(6));
        let equations=dto.latex.match(/\\\((-?[\d.]+)x\+(-?[\d.]+)y=(-?[\d.]+)\\\)<br>\s*\\\((-?[\d.]+)x\+(-?[\d.]+)y=(-?[\d.]+)\\\)/);
        let solution=dto.correct.match(/x=(-?[\d.]+), y=(-?[\d.]+)/);
        expect(equations).not.toBeNull();
        expect(solution).not.toBeNull();
        let x=Number(solution![1]);
        let y=Number(solution![2]);
        expect(Number(equations![1])*x+Number(equations![2])*y).toBeCloseTo(Number(equations![3]), 9);
        expect(Number(equations![4])*x+Number(equations![5])*y).toBeCloseTo(Number(equations![6]), 9);
    });
    it("computes a 3D magnitude from the components it printed (easy seed 17)",()=>{
        let dto=generateVector3D("easy", seededRng(17));
        let printed=dto.latex.match(/magnitude of .*?\\langle (-?[\d.]+), (-?[\d.]+), (-?[\d.]+) \\rangle/);
        expect(printed).not.toBeNull();
        let x=Number(printed![1]);
        let y=Number(printed![2]);
        let z=Number(printed![3]);
        expect(dto.correct).toBe(Math.sqrt(x*x+y*y+z*z).toFixed(2));
    });
    it("computes a point on a line from the printed coefficients (easy seed 1)",()=>{
        let dto=generateLine3D("easy", seededRng(1));
        let printed=dto.latex.match(/x = (-?[\d.]+) \+ (-?[\d.]+)t, \\quad y = (-?[\d.]+) \+ (-?[\d.]+)t, \\quad z = (-?[\d.]+) \+ (-?[\d.]+)t/);
        let time=dto.latex.match(/t = (\d+)/);
        expect(printed).not.toBeNull();
        expect(time).not.toBeNull();
        let t=Number(time![1]);
        let px=(Number(printed![1])+Number(printed![2])*t).toFixed(2);
        let py=(Number(printed![3])+Number(printed![4])*t).toFixed(2);
        let pz=(Number(printed![5])+Number(printed![6])*t).toFixed(2);
        expect(dto.correct).toBe(`(${px}, ${py}, ${pz})`);
    });
    it("prints a linear programming value that the printed point produces (easy seed 1)",()=>{
        let dto=generateLinearProgramming("easy", seededRng(1));
        let objective=dto.latex.match(/z = (\d+)x \+ (\d+)y/);
        let answer=dto.correct.match(/z = (-?[\d.]+) at \((-?[\d.]+), (-?[\d.]+)\)/);
        expect(objective).not.toBeNull();
        expect(answer).not.toBeNull();
        let p=Number(objective![1]);
        let q=Number(objective![2]);
        let x=Number(answer![2]);
        let y=Number(answer![3]);
        expect(Number(answer![1])).toBe(Number((p*x+q*y).toFixed(2)));
    });
});
describe("linear algebra audit regressions for advanced generators",()=>{
    it("prints a 3x3 system whose key solves every equation exactly (medium seed 17)",()=>{
        let dto=generateSystem3x3("medium", seededRng(17));
        let rows=[...dto.latex.matchAll(/([+-]?\d+(?:\.\d+)?)x ([+-]) (\d+(?:\.\d+)?)y ([+-]) (\d+(?:\.\d+)?)z = (-?\d+(?:\.\d+)?)/g)];
        expect(rows).toHaveLength(3);
        let solution=dto.correct.match(/x=(-?\d+), y=(-?\d+), z=(-?\d+)/);
        expect(solution).not.toBeNull();
        let x=Number(solution![1]);
        let y=Number(solution![2]);
        let z=Number(solution![3]);
        for(let row of rows){
            let a=Number(row[1]);
            let b=Number(row[3])*(row[2]==="+"?1:-1);
            let c=Number(row[5])*(row[4]==="+"?1:-1);
            let rhs=Number(row[6]);
            expect(a*x+b*y+c*z).toBeCloseTo(rhs, 9);
        }
    });
    it("prints a row echelon matrix whose nonzero rows have strictly increasing pivots (medium seed 17)",()=>{
        let dto=generateRowEchelon3x3("medium", seededRng(17));
        let body=dto.correct.match(/\\begin\{bmatrix\}([\s\S]*?)\\end\{bmatrix\}/);
        expect(body).not.toBeNull();
        let rows=body![1].split(/\\\\/).map(row=>row.trim().split("&").map(cell=>Number(cell.trim())));
        expect(rows).toHaveLength(3);
        let previousPivot=-1;
        for(let row of rows){
            let pivot=row.findIndex(value=>Math.abs(value)>0.0001);
            if(pivot<0) continue;
            expect(pivot).toBeGreaterThan(previousPivot);
            previousPivot=pivot;
        }
    });
    it("prints a plane equation whose point satisfies the stated normal (medium seeds)",()=>{
        let checked=0;
        for(let seed=1; seed<=40&&checked<3; seed++){
            let dto=generatePlane3D("medium", seededRng(seed));
            let printed=dto.latex.match(/passes through \\\( \((-?[\d.]+), (-?[\d.]+), (-?[\d.]+)\) \\\) and has normal vector \\\( \\langle (-?[\d.]+), (-?[\d.]+), (-?[\d.]+) \\rangle \\\)/);
            if(!printed) continue;
            let px=Number(printed[1]);
            let py=Number(printed[2]);
            let pz=Number(printed[3]);
            let nx=Number(printed[4]);
            let ny=Number(printed[5]);
            let nz=Number(printed[6]);
            let key=dto.correct.match(/^(.+) = (-?[\d.]+)$/);
            expect(key).not.toBeNull();
            expect(Number(key![2])).toBe(Number((nx*px+ny*py+nz*pz).toFixed(4)));
            checked++;
        }
        expect(checked).toBe(3);
    });
    it("keys an optimal linear program point that is feasible with the printed objective (medium seeds)",()=>{
        for(let seed=1; seed<=20; seed++){
            let dto=generateLinearProgramming("medium", seededRng(seed));
            let objective=dto.latex.match(/z = (\d+)x \+ (\d+)y/);
            let constraints=[...dto.latex.matchAll(/(\d+)x \+ (\d+)y \\le (\d+)/g)];
            let answer=dto.correct.match(/z = (-?[\d.]+) at \((-?[\d.]+), (-?[\d.]+)\)/);
            expect(objective).not.toBeNull();
            expect(constraints).toHaveLength(2);
            expect(answer).not.toBeNull();
            let x=Number(answer![2]);
            let y=Number(answer![3]);
            expect(x).toBeGreaterThanOrEqual(0);
            expect(y).toBeGreaterThanOrEqual(0);
            for(let row of constraints){
                expect(Number(row[1])*x+Number(row[2])*y).toBeLessThanOrEqual(Number(row[3])+1e-9);
            }
            expect(Number(answer![1])).toBe(Number((Number(objective![1])*x+Number(objective![2])*y).toFixed(2)));
        }
    });
});

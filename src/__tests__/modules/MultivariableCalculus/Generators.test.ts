import{describe,it,expect}from"vitest";
import{seededRng}from"../../../main/core/Rng";
import{generateMvcPartial}from"../../../modules/MultivariableCalculus/GeneratePartialDerivatives";
import{generateMvcGradient}from"../../../modules/MultivariableCalculus/GenerateGradient";
import{generateMvcLagrange}from"../../../modules/MultivariableCalculus/GenerateLagrange";
import{generateMvcDoubleIntegral}from"../../../modules/MultivariableCalculus/GenerateDoubleIntegral";
import{generateMvcPolarIntegral}from"../../../modules/MultivariableCalculus/GeneratePolarIntegral";
import{generateMvcTripleIntegral}from"../../../modules/MultivariableCalculus/GenerateTripleIntegral";
import{generateMvcJacobian}from"../../../modules/MultivariableCalculus/GenerateJacobian";
import{generateMvcLineIntegral}from"../../../modules/MultivariableCalculus/GenerateLineIntegral";
import{generateMvcGreen}from"../../../modules/MultivariableCalculus/GenerateGreen";
import{generateMvcSurfaceIntegral}from"../../../modules/MultivariableCalculus/GenerateSurfaceIntegral";
import{generateMvcStokesDivergence}from"../../../modules/MultivariableCalculus/GenerateStokesDivergence";
import{
    expectBranches,
    expectDeterministic,
    expectWellFormed,
    lin,
    reduce,
    piText,
    parseCombination,
    det3,
    fifthNumerator
}from"./MvcTestSupport";

/** How many seeds the recomputation sweeps. */
const SWEEP=80;

describe("mvc_partial",()=>{
    it("is deterministic",()=>expectDeterministic(generateMvcPartial));
    it("is well formed",()=>expectWellFormed(generateMvcPartial));
    it("reaches every branch",()=>expectBranches(generateMvcPartial, ["partial_x", "partial_y", "second_order", "mixed_partial"]));
    it("recomputes every answer from the printed surface",()=>{
        for(let seed=1; seed<=SWEEP; seed++){
            let dto=generateMvcPartial("medium", seededRng(seed));
            let m=dto.latex.match(/f\(x, y\) = (-?\d+)x\^\{2\} \+ (-?\d+)xy \+ (-?\d+)y\^\{2\}/);
            expect(m).not.toBeNull();
            let a=Number(m![1]);
            let b=Number(m![2]);
            let c=Number(m![3]);
            if(dto.subskill==="partial_x") expect(dto.correct).toBe(lin(2*a, b, 0));
            else if(dto.subskill==="partial_y") expect(dto.correct).toBe(lin(b, 2*c, 0));
            else if(dto.subskill==="mixed_partial") expect(dto.correct).toBe(String(b));
            else if(dto.latex.includes("\\partial x^{2}")) expect(dto.correct).toBe(String(2*a));
            else expect(dto.correct).toBe(String(2*c));
        }
    });
});

describe("mvc_gradient",()=>{
    it("is deterministic",()=>expectDeterministic(generateMvcGradient));
    it("is well formed",()=>expectWellFormed(generateMvcGradient));
    it("reaches every branch",()=>expectBranches(generateMvcGradient, ["gradient", "directional_derivative", "steepest_ascent"]));
    it("recomputes every answer from the printed surface and point",()=>{
        for(let seed=1; seed<=SWEEP; seed++){
            let dto=generateMvcGradient("medium", seededRng(seed));
            let m=dto.latex.match(/f\(x, y\) = (-?\d+)x\^\{2\} \+ (-?\d+)xy \+ (-?\d+)y\^\{2\}/);
            expect(m).not.toBeNull();
            let a=Number(m![1]);
            let b=Number(m![2]);
            let c=Number(m![3]);
            if(dto.subskill==="gradient"){
                expect(dto.correct).toBe(`(${lin(2*a, b, 0)}, ${lin(b, 2*c, 0)})`);
                continue;
            }
            let point=dto.latex.match(/\((-?\d+), 0\)/);
            expect(point).not.toBeNull();
            let px=Number(point![1]);
            let gx=2*a*px;
            let gy=b*px;
            if(dto.subskill==="steepest_ascent"){
                expect(dto.correct).toBe(`(${gx}, ${gy})`);
            }
            else{
                let direction=dto.latex.match(/\\mathbf\{u\} = \\left\( (.*?), (.*?) \\right\)/);
                expect(direction).not.toBeNull();
                let ux=fifthNumerator(direction![1]);
                let uy=fifthNumerator(direction![2]);
                expect(dto.correct).toBe(reduce(gx*ux+gy*uy, 5));
            }
        }
    });
});

describe("mvc_lagrange",()=>{
    it("is deterministic",()=>expectDeterministic(generateMvcLagrange));
    it("is well formed",()=>expectWellFormed(generateMvcLagrange));
    it("reaches every branch",()=>expectBranches(generateMvcLagrange, ["lagrange_point", "lagrange_value", "lagrange_multiplier"]));
    it("recomputes every answer from the printed constraint",()=>{
        for(let seed=1; seed<=SWEEP; seed++){
            let dto=generateMvcLagrange("medium", seededRng(seed));
            let m=dto.latex.match(/x \+ 2y = (\d+)/);
            expect(m).not.toBeNull();
            let t=Number(m![1])/4;
            if(dto.subskill==="lagrange_point") expect(dto.correct).toBe(`(${2*t}, ${t})`);
            else if(dto.subskill==="lagrange_value") expect(dto.correct).toBe(String(2*t*t));
            else expect(dto.correct).toBe(String(t));
        }
    });
});

describe("mvc_double_integral",()=>{
    it("is deterministic",()=>expectDeterministic(generateMvcDoubleIntegral));
    it("is well formed",()=>expectWellFormed(generateMvcDoubleIntegral));
    it("reaches every branch",()=>expectBranches(generateMvcDoubleIntegral, ["rectangle_monomial", "rectangle_sum", "triangle_region"]));
    it("recomputes every answer from the printed integrand and region",()=>{
        for(let seed=1; seed<=SWEEP; seed++){
            let dto=generateMvcDoubleIntegral("medium", seededRng(seed));
            if(dto.subskill==="triangle_region"){
                let m=dto.latex.match(/\\iint_T (\d+)y/);
                let a=dto.latex.match(/0 \\le x \\le (\d+)/);
                expect(m).not.toBeNull();
                expect(a).not.toBeNull();
                let k=Number(m![1]);
                let side=Number(a![1]);
                expect(dto.correct).toBe(reduce(k*side*side*side, 6));
                continue;
            }
            let region=dto.latex.match(/\[0,(\d+)\] \\times \[0,(\d+)\]/);
            expect(region).not.toBeNull();
            let a=Number(region![1]);
            let b=Number(region![2]);
            if(dto.subskill==="rectangle_monomial"){
                let k=Number(dto.latex.match(/\\iint_R (\d+)xy/)![1]);
                expect(dto.correct).toBe(String(k*a*a*b*b/4));
            }
            else{
                let m=dto.latex.match(/\\iint_R \((\d+)x \+ (\d+)y\)/);
                expect(m).not.toBeNull();
                let c=Number(m![1]);
                let d=Number(m![2]);
                expect(dto.correct).toBe(String(c*a*a*b/2+d*a*b*b/2));
            }
        }
    });
});

describe("mvc_polar_integral",()=>{
    it("is deterministic",()=>expectDeterministic(generateMvcPolarIntegral));
    it("is well formed",()=>expectWellFormed(generateMvcPolarIntegral));
    it("reaches every branch",()=>expectBranches(generateMvcPolarIntegral, ["disk", "annulus", "wedge_r2"]));
    it("recomputes every answer from the printed region",()=>{
        for(let seed=1; seed<=SWEEP; seed++){
            let dto=generateMvcPolarIntegral("medium", seededRng(seed));
            if(dto.subskill==="disk"){
                let r=Number(dto.latex.match(/r \\le (\d+)/)![1]);
                expect(dto.correct).toBe(piText(r*r));
            }
            else if(dto.subskill==="annulus"){
                let m=dto.latex.match(/(\d+) \\le r \\le (\d+)/);
                expect(m).not.toBeNull();
                let inner=Number(m![1]);
                let outer=Number(m![2]);
                expect(dto.correct).toBe(piText(outer*outer-inner*inner));
            }
            else{
                let r=Number(dto.latex.match(/0 \\le r \\le (\d+)/)![1]);
                expect(dto.correct).toBe(piText(r*r*r, 6));
            }
        }
    });
});

describe("mvc_triple_integral",()=>{
    it("is deterministic",()=>expectDeterministic(generateMvcTripleIntegral));
    it("is well formed",()=>expectWellFormed(generateMvcTripleIntegral));
    it("reaches every branch",()=>expectBranches(generateMvcTripleIntegral, ["box_volume", "box_xyz", "cylinder_volume"]));
    it("recomputes every answer from the printed solid",()=>{
        for(let seed=1; seed<=SWEEP; seed++){
            let dto=generateMvcTripleIntegral("medium", seededRng(seed));
            if(dto.subskill==="cylinder_volume"){
                let r=Number(dto.latex.match(/0 \\le r \\le (\d+)/)![1]);
                let h=Number(dto.latex.match(/0 \\le z \\le (\d+)/)![1]);
                expect(dto.correct).toBe(piText(r*r*h));
                continue;
            }
            let box=dto.latex.match(/\[0,(\d+)\] \\times \[0,(\d+)\] \\times \[0,(\d+)\]/);
            expect(box).not.toBeNull();
            let a=Number(box![1]);
            let b=Number(box![2]);
            let c=Number(box![3]);
            if(dto.subskill==="box_volume") expect(dto.correct).toBe(String(a*b*c));
            else expect(dto.correct).toBe(String(a*a*b*b*c*c/8));
        }
    });
});

describe("mvc_jacobian",()=>{
    it("is deterministic",()=>expectDeterministic(generateMvcJacobian));
    it("is well formed",()=>expectWellFormed(generateMvcJacobian));
    it("reaches every branch",()=>expectBranches(generateMvcJacobian, ["jacobian_2x2", "jacobian_3x3", "polar_jacobian"]));
    it("recomputes every answer from the printed map",()=>{
        for(let seed=1; seed<=SWEEP; seed++){
            let dto=generateMvcJacobian("medium", seededRng(seed));
            if(dto.subskill==="polar_jacobian"){
                expect(dto.correct).toBe("r");
                continue;
            }
            let x=parseCombination(dto.latex.match(/x = (.*?) \\\)/)![1]);
            let y=parseCombination(dto.latex.match(/y = (.*?) \\\)/)![1]);
            if(dto.subskill==="jacobian_2x2"){
                expect(dto.correct).toBe(String(x.u*y.v-x.v*y.u));
            }
            else{
                let z=parseCombination(dto.latex.match(/z = (.*?) \\\)/)![1]);
                let j=det3([
                    [x.u, x.v, x.w],
                    [y.u, y.v, y.w],
                    [z.u, z.v, z.w]
                ]);
                expect(dto.correct).toBe(String(j));
            }
        }
    });
});

describe("mvc_line_integral",()=>{
    it("is deterministic",()=>expectDeterministic(generateMvcLineIntegral));
    it("is well formed",()=>expectWellFormed(generateMvcLineIntegral));
    it("reaches every branch",()=>expectBranches(generateMvcLineIntegral, ["scalar_line", "work_line", "conservative_line"]));
    it("recomputes every answer from the printed curve or endpoints",()=>{
        for(let seed=1; seed<=SWEEP; seed++){
            let dto=generateMvcLineIntegral("medium", seededRng(seed));
            if(dto.subskill==="conservative_line"){
                let a=dto.latex.match(/A = \((-?\d+), (-?\d+)\)/);
                let b=dto.latex.match(/B = \((-?\d+), (-?\d+)\)/);
                expect(a).not.toBeNull();
                expect(b).not.toBeNull();
                let start=Number(a![1])**2+Number(a![2])**2;
                let end=Number(b![1])**2+Number(b![2])**2;
                expect(dto.correct).toBe(String(end-start));
                continue;
            }
            let curve=dto.latex.match(/\\mathbf\{r\}\(t\) = \((\d+)t, (\d+)t\)/);
            expect(curve).not.toBeNull();
            let p=Number(curve![1]);
            let q=Number(curve![2]);
            let s=Math.sqrt(p*p+q*q);
            if(dto.subskill==="scalar_line") expect(dto.correct).toBe(reduce(s*(p+q), 2));
            else expect(dto.correct).toBe(reduce(p*p+q*q, 2));
        }
    });
});

describe("mvc_green",()=>{
    it("is deterministic",()=>expectDeterministic(generateMvcGreen));
    it("is well formed",()=>expectWellFormed(generateMvcGreen));
    it("reaches every branch",()=>expectBranches(generateMvcGreen, ["circulation", "flux", "area"]));
    it("recomputes every answer from the printed field and rectangle",()=>{
        for(let seed=1; seed<=SWEEP; seed++){
            let dto=generateMvcGreen("medium", seededRng(seed));
            let region=dto.latex.match(/\[0,(\d+)\] \\times \[0,(\d+)\]/);
            expect(region).not.toBeNull();
            let a=Number(region![1]);
            let b=Number(region![2]);
            if(dto.subskill==="circulation"){
                let m=dto.latex.match(/\\oint_C (\d+)y \\, dx \+ (\d+)x \\, dy/);
                expect(m).not.toBeNull();
                expect(dto.correct).toBe(String((Number(m![2])-Number(m![1]))*a*b));
            }
            else if(dto.subskill==="flux"){
                let m=dto.latex.match(/\\oint_C (\d+)x \\, dy - (\d+)y \\, dx/);
                expect(m).not.toBeNull();
                expect(dto.correct).toBe(String((Number(m![1])+Number(m![2]))*a*b));
            }
            else{
                expect(dto.correct).toBe(String(a*b));
            }
        }
    });
});

describe("mvc_surface_integral",()=>{
    it("is deterministic",()=>expectDeterministic(generateMvcSurfaceIntegral));
    it("is well formed",()=>expectWellFormed(generateMvcSurfaceIntegral));
    it("reaches every branch",()=>expectBranches(generateMvcSurfaceIntegral, ["graph_area", "flux_face", "scalar_graph"]));
    it("recomputes every answer from the printed surface",()=>{
        for(let seed=1; seed<=SWEEP; seed++){
            let dto=generateMvcSurfaceIntegral("medium", seededRng(seed));
            let a=Number(dto.latex.match(/0 \\le x \\le (\d+)/)![1]);
            let b=Number(dto.latex.match(/0 \\le y \\le (\d+)/)![1]);
            if(dto.subskill==="flux_face"){
                let field=dto.latex.match(/\((\d+)x, (\d+)y, (\d+)z\)/);
                let c=Number(dto.latex.match(/top face \\\( z = (\d+) \\\)/)![1]);
                expect(field).not.toBeNull();
                expect(dto.correct).toBe(String(Number(field![3])*c*a*b));
                continue;
            }
            let plane=dto.latex.match(/z = \\frac\{(\d+)\}\{(\d+)\}x/);
            expect(plane).not.toBeNull();
            let v=Number(plane![1]);
            let u=Number(plane![2]);
            let w=Math.sqrt(u*u+v*v);
            if(dto.subskill==="graph_area") expect(dto.correct).toBe(reduce(w*a*b, u));
            else expect(dto.correct).toBe(reduce(w*a*a*b, 2*u));
        }
    });
});

describe("mvc_stokes_divergence",()=>{
    it("is deterministic",()=>expectDeterministic(generateMvcStokesDivergence));
    it("is well formed",()=>expectWellFormed(generateMvcStokesDivergence));
    it("reaches every branch",()=>expectBranches(generateMvcStokesDivergence, ["stokes_circulation", "divergence_flux"]));
    it("recomputes every answer from the printed surface",()=>{
        for(let seed=1; seed<=SWEEP; seed++){
            let dto=generateMvcStokesDivergence("medium", seededRng(seed));
            if(dto.subskill==="stokes_circulation"){
                let r=Number(dto.latex.match(/radius \\\( (\d+) \\\)/)![1]);
                expect(dto.correct).toBe(piText(2*r*r));
                continue;
            }
            let field=dto.latex.match(/\((\d+)x, (\d+)y, (\d+)z\)/);
            let a=Number(dto.latex.match(/0 \\le x \\le (\d+)/)![1]);
            let b=Number(dto.latex.match(/0 \\le y \\le (\d+)/)![1]);
            let c=Number(dto.latex.match(/0 \\le z \\le (\d+)/)![1]);
            expect(field).not.toBeNull();
            expect(dto.correct).toBe(String((Number(field![1])+Number(field![2])+Number(field![3]))*a*b*c));
        }
    });
});

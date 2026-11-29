/**
 * @vitest-environment jsdom
 * @file Named-seed regressions for the audited geometry defects.
 */
import{describe,it,expect}from"vitest";
import{seededRng}from"../../../main/core/Rng";
import{generateTriangleCongruence}from"../../../modules/Geometry/GenerateTriangleCongruence";
import{generateMidsegments}from"../../../modules/Geometry/GenerateMidsegments";
import{generateCompositeFigures}from"../../../modules/Geometry/GenerateCompositeFigures";
import{generateSurfaceArea}from"../../../modules/Geometry/GenerateSurfaceArea";
import{generateRegularPolygons}from"../../../modules/Geometry/GenerateRegularPolygons";
import{generateAreaCircle}from"../../../modules/Geometry/GeometryArea";
import{generateVolumeSphere}from"../../../modules/Geometry/GeometryVolume";
import{generateLinePlane3D}from"../../../modules/Geometry/GeometryAnalytic";

describe("geometry P0 regressions",()=>{
    it("prints the same three sides in both SSS triangles (easy seed 65)",()=>{
        let dto=generateTriangleCongruence("easy", seededRng(65));
        expect(dto.subskill).toBe("sss");
        let sides=Array.from(dto.latex.matchAll(/= (\d+)/g)).map(match=>Number(match[1]));
        expect(sides).toHaveLength(6);
        expect(sides.slice(3)).toEqual(sides.slice(0, 3));
        expect(dto.correct).toBe("SSS");
    });
    it("keys the midsegment as half of BC, the side it is parallel to (easy seed 8)",()=>{
        let dto=generateMidsegments("easy", seededRng(8));
        expect(dto.subskill).toBe("midsegment_length");
        let sides=dto.latex.match(/AB = (\d+).*BC = (\d+).*CA = (\d+)/);
        expect(sides).not.toBeNull();
        expect(dto.correct).toBe(String(Number(sides![2])/2));
        expect(dto.choices).toContain(dto.correct);
    });
    it("computes the circle area from the printed pi = 3.14 (medium seed 1)",()=>{
        let dto=generateAreaCircle("medium", seededRng(1));
        expect(dto.latex).toContain("\\pi \\approx 3.14");
        let radius=Number(dto.latex.match(/radius \\\( (\d+) \\\)/)![1]);
        expect(radius).toBe(8);
        expect(dto.correct).toBe((3.14*radius*radius).toFixed(2));
    });
    it("computes the sphere volume from the printed pi = 3.14 (medium seed 1)",()=>{
        let dto=generateVolumeSphere("medium", seededRng(1));
        expect(dto.latex).toContain("\\pi \\approx 3.14");
        let radius=Number(dto.latex.match(/radius \\\( (\d+) \\\)/)![1]);
        expect(radius).toBe(5);
        expect(dto.correct).toBe(((4/3)*3.14*radius*radius*radius).toFixed(2));
    });
    it("puts the printed point exactly on the printed plane (medium seed 11)",()=>{
        let dto=generateLinePlane3D("medium", seededRng(11));
        expect(dto.latex).toContain("yes/no");
        let point=dto.latex.match(/point \\\( \((-?\d+), (-?\d+), (-?\d+)\) \\\)/);
        let plane=dto.latex.match(/plane \\\( (-?\d+)x \+ (-?\d+)y \+ (-?\d+)z ([+-]) (\d+) = 0 \\\)/);
        expect(point).not.toBeNull();
        expect(plane).not.toBeNull();
        let x=Number(point![1]);
        let y=Number(point![2]);
        let z=Number(point![3]);
        let a=Number(plane![1]);
        let b=Number(plane![2]);
        let c=Number(plane![3]);
        let d=Number(plane![5])*(plane![4]==="+"?1:-1);
        expect(a*x+b*y+c*z+d).toBe(0);
        expect(dto.correct).toBe("yes");
    });
});
describe("geometry P1 regressions",()=>{
    it("gives the roof the same base as the rectangle it sits on (easy seed 12)",()=>{
        let dto=generateCompositeFigures("easy", seededRng(12));
        expect(dto.subskill).toBe("rectangle_plus_triangle");
        let printed=dto.latex.match(/rectangle \\\( (\d+) \\\) wide and \\\( (\d+) \\\) tall.*roof has base \\\( (\d+) \\\)/);
        let height=dto.latex.match(/perpendicular height \\\( (\d+) \\\)/);
        expect(printed).not.toBeNull();
        expect(height).not.toBeNull();
        let width=Number(printed![1]);
        let wall=Number(printed![2]);
        let base=Number(printed![3]);
        expect(base).toBe(width);
        expect(dto.correct).toBe(String(width*wall+base*Number(height![1])/2));
    });
    it("draws a pyramid slant height longer than half the base (medium seed 36)",()=>{
        let dto=generateSurfaceArea("medium", seededRng(36));
        expect(dto.subskill).toBe("pyramid");
        let printed=dto.latex.match(/base of side \\\( (\d+) \\\).*of \\\( (\d+) \\\)/);
        expect(printed).not.toBeNull();
        let side=Number(printed![1]);
        let slant=Number(printed![2]);
        expect(slant*2).toBeGreaterThan(side);
        expect(dto.correct).toBe(String(side*side+2*side*slant));
    });
    it("does not include an extra side length in the area formula (easy seed 1)",()=>{
        let dto=generateRegularPolygons("easy", seededRng(1));
        expect(dto.subskill).toBe("area");
        expect(dto.latex).not.toContain("\\frac{1}{2} s \\times");
        expect(dto.latex).toContain("A = \\frac{1}{2} \\times");
    });
});

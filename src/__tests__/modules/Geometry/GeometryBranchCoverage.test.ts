/**
 * @vitest-environment jsdom
 * @file Branch coverage for the geometry generators: every subskill, every
 * difficulty, and the rejection fallbacks that only appear when the injected
 * random source keeps drawing a degenerate value.
 */
import{describe,it,expect}from"vitest";
import type{RngFn}from"../../../types/global";
import{generateCircleGeometry}from"../../../modules/Geometry/GenerateCircleGeometry";
import{generateSimilarSimilarity}from"../../../modules/Geometry/GenerateSimilarity";
import{generateGeometricTransformations}from"../../../modules/Geometry/GenerateTransformations";
import{generateAreaCircle}from"../../../modules/Geometry/GeometryArea";
import{generatePythagorean}from"../../../modules/Geometry/GeometryTriangles";
import{generateVolumeSphere}from"../../../modules/Geometry/GeometryVolume";
import{generateParabola,generateEllipse,generateHyperbola,generatePolarConic,generate3DDistanceMidpoint,generateSphereEquation,generateLinePlane3D}from"../../../modules/Geometry/GeometryAnalytic";
import{generateMidsegments}from"../../../modules/Geometry/GenerateMidsegments";
import{generateTriangleCongruence}from"../../../modules/Geometry/GenerateTriangleCongruence";
import{generateTriangleInequality}from"../../../modules/Geometry/GenerateTriangleInequality";
import{cleanupVisualization,getMaxForDifficulty}from"../../../modules/Geometry/GeometryUtils";

/** Draws the given values in order, then a fixed in-range value forever. */
function scripted(values: number[], fallback=0.37): RngFn{
    let index=0;
    return ()=>index<values.length?values[index++]:fallback;
}
/** A value that makes Math.floor(rng()*count) equal index. */
function choose(index: number, count: number): number{
    return (index+0.5)/count;
}
/** Repeats the given draws forever, for the bounded-rejection fallbacks. */
function cycle(values: number[]): RngFn{
    let index=0;
    return ()=>values[index++%values.length];
}
/** Draws the prefix once, then repeats the values forever. */
function thenCycle(prefix: number[], values: number[]): RngFn{
    let index=0;
    return ()=>{
        if(index<prefix.length) return prefix[index++];
        let value=values[(index-prefix.length)%values.length] as number;
        index++;
        return value;
    };
}
function expectDto(dto: {latex: string, correct: string, choices?: string[]}): void{
    expect(typeof dto.latex).toBe("string");
    expect(dto.latex.length).toBeGreaterThan(0);
    expect(typeof dto.correct).toBe("string");
    expect(dto.correct.length).toBeGreaterThan(0);
    expect(dto.choices).toContain(dto.correct);
}
describe("circle geometry subskills",()=>{
    let types=["inscribed_central","arc_sector","tangent_right_angle","chord_length","chords_inside","secants_external"];
    for(let index=0;index<types.length;index++){
        it(`draws the ${types[index]} branch`,()=>{
            let dto=generateCircleGeometry("medium", scripted([choose(index,types.length),0.2,0.2,0.2]));
            expect(dto.subskill).toBe(types[index]);
            expectDto(dto);
        });
    }
    it("draws the central-angle-to-inscribed-angle direction",()=>{
        let dto=generateCircleGeometry("medium", scripted([choose(0,6),0.2]));
        expect(dto.subskill).toBe("inscribed_central");
        expect(dto.latex).toContain("angle \\( ABC \\)");
    });
    it("draws the inscribed-angle-to-central-angle direction",()=>{
        let dto=generateCircleGeometry("medium", scripted([choose(0,6),0.8]));
        expect(dto.subskill).toBe("inscribed_central");
        expect(dto.latex).toContain("angle \\( AOC \\)");
    });
    it("asks for a sector area",()=>{
        let dto=generateCircleGeometry("medium", scripted([choose(1,6),0.3,0.2,0.2]));
        expect(dto.latex).toContain("area of a sector");
    });
    it("asks for an arc length",()=>{
        let dto=generateCircleGeometry("medium", scripted([choose(1,6),0.3,0.2,0.8]));
        expect(dto.latex).toContain("length of the arc");
    });
    it("includes the extra thirty-degree chord at hard",()=>{
        let dto=generateCircleGeometry("hard", scripted([choose(3,6),0.3,0.75]));
        expect(dto.subskill).toBe("chord_length");
        expect(dto.latex).toContain("150^{\\circ}");
    });
    it("uses the small radius cap at easy",()=>{
        let dto=generateCircleGeometry("easy", scripted([choose(3,6),0.99,0.1]));
        expect(dto.subskill).toBe("chord_length");
        expectDto(dto);
    });
});
describe("similarity subskills",()=>{
    let types=["proportional_sides","scale_factor","area_ratio","perimeter_ratio","scale_from_area","converse_proportionality"];
    for(let index=0;index<types.length;index++){
        it(`draws the ${types[index]} branch`,()=>{
            let dto=generateSimilarSimilarity("medium", scripted([choose(index,types.length),0.3,0.3,0.3]));
            expect(dto.subskill).toBe(types[index]);
            expectDto(dto);
        });
    }
    it("draws the same branches at easy and hard",()=>{
        for(let difficulty of ["easy","hard"]){
            for(let index=0;index<types.length;index++){
                let dto=generateSimilarSimilarity(difficulty, scripted([choose(index,types.length),0.2,0.2,0.2,0.2]));
                expect(dto.subskill).toBe(types[index]);
            }
        }
    });
    it("falls back to a legal triangle when the draws never form one",()=>{
        let dto=generateSimilarSimilarity("medium", cycle([0,0,0.9]));
        expect(dto.subskill).toBe("proportional_sides");
        expectDto(dto);
    });
});
describe("transformation subskills",()=>{
    let types=["translate_point","rotate_point","reflect_point","dilate_point","compose_transformations"];
    for(let index=0;index<types.length;index++){
        it(`draws the ${types[index]} branch`,()=>{
            let dto=generateGeometricTransformations("medium", scripted([choose(index,types.length),0.2,0.6,0.3,0.3,0.3,0.3,0.3],0.4));
            expect(dto.subskill).toBe(types[index]);
            expectDto(dto);
            expect(dto.choices).toHaveLength(4);
        });
    }
    it("draws every reflection axis",()=>{
        for(let axis=0;axis<4;axis++){
            let dto=generateGeometricTransformations("medium", scripted([choose(2,5),0.4,0.4,0.4,0.4,0.4,0.4,choose(axis,4)],0.4));
            expect(dto.subskill).toBe("reflect_point");
            expect(dto.latex).toContain("reflected");
        }
    });
    it("draws a composition whose first step is each kind",()=>{
        for(let kind=0;kind<4;kind++){
            let dto=generateGeometricTransformations("hard", scripted([choose(4,5),0.4,0.6,0.2,0.2,0.4,0.4,0.2,choose(kind,4),0.4],0.4));
            expect(dto.subskill).toBe("compose_transformations");
            expect(dto.choices).toHaveLength(4);
        }
    });
    it("replaces a zero translation vector",()=>{
        let dto=generateGeometricTransformations("easy", scripted([choose(0,5),0.5,0.5],0.1));
        expect(dto.subskill).toBe("translate_point");
        expectDto(dto);
    });
    it("covers the zero translation at every difficulty",()=>{
        for(let difficulty of ["easy","medium","hard"]){
            let dto=generateGeometricTransformations(difficulty, scripted([choose(0,5),0.5,0.5],0.1));
            expect(dto.subskill).toBe("translate_point");
        }
    });
    it("draws a three-quarter turn",()=>{
        let dto=generateGeometricTransformations("medium", scripted([choose(1,5),0.4,0.4,0.4,0.4,0.99],0.4));
        expect(dto.subskill).toBe("rotate_point");
        expect(dto.latex).toContain("270^{\\circ}");
    });
    it("rejects the origin and a point that maps onto the printed center",()=>{
        let dto=generateGeometricTransformations("medium", scripted([
            choose(2,5),0.4,0.4,0.7,0.5,0.4,0.4,choose(1,4),
            0.5,0.5,
            (5.5)/13,0.5,
            0.4,0.4
        ],0.4));
        expect(dto.subskill).toBe("reflect_point");
        expect(dto.latex).toContain("y \\)-axis");
        expectDto(dto);
    });
});
describe("analytic geometry branches",()=>{
    it("draws an upward and a rightward parabola",()=>{
        for(let pick of [0.2,0.8]){
            let dto=generateParabola("medium", scripted([0.3,pick]));
            expect(dto.visualization?.shape).toBe("parabola");
            expectDto(dto);
        }
    });
    it("draws both ellipse orientations at the origin",()=>{
        for(let pick of [0.2,0.8]){
            let dto=generateEllipse("medium", scripted([0.3,0.3,0.2,pick]));
            expect(dto.visualization?.shape).toBe("ellipse");
            expect(dto.latex).toContain("eccentricity");
        }
    });
    it("draws both translated ellipse orientations",()=>{
        for(let pick of [0.2,0.8]){
            let dto=generateEllipse("medium", scripted([0.3,0.3,0.8,0.2,0.2,pick]));
            expect(dto.visualization?.shape).toBe("ellipse");
            expect(dto.latex).toContain("eccentricity");
        }
    });
    it("draws a translated ellipse with a positive center",()=>{
        for(let pick of [0.2,0.8]){
            let dto=generateEllipse("hard", scripted([0.8,0.8,0.8,0.8,0.8,pick]));
            expect(dto.visualization?.shape).toBe("ellipse");
            expect(dto.latex).toContain("eccentricity");
        }
    });
    it("draws both hyperbola orientations at the origin",()=>{
        for(let pick of [0.2,0.8]){
            let dto=generateHyperbola("medium", scripted([0.3,0.3,0.2,pick]));
            expect(dto.visualization?.shape).toBe("hyperbola");
            expectDto(dto);
        }
    });
    it("draws both translated hyperbola orientations",()=>{
        for(let pick of [0.2,0.8]){
            let dto=generateHyperbola("hard", scripted([0.8,0.8,0.8,0.2,0.8,pick]));
            expect(dto.visualization?.shape).toBe("hyperbola");
            expectDto(dto);
        }
    });
    it("classifies a polar conic as an ellipse",()=>{
        let dto=generatePolarConic("easy", scripted([0.0,0.2,0.2,0.2]));
        expect(dto.correct).toContain("ellipse");
    });
    it("classifies a polar conic as a parabola at unit eccentricity",()=>{
        let dto=generatePolarConic("medium", scripted([0.4,0.2,0.2,0.2]));
        expect(dto.correct).toContain("parabola, e = 1.00");
    });
    it("classifies a polar conic as a hyperbola",()=>{
        let dto=generatePolarConic("hard", scripted([0.9,0.2,0.2,0.2]));
        expect(dto.correct).toContain("hyperbola");
    });
    it("draws a three-dimensional distance and midpoint",()=>{
        for(let difficulty of ["easy","medium","hard"]){
            let dto=generate3DDistanceMidpoint(difficulty, scripted([0.3,0.6,0.9,0.1,0.4,0.7]));
            expect(dto.visualization?.shape).toBe("points3D");
            expectDto(dto);
        }
    });
    it("offers a nearby distance when the two 3D points coincide",()=>{
        let dto=generate3DDistanceMidpoint("medium", ()=>0.5);
        expect(dto.correct).toBe("distance: 0.00, midpoint: (0.00, 0.00, 0.00)");
        expect(dto.choices).toHaveLength(4);
        expect(new Set(dto.choices).size).toBe(4);
    });
    it("draws both sphere equation forms with positive and negative centers",()=>{
        for(let typePick of [0.2,0.8]){
            for(let coord of [0.2,0.8]){
                let dto=generateSphereEquation("medium", scripted([coord,coord,coord,0.4,typePick]));
                expect(dto.visualization?.shape).toBe("sphere");
                expectDto(dto);
            }
        }
    });
    it("draws a point on a line",()=>{
        let dto=generateLinePlane3D("medium", scripted([0.2,0.3,0.3,0.3,0.3,0.3,0.3,0.3]));
        expect(dto.visualization?.shape).toBe("line3D");
        expectDto(dto);
    });
    it("draws a point on a plane",()=>{
        let dto=generateLinePlane3D("hard", scripted([0.8,0.3,0.3,0.3,0.3,0.3,0.3]));
        expect(dto.visualization?.shape).toBe("plane3D");
        expectDto(dto);
    });
    it("draws planes with positive and negative constants",()=>{
        for(let pointPick of [0.3,0.9]){
            let dto=generateLinePlane3D("medium", scripted([0.8,0.3,0.3,0.3,pointPick,pointPick,pointPick]));
            expect(dto.visualization?.shape).toBe("plane3D");
            expectDto(dto);
        }
    });
});
describe("shape-choice branches",()=>{
    it("draws every live area, volume and triangle generator",()=>{
        for(let dto of [
            generateAreaCircle("medium", scripted([0.3])),
            generatePythagorean("medium", scripted([0.3,0.3])),
            generateVolumeSphere("medium", scripted([0.3]))
        ]) expectDto(dto);
    });
});
describe("bounded-rejection fallbacks",()=>{
    it("falls back to a fixed triple when no drawn triple is a triangle",()=>{
        let dto=generateMidsegments("medium", cycle([choose(0,4),0,0,0.99]));
        expect(dto.subskill).toBe("midsegment_length");
        expectDto(dto);
    });
    it("falls back to a fixed triangle when no side triple is valid",()=>{
        let dto=generateTriangleCongruence("medium", thenCycle([choose(0,6)],[0,0,0.9]));
        expect(dto.subskill).toBe("sss");
        expectDto(dto);
    });
    it("falls back to a fixed pair when every angle pair is too large",()=>{
        let dto=generateTriangleCongruence("medium", cycle([choose(1,6),0.99,0.99]));
        expect(dto.subskill).toBe("sas");
        expectDto(dto);
    });
    it("falls back to a fixed angle pair when no pair leaves a third angle",()=>{
        let dto=generateTriangleCongruence("medium", cycle([choose(2,6),0.99,0.99]));
        expect(dto.subskill).toBe("asa");
        expectDto(dto);
    });
    it("falls back to a fixed pair when the two lengths never differ",()=>{
        let dto=generateTriangleInequality("medium", scripted([choose(1,4)],0.5));
        expect(dto.subskill).toBe("the_longest_side");
        expectDto(dto);
    });
    it("raises the good side when the gap draw is too short",()=>{
        let dto=generateTriangleInequality("medium", scripted([choose(0,4),0.5,0.5,0.0,0.5],0.5));
        expect(dto.subskill).toBe("check_a_triple");
        expectDto(dto);
    });
});
describe("geometry utilities",()=>{
    it("removes the canvas and info elements when both exist",()=>{
        document.body.innerHTML='<canvas id="geometry-canvas"></canvas><div id="geometry-info"></div>';
        cleanupVisualization();
        expect(document.getElementById("geometry-canvas")).toBeNull();
        expect(document.getElementById("geometry-info")).toBeNull();
    });
    it("does nothing when neither element exists",()=>{
        document.body.innerHTML="";
        expect(()=>cleanupVisualization()).not.toThrow();
    });
    it("scales the default maximum for every difficulty",()=>{
        expect(getMaxForDifficulty(undefined)).toBe(10);
        expect(getMaxForDifficulty("easy")).toBe(5);
        expect(getMaxForDifficulty("hard")).toBe(20);
    });
});

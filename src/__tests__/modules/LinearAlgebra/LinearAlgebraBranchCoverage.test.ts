/**
 * @vitest-environment jsdom
 * @file Branch coverage for the linear algebra generators: every subskill, the
 * degenerate draws that make a generator fall back, and the exact-value helpers.
 */
import{describe,it,expect}from"vitest";
import type{RngFn}from"../../../types/global";
import{generateMatrix}from"../../../modules/LinearAlgebra/LinearAlgebraMatrix";
import{generateVector}from"../../../modules/LinearAlgebra/LinearAlgebraVector";
import{generateEigenvalues}from"../../../modules/LinearAlgebra/GenerateEigenvalues";
import{generateOrthogonality,orthogonalityVectorsParallel as orthParallel}from"../../../modules/LinearAlgebra/GenerateOrthogonality";
import{generateVectors3D}from"../../../modules/LinearAlgebra/GenerateVectors3D";
import{generateBasisCoordinates}from"../../../modules/LinearAlgebra/GenerateBasisCoordinates";
import{generateDeterminants}from"../../../modules/LinearAlgebra/GenerateDeterminants";
import{generateLeastSquares}from"../../../modules/LinearAlgebra/GenerateLeastSquares";
import{generateLinearIndependence}from"../../../modules/LinearAlgebra/GenerateLinearIndependence";
import{generateNullSpace,nullSpaceVectorsParallel as nullParallel}from"../../../modules/LinearAlgebra/GenerateNullSpace";
import{generateRank}from"../../../modules/LinearAlgebra/GenerateRank";
import{generateSymmetricMatrices}from"../../../modules/LinearAlgebra/GenerateSymmetricMatrices";
import{generateSystem3x3,generateRowEchelon3x3,rowEchelon3x3,generatePartialFractions,generateLinearProgramming,generateVector3D,generateLine3D,generatePlane3D}from"../../../modules/LinearAlgebra/LinearAlgebraAdvanced";
import{getDeterminant}from"../../../modules/LinearAlgebra/LinearAlgebraUtils";
import{seededRng}from"../../../main/core/Rng";

/** Draws the given values in order, then a fixed in-range value forever. */
function scripted(values: number[], fallback=0.37): RngFn{
    let index=0;
    return ()=>index<values.length?values[index++]:fallback;
}
/** A value that makes Math.floor(rng()*count) equal index. */
function choose(index: number, count: number): number{
    return (index+0.5)/count;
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
describe("matrix subskills",()=>{
    let types=["add","subtract","multiply","inverse","system","transpose","scalar_mult","power","row_echelon"];
    for(let index=0;index<types.length;index++){
        it(`draws the ${types[index]} branch`,()=>{
            let dto=generateMatrix("medium", scripted([choose(index,types.length)],0.3));
            expect(dto.latex).not.toBe("");
            expectDto(dto);
        });
    }
    it("falls back to twice the identity when every inverse draw is singular",()=>{
        let dto=generateMatrix("easy", scripted([choose(3,9)],0.5));
        expect(dto.latex).toContain("inverse");
        expect(dto.correct).toContain("0.5");
    });
    it("keeps the first inverse draw when its determinant is usable",()=>{
        let dto=generateMatrix("medium", scripted([choose(3,9),0.9,0.5,0.5,0.9],0.5));
        expect(dto.latex).toContain("inverse");
        expect(dto.correct).toContain("0.25");
    });
    it("filters a zero column while building diagonalise options",()=>{
        let dto=generateEigenvalues("medium", scripted([choose(3,4),0.75,0.25,0.1,0.2],0.3));
        expect(dto.latex).toContain("diagonalisable");
        expect(dto.choices).toHaveLength(4);
        expectDto(dto);
    });
    it("falls back to a unit pivot when every row-echelon draw has a zero pivot",()=>{
        let dto=generateMatrix("easy", scripted([choose(8,9)],0.5));
        expect(dto.latex).toContain("row-echelon");
        expectDto(dto);
    });
    it("falls back to the identity system when every system draw is singular",()=>{
        let dto=generateMatrix("hard", scripted([choose(4,9)],0.5));
        expect(dto.latex).toContain("Solve");
        expectDto(dto);
    });
});
describe("vector subskills",()=>{
    let types=["magnitude","direction","unit","dot","angle","projection","parametric","polar_convert","cartesian_convert","polar_graph","motion","de_moivre","add","subtract","parametric_to_cartesian"];
    for(let index=0;index<types.length;index++){
        it(`draws the ${types[index]} branch`,()=>{
            let dto=generateVector("medium", scripted([choose(index,types.length)],0.3));
            expect(dto.latex).not.toBe("Unknown question type.");
            expectDto(dto);
        });
    }
    it("draws both polar graph orientations",()=>{
        for(let pick of [0.2,0.8]){
            let dto=generateVector("medium", scripted([choose(9,15),0.3,pick],0.3));
            expect(dto.latex).toContain("polar equation");
        }
    });
    it("falls back to a unit vector when every component draw is zero",()=>{
        let dto=generateVector("medium", scripted([choose(0,15)],0.5));
        expect(dto.latex).toContain("1.0");
        expectDto(dto);
    });
    it("replaces a zero x component before building a Cartesian line",()=>{
        let dto=generateVector("medium", thenCycle([choose(14,15)],[0.5,0.6]));
        expect(dto.latex).toContain("Cartesian");
        expectDto(dto);
    });
    it("writes a negative intercept with a minus sign",()=>{
        let dto=generateVector("hard", scripted([choose(14,15),0.75,0.25,0.75,0.9],0.3));
        expect(dto.correct).toContain(" - ");
        expectDto(dto);
    });
    it("clamps a cosine that rounds above one",()=>{
        let dto=generateVector("hard", scripted([choose(4,15),0,0.01,0,0.01],0.3));
        expect(dto.correct).toContain("0.0^{\\circ}");
    });
    it("clamps a cosine that rounds below minus one",()=>{
        let dto=generateVector("hard", scripted([choose(4,15),0,0.01,1,0.99],0.3));
        expect(dto.correct).toContain("180.0^{\\circ}");
    });
});
describe("eigenvalue subskills",()=>{
    let medium=["eigenvalues_2x2","eigenvector","characteristic_polynomial","diagonalise"];
    let hard=["eigenvalues_3x3","eigenvector","characteristic_polynomial","diagonalise","defective"];
    for(let index=0;index<medium.length;index++){
        it(`draws the ${medium[index]} branch at medium`,()=>{
            let dto=generateEigenvalues("medium", scripted([choose(index,medium.length)],0.4));
            expect(dto.subskill).toBe(medium[index]);
            expectDto(dto);
        });
    }
    for(let index=0;index<hard.length;index++){
        it(`draws the ${hard[index]} branch at hard`,()=>{
            let dto=generateEigenvalues("hard", scripted([choose(index,hard.length)],0.4));
            expect(dto.subskill).toBe(hard[index]);
            expectDto(dto);
        });
    }
    it("draws both easy branches",()=>{
        for(let index=0;index<2;index++){
            let dto=generateEigenvalues("easy", scripted([choose(index,2)],0.2));
            expectDto(dto);
        }
    });
    it("fills the eigenvalue ladder when every draw repeats",()=>{
        let dto=generateEigenvalues("easy", scripted([choose(0,2)],0.6));
        expect(dto.correct).toBe("1, 2");
    });
    it("fills a three-value ladder when every draw repeats",()=>{
        let dto=generateEigenvalues("hard", scripted([choose(0,5)],0.6));
        expect(dto.correct).toBe("1, 2, 3");
    });
    it("draws each repeated-eigenvalue shape",()=>{
        for(let shape=0;shape<3;shape++){
            let dto=generateEigenvalues("hard", scripted([choose(4,5),choose(shape,3),0.5,0.5],0.4));
            expect(dto.subskill).toBe("defective");
            expect(["1","2","3"]).toContain(dto.correct);
        }
    });
    it("separates the other eigenvalue when it lands on the repeated one",()=>{
        let dto=generateEigenvalues("hard", scripted([choose(4,5)],0.5));
        expect(dto.subskill).toBe("defective");
        expectDto(dto);
    });
});
describe("orthogonality subskills",()=>{
    let medium=["dot_product","projection","gram_schmidt","orthogonal_complement","norm"];
    for(let index=0;index<medium.length;index++){
        it(`draws the ${medium[index]} branch`,()=>{
            let dto=generateOrthogonality("medium", scripted([choose(index,medium.length)],0.3));
            expect(dto.subskill).toBe(medium[index]);
            expectDto(dto);
        });
    }
    for(let index=0;index<medium.length;index++){
        it(`draws the ${medium[index]} branch at hard`,()=>{
            let dto=generateOrthogonality("hard", scripted([choose(index,medium.length)],0.3));
            expect(dto.subskill).toBe(medium[index]);
            expectDto(dto);
        });
    }
    it("draws both easy branches",()=>{
        for(let index=0;index<2;index++){
            let dto=generateOrthogonality("easy", scripted([choose(index,2)],0.3));
            expectDto(dto);
        }
    });
    it("falls back through the perpendicular axes when the cross product stays zero",()=>{
        let dto=generateOrthogonality("medium", scripted([choose(1,5)],0.5));
        expect(dto.subskill).toBe("projection");
        expectDto(dto);
    });
    it("replaces a parallel third vector in a three-dimensional complement",()=>{
        let dto=generateOrthogonality("medium", scripted([choose(3,5)],0.5));
        expect(dto.subskill).toBe("orthogonal_complement");
        expectDto(dto);
    });
    it("keeps a non-parallel third vector in a three-dimensional complement",()=>{
        let dto=generateOrthogonality("medium", scripted([choose(3,5),0.1,0.2,0.3,0.9,0.8,0.7],0.3));
        expect(dto.subskill).toBe("orthogonal_complement");
        expectDto(dto);
    });
    it("keeps drawing a nonzero vector when the stream only draws zero",()=>{
        let dto=generateOrthogonality("easy", scripted([choose(0,2)],0.5));
        expect(dto.subskill).toBe("dot_product");
        expect(dto.correct).toBe("1");
    });
});
describe("three-dimensional vector subskills",()=>{
    let types=["cross_product","triple_product","angle_3d","point_line_distance","point_plane_distance"];
    for(let index=0;index<types.length;index++){
        it(`draws the ${types[index]} branch`,()=>{
            let dto=generateVectors3D("medium", scripted([choose(index,types.length)],0.3));
            expect(dto.subskill).toBe(types[index]);
            expectDto(dto);
        });
    }
    for(let index=0;index<3;index++){
        it(`draws the ${types[index]} branch at easy`,()=>{
            let dto=generateVectors3D("easy", scripted([choose(index,3)],0.3));
            expect(dto.subskill).toBe(types[index]);
            expectDto(dto);
        });
    }
    it("falls back to the fixed pair when no perpendicular pair has a whole length",()=>{
        let dto=generateVectors3D("medium", scripted([choose(3,5)],0.5));
        expect(dto.subskill).toBe("point_line_distance");
        expectDto(dto);
    });
    it("falls back to the plane normal when every off-plane draw is in the plane",()=>{
        let dto=generateVectors3D("medium", scripted([choose(1,5)],0.5));
        expect(dto.subskill).toBe("triple_product");
        expectDto(dto);
    });
    it("falls back to the x axis when every vector draw is zero",()=>{
        let dto=generateVectors3D("easy", scripted([choose(0,3)],0.5));
        expect(dto.subskill).toBe("cross_product");
        expectDto(dto);
    });
    it("draws an angle whose second direction comes before the first",()=>{
        let dto=generateVectors3D("medium", scripted([choose(2,5),0.6,0.1,0.3,0.3,0.3,0.3,0.3,0.3,0.3],0.3));
        expect(dto.subskill).toBe("angle_3d");
        expectDto(dto);
    });
    it("hits the point-line branch across many seeds",()=>{
        for(let seed=1;seed<=40;seed++){
            let dto=generateVectors3D("medium", seededRng(seed));
            expectDto(dto);
        }
    });
});
describe("basis, determinant and rank subskills",()=>{
    let basisTypes=["is_it_a_basis","coordinates_in_a_basis","change_of_basis","the_standard_basis"];
    for(let index=0;index<basisTypes.length;index++){
        it(`draws the ${basisTypes[index]} basis branch`,()=>{
            let dto=generateBasisCoordinates("medium", scripted([choose(index,basisTypes.length)],0.3));
            expect(dto.subskill).toBe(basisTypes[index]);
            expectDto(dto);
        });
    }
    it("falls back to the standard basis when every draw is dependent",()=>{
        let dto=generateBasisCoordinates("medium", scripted([choose(0,4)],0.5));
        expect(dto.subskill).toBe("is_it_a_basis");
        expectDto(dto);
    });
    let detTypes=["two_by_two","three_by_three","cofactor_expansion","properties_that_give_zero"];
    for(let index=0;index<detTypes.length;index++){
        it(`draws the ${detTypes[index]} determinant branch`,()=>{
            let dto=generateDeterminants("medium", scripted([choose(index,detTypes.length)],0.3));
            expect(dto.subskill).toBe(detTypes[index]);
            expectDto(dto);
        });
    }
    let rankTypes=["find_the_rank","pivot_columns","rank_from_row_echelon","independent_columns"];
    for(let index=0;index<rankTypes.length;index++){
        it(`draws the ${rankTypes[index]} rank branch`,()=>{
            let dto=generateRank("medium", scripted([choose(index,rankTypes.length)],0.3));
            expect(dto.subskill).toBe(rankTypes[index]);
            expectDto(dto);
        });
    }
    it("falls back to a unit pivot when every rank draw is zero",()=>{
        let dto=generateRank("easy", scripted([choose(0,4)],0.5));
        expect(dto.subskill).toBe("find_the_rank");
        expectDto(dto);
    });
    let nullTypes=["a_null_vector","basis_of_the_null_space","rank_nullity","the_homogeneous_system"];
    for(let index=0;index<nullTypes.length;index++){
        it(`draws the ${nullTypes[index]} null-space branch`,()=>{
            let dto=generateNullSpace("medium", scripted([choose(index,nullTypes.length)],0.3));
            expect(dto.subskill).toBe(nullTypes[index]);
            expectDto(dto);
        });
    }
    it("falls back to an independent null basis when every pair is parallel",()=>{
        let dto=generateNullSpace("medium", scripted([choose(1,4)],0.5));
        expect(dto.subskill).toBe("basis_of_the_null_space");
        expectDto(dto);
    });
    it("repairs a parallel null basis by redrawing and then forcing a nonzero fourth entry",()=>{
        let dto=generateNullSpace("medium", scripted([choose(1,4),0.6,0.6,0.6,0.6,0.6,0.6,0.6,0.6],0.5));
        expect(dto.subskill).toBe("basis_of_the_null_space");
        expectDto(dto);
    });
    let independentTypes=["linear_combination","dependent_set","the_basis_test","dimension"];
    for(let index=0;index<independentTypes.length;index++){
        it(`draws the ${independentTypes[index]} independence branch`,()=>{
            let dto=generateLinearIndependence("medium", scripted([choose(index,independentTypes.length)],0.3));
            expect(dto.subskill).toBe(independentTypes[index]);
            expectDto(dto);
        });
    }
    it("falls back to independent vectors when every pair is dependent",()=>{
        let dto=generateLinearIndependence("medium", scripted([choose(3,4)],0.5));
        expect(dto.subskill).toBe("dimension");
        expectDto(dto);
    });
    it("falls back to one for a nonzero coefficient when every draw is zero",()=>{
        let dto=generateLinearIndependence("medium", scripted([choose(1,4)],0.5));
        expect(dto.subskill).toBe("dependent_set");
        expectDto(dto);
    });
    let symmetricTypes=["check_symmetry","repeated_eigenvalues","orthogonal_diagonalisation","quadratic_form"];
    for(let index=0;index<symmetricTypes.length;index++){
        it(`draws the ${symmetricTypes[index]} symmetric branch`,()=>{
            let dto=generateSymmetricMatrices("medium", scripted([choose(index,symmetricTypes.length)],0.3));
            expect(dto.subskill).toBe(symmetricTypes[index]);
            expectDto(dto);
        });
    }
    it("falls back to a nonsymmetric example when every draw is singular",()=>{
        let dto=generateSymmetricMatrices("medium", scripted([choose(0,4),0.8],0.5));
        expect(dto.correct).toContain("No, because");
    });
    it("falls back to a symmetric example when every draw is singular",()=>{
        let dto=generateSymmetricMatrices("medium", scripted([choose(0,4),0.2],0.5));
        expect(dto.correct).toContain("Yes, because");
    });
    let squaresTypes=["projection_of_a_point","the_normal_equations","best_fit_line","the_residual"];
    for(let index=0;index<squaresTypes.length;index++){
        it(`draws the ${squaresTypes[index]} least-squares branch`,()=>{
            let dto=generateLeastSquares("medium", scripted([choose(index,squaresTypes.length)],0.3));
            expect(dto.subskill).toBe(squaresTypes[index]);
            expectDto(dto);
        });
    }
});
describe("advanced linear algebra branches",()=>{
    it("draws a three-by-three system",()=>{
        expectDto(generateSystem3x3("medium", scripted([],0.3)));
    });
    it("replaces a zero leading entry before row reduction",()=>{
        let dto=generateRowEchelon3x3("medium", scripted([],0.5));
        expect(dto.latex).toContain("row echelon");
    });
    it("draws the distinct partial-fraction form at easy",()=>{
        let dto=generatePartialFractions("easy", scripted([],0.5));
        expect(dto.latex).toContain("Decompose");
    });
    it("draws the repeated partial-fraction form",()=>{
        let dto=generatePartialFractions("hard", scripted([choose(1,3)],0.3));
        expect(dto.latex).toContain("(x+");
    });
    it("draws the quadratic partial-fraction form",()=>{
        let dto=generatePartialFractions("hard", scripted([choose(2,3)],0.3));
        expect(dto.latex).toContain("assume irreducible");
    });
    it("draws a feasible linear program",()=>{
        let dto=generateLinearProgramming("medium", scripted([],0.3));
        expect(dto.correct).toContain("z =");
    });
    let advancedVectorTypes=["magnitude","unit","dot","angle","projection"];
    for(let index=0;index<advancedVectorTypes.length;index++){
        it(`draws the ${advancedVectorTypes[index]} three-dimensional vector branch`,()=>{
            let dto=generateVector3D("medium", scripted([choose(index,5)],0.3));
            expectDto(dto);
        });
    }
    it("falls back to the x axis when every random vector is zero",()=>{
        let dto=generateVector3D("medium", scripted([],0.5));
        expect(dto.subskill).toBeUndefined();
        expect(dto.correct).toBe("1.00");
    });
    it("clamps a three-dimensional cosine above one",()=>{
        let dto=generateVector3D("hard", scripted([0.50025,0.50025,0.71275,choose(3,5),0.50025,0.50025,0.71275],0.3));
        expect(dto.correct).toContain("0.0");
    });
    it("clamps a three-dimensional cosine below minus one",()=>{
        let dto=generateVector3D("hard", scripted([0.50025,0.50025,0.71275,choose(3,5),0.49975,0.49975,0.28725],0.3));
        expect(dto.correct).toContain("180.0");
    });
    it("draws a line and a plane",()=>{
        expectDto(generateLine3D("medium", scripted([],0.3)));
        expectDto(generatePlane3D("medium", scripted([],0.2)));
        expectDto(generatePlane3D("medium", scripted([],0.8)));
    });
    it("handles zero and proportional vectors when checking parallel pairs",()=>{
        for(let check of [nullParallel,orthParallel]){
            expect(check([0,0],[1,2])).toBe(false);
            expect(check([1,2],[0,0])).toBe(false);
            expect(check([1,0],[2,0])).toBe(true);
            expect(check([1,2],[2,4])).toBe(true);
            expect(check([1,2],[2,5])).toBe(false);
            expect(check([0,1],[0,3])).toBe(true);
            expect(check([0,1],[1,0])).toBe(false);
        }
    });
    it("swaps pivot rows and clears dependent rows in row echelon reduction",()=>{
        expect(rowEchelon3x3([[1,0,0],[0,0,0],[0,1,0]])).toEqual([[1,0,0],[0,1,0],[0,0,0]]);
        expect(rowEchelon3x3([[0,0,0],[0,0,0],[0,0,2]])).toEqual([[1,0,0],[0,0,2],[0,0,0]]);
        expect(rowEchelon3x3([[1,0,0],[0,0,0],[0,0,0]])).toEqual([[1,0,0],[0,0,0],[0,0,0]]);
        expect(rowEchelon3x3([[1,2,3],[2,4,6],[1,1,1]])).toEqual([[1,2,3],[0,-1,-2],[0,0,0]]);
    });
});
describe("linear algebra helpers",()=>{
    it("returns zero for the determinant of an empty matrix",()=>{
        expect(getDeterminant([])).toBe(0);
    });
    it("returns the single entry of a one-by-one matrix",()=>{
        expect(getDeterminant([[7]])).toBe(7);
    });
    it("skips the zero vector when perturbing the null vector",()=>{
        let dto=generateNullSpace("medium", scripted([
            choose(0,4),
            0.5,4.5/7,0.5,0.5,
            4.5/7,0.5,0.5,0.5,
            0.5,0.5,4.5/7,0.5,
            0.5,0.5,0.5,4.5/7
        ],0.5));
        expect(dto.subskill).toBe("a_null_vector");
        expect(dto.choices).not.toContain("(0, 0, 0, 0)");
        expectDto(dto);
    });
    it("falls back to an axis perpendicular when every cross product is zero",()=>{
        let values=[choose(4,5),0.1,0.1,7.5/13,7.5/13,7.5/13];
        let index=0;
        let rng: RngFn=()=>{
            if(index<values.length) return values[index++] as number;
            let slot=(index-values.length)%3;
            index++;
            return slot===0?4.5/7:5.5/7;
        };
        let dto=generateVectors3D("medium",rng);
        expect(dto.subskill).toBe("point_plane_distance");
        expectDto(dto);
    });
});

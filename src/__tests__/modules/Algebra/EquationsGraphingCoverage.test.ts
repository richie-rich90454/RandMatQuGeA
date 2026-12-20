/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generateLinearEquation,generateQuadraticEquation,generateLinearInequality,generateQuadraticInequality,generateRationalInequality,generateSystem2x2}from"../../../modules/Algebra/AlgebraEquations.js";
import{generatePolynomial,generatePolynomialDivision,generateFactoring,generateFunctionConcepts,generateLinearGraphing,generateNonLinearGraphing}from"../../../modules/Algebra/AlgebraGraphingPolynomials.js";
import{branchRng,scripted,constant,expectOptions}from"../shared/ScriptRng";
const DIFFICULTIES=["easy","medium","hard"] as const;
describe("generateLinearEquation coverage",()=>{
    let branches=["one_step","two_step","both_sides","parentheses","literal"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generateLinearEquation(difficulty, branchRng(index, 5, [0.5, 0.5, 0.5, 0.5, 0.5]));
                expect(dto.correct.length).toBeGreaterThan(0);
                expectOptions(dto);
            });
        }
    }
    it("solves an addition one-step equation",()=>{
        let dto=generateLinearEquation("medium", branchRng(0, 5, [0.5, 0.5, 0.5, 0.5, 0.1]));
        expect(dto.latex).toContain("x +");
        expectOptions(dto);
    });
    it("solves a subtraction one-step equation",()=>{
        let dto=generateLinearEquation("medium", branchRng(0, 5, [0.5, 0.5, 0.5, 0.5, 0.9]));
        expect(dto.latex).toContain("- x");
        expectOptions(dto);
    });
    it("redraws equal coefficients on both sides",()=>{
        let dto=generateLinearEquation("medium", constant(0.5));
        expect(dto.correct).toBe("6");
        expect(dto.latex).toContain("6x + 6=7x +");
        expectOptions(dto);
    });
    it("redraws a literal coefficient collision",()=>{
        let dto=generateLinearEquation("medium", scripted([0.9, 0.5, 0.5, 0.5, 0.5, 0.5, 0.6], 0.6));
        expect(dto.correct).toContain("\\frac{");
        expect(dto.latex).toContain("Solve for x");
        expectOptions(dto);
    });
});
describe("generateQuadraticEquation coverage",()=>{
    let branches=["factor","complete_square","quadratic_formula","discriminant"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generateQuadraticEquation(difficulty, branchRng(index, 4, [0.5, 0.5, 0.5, 0.5]));
                expect(dto.correct.length).toBeGreaterThan(0);
                expectOptions(dto);
            });
        }
    }
    it("keys the factored roots",()=>{
        let dto=generateQuadraticEquation("medium", branchRng(0, 4, [0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("3, 4");
        expect(dto.latex).toContain("x^2 -");
        expectOptions(dto);
    });
    it("keys the completed-square roots",()=>{
        let dto=generateQuadraticEquation("medium", branchRng(1, 4, [0.5, 0.5]));
        expect(dto.correct).toBe("1, -5");
        expect(dto.latex).toContain("completing the square");
        expectOptions(dto);
    });
    it("keys a repeated root once when the discriminant is zero",()=>{
        let dto=generateQuadraticEquation("medium", scripted([0.625, 0.6364, 0.5455]));
        expect(dto.correct).toBe("-1.00");
        expect(dto.latex).toContain("quadratic formula");
        expectOptions(dto);
    });
    it("falls back to a zero discriminant after a negative one",()=>{
        let dto=generateQuadraticEquation("medium", constant(0.6));
        expect(dto.correct).toBe("-1.00");
        expectOptions(dto);
    });
    it("keys two distinct roots when the discriminant is positive",()=>{
        let dto=generateQuadraticEquation("medium", scripted([0.625, 0.1364, 0.3636]));
        expect(dto.correct).toContain(",");
        expectOptions(dto);
    });
    it("names two real roots in the discriminant branch",()=>{
        let dto=generateQuadraticEquation("medium", scripted([0.875, 0.5, 0.4]));
        expect(dto.correct).toContain("two real");
        expectOptions(dto);
    });
    it("names one real root in the discriminant branch",()=>{
        let dto=generateQuadraticEquation("medium", scripted([0.875, 0.6364, 0.5455]));
        expect(dto.correct).toContain("one real");
        expectOptions(dto);
    });
    it("names two complex roots in the discriminant branch",()=>{
        let dto=generateQuadraticEquation("medium", scripted([0.875, 0.6364, 0.6364]));
        expect(dto.correct).toContain("two complex");
        expectOptions(dto);
    });
    it("renders a negative leading coefficient in the discriminant prompt",()=>{
        let dto=generateQuadraticEquation("medium", scripted([0.875, 0.0, 0.1]));
        expect(dto.latex).toContain("- 5x");
        expect(dto.correct).toContain("two real");
        expectOptions(dto);
    });
});
describe("generateLinearInequality coverage",()=>{
    let branches=["solve","graph","compound","absolute"];
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generateLinearInequality("medium", branchRng(index, 4, [0.5, 0.5, 0.5, 0.5]));
            expect(dto.correct.length).toBeGreaterThan(0);
            expectOptions(dto);
        });
    }
});
describe("generateQuadraticInequality coverage",()=>{
    it("keys no solution for a non-positive discriminant",()=>{
        let dto=generateQuadraticInequality("medium", scripted([0.1, 0.6364, 0.5455]));
        expect(dto.correct).toBe("no solution");
        expectOptions(dto);
    });
    it("keys an interval for a positive discriminant",()=>{
        let dto=generateQuadraticInequality("medium", scripted([0.1, 0.1364, 0.3636]));
        expect(dto.correct).toContain(",");
        expectOptions(dto);
    });
    it("describes the graph",()=>{
        let dto=generateQuadraticInequality("medium", branchRng(1, 2));
        expect(dto.correct).toBe("above the parabola");
        expectOptions(dto);
    });
});
describe("generateRationalInequality coverage",()=>{
    it("redraws equal zeros and falls back to a neighbour",()=>{
        let dto=generateRationalInequality("medium", constant(0.5));
        expect(dto.correct).toBe("(-∞,3) ∪ (4,∞)");
        expectOptions(dto);
    });
});
describe("generateSystem2x2 coverage",()=>{
    let branches=["graphing","substitution","elimination","word"];
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generateSystem2x2("medium", branchRng(index, 4, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
            expect(dto.correct.length).toBeGreaterThan(0);
            expectOptions(dto);
        });
    }
    it("redraws a zero determinant and falls back to a nonsingular system",()=>{
        let dto=generateSystem2x2("medium", constant(0.5));
        expect(dto.correct).toBe("(6, 6)");
        expectOptions(dto);
    });
    it("solves a substitution system with a nonzero denominator",()=>{
        let dto=generateSystem2x2("medium", scripted([0.375, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
        expect(dto.correct).toMatch(/^\(.*, .*\)$/);
        expectOptions(dto);
    });
});
describe("generatePolynomial coverage",()=>{
    let branches=["add","subtract","multiply"];
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generatePolynomial("medium", branchRng(index, 3, [0.5, 0.5, 0.5, 0.5]));
            expect(dto.correct.length).toBeGreaterThan(0);
            expectOptions(dto);
        });
    }
    it("keys a product of two binomials",()=>{
        let dto=generatePolynomial("medium", branchRng(2, 3, [0.5, 0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("Multiply");
        expect(dto.correct).toContain("x^2");
        expectOptions(dto);
    });
});
describe("generatePolynomialDivision coverage",()=>{
    it("keys an exact quotient",()=>{
        let dto=generatePolynomialDivision("medium", scripted([0.75, 0.0, 0.2]));
        expect(dto.correct).not.toContain("frac");
        expectOptions(dto);
    });
    it("keys a quotient with a remainder",()=>{
        let dto=generatePolynomialDivision("medium", branchRng(1, 2, [0.5, 0.5]));
        expect(dto.correct).toContain("frac");
        expectOptions(dto);
    });
    it("keys a monomial division",()=>{
        let dto=generatePolynomialDivision("medium", branchRng(0, 2, [0.5, 0.5]));
        expect(dto.correct).toContain("x");
        expectOptions(dto);
    });
});
describe("generateFactoring coverage",()=>{
    let branches=["gcf","trinomial","difference_squares","sum_cubes","difference_cubes"];
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generateFactoring("medium", branchRng(index, 5, [0.5, 0.5, 0.5]));
            expect(dto.correct.length).toBeGreaterThan(0);
            expectOptions(dto);
        });
    }
    it("keys a difference of squares",()=>{
        let dto=generateFactoring("medium", branchRng(2, 5, [0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("x^2 -");
        expect(dto.correct).toContain(")(");
        expectOptions(dto);
    });
});
describe("generateFunctionConcepts coverage",()=>{
    let branches=["domain","range","notation","evaluate"];
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generateFunctionConcepts("medium", branchRng(index, 4, [0.5, 0.5]));
            expect(dto.correct.length).toBeGreaterThan(0);
            expectOptions(dto);
        });
    }
});
describe("generateLinearGraphing coverage",()=>{
    let branches=["slope","intercepts","equation_from_points","parallel_perpendicular"];
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generateLinearGraphing("medium", branchRng(index, 4, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
            expect(dto.correct.length).toBeGreaterThan(0);
            expectOptions(dto);
        });
    }
    it("redraws equal x coordinates and keeps a nonzero slope",()=>{
        let dto=generateLinearGraphing("medium", scripted([0.1, 0.0, 0.0, 0.5, 0.0, 0.5, 0.9]));
        expect(dto.latex).toContain("slope");
        expect(dto.correct).toBe("9.00");
        expect(dto.choices).toContain("9.10");
        expectOptions(dto);
    });
    it("keys a zero slope without offering a reciprocal",()=>{
        let dto=generateLinearGraphing("medium", branchRng(0, 4, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("0.00");
        expect(dto.choices?.length).toBe(4);
        expectOptions(dto);
    });
    it("keys a line through the origin with a zero intercept (medium seed 7596)",()=>{
        let dto=generateLinearGraphing("medium", scripted([0.625, 0.0, 0.0, 0.05, 0.05, 0.15, 0.15]));
        expect(dto.correct).toBe("y=1.00x + 0.00");
        expectOptions(dto);
    });
});
describe("generateNonLinearGraphing coverage",()=>{
    let branches=["parabola_vertex","abs_value","sqrt","transform"];
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generateNonLinearGraphing("medium", branchRng(index, 4, [0.5, 0.5, 0.5]));
            expect(dto.correct.length).toBeGreaterThan(0);
            expectOptions(dto);
        });
    }
    it("describes shifts in both directions",()=>{
        let positive=generateNonLinearGraphing("medium", scripted([0.25, 0.5, 0.9, 0.9]));
        let negative=generateNonLinearGraphing("medium", scripted([0.25, 0.5, 0.0, 0.0]));
        expect(positive.correct).toContain("right");
        expect(negative.correct).toContain("left");
        expectOptions(positive);
        expectOptions(negative);
    });
});
describe("switch defaults beyond the drawn type list",()=>{
    let generators: [string, (difficulty?: string, rng?: ()=>number)=>{latex: string, correct: string}][]=[
        ["generateLinearEquation", generateLinearEquation],
        ["generateQuadraticEquation", generateQuadraticEquation],
        ["generateLinearInequality", generateLinearInequality],
        ["generateQuadraticInequality", generateQuadraticInequality],
        ["generateSystem2x2", generateSystem2x2],
        ["generatePolynomial", generatePolynomial],
        ["generatePolynomialDivision", generatePolynomialDivision],
        ["generateFactoring", generateFactoring],
        ["generateFunctionConcepts", generateFunctionConcepts],
        ["generateLinearGraphing", generateLinearGraphing],
        ["generateNonLinearGraphing", generateNonLinearGraphing]
    ];
    for(let [name, generator] of generators){
        it(name+" hits its default when the type draw is one past the list",()=>{
            let dto=generator("medium", constant(1));
            expect(dto.latex).toBe("");
            expect(dto.correct).toBe("");
        });
    }
});

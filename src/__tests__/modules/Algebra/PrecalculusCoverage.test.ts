/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generateBasicFunctions}from"../../../modules/Algebra/precalculus/GenerateBasicFunctions.js";
import{generateCartesianConcepts}from"../../../modules/Algebra/precalculus/GenerateCartesianConcepts.js";
import{generateCircleEquations}from"../../../modules/Algebra/precalculus/GenerateCircleEquations.js";
import{generatePolynomialEndBehavior}from"../../../modules/Algebra/precalculus/GeneratePolynomialEndBehavior.js";
import{generateRationalEquation}from"../../../modules/Algebra/precalculus/GenerateRationalEquation.js";
import{generateRealNumberOperations}from"../../../modules/Algebra/precalculus/GenerateRealNumberOperations.js";
import{generateTransformations}from"../../../modules/Algebra/precalculus/GenerateTransformations.js";
import{generatePolynomialInequality}from"../../../modules/Algebra/precalculus/GeneratePolynomialInequality.js";
import{branchRng,scripted,constant,expectOptions}from"../shared/ScriptRng";
describe("generateBasicFunctions coverage",()=>{
    it("accepts an omitted difficulty",()=>{
        let dto=generateBasicFunctions(undefined, branchRng(0, 4, [0.5, 0.5]));
        expect(dto.correct.length).toBeGreaterThan(0);
        expectOptions(dto);
    });
});
describe("generateCartesianConcepts quadrants",()=>{
    let cases: [number, number, string][]=[
        [0.9, 0.9, "I"],
        [0.1, 0.9, "II"],
        [0.1, 0.1, "III"],
        [0.9, 0.1, "IV"],
        [0.5, 0.5, "on an axis"]
    ];
    for(let [xDraw, yDraw, quadrant] of cases){
        it("names quadrant "+quadrant,()=>{
            let dto=generateCartesianConcepts("medium", scripted([0.1, xDraw, yDraw]));
            expect(dto.correct).toBe(quadrant);
            expectOptions(dto);
        });
    }
});
describe("generateCircleEquations coverage",()=>{
    it("renders a circle at the origin without a fourth distractor",()=>{
        let dto=generateCircleEquations("medium", scripted([0.1, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("x^2 + y^2 = 3^2");
        expect(dto.choices?.length).toBe(4);
        expectOptions(dto);
    });
    it("renders a centered circle with positive and negative offsets",()=>{
        let dto=generateCircleEquations("medium", scripted([0.4, 0.9, 0.1, 0.5]));
        expect(dto.latex).toContain("(x - 4)^2");
        expect(dto.latex).toContain("(y + 4)^2");
        expect(dto.correct).toBe("center (4, -4), radius 3");
        expectOptions(dto);
    });
    it("completes the square with a positive constant term",()=>{
        let dto=generateCircleEquations("medium", scripted([0.7, 0.0, 0.0, 0.0]));
        expect(dto.latex).toContain("+ 1 = 0");
        expect(dto.correct).toBe("center (1, 1), radius 1");
        expectOptions(dto);
    });
    it("completes the square with a negative constant term",()=>{
        let dto=generateCircleEquations("medium", scripted([0.7, 0.0, 0.0, 0.9]));
        expect(dto.latex).toContain("- 23");
        expect(dto.correct).toBe("center (1, 1), radius 5");
        expectOptions(dto);
    });
});
describe("generatePolynomialEndBehavior coverage",()=>{
    it("describes an odd degree with a negative leading coefficient",()=>{
        let dto=generatePolynomialEndBehavior("medium", scripted([0.1, 0.5, 0.5, 0.1, 0.1]));
        expect(dto.correct).toBe("left down, right up");
        expectOptions(dto);
    });
    it("describes an odd degree with a negative leading coefficient",()=>{
        let dto=generatePolynomialEndBehavior("medium", scripted([0.1, 0.5, 0.5, 0.1, 0.9]));
        expect(dto.correct).toBe("left up, right down");
        expectOptions(dto);
    });
    it("describes an even degree with a positive leading coefficient",()=>{
        let dto=generatePolynomialEndBehavior("medium", scripted([0.1, 0.5, 0.5, 0.9, 0.1]));
        expect(dto.correct).toBe("both ends up");
        expectOptions(dto);
    });
    it("describes an even degree with a negative leading coefficient",()=>{
        let dto=generatePolynomialEndBehavior("medium", scripted([0.1, 0.5, 0.5, 0.9, 0.9]));
        expect(dto.correct).toBe("both ends down");
        expectOptions(dto);
    });
    it("reports a zero endpoint value in the IVT branch",()=>{
        let dto=generatePolynomialEndBehavior("medium", scripted([0.875, 0.4, 0.0, 0.6, 0.5]));
        expect(dto.correct).toBe("at least one of them is zero");
        expectOptions(dto);
    });
});
describe("generateRationalEquation coverage",()=>{
    it("raises an excluded numerator and then the pole",()=>{
        let dto=generateRationalEquation("medium", scripted([0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.2, 0.0], 0.0));
        expect(dto.expectedFormat).toBe("Enter decimal answer");
        expectOptions(dto);
    });
    it("raises a pole that survives its redraw budget",()=>{
        let dto=generateRationalEquation("medium", scripted([0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.2, 0.0], 0.2));
        expect(dto.expectedFormat).toBe("Enter decimal answer");
        expectOptions(dto);
    });
    it("keys no solution when the coefficients match",()=>{
        let dto=generateRationalEquation("medium", scripted([0.0, 0.0, 0.0, 0.9]));
        expect(dto.correct).toBe("no solution");
        expectOptions(dto);
    });
    it("keys the extraneous solution when the coefficients differ",()=>{
        let dto=generateRationalEquation("medium", scripted([0.0, 0.2, 0.0, 0.9]));
        expect(dto.correct).not.toBe("no solution");
        expectOptions(dto);
    });
});
describe("generateRealNumberOperations coverage",()=>{
    it("redraws equal ordering values and falls back",()=>{
        let dto=generateRealNumberOperations("medium", scripted([0.625, 0.5, 0.5]));
        expect(dto.correct).toBe("5 < 6");
        expectOptions(dto);
    });
    it("swaps a descending pair",()=>{
        let dto=generateRealNumberOperations("medium", scripted([0.625, 0.9, 0.1]));
        expect(dto.correct).toBe("1 < 9");
        expectOptions(dto);
    });
    it("writes the first half-open interval",()=>{
        let dto=generateRealNumberOperations("medium", scripted([0.875, 0.5, 0.5, 0.5, 0.1]));
        expect(dto.correct).toBe("all x such that 6 ≤ x < 13");
        expectOptions(dto);
    });
    it("writes the second half-open interval",()=>{
        let dto=generateRealNumberOperations("medium", scripted([0.875, 0.5, 0.5, 0.5, 0.9]));
        expect(dto.correct).toBe("all x such that 6 < x ≤ 13");
        expectOptions(dto);
    });
    it("writes an upper unbounded interval",()=>{
        let dto=generateRealNumberOperations("medium", scripted([0.875, 0.5, 0.5, 0.9, 0.1]));
        expect(dto.correct).toBe("all x such that x < 13");
        expectOptions(dto);
    });
    it("writes a lower unbounded interval",()=>{
        let dto=generateRealNumberOperations("medium", scripted([0.875, 0.5, 0.5, 0.9, 0.9]));
        expect(dto.correct).toBe("all x such that x > 6");
        expectOptions(dto);
    });
});
describe("generatePolynomialInequality degenerate root counts",()=>{
    it("handles two distinct roots from a bounded redraw",()=>{
        let dto=generatePolynomialInequality("medium", scripted([0.5, 0.6]));
        expect(dto.correct).toBe("(-∞, 0) ∪ (1, ∞)");
        expect(dto.choices?.length).toBe(4);
    });
    it("handles a single root from a bounded redraw",()=>{
        let dto=generatePolynomialInequality("medium", constant(0.5));
        expect(dto.correct).toBe("(-∞, -3) ∪ (0, ∞)");
        expect(dto.choices?.length).toBe(4);
    });
    it("keeps the fallback scan when a candidate is already a root",()=>{
        let dto=generatePolynomialInequality("medium", constant(0));
        expect(dto.correct).toBe("(-∞, -3) ∪ (-2, ∞)");
        expect(dto.choices?.length).toBe(4);
    });
});
describe("generateTransformations coverage",()=>{
    let branches=["translation","reflection","stretch"];
    for(let index=0; index<branches.length; index++){
        it("selects "+branches[index],()=>{
            let dto=generateTransformations("medium", branchRng(index, 3, [0.5, 0.5, 0.5]));
            expect(dto.correct.length).toBeGreaterThan(0);
            expectOptions(dto);
        });
    }
    it("refuses a reflection over the y-axis",()=>{
        let dto=generateTransformations("medium", scripted([0.5, 0.5, 0.5, 0.5, 0.9]));
        expect(dto.correct).toBe("y = √(-x)");
        expect(dto.choices).toContain("y = -√x");
        expectOptions(dto);
    });
    it("reflects over the x-axis",()=>{
        let dto=generateTransformations("medium", scripted([0.5, 0.5, 0.5, 0.5, 0.1]));
        expect(dto.correct).toBe("y = -√x");
        expectOptions(dto);
    });
});

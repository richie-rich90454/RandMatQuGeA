/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generateExpressionEvaluation}from"../../../modules/Algebra/basics/GenerateExpressionEvaluation.js";
import{generateFraction}from"../../../modules/Algebra/basics/GenerateFraction.js";
import{generateNumberSets}from"../../../modules/Algebra/basics/GenerateNumberSets.js";
import{generatePercent}from"../../../modules/Algebra/basics/GeneratePercent.js";
import{generateProperties}from"../../../modules/Algebra/basics/GenerateProperties.js";
import{generateRatioProportion}from"../../../modules/Algebra/basics/GenerateRatioProportion.js";
import{generateUnitConversion}from"../../../modules/Algebra/basics/GenerateUnitConversion.js";
import{branchRng,scripted,expectOptions,expectMcq}from"../shared/ScriptRng";
const DIFFICULTIES=["easy","medium","hard"] as const;
describe("generateExpressionEvaluation coverage",()=>{
    let branches=["linear","quadratic","with_substitution"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("evaluates "+branches[index]+" at "+difficulty,()=>{
                let dto=generateExpressionEvaluation(difficulty, branchRng(index, 3, [0.5, 0.5, 0.5, 0.5]));
                expectMcq(dto);
            });
        }
    }
    it("writes distributive multiplication with a multiplication mark",()=>{
        let dto=generateProperties("medium", branchRng(2, 5, [0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("\\cdot");
        expectOptions(dto);
    });
    it("keys a linear expression",()=>{
        expect(generateExpressionEvaluation("medium", branchRng(0, 3, [0.5, 0.5, 0.5])).correct).toBe("42");
    });
    it("keys a quadratic expression",()=>{
        expect(generateExpressionEvaluation("medium", branchRng(1, 3, [0.5, 0.5, 0.5])).correct).toBe("253");
    });
    it("keys a two-variable substitution",()=>{
        expect(generateExpressionEvaluation("medium", branchRng(2, 3, [0.5, 0.5, 0.5, 0.5])).correct).toBe("72");
    });
});
describe("generateFraction coverage",()=>{
    let branches=["add","subtract","multiply","divide","simplify","convert"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generateFraction(difficulty, branchRng(index, 6, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
                expect(dto.correct.length).toBeGreaterThan(0);
                expectOptions(dto);
            });
        }
    }
    it("adds to a whole number",()=>{
        let dto=generateFraction("medium", branchRng(0, 6, [0.5, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("2/1");
        expect(dto.latex).toContain("Add:");
        expectOptions(dto);
    });
    it("subtracts to zero",()=>{
        let dto=generateFraction("medium", branchRng(1, 6, [0.5, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("0/1");
        expect(dto.latex).toContain("Subtract:");
        expectOptions(dto);
    });
    it("multiplies to one",()=>{
        let dto=generateFraction("medium", branchRng(2, 6, [0.5, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("1/1");
        expect(dto.latex).toContain("Multiply:");
        expectOptions(dto);
    });
    it("divides to one",()=>{
        let dto=generateFraction("medium", branchRng(3, 6, [0.5, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("1/1");
        expect(dto.latex).toContain("Divide:");
        expectOptions(dto);
    });
    it("cancels the smallest common factor in a simplify question",()=>{
        let dto=generateFraction("medium", scripted([0.7, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]));
        expect(dto.correct).toBe("1/1");
        expect(dto.latex).toContain("Simplify:");
        expectOptions(dto);
    });
    it("carries the ladder when the fraction is already reduced",()=>{
        let dto=generateFraction("medium", scripted([0.7, 0.0, 0.0, 0.0, 0.0, 0.0, 0.9]));
        expect(dto.correct).toBe("2/29");
        expectOptions(dto);
    });
    it("converts a two-place decimal",()=>{
        let dto=generateFraction("medium", branchRng(5, 6, [0.5]));
        expect(dto.correct).toBe("101/20");
        expect(dto.latex).toContain("Convert");
        expectOptions(dto);
    });
    it("keeps the denominator rung when it leaves room",()=>{
        let dto=generateFraction("medium", branchRng(0, 6, [0.5, 0.5, 0.5, 0.5]));
        expect(dto.choices?.length).toBe(4);
        expectOptions(dto);
    });
});
describe("generateNumberSets coverage",()=>{
    it("identifies a natural number",()=>{
        let dto=generateNumberSets("medium", scripted([0.0, 0.5]));
        expect(dto.correct).toBe("natural, whole, integer, rational, real");
        expectOptions(dto);
    });
    it("identifies zero without claiming it is natural",()=>{
        let dto=generateNumberSets("medium", scripted([0.0, 0.0]));
        expect(dto.correct).toBe("whole, integer, rational, real");
        expectOptions(dto);
    });
    it("identifies a non-integer",()=>{
        let dto=generateNumberSets("medium", scripted([0.0, 0.123]));
        expect(dto.correct).toBe("rational, real");
        expectOptions(dto);
    });
    it("classifies a positive integer",()=>{
        let dto=generateNumberSets("medium", scripted([0.4, 0.9]));
        expect(dto.correct).toBe("natural, whole, integer, rational, real");
        expectOptions(dto);
    });
    it("classifies zero",()=>{
        let dto=generateNumberSets("medium", scripted([0.4, 0.5]));
        expect(dto.correct).toBe("whole, integer, rational, real");
        expectOptions(dto);
    });
    it("classifies a negative integer",()=>{
        let dto=generateNumberSets("medium", scripted([0.4, 0.0]));
        expect(dto.correct).toBe("integer, rational, real");
        expectOptions(dto);
    });
    it("compares with less than, greater than and equals",()=>{
        expect(generateNumberSets("medium", scripted([0.8, 0.1, 0.9])).correct).toBe("<");
        expect(generateNumberSets("medium", scripted([0.8, 0.9, 0.1])).correct).toBe(">");
        expect(generateNumberSets("medium", scripted([0.8, 0.5, 0.5])).correct).toBe("=");
    });
});
describe("generatePercent coverage",()=>{
    let branches=["percent_of","increase","decrease","interest","markup"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generatePercent(difficulty, branchRng(index, 5, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
                expectMcq(dto);
            });
        }
    }
    it("keys a percent of a number",()=>{
        expect(generatePercent("medium", branchRng(0, 5, [0.0, 0.5])).correct).toBe("6.00");
    });
    it("keys an increase",()=>{
        expect(generatePercent("medium", branchRng(1, 5, [0.25, 0.5])).correct).toBe("78.00");
    });
    it("keys a decrease",()=>{
        expect(generatePercent("medium", branchRng(2, 5, [0.45, 0.5])).correct).toBe("50.00");
    });
    it("keys simple interest",()=>{
        let dto=generatePercent("medium", branchRng(3, 5, [0.65, 0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("simple interest");
        expectMcq(dto);
    });
    it("keys a markup",()=>{
        let dto=generatePercent("medium", branchRng(4, 5, [0.85, 0.5, 0.5]));
        expect(dto.latex).toContain("marks it up");
        expectMcq(dto);
    });
});
describe("generateProperties coverage",()=>{
    let branches=["commutative","associative","distributive","identity","inverse"];
    for(let index=0; index<branches.length; index++){
        it("selects the "+branches[index]+" property",()=>{
            let dto=generateProperties("medium", branchRng(index, 5, [0.5, 0.5, 0.5]));
            expect(dto.correct).toContain(branches[index]);
            expectOptions(dto);
        });
    }
});
describe("generateRatioProportion coverage",()=>{
    let branches=["ratio","proportion","scale","unit_rate"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generateRatioProportion(difficulty, branchRng(index, 4, [0.5, 0.5, 0.5, 0.5]));
                expectOptions(dto);
            });
        }
    }
    it("simplifies a ratio already in lowest terms",()=>{
        let dto=generateRatioProportion("medium", branchRng(0, 4, [0.5, 0.5]));
        expect(dto.correct).toBe("1:1");
        expectOptions(dto);
    });
    it("simplifies a ratio with a common factor",()=>{
        let dto=generateRatioProportion("medium", branchRng(0, 4, [0.1, 0.5]));
        expect(dto.correct).toBe("3:11");
        expect(dto.choices?.length).toBe(4);
    });
    it("solves a proportion",()=>{
        let dto=generateRatioProportion("medium", branchRng(1, 4, [0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("16");
        expect(dto.latex).toContain("Solve for x");
    });
    it("scales a map distance",()=>{
        let dto=generateRatioProportion("medium", branchRng(2, 4, [0.5, 0.5]));
        expect(dto.correct).toBe("132");
        expect(dto.latex).toContain("scale 1:6");
    });
    it("keys a unit rate to the cent",()=>{
        let dto=generateRatioProportion("medium", branchRng(3, 4, [0.5, 0.5]));
        expect(dto.correct).toBe("0.10");
        expect(dto.latex).toContain("unit price");
    });
});
describe("generateUnitConversion coverage",()=>{
    let branches=["length_us","length_metric","area","volume","multi_step"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generateUnitConversion(difficulty, branchRng(index, 5, [0.5, 0.5]));
                expectMcq(dto);
            });
        }
    }
    it("converts feet to inches",()=>{
        expect(generateUnitConversion("medium", branchRng(0, 5, [0.5, 0.0])).correct).toBe("312");
    });
    it("converts metres to centimetres",()=>{
        let dto=generateUnitConversion("medium", branchRng(1, 5, [0.5, 0.1]));
        expect(dto.correct).toBe("2600");
        expect(dto.latex).toContain("m");
    });
    it("converts square yards to square feet",()=>{
        let dto=generateUnitConversion("medium", branchRng(2, 5, [0.5, 0.5]));
        expect(dto.correct).toBe("54");
        expect(dto.latex).toContain("yd}^2");
    });
    it("converts litres to millilitres",()=>{
        let dto=generateUnitConversion("medium", branchRng(3, 5, [0.5, 0.5]));
        expect(dto.correct).toBe("3000");
        expect(dto.latex).toContain("L");
    });
    it("converts yards to inches in two steps",()=>{
        let dto=generateUnitConversion("medium", branchRng(4, 5, [0.5, 0.5]));
        expect(dto.correct).toBe("216");
        expect(dto.latex).toContain("1 yd=3 ft");
    });
});

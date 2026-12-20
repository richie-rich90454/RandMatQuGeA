/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generateQuadraticWordProblems}from"../../../modules/Algebra/GenerateQuadraticWordProblems.js";
import{generateSystemsOfInequalities}from"../../../modules/Algebra/GenerateSystemsOfInequalities.js";
import{generateAbsoluteValueEquation}from"../../../modules/Algebra/advanced/GenerateAbsoluteValueEquation.js";
import{generateAbsoluteValueInequality}from"../../../modules/Algebra/advanced/GenerateAbsoluteValueInequality.js";
import{generatePolynomialTheorems}from"../../../modules/Algebra/advanced/GeneratePolynomialTheorems.js";
import{generateExponentialEquations}from"../../../modules/Algebra/precalculus/GenerateExponentialEquations.js";
import{generateLogarithmicEquations}from"../../../modules/Algebra/precalculus/GenerateLogarithmicEquations.js";
import{generatePiecewiseFunctions}from"../../../modules/Algebra/precalculus/GeneratePiecewiseFunctions.js";
import{topicRegistry}from"../../../main/services/TopicRegistry";
import"../../../modules/Algebra/RegisterTopics";
import{seededRng}from"../../../main/core/Rng";
import{branchRng,scripted,expectOptions,expectMcq}from"../shared/ScriptRng";
const DIFFICULTIES=["easy","medium","hard"] as const;
describe("generateQuadraticWordProblems",()=>{
    let branches=["area_model","product_model","pythagorean_model","growth_and_decay"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generateQuadraticWordProblems(difficulty, branchRng(index, 4, [0.5, 0.5, 0.5]));
                expect(dto.subskill).toBe(branches[index]);
                expectMcq(dto);
            });
        }
    }
    it("draws the easy width and extra ranges",()=>{
        let dto=generateQuadraticWordProblems("easy", branchRng(0, 4, [0.0, 0.0]));
        expect(dto.correct).toBe("3");
        expect(dto.latex).toContain("area of \\( 15 \\)");
        expectMcq(dto);
    });
    it("keys the width rather than the length",()=>{
        let dto=generateQuadraticWordProblems("medium", branchRng(0, 4, [0.5, 0.5]));
        expect(dto.correct).toBe("6");
        expect(dto.latex).toContain("72");
        expectMcq(dto);
    });
    it("keys the smaller card count",()=>{
        let dto=generateQuadraticWordProblems("medium", branchRng(1, 4, [0.5, 0.5]));
        expect(dto.correct).toBe("7");
        expect(dto.latex).toContain("98");
        expectMcq(dto);
    });
    it("keys the shorter leg of a Pythagorean triple",()=>{
        let dto=generateQuadraticWordProblems("medium", branchRng(2, 4, [0.5]));
        expect(dto.correct).toBe("12");
        expect(dto.latex).toContain("20");
        expectMcq(dto);
    });
    it("keys the turning-point population",()=>{
        let dto=generateQuadraticWordProblems("medium", branchRng(3, 4, [0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("50");
        expectMcq(dto);
    });
    it("uses the hard ranges",()=>{
        let area=generateQuadraticWordProblems("hard", branchRng(0, 4, [0.99, 0.99]));
        let product=generateQuadraticWordProblems("hard", branchRng(1, 4, [0.99, 0.99]));
        let growth=generateQuadraticWordProblems("hard", branchRng(3, 4, [0.99, 0.99, 0.99]));
        expect(area.correct).toBe("16");
        expect(product.correct).toBe("18");
        expect(Number(growth.correct)).toBeGreaterThan(0);
    });
});
describe("generateSystemsOfInequalities",()=>{
    let branches=["graph_a_half_plane","find_a_feasible_point","no_overlapping_region","corner_count"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generateSystemsOfInequalities(difficulty, scripted([(index+0.5)/4, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
                expect(dto.subskill).toBe(branches[index]);
                expectOptions(dto);
            });
        }
    }
    it("keys the point inside the half-plane below the line",()=>{
        let dto=generateSystemsOfInequalities("medium", scripted([0.125, 0.1, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("(0, 0)");
        expect(dto.latex).toContain("\\le");
        expectOptions(dto);
    });
    it("keys the point inside the half-plane above the line",()=>{
        let dto=generateSystemsOfInequalities("medium", scripted([0.125, 0.9, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("(0, 7)");
        expect(dto.latex).toContain("\\ge");
        expectOptions(dto);
    });
    it("counts the feasible plotted points",()=>{
        let dto=generateSystemsOfInequalities("medium", scripted([0.375, 0.5, 0.5, 0.1, 0.9, 0.3, 0.7, 0.2, 0.8]));
        expect(dto.subskill).toBe("find_a_feasible_point");
        expect(/^\d+$/.test(dto.correct)).toBe(true);
        expectOptions(dto);
    });
    it("redraws duplicate plotted points until the budget is spent",()=>{
        let dto=generateSystemsOfInequalities("medium", scripted([0.375], 0.5));
        expect(dto.latex).toContain("(0, 0)");
        expectOptions(dto);
    });
    it("redraws a below-line point that starts outside the half-plane",()=>{
        let dto=generateSystemsOfInequalities("medium", scripted([0.125, 0.1, 0.0, 0.9, 0.9]));
        expect(dto.correct).toBe("(3, -3)");
        expectOptions(dto);
    });
    it("places every rejected point outside the printed half-plane",()=>{
        for(let seed=1; seed<=25; seed++){
            let dto=generateSystemsOfInequalities("medium", seededRng(seed));
            if(dto.subskill!=="graph_a_half_plane") continue;
            let match=/x \+ y (\\le|\\ge) (-?\d+)/.exec(dto.latex);
            expect(match).not.toBeNull();
            let below=match![1]==="\\le";
            let boundary=Number(match![2]);
            for(let choice of dto.choices as string[]){
                if(choice===dto.correct) continue;
                let parts=choice.slice(1,-1).split(", ").map(Number);
                let sum=parts[0]+parts[1];
                expect(below?sum>boundary:sum<boundary).toBe(true);
            }
            expectOptions(dto);
        }
    });
    it("keys the pair of inequalities that cannot both hold",()=>{
        let dto=generateSystemsOfInequalities("medium", scripted([0.625], 0.5));
        expect(dto.correct).toContain("x > 6 and x < 1");
        expectOptions(dto);
    });
    it("fills the candidate left-hand sides from the fallback scan",()=>{
        let dto=generateSystemsOfInequalities("medium", scripted([0.625, 0.5, 0.5, 0.0], 0.0));
        expect(dto.correct).toContain("x > 6 and x < 1");
        expectOptions(dto);
    });
    it("keys the corner count of each region family",()=>{
        let counts=["0", "2", "3", "4"];
        for(let index=0; index<4; index++){
            let dto=generateSystemsOfInequalities("medium", scripted([0.875, 0.5, 0.5, 0.5, 0.5, 0.5, (index+0.1)/4]));
            expect(dto.correct).toBe(counts[index]);
            expectOptions(dto);
        }
    });
});
describe("generateAbsoluteValueEquation",()=>{
    let branches=["single_equation","two_solutions","no_solution","check_the_answer"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generateAbsoluteValueEquation(difficulty, branchRng(index, 4, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
                expect(dto.subskill).toBe(branches[index]);
                expectOptions(dto);
            });
        }
    }
    it("keys the positive solution when the roots differ in parity",()=>{
        let dto=generateAbsoluteValueEquation("medium", branchRng(0, 4, [0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("7");
        expect(dto.latex).toContain("positive solution");
        expectOptions(dto);
    });
    it("keys the positive solution when both roots share parity",()=>{
        let dto=generateAbsoluteValueEquation("medium", branchRng(0, 4, [0.4, 0.5, 0.5]));
        expect(dto.correct).toBe("6");
        expect(dto.latex).toContain("positive solution");
        expectOptions(dto);
    });
    it("keys the sum of the two solutions",()=>{
        let dto=generateAbsoluteValueEquation("medium", branchRng(1, 4, [0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("8");
        expect(dto.latex).toContain("sum of the two solutions");
        expectOptions(dto);
    });
    it("keys the impossible equation",()=>{
        let dto=generateAbsoluteValueEquation("medium", branchRng(2, 4, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
        expect(dto.correct).toContain("| x");
        expect(dto.correct).toContain("= -");
        expectOptions(dto);
    });
    it("checks candidates when the two roots share parity",()=>{
        let dto=generateAbsoluteValueEquation("medium", branchRng(3, 4, [0.3, 0.5]));
        expect(dto.correct).toBe("4");
        expectOptions(dto);
    });
    it("keys the value that satisfies the printed equation",()=>{
        let dto=generateAbsoluteValueEquation("medium", branchRng(3, 4, [0.5, 0.5]));
        let target=Number(/= (-?\d+) \\\)/.exec(dto.latex)?.[1]);
        let key=Number(dto.correct);
        let inside=/\\\( \| (.*?) \|/.exec(dto.latex)?.[1] as string;
        let slope=Number(/^(-?\d*)x/.exec(inside)?.[1]||1);
        let constant=Number((inside.match(/x ([+-]) (\d+)/)||[]).slice(1).join("")||0);
        expect(Math.abs(slope*key+constant)).toBe(target);
        expectOptions(dto);
    });
});
describe("generateAbsoluteValueInequality",()=>{
    let branches=["single_inequality","compound_inequality","always_true","interval_answer"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generateAbsoluteValueInequality(difficulty, branchRng(index, 4, [0.5, 0.5, 0.5, 0.5, 0.5]));
                expect(dto.subskill).toBe(branches[index]);
                expectOptions(dto);
            });
        }
    }
    it("keys the greatest whole number in a closed interval",()=>{
        let dto=generateAbsoluteValueInequality("medium", branchRng(0, 4, [0.5]));
        expect(dto.correct).toBe("9");
        expect(dto.latex).toContain("greatest whole number");
        expectOptions(dto);
    });
    it("sums non-negative whole numbers when the two endpoints share parity",()=>{
        let dto=generateAbsoluteValueInequality("medium", branchRng(1, 4, [0.5, 0.4]));
        expect(dto.correct).toBe("10");
        expectOptions(dto);
    });
    it("keys the sum of the non-negative whole numbers in an open interval",()=>{
        let dto=generateAbsoluteValueInequality("medium", branchRng(1, 4, [0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("15");
        expect(dto.latex).toContain("sum of all the whole-number values");
        expectOptions(dto);
    });
    it("keys the largest bound true for every real number",()=>{
        let dto=generateAbsoluteValueInequality("medium", branchRng(2, 4, [0.5]));
        expect(dto.correct).toBe("0");
        expect(dto.latex).toContain("every real number");
        expectOptions(dto);
    });
    it("keys the open interval and its inequality alternate",()=>{
        let dto=generateAbsoluteValueInequality("medium", branchRng(3, 4, [0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("(-4, 6)");
        expect(dto.alternate).toBe("-4 < x < 6");
        expectOptions(dto);
    });
});
describe("generatePolynomialTheorems",()=>{
    let branches=["remainder_by_theorem","factor_by_theorem","synthetic_check","possible_roots"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generatePolynomialTheorems(difficulty, branchRng(index, 4, [0.5, 0.5, 0.5, 0.5]));
                expect(dto.subskill).toBe(branches[index]);
                expectOptions(dto);
            });
        }
    }
    it("keys a remainder of zero for the known root",()=>{
        let dto=generatePolynomialTheorems("medium", branchRng(0, 4, [0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("0");
        expect(dto.latex).toContain("remainder");
        expectOptions(dto);
    });
    it("keys the known linear factor",()=>{
        let dto=generatePolynomialTheorems("medium", branchRng(1, 4, [0.5, 0.5, 0.5]));
        expect(dto.correct).toMatch(/^\(x [+-] \d+\)$/);
        expectOptions(dto);
    });
    it("keys the second synthetic-division entry",()=>{
        let dto=generatePolynomialTheorems("medium", branchRng(2, 4, [0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("synthetic division");
        expect(Number(dto.correct)).toBeGreaterThanOrEqual(0);
        expectOptions(dto);
    });
    it("keys the known root among four candidates",()=>{
        let dto=generatePolynomialTheorems("medium", branchRng(3, 4, [0.5, 0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("is a root");
        expectOptions(dto);
    });
    it("renders negative coefficients and signs",()=>{
        let dto=generatePolynomialTheorems("medium", branchRng(0, 4, [0.0, 0.0, 0.0]));
        expect(dto.latex).toContain("P(x)");
        expectOptions(dto);
    });
});
describe("generateExponentialEquations",()=>{
    let branches=["same_base","different_base","growth_model","decay_model"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generateExponentialEquations(difficulty, branchRng(index, 4, [0.5, 0.5, 0.5, 0.5, 0.5]));
                expect(dto.subskill).toBe(branches[index]);
                expectOptions(dto);
            });
        }
    }
    it("writes a zero shift as x",()=>{
        let dto=generateExponentialEquations("medium", scripted([0.125, 0.5, 0.4, 0.5]));
        expect(dto.latex).toContain("5^{x}");
        expect(dto.latex).not.toContain("x+");
        expect(dto.latex).not.toContain("x-");
        expectOptions(dto);
    });
    it("writes a positive shift as x plus it",()=>{
        let dto=generateExponentialEquations("medium", scripted([0.125, 0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("x+1");
        expectOptions(dto);
    });
    it("writes a negative shift as x minus it",()=>{
        let dto=generateExponentialEquations("medium", scripted([0.125, 0.5, 0.0, 0.5]));
        expect(dto.latex).toContain("x-4");
        expectOptions(dto);
    });
    it("renders each fractional alternate for a different base",()=>{
        let cases: [number, number, string][]=[
            [0.0, 0.4, "1/2"],
            [0.0, 0.5833, "-1/2"],
            [0.3, 0.4, "3/2"],
            [0.3, 0.9167, "-3/2"],
            [0.55, 0.4, "2"]
        ];
        for(let [shapeDraw, shiftDraw, alternate] of cases){
            let dto=generateExponentialEquations("medium", scripted([0.375, 0.5, shapeDraw, shiftDraw]));
            expect(dto.alternate).toBe(alternate);
            expectOptions(dto);
        }
    });
    it("describes half and quarter decay",()=>{
        let half=generateExponentialEquations("medium", scripted([0.875, 0.0, 0.5, 0.5, 0.5]));
        let quarter=generateExponentialEquations("medium", scripted([0.875, 0.9, 0.5, 0.5, 0.5]));
        expect(half.latex).toContain("half of it");
        expect(quarter.latex).toContain("a quarter of it");
    });
});
describe("generateLogarithmicEquations",()=>{
    let branches=["one_to_one_property","extraneous_root","combine_logarithms","change_of_base"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generateLogarithmicEquations(difficulty, branchRng(index, 4, [0.5, 0.5, 0.5, 0.5]));
                expect(dto.subskill).toBe(branches[index]);
                expectMcq(dto);
            });
        }
    }
    it("equates the arguments of one base",()=>{
        let dto=generateLogarithmicEquations("medium", branchRng(0, 4, [0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("\\log_");
        expect(dto.correct).toBe("8");
        expectMcq(dto);
    });
    it("rejects the negative root of the combined logarithm",()=>{
        let dto=generateLogarithmicEquations("medium", branchRng(1, 4, [0.0]));
        expect(dto.correct).toBe("2");
        expect(dto.latex).toContain("must be discarded");
        expectMcq(dto);
    });
    it("keys the difference of two logarithms",()=>{
        let dto=generateLogarithmicEquations("medium", branchRng(2, 4, [0.5, 0.5, 0.5]));
        expect(dto.latex).toContain("\\log_");
        expect(dto.correct).toBe("3");
        expectMcq(dto);
    });
    it("rounds a change of base to the hundredth",()=>{
        let dto=generateLogarithmicEquations("medium", branchRng(3, 4, [0.0, 0.0]));
        expect(dto.correct).toBe("0.63");
        expect(dto.expectedFormat).toContain("hundredth");
        expectMcq(dto);
    });
});
describe("generatePiecewiseFunctions",()=>{
    let branches=["evaluate_a_branch","find_the_boundary","absolute_value_form","match_the_graph"];
    for(let index=0; index<branches.length; index++){
        for(let difficulty of DIFFICULTIES){
            it("selects "+branches[index]+" at "+difficulty,()=>{
                let dto=generatePiecewiseFunctions(difficulty, branchRng(index, 4, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
                expect(dto.subskill).toBe(branches[index]);
                expectOptions(dto);
            });
        }
    }
    it("evaluates the first, middle and last pieces",()=>{
        for(let which=0; which<3; which++){
            let dto=generatePiecewiseFunctions("medium", scripted([0.125, 0.5, 0.5, 0.1, 0.5, 0.5, 0.5, 0.5, 0.5, (which+0.5)/3]));
            expect(dto.solution?.[0]).toContain(["first", "middle", "last"][which]);
            expectOptions(dto);
        }
    });
    it("renders a zero slope and a zero constant",()=>{
        let dto=generatePiecewiseFunctions("medium", scripted([0.125], 0.5));
        expect(dto.latex).toContain("f(x)=");
        expectOptions(dto);
    });
    it("renders a unit slope and a positive constant",()=>{
        let dto=generatePiecewiseFunctions("medium", scripted([0.125, 0.5, 0.5, 0.3, 0.3, 0.3, 0.9, 0.9, 0.9, 0.5]));
        expect(dto.latex).toContain(" + ");
        expectOptions(dto);
    });
    it("renders a negative constant",()=>{
        let dto=generatePiecewiseFunctions("medium", scripted([0.125, 0.5, 0.5, 0.7, 0.7, 0.7, 0.1, 0.1, 0.1, 0.5]));
        expect(dto.latex).toContain(" - ");
        expectOptions(dto);
    });
    it("makes the two lines differ in slope at the join",()=>{
        let dto=generatePiecewiseFunctions("medium", branchRng(1, 4, [0.5, 0.5, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("2");
        expect(dto.latex).toContain("meet at a single point");
        expectOptions(dto);
    });
    it("redraws an equal slope at the join",()=>{
        let dto=generatePiecewiseFunctions("medium", branchRng(1, 4, [0.5, 0.5, 0.5, 0.5, 0.0]));
        expect(dto.subskill).toBe("find_the_boundary");
        expectOptions(dto);
    });
    it("redraws an equal slope of one as the other slope",()=>{
        let dto=generatePiecewiseFunctions("medium", branchRng(1, 4, [0.0, 0.0, 0.0, 0.5]));
        expect(dto.correct).toBe("-3");
        expect(dto.latex).toContain("2x");
        expectOptions(dto);
    });
    it("renders a V with a zero vertex and unit arms",()=>{
        let dto=generatePiecewiseFunctions("medium", scripted([0.625, 0.38, 0.4167, 0.0, 0.5]));
        expect(dto.correct).toBe("f(x) = |x|");
        expectOptions(dto);
    });
    it("renders a V with a negative vertex and a negative height",()=>{
        let dto=generatePiecewiseFunctions("medium", scripted([0.625, 0.0, 0.0, 0.5, 0.5]));
        expect(dto.correct).toContain("+ 4");
        expect(dto.correct).toContain(" - 5");
        expectOptions(dto);
    });
    it("keeps a negative slope's minus sign in the printed piece",()=>{
        let dto=generatePiecewiseFunctions("medium", ()=>0);
        expect(dto.subskill).toBe("evaluate_a_branch");
        expect(dto.latex).toContain("-3x - 6");
        expect(dto.correct).toBe("3");
        expectOptions(dto);
    });
    it("reads a graph with a corner",()=>{
        let dto=generatePiecewiseFunctions("medium", branchRng(3, 4, [0.5, 0.5, 0.5, 0.5, 0.5]));
        expect(dto.correct).toBe("7");
        expect(dto.latex).toContain("corner");
        expectOptions(dto);
    });
});
describe("Algebra RegisterTopics",()=>{
    it("registers every algebra topic with the algebra scope",()=>{
        let ids=["fraction", "percent", "ratio", "unit_conv", "expr_eval", "number_sets", "properties", "order_ops", "root", "log", "exp", "fact", "ser", "real_ops", "cartesian", "circle_eq", "linear_special", "rational_eq", "poly_ineq", "func_props", "basic_funcs", "func_ops", "inverse_funcs", "transformations", "power_model", "poly_end", "synth_div", "complex_zeros", "rational_analysis", "logistic", "exp_model", "log_model", "finance", "linear_word", "radical_simplify", "radical_eq", "rational_exp", "exp_rules", "sci_notation", "complex_basic", "variation", "linear_eq", "quadratic_eq", "linear_ineq", "quadratic_ineq", "rational_ineq", "system2x2", "poly_ops", "poly_div", "factoring", "func_concepts", "linear_graph", "nonlinear_graph", "abs_eq", "abs_ineq", "exp_eq", "log_eq", "piecewise", "polynomial_theorems", "quadratic_word", "system_ineq"];
        for(let id of ids){
            expect(topicRegistry.getTopic(id)?.scope).toBe("algebra");
        }
        expect(topicRegistry.getScopeCount("algebra")).toBe(ids.length);
    });
    it("points each topic at its generator",()=>{
        expect(topicRegistry.getTopic("quadratic_word")?.fn).toBe("generateQuadraticWordProblems");
        expect(topicRegistry.getTopic("system_ineq")?.fn).toBe("generateSystemsOfInequalities");
        expect(topicRegistry.getTopic("exp_eq")?.fn).toBe("generateExponentialEquations");
        expect(topicRegistry.getTopic("log_eq")?.fn).toBe("generateLogarithmicEquations");
        expect(topicRegistry.getTopic("piecewise")?.fn).toBe("generatePiecewiseFunctions");
        expect(topicRegistry.getTopic("polynomial_theorems")?.fn).toBe("generatePolynomialTheorems");
        expect(topicRegistry.getTopic("abs_eq")?.fn).toBe("generateAbsoluteValueEquation");
        expect(topicRegistry.getTopic("abs_ineq")?.fn).toBe("generateAbsoluteValueInequality");
    });
});

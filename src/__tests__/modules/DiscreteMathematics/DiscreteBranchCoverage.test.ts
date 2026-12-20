/**
 * @vitest-environment jsdom
 * @file Branch coverage for the discrete mathematics generators: every subskill,
 * the bounded-rejection fallbacks, and the exported helpers the generators rely on.
 */
import{describe,it,expect}from"vitest";
import type{RngFn}from"../../../types/global";
import{generateCountingPrinciples,wrongIntegers}from"../../../modules/DiscreteMathematics/GenerateCountingPrinciples";
import{generateProbabilityRules,fractionChoices}from"../../../modules/DiscreteMathematics/GenerateProbabilityRules";
import{negateToLetters}from"../../../modules/DiscreteMathematics/GenerateLogicEquivalences";
import{generateDivisibility,factorize,divisorCount,divisorSum}from"../../../modules/DiscreteMathematics/GenerateDivisibility";
import{generateGcdLcm,euclidChain}from"../../../modules/DiscreteMathematics/GenerateGcdLcm";
import{generateModular,residue,multiplicativeOrder}from"../../../modules/DiscreteMathematics/GenerateModular";
import{generateBooleanAlgebra}from"../../../modules/DiscreteMathematics/GenerateBooleanAlgebra";
import{generateCountingAdvanced}from"../../../modules/DiscreteMathematics/GenerateCountingAdvanced";
import{generateGraphBasics,oddDegreeCount,girth,connectedGraph,cycleGraph,degreeSequence}from"../../../modules/DiscreteMathematics/GenerateGraphBasics";
import{generateGraphColoring}from"../../../modules/DiscreteMathematics/GenerateGraphColoring";
import{generateGraphEuler}from"../../../modules/DiscreteMathematics/GenerateGraphEuler";
import{generateSpanningTrees}from"../../../modules/DiscreteMathematics/GenerateSpanningTrees";
import{generateMathematicalInduction,generateBinomialTheorem,generateSequenceLimit,generateInfiniteGeometricSeries}from"../../../modules/DiscreteMathematics/DiscreteSequenceSeries";
import{generateStatistics}from"../../../modules/DiscreteMathematics/DiscreteStatistics";
import{generateDataAnalysis,mean,sampleStdDev,drawPoints,slopeOf}from"../../../modules/DiscreteMathematics/GenerateDataAnalysis";
import{factorial,nCr}from"../../../modules/DiscreteMathematics/DiscreteUtils";
import{atom,neg,conj,disj,formulaArgs,renderFormula,countTrueStatements,generatePropositionalLogic}from"../../../modules/DiscreteMathematics/GeneratePropositionalLogic";
import{generateRecurrenceRelations}from"../../../modules/DiscreteMathematics/GenerateRecurrenceRelations";
import{generateRelations}from"../../../modules/DiscreteMathematics/GenerateRelations";
import{generateSetOperations}from"../../../modules/DiscreteMathematics/GenerateSetOperations";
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
function expectDto(dto: {latex: string, correct: string, choices?: string[]}): void{
    expect(typeof dto.latex).toBe("string");
    expect(dto.latex.length).toBeGreaterThan(0);
    expect(typeof dto.correct).toBe("string");
    expect(dto.correct.length).toBeGreaterThan(0);
    if((dto.choices?.length??0)>0) expect(dto.choices).toContain(dto.correct);
}
describe("counting principles subskills",()=>{
    let types=["multiplication_rule","addition_rule","permutation_restriction","combination_restriction","arrangement_repeats","shared_property"];
    for(let index=0;index<types.length;index++){
        it(`draws the ${types[index]} branch`,()=>{
            let dto=generateCountingPrinciples("medium", scripted([choose(index,types.length)],0.3));
            expect(dto.subskill).toBe(types[index]);
            expectDto(dto);
        });
    }
    it("draws all three permutation restrictions",()=>{
        for(let flavor=0;flavor<3;flavor++){
            let dto=generateCountingPrinciples("medium", scripted([choose(2,6),0.3,choose(flavor,3)],0.3));
            expect(dto.subskill).toBe("permutation_restriction");
        }
    });
    it("draws the included and excluded committee",()=>{
        for(let included of [0.2,0.8]){
            let dto=generateCountingPrinciples("medium", scripted([choose(3,6),0.3,0.3,included],0.3));
            expect(dto.subskill).toBe("combination_restriction");
        }
    });
    it("draws every repeated-letter word set",()=>{
        for(let difficulty of ["easy","medium","hard"]){
            let dto=generateCountingPrinciples(difficulty, scripted([choose(4,6),0.1],0.1));
            expect(dto.subskill).toBe("arrangement_repeats");
        }
    });
    it("tops up the options when the word only yields two distinct wrong counts",()=>{
        let dto=generateCountingPrinciples("medium", scripted([choose(4,6),choose(3,4)],0.3));
        expect(dto.subskill).toBe("arrangement_repeats");
        expect(dto.choices).toHaveLength(4);
        expect(dto.choices).toContain(dto.correct);
    });
    it("draws both shared-property wordings",()=>{
        for(let pick of [0.2,0.8]){
            let dto=generateCountingPrinciples("easy", scripted([choose(5,6),0.3,0.3,pick],0.3));
            expect(dto.subskill).toBe("shared_property");
        }
    });
    it("draws the easy and hard multiplication bounds",()=>{
        for(let difficulty of ["easy","hard"]){
            let dto=generateCountingPrinciples(difficulty, scripted([choose(0,6)],0.9));
            expect(dto.subskill).toBe("multiplication_rule");
        }
    });
    it("draws the permutation and combination bounds at easy and hard",()=>{
        for(let difficulty of ["easy","hard"]){
            for(let index of [2,3,5]){
                let dto=generateCountingPrinciples(difficulty, scripted([choose(index,6)],0.3));
                expectDto(dto);
            }
        }
    });
    it("stays well-formed across two hundred seeds",()=>{
        for(let seed=0;seed<200;seed++){
            for(let difficulty of ["easy","medium","hard"]){
                expectDto(generateCountingPrinciples(difficulty, seededRng(seed)));
            }
        }
    });
});
describe("probability rules subskills",()=>{
    let types=["conditional_table","total_probability","bayes","independence_statement","expected_value"];
    for(let index=0;index<types.length;index++){
        it(`draws the ${types[index]} branch`,()=>{
            let dto=generateProbabilityRules("medium", scripted([choose(index,types.length)],0.3));
            expect(dto.subskill).toBe(types[index]);
            expectDto(dto);
        });
    }
    it("draws the bayes branch at easy and hard",()=>{
        for(let difficulty of ["easy","hard"]){
            let dto=generateProbabilityRules(difficulty, scripted([choose(2,5)],0.3));
            expect(dto.subskill).toBe("bayes");
            expectDto(dto);
        }
    });
    it("draws both independence outcomes",()=>{
        for(let independent of [0.2,0.8]){
            let dto=generateProbabilityRules("medium", scripted([choose(3,5),0.3,0.3,independent],0.3));
            expect(dto.subskill).toBe("independence_statement");
            expectDto(dto);
        }
    });
    it("stays well-formed across two hundred seeds",()=>{
        for(let seed=0;seed<200;seed++){
            for(let difficulty of ["easy","medium","hard"]){
                expectDto(generateProbabilityRules(difficulty, seededRng(seed)));
            }
        }
    });
});
describe("number theory subskills",()=>{
    it("factorises, counts divisors and sums them",()=>{
        expect(factorize(12)).toEqual([2,2,3]);
        expect(divisorCount(12)).toBe(6);
        expect(divisorSum(12)).toBe(28);
        expect(divisorCount(1)).toBe(1);
        expect(divisorSum(1)).toBe(1);
    });
    let divisibilityTypes=["is_divisible","which_divisible","how_many_divisible","divisor_count","remainder"];
    for(let index=0;index<divisibilityTypes.length;index++){
        it(`draws the ${divisibilityTypes[index]} branch`,()=>{
            let dto=generateDivisibility("medium", scripted([choose(index,divisibilityTypes.length)],0.3));
            expect(dto.latex).not.toBe("");
            expectDto(dto);
        });
    }
    it("draws the easy and hard divisibility bounds",()=>{
        for(let difficulty of ["easy","hard"]){
            let dto=generateDivisibility(difficulty, scripted([choose(3,5)],0.3));
            expect(dto.latex).not.toBe("");
            expectDto(dto);
        }
    });
    it("checks every divisibility rule",()=>{
        for(let divisorIndex=0;divisorIndex<7;divisorIndex++){
            let dto=generateDivisibility("hard", scripted([choose(0,5),choose(divisorIndex,7),0.7],0.3));
            expect(dto.latex).toContain("divisible");
            expectDto(dto);
        }
    });
    it("draws the easy and hard polynomial-degree bounds",()=>{
        for(let difficulty of ["easy","hard"]){
            expectDto(generateGcdLcm(difficulty, scripted([choose(0,5)],0.3)));
        }
    });
    it("walks the Euclidean chain and stops at zero",()=>{
        expect(euclidChain(12,8)).toEqual([4,0]);
        expect(euclidChain(7,0)).toEqual([]);
        expect(euclidChain(-12,8)).toEqual([4,0]);
    });
    it("falls back to a fixed pair when every gcd draw is equal",()=>{
        let dto=generateGcdLcm("easy", scripted([choose(0,5)],0.5));
        expect(dto.latex).toContain("greatest common divisor");
        expectDto(dto);
    });
    it("rejects an equal pair in the Euclid step",()=>{
        let dto=generateGcdLcm("easy", scripted([choose(3,5),0,0.98],0.3));
        expect(dto.subskill).toBeUndefined();
        expect(dto.correct).toBe("0");
    });
    it("handles a zero remainder by dividing by three",()=>{
        let dto=generateGcdLcm("easy", scripted([choose(3,5),0,0],0.3));
        expect(dto.correct).toBe("0");
    });
    it("corrects the other value when the gcd is wrong or the pair is equal",()=>{
        let dto=generateGcdLcm("medium", scripted([choose(2,5)],0.5));
        expect(dto.latex).toContain("least common multiple");
        expectDto(dto);
    });
    it("computes residues and multiplicative orders",()=>{
        expect(residue(-1,5)).toBe(4);
        expect(residue(7,5)).toBe(2);
        expect(multiplicativeOrder(2,4)).toBe(0);
        expect(multiplicativeOrder(2,1)).toBe(0);
        expect(multiplicativeOrder(3,7)).toBe(6);
    });
    let modularTypes=["remainder","solve_congruence","last_digit","congruence_class","divisible_by"];
    for(let index=0;index<modularTypes.length;index++){
        it(`draws the ${modularTypes[index]} modular branch`,()=>{
            let dto=generateModular("medium", scripted([choose(index,modularTypes.length)],0.3));
            expect(dto.latex).not.toBe("");
            expectDto(dto);
        });
    }
});
describe("boolean and counting advanced subskills",()=>{
    let booleanTypes=["simplify_an_expression","equivalence_to_a_truth_table","minimize_by_consensus","gate_implementation"];
    for(let index=0;index<booleanTypes.length;index++){
        it(`draws the ${booleanTypes[index]} branch`,()=>{
            let dto=generateBooleanAlgebra("medium", scripted([choose(index,booleanTypes.length)],0.3));
            expect(dto.subskill).toBe(booleanTypes[index]);
            expectDto(dto);
        });
    }
    let advancedTypes=["derangements","catalan_numbers","multinomial_count","stars_and_bars"];
    for(let index=0;index<advancedTypes.length;index++){
        it(`draws the ${advancedTypes[index]} branch`,()=>{
            let dto=generateCountingAdvanced("medium", scripted([choose(index,advancedTypes.length)],0.3));
            expect(dto.subskill).toBe(advancedTypes[index]);
            expectDto(dto);
        });
    }
    it("draws the star-and-bars bounds at every difficulty",()=>{
        for(let difficulty of ["easy","hard"]){
            let dto=generateCountingAdvanced(difficulty, scripted([choose(3,4),0.3,0.3],0.3));
            expect(dto.subskill).toBe("stars_and_bars");
        }
    });
});
describe("graph subskills",()=>{
    let graphTypes=["degree_of_a_vertex","a_walk_or_path","cycles","connectivity"];
    for(let index=0;index<graphTypes.length;index++){
        it(`draws the ${graphTypes[index]} graph branch`,()=>{
            let dto=generateGraphBasics("medium", scripted([choose(index,graphTypes.length)],0.3));
            expect(dto.subskill).toBe(graphTypes[index]);
            expectDto(dto);
        });
    }
    it("counts odd degrees and reports a girth",()=>{
        expect(oddDegreeCount(cycleGraph(4))).toBe(0);
        expect(degreeSequence(cycleGraph(4))).toEqual([2,2,2,2]);
        expect(girth(cycleGraph(4))).toBe(4);
        expect(girth(connectedGraph(4, ()=>(0.3), 0))).toBeGreaterThanOrEqual(0);
    });
    let coloringTypes=["two_color_test","three_coloring","four_color_theorem","bipartite_equals_two_colorable"];
    for(let index=0;index<coloringTypes.length;index++){
        it(`draws the ${coloringTypes[index]} coloring branch`,()=>{
            let dto=generateGraphColoring("medium", scripted([choose(index,coloringTypes.length)],0.3));
            expect(dto.subskill).toBe(coloringTypes[index]);
            expectDto(dto);
        });
    }
    it("draws the coloring bounds at easy and hard",()=>{
        for(let difficulty of ["easy","hard"]){
            let dto=generateGraphColoring(difficulty, scripted([choose(3,4)],0.3));
            expect(dto.subskill).toBe("bipartite_equals_two_colorable");
        }
    });
    let eulerTypes=["euler_path","euler_circuit","hamilton_path","bipartite_by_odd_degree"];
    for(let index=0;index<eulerTypes.length;index++){
        it(`draws the ${eulerTypes[index]} Euler branch`,()=>{
            let dto=generateGraphEuler("medium", scripted([choose(index,eulerTypes.length)],0.3));
            expect(dto.subskill).toBe(eulerTypes[index]);
            expectDto(dto);
        });
    }
    it("draws the Euler bounds at easy and hard",()=>{
        for(let difficulty of ["easy","hard"]){
            let dto=generateGraphEuler(difficulty, scripted([choose(2,4)],0.3));
            expect(dto.subskill).toBe("hamilton_path");
        }
    });
    let treeTypes=["count_the_trees","kruskal_reasoning","minimum_spanning_tree","removing_a_cycle"];
    for(let index=0;index<treeTypes.length;index++){
        it(`draws the ${treeTypes[index]} spanning-tree branch`,()=>{
            let dto=generateSpanningTrees("medium", scripted([choose(index,treeTypes.length)],0.3));
            expect(dto.subskill).toBe(treeTypes[index]);
            expectDto(dto);
        });
    }
    it("draws the spanning-tree bounds at easy and hard",()=>{
        for(let difficulty of ["easy","hard"]){
            for(let index=0;index<treeTypes.length;index++){
                let dto=generateSpanningTrees(difficulty, scripted([choose(index,4)],0.3));
                expect(dto.subskill).toBe(treeTypes[index]);
            }
        }
    });
});
describe("sequences, statistics and data analysis",()=>{
    it("draws the induction branches for all three formulas",()=>{
        for(let difficulty of ["easy","medium","hard"]){
            for(let typePick of [0.2,0.8]){
                expectDto(generateMathematicalInduction(difficulty, scripted([typePick],0.3)));
            }
        }
    });
    it("draws the induction branches for the second and third formulas at hard",()=>{
        for(let formulaPick of [0.2,0.8]){
            expectDto(generateMathematicalInduction("hard", scripted([formulaPick],0.3)));
        }
    });
    it("draws the binomial expansion and coefficient branches",()=>{
        for(let typePick of [0.2,0.8]){
            expectDto(generateBinomialTheorem("medium", scripted([0.3,typePick,0.3,0.3],0.2)));
        }
    });
    it("draws the binomial expansion at easy and hard",()=>{
        for(let difficulty of ["easy","hard"]){
            for(let typePick of [0.2,0.8]){
                expectDto(generateBinomialTheorem(difficulty, scripted([0.3,typePick],0.3)));
            }
        }
    });
    it("draws the sequence-limit branches",()=>{
        for(let difficulty of ["easy","medium","hard"]){
            for(let typePick of [0.2,0.8]){
                expectDto(generateSequenceLimit(difficulty, scripted([typePick],0.3)));
            }
        }
    });
    it("draws the infinite geometric series at every difficulty",()=>{
        for(let difficulty of ["easy","medium","hard"]){
            expectDto(generateInfiniteGeometricSeries(difficulty, scripted([0.3,0.3],0.3)));
        }
    });
    it("draws every statistics branch",()=>{
        let types=["mean","median","mode","range","stem_leaf","box_plot","standard_deviation"];
        for(let index=0;index<types.length;index++){
            let dto=generateStatistics("medium", scripted([choose(index,types.length)],0.3));
            expectDto(dto);
        }
    });
    it("returns zero for the mean and deviation of too little data",()=>{
        expect(mean([])).toBe(0);
        expect(sampleStdDev([])).toBe(0);
        expect(sampleStdDev([5])).toBe(0);
    });
    it("uses a unit deviation when the sample is constant",()=>{
        let dto=generateDataAnalysis("medium", scripted([choose(0,6)],0.5));
        expect(dto.latex).toContain("z-score");
        expectDto(dto);
    });
    it("draws every data-analysis branch",()=>{
        let types=["z_score","percentile","regression_slope","regression_predict","deviation","quartile"];
        for(let index=0;index<types.length;index++){
            let dto=generateDataAnalysis("hard", scripted([choose(index,types.length)],0.3));
            expectDto(dto);
        }
    });
    it("computes factorials, including the negative domain",()=>{
        expect(factorial(0)).toBe(1);
        expect(factorial(5)).toBe(120);
        expect(Number.isNaN(factorial(-1))).toBe(true);
    });
});
describe("logic and relations",()=>{
    let logicTypes=["value_of_a_statement","and_or_not","truth_table","compound_statement"];
    for(let index=0;index<logicTypes.length;index++){
        it(`draws the ${logicTypes[index]} logic branch`,()=>{
            let dto=generatePropositionalLogic("medium", scripted([choose(index,logicTypes.length),0.3],0.3));
            expect(dto.subskill).toBe(logicTypes[index]);
            expectDto(dto);
        });
    }
    it("builds and evaluates compound formulas",()=>{
        let formula=disj([atom("p"),neg(conj([atom("q"),atom("r")]))]);
        expect(renderFormula(formula)).toContain("p");
        expect(formulaArgs(atom("p"))).toEqual([atom("p")]);
        expect(formulaArgs(conj([atom("p"),atom("q")]))).toHaveLength(2);
    });
    it("draws a two-letter truth table",()=>{
        let dto=generatePropositionalLogic("easy", scripted([choose(2,4)],0.3));
        expect(dto.subskill).toBe("truth_table");
        expectDto(dto);
    });
    it("counts the true statements among a pool",()=>{
        let pool=[atom("p"),neg(atom("p")),atom("q")];
        let values=new Map<string, boolean>([["p",true],["q",false]]);
        expect(countTrueStatements([renderFormula(pool[0] as any),"not in pool"],pool,values)).toBe(1);
        expect(countTrueStatements([renderFormula(neg(atom("p")))],pool,values)).toBe(0);
    });
    it("draws every relation branch",()=>{
        let types=["check_reflexive","check_symmetric","check_transitive","equivalence_class"];
        for(let index=0;index<types.length;index++){
            let dto=generateRelations("medium", scripted([choose(index,types.length)],0.3));
            expect(dto.subskill).toBe(types[index]);
            expectDto(dto);
        }
    });
    it("draws every set-operation branch",()=>{
        let types=["union","intersection","complement","difference"];
        for(let index=0;index<types.length;index++){
            let dto=generateSetOperations("medium", scripted([choose(index,types.length)],0.3));
            expect(dto.subskill).toBe(types[index]);
            expectDto(dto);
        }
    });
    it("draws the set-operation bounds at easy and hard",()=>{
        for(let difficulty of ["easy","hard"]){
            let dto=generateSetOperations(difficulty, scripted([choose(0,4)],0.3));
            expect(dto.subskill).toBe("union");
        }
    });
    it("draws every recurrence branch",()=>{
        let types=["constant_recurrence","first_order_linear","find_an_explicit_form","growth_behavior"];
        for(let index=0;index<types.length;index++){
            let dto=generateRecurrenceRelations("medium", scripted([choose(index,types.length)],0.3));
            expect(dto.subskill).toBe(types[index]);
            expectDto(dto);
        }
        expect(nCr(5,2)).toBe(10);
    });
    it("keeps fallback wrong counts distinct from candidates already chosen",()=>{
        expect(wrongIntegers(10,[11,10,12])).toEqual(["11","12","9"]);
    });
    it("pushes a negation through a nested NOT and a conjunction",()=>{
        expect(negateToLetters(neg(atom("p")))).toEqual(atom("p"));
        let result=negateToLetters(neg(conj([atom("p"), atom("q")])));
        expect(result.kind).toBe("and");
    });
    it("skips fallback fractions already offered as candidates",()=>{
        let out=fractionChoices({n:1,d:2},[{n:1,d:1},{n:0,d:3}],()=>0.5);
        expect(out).toHaveLength(3);
        expect(new Set(out).size).toBe(3);
    });
    it("repairs collapsed x values and keys a zero-denominator slope",()=>{
        let low=drawPoints(()=>0.1,4,1,3);
        expect(low[low.length-1].x).toBe(3);
        let high=drawPoints(()=>0.9,4,1,3);
        expect(high[high.length-1].x).toBe(1);
        expect(slopeOf([{x:2,y:1},{x:2,y:5}])).toBe(0);
    });
});

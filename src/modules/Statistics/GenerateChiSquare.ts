/**
 * @file Chi-square procedures.
 * @description The goodness-of-fit statistic, an expected count in a two-way
 * table, the degrees of freedom, and a p-value. Counts are drawn first and every
 * statistic is computed from those printed counts, with the p-value taken
 * through the shared chi-square CDF.
 */
import type{RngFn, HintLadder, QuestionDto}from"../../types/global";
import{fmt, roundTo}from"../shared/Numeric";
import{randInt, pick}from"../shared/Random";
import{numberOptions}from"../shared/Options.js";
import{chiSquareCdf}from"../../main/statistics/Distributions";
import{hintLadder}from"./StatUtils";

/** The expected proportions of the goodness-of-fit example. */
const PROPORTIONS=[0.1, 0.2, 0.3, 0.4];

/**
 * Generates one chi-square question.
 * @param difficulty - Difficulty name; widens the counts as it rises.
 * @param rng - The injected random source.
 * @returns The question.
 */
export function generateChiSquare(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let branches=["goodness_of_fit", "expected_count", "degrees_of_freedom", "p_value"];
    let branch=pick(rng, branches);
    let correct="";
    let latex="";
    let expectedFormat="Enter a decimal to 3 places";
    let choices: string[]=[];
    let display="";
    let subskill=branch;
    let solution: string[]=[];
    let misconception: string|undefined;
    let hints: HintLadder=hintLadder("Read the prompt.", "Set up the table.", "Apply the formula.", "See the solution.");
    switch(branch){
        case "goodness_of_fit":{
            let n=randInt(rng, 100, difficulty==="hard"?500:300);
            let observed=PROPORTIONS.map(proportion=>Math.max(0, Math.round(n*proportion)+randInt(rng, -12, 12)));
            observed[3]=Math.max(0, n-(observed[0]+observed[1]+observed[2]));
            let statistic=0;
            for(let i=0; i<PROPORTIONS.length; i++){
                let expected=n*PROPORTIONS[i];
                statistic+=(observed[i]-expected)*(observed[i]-expected)/expected;
            }
            statistic=roundTo(statistic, 3);
            correct=fmt(statistic, 3);
            latex=`A sample of \\( n=${n} \\) is classified into four categories with expected proportions 0.1, 0.2, 0.3 and 0.4. The observed counts are ${observed.join(", ")}. What is the chi-square statistic?`;
            choices=numberOptions(statistic, [observed.reduce((a, b)=>a+Math.abs(b-n*0.25), 0), roundTo(statistic+2, 3), 3], 3);
            display=correct;
            solution=[`The expected counts are ${PROPORTIONS.map(proportion=>fmt(n*proportion, 1)).join(", ")}.`, `Add (observed - expected) squared over expected for each category.`, `The statistic is ${correct}.`];
            hints=hintLadder("Find each expected count.", "Subtract expected from observed.", "Square, divide by expected, and add.", `The statistic is ${correct}.`);
            break;
        }
        case "expected_count":{
            let cells: number[][]=[[randInt(rng, 10, 40), randInt(rng, 10, 40), randInt(rng, 10, 40)], [randInt(rng, 10, 40), randInt(rng, 10, 40), randInt(rng, 10, 40)]];
            let rowA=cells[0].reduce((a, b)=>a+b, 0);
            let rowB=cells[1].reduce((a, b)=>a+b, 0);
            let colLow=cells[0][0]+cells[1][0];
            let total=rowA+rowB;
            let expected=roundTo(rowA*colLow/total, 2);
            correct=fmt(expected, 2);
            let context=pick(rng, ["independence", "homogeneity"]);
            latex=`A two-way table has these counts. Group A: ${cells[0][0]} low, ${cells[0][1]} medium, ${cells[0][2]} high. Group B: ${cells[1][0]} low, ${cells[1][1]} medium, ${cells[1][2]} high. In a test for ${context}, what is the expected count for Group A and Low?`;
            expectedFormat="Enter a decimal to 2 places";
            choices=numberOptions(expected, [cells[0][0], roundTo(total/6, 2), roundTo(rowA*colLow/(total-1), 2)], 2);
            display=correct;
            solution=[`The Group A total is ${rowA} and the Low total is ${colLow}, out of ${total}.`, `The expected count is ${rowA} times ${colLow} over ${total}, which is ${correct}.`];
            misconception="An expected count is a product of totals over the grand total, not the observed cell count.";
            hints=hintLadder("Find the row total.", "Find the column total.", "Multiply and divide by the grand total.", `The expected count is ${correct}.`);
            break;
        }
        case "degrees_of_freedom":{
            let rows=randInt(rng, 2, 4);
            let columns=randInt(rng, 2, 4);
            let df=(rows-1)*(columns-1);
            correct=String(df);
            latex=`A chi-square test uses a table with \\( ${rows} \\) rows and \\( ${columns} \\) columns. What are the degrees of freedom?`;
            expectedFormat="Enter a whole number";
            choices=numberOptions(df, [rows*columns-1, rows*columns, df+1], 0);
            display=correct;
            solution=[`The degrees of freedom are (rows - 1)(columns - 1).`, `That is ${rows-1} times ${columns-1}, which is ${correct}.`];
            hints=hintLadder("Subtract one from the rows.", "Subtract one from the columns.", "Multiply.", `The degrees of freedom are ${correct}.`);
            break;
        }
        default:{
            let df=randInt(rng, 1, 6);
            let statistic=roundTo(1+rng()*14, 1);
            let p=roundTo(1-chiSquareCdf(df, statistic), 4);
            correct=fmt(p, 4);
            latex=`A chi-square test has statistic \\( ${fmt(statistic, 1)} \\) with \\( ${df} \\) degree${df===1?"":"s"} of freedom. What is the p-value?`;
            expectedFormat="Enter a decimal to 4 places";
            choices=numberOptions(p, [roundTo(chiSquareCdf(df, statistic), 4), roundTo(statistic/df, 4), roundTo(1-p, 4)], 4);
            display=correct;
            solution=[`The p-value is the upper-tail area, 1 minus the CDF.`, `At ${fmt(statistic, 1)} with ${df} degrees of freedom the CDF is ${fmt(chiSquareCdf(df, statistic), 4)}.`, `The p-value is ${correct}.`];
            misconception="The chi-square p-value is the area to the right of the statistic, not to the left.";
            hints=hintLadder("This test is right-tailed.", "Find the CDF at the statistic.", "Subtract it from one.", `The p-value is ${correct}.`);
            break;
        }
    }
    return{latex, correct, alternate:correct, display, choices, expectedFormat, subskill, hints, solution, misconception};
}

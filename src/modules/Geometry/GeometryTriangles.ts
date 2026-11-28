import type {RngFn, QuestionDto} from "../../types/global";
import {getMaxForDifficulty} from "./GeometryUtils.js";
/**
 * Triangle geometry: Pythagorean theorem, similar triangles, triangle classification.
 * @fileoverview Generates questions about right triangles (hypotenuse), similar triangles (scale factor), and triangle classification (equilateral/isosceles/scalene). Builds a QuestionDto with plausible wrong answers for MCQ mode.
 * @date 2026-04-18
 */
export function generatePythagorean(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    const maxLeg=getMaxForDifficulty(difficulty,8);
    let a=Math.floor(rng()*maxLeg)+3;
    let b=Math.floor(rng()*maxLeg)+3;
    const c=Math.sqrt(a*a+b*b);
    const roundedC=Math.round(c*100)/100;
    const correct=roundedC.toFixed(2);
    const mathExpression=`In a right triangle, the legs are \\( ${a} \\) and \\( ${b} \\). Find the hypotenuse.`;
    const choices=[correct];
    choices.push((Math.sqrt((a+1)*(a+1)+b*b)).toFixed(2));
    choices.push((Math.sqrt(a*a+(b+1)*(b+1))).toFixed(2));
    choices.push((a+b).toFixed(2));
    choices.push((Math.sqrt(a*a+b*b)+1).toFixed(2));
    let uniqueChoices=[...new Set(choices)].slice(0,4);
    if(!uniqueChoices.includes(correct)){
        if(uniqueChoices.length>0) uniqueChoices[Math.floor(rng()*uniqueChoices.length)]=correct;
        else uniqueChoices=[correct];
    }
    return {
        latex: mathExpression,
        correct: correct,
        alternate: Math.sqrt(a*a+b*b).toFixed(2),
        display: correct,
        choices: uniqueChoices,
        expectedFormat: "Enter a decimal (e.g., 5.83)",
        visualization: {shape:"triangle", params:{base:a, height:b}}
    };
}

import type {RngFn, QuestionDto} from "../../types/global";
import {getMaxForDifficulty} from "./GeometryUtils.js";
/** The value of pi the prompts in this file commit to, so the key is reproducible. */
let PI=3.14;
/**
 * Volume calculations for 3D shapes: sphere, cylinder, cone, pyramid.
 * @fileoverview Generates volume questions for common 3D shapes, builds a QuestionDto with plausible wrong answers for MCQ mode.
 * @date 2026-04-18
 */
export function generateVolumeSphere(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    const maxRadius=getMaxForDifficulty(difficulty,6);
    const radius=Math.floor(rng()*maxRadius)+2;
    const volume=(4/3)*PI*Math.pow(radius,3);
    const rounded=Math.round(volume*100)/100;
    const correct=rounded.toFixed(2);
    const mathExpression=`Find the volume of a sphere with radius \\( ${radius} \\). (Use \\( \\pi \\approx 3.14 \\))`;
    const choices=[correct];
    choices.push((4*PI*radius*radius).toFixed(2));
    choices.push(((4/3)*PI*(radius+1)*(radius+1)*(radius+1)).toFixed(2));
    choices.push(((4/3)*PI*(radius-1)*(radius-1)*(radius-1)).toFixed(2));
    choices.push((PI*radius*radius*radius).toFixed(2));
    let uniqueChoices=[...new Set(choices)].slice(0,4);
    if(!uniqueChoices.includes(correct)){
        if(uniqueChoices.length>0) uniqueChoices[Math.floor(rng()*uniqueChoices.length)]=correct;
        else uniqueChoices=[correct];
    }
    return {
        latex: mathExpression,
        correct: correct,
        alternate: (4/3*PI*radius**3).toFixed(2),
        display: correct,
        choices: uniqueChoices,
        expectedFormat: "Enter a decimal (e.g., 113.10)",
        visualization: {shape:"sphere", params:{radius}}
    };
}

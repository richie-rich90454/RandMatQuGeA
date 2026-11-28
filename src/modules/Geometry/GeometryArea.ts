import type {RngFn, QuestionDto} from "../../types/global";
import {getMaxForDifficulty} from "./GeometryUtils.js";
/** The value of pi the prompts in this file commit to, so the key is reproducible. */
let PI=3.14;
/**
 * Area and surface area: circle, rectangle, triangle, sector, cube.
 * @fileoverview Generates questions about area and surface area for common 2D and 3D shapes. Builds a QuestionDto with plausible wrong answers for MCQ mode.
 * @date 2026-04-18
 */
export function generateAreaCircle(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    const maxRadius=getMaxForDifficulty(difficulty,10);
    const radius=Math.floor(rng()*maxRadius)+2;
    const area=PI*radius*radius;
    const rounded=Math.round(area*100)/100;
    const correctStr=rounded.toFixed(2);
    let mathExpression=`Find the area of a circle with radius \\( ${radius} \\). (Use \\( \\pi \\approx 3.14 \\))`;
    const choices=[correctStr];
    choices.push((PI*(radius+1)*(radius+1)).toFixed(2));
    choices.push((PI*(radius-1)*(radius-1)).toFixed(2));
    choices.push((2*PI*radius).toFixed(2));
    choices.push((radius*radius).toFixed(2));
    let uniqueChoices=[...new Set(choices)].slice(0,4);
    if(!uniqueChoices.includes(correctStr)){
        if(uniqueChoices.length>0) uniqueChoices[Math.floor(rng()*uniqueChoices.length)]=correctStr;
        else uniqueChoices=[correctStr];
    }
    return {
        latex: mathExpression,
        correct: correctStr,
        alternate: (PI*radius*radius).toFixed(2),
        display: correctStr,
        choices: uniqueChoices,
        expectedFormat: "Enter a decimal (e.g., 78.54)",
        visualization: {shape:"circle", params:{radius}}
    };
}

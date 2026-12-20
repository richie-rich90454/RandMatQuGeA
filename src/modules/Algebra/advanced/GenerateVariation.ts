import type {RngFn, QuestionDto} from "../../../types/global";
import {getMaxForDifficulty} from "../AlgebraUtils.js";
import {fmt} from "../../shared/Numeric.js";
/**
 * Variation: direct, inverse, joint.
 * @fileoverview Generates variation questions with MCQ distractors.
 * @date 2026-04-18
 * @returns QuestionDto
 */
export function generateVariation(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["direct","inverse","joint"];
    let type=types[Math.floor(rng()*types.length)];
    let maxVal=getMaxForDifficulty(difficulty,10);
    let expectedFormat="";
    let correct="";
    let alternate="";
    let display="";
    let mathExpression="";
    let choices:string[]=[];
    let a=Math.floor(rng()*maxVal)+1;
    let b=Math.floor(rng()*maxVal)+1;
    let x=Math.floor(rng()*maxVal)+1;
    let y=Math.floor(rng()*maxVal)+1;
    switch(type){
        case "direct":{
            let k=a/b;
            let result=k*x;
            correct=fmt(result,2);
            alternate=correct;
            display=correct;
            mathExpression=`If y varies directly with x, and y=${a} when x=${b}, find y when x=${x}. (Round to the nearest hundredth.)`;
            expectedFormat="Enter a decimal number";
            choices=[correct];
            choices.push(fmt(result+0.5,2));
            choices.push(fmt(result-0.5,2));
            choices.push(fmt(result+1,2));
            choices.push(fmt(a*x/b,2));
            choices.push(fmt(a*b/x,2));
            break;
        }
        case "inverse":{
            let k=a*b;
            let result=k/x;
            correct=fmt(result,2);
            alternate=correct;
            display=correct;
            mathExpression=`If y varies inversely with x, and y=${a} when x=${b}, find y when x=${x}. (Round to the nearest hundredth.)`;
            expectedFormat="Enter a decimal number";
            choices=[correct];
            choices.push(fmt(result+0.5,2));
            choices.push(fmt(result-0.5,2));
            choices.push(fmt(result+1,2));
            choices.push(fmt(a*b/x,2));
            choices.push(fmt(a*x/b,2));
            break;
        }
        case "joint":{
            let c=Math.floor(rng()*maxVal)+1;
            let k=a/(b*c);
            let result=k*x*y;
            correct=fmt(result,2);
            alternate=correct;
            display=correct;
            mathExpression=`If z varies jointly with x and y, and z=${a} when x=${b}, y=${c}, find z when x=${x}, y=${y}. (Round to the nearest hundredth.)`;
            expectedFormat="Enter a decimal number";
            choices=[correct];
            choices.push(fmt(result+0.5,2));
            choices.push(fmt(result-0.5,2));
            choices.push(fmt(result+1,2));
            choices.push(fmt(a*x*y/(b*c),2));
            choices.push(fmt(a*b*c/(x*y),2));
            break;
        }
    }
    let uniqueChoices=[...new Set(choices)];
    if(uniqueChoices.length>4) uniqueChoices=uniqueChoices.slice(0,4);
    let latex=mathExpression;
    return {
        latex,
        correct,
        alternate,
        display,
        choices: uniqueChoices,
        expectedFormat
    };
}

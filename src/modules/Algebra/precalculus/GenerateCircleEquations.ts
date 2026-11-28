import type {RngFn, QuestionDto} from "../../../types/global";
import {getMaxForDifficulty} from "../AlgebraUtils.js";
/**
 * Renders one squared binomial, leaving out a zero offset so that a center at
 * the origin never prints as "(x - 0)^2".
 *
 * @param variable - The variable.
 * @param value - The center coordinate subtracted from it.
 * @returns The squared term.
 */
function squaredTerm(variable: string, value: number): string{
    if(value===0) return variable+"^2";
    return `(${variable} ${value>0?'-':'+'} ${Math.abs(value)})^2`;
}
/**
 * Circle equations: standard form, center/radius, complete the square.
 * @fileoverview Generates circle equation questions with MCQ distractors.
 * @date 2026-04-18
 */
export function generateCircleEquations(difficulty?: string, rng: RngFn = Math.random): QuestionDto{
    const types=["standard","center_radius","complete_square"];
    const type=types[Math.floor(rng()*types.length)];
    const max=getMaxForDifficulty(difficulty,5);
    let expectedFormat="";
    let correct="";
    let alternate="";
    let display="";
    let mathExpression="";
    let choices:string[]=[];
    switch(type){
        case "standard":{
            const h=Math.floor(rng()*max*2)-max;
            const k=Math.floor(rng()*max*2)-max;
            const r=Math.floor(rng()*max)+1;
            mathExpression=`Write the equation of a circle with center \\( (${h}, ${k}) \\) and radius \\( ${r} \\).`;
            const eq=`${squaredTerm("x",h)} + ${squaredTerm("y",k)} = ${r}^2`;
            const displayEq=`${squaredTerm("x",h)} + ${squaredTerm("y",k)} = ${r}^2`;
            correct=eq;
            alternate=eq;
            display=displayEq;
            let wrongH=h+1;
            let wrongK=k+1;
            choices=[correct];
            choices.push(`${squaredTerm("x",wrongH)} + ${squaredTerm("y",k)} = ${r}^2`);
            choices.push(`${squaredTerm("x",h)} + ${squaredTerm("y",wrongK)} = ${r}^2`);
            choices.push(`${squaredTerm("x",h)} + ${squaredTerm("y",k)} = ${(r+1)}^2`);
            // Flipping the signs of a center at the origin gives the same circle,
            // so that distractor is only offered when the center is not the origin.
            if(h!==0||k!==0) choices.push(`${squaredTerm("x",-h)} + ${squaredTerm("y",-k)} = ${r}^2`);
            expectedFormat="Enter as (x-h)^2 + (y-k)^2 = r^2";
            break;
        }
        case "center_radius":{
            const h=Math.floor(rng()*max*2)-max;
            const k=Math.floor(rng()*max*2)-max;
            const r=Math.floor(rng()*max)+1;
            const eq=`${squaredTerm("x",h)} + ${squaredTerm("y",k)} = ${r}^2`;
            mathExpression=`Find the center and radius of the circle: \\( ${eq} \\).`;
            const ans=`center (${h}, ${k}), radius ${r}`;
            correct=ans;
            alternate=`(${h},${k}), ${r}`;
            display=ans;
            choices=[correct];
            choices.push(`center (${h+1}, ${k}), radius ${r}`);
            choices.push(`center (${h}, ${k+1}), radius ${r}`);
            choices.push(`center (${h}, ${k}), radius ${r+1}`);
            choices.push(`center (${-h}, ${k}), radius ${r}`);
            expectedFormat="Enter as 'center (h,k), radius r'";
            break;
        }
        case "complete_square":{
            const h=Math.floor(rng()*max)+1;
            const k=Math.floor(rng()*max)+1;
            const r=Math.floor(rng()*max)+1;
            const xCoeff=-2*h;
            const yCoeff=-2*k;
            const constTerm=h*h+k*k-r*r;
            const eq=`x^2 + y^2 ${xCoeff>=0?'+':'-'} ${Math.abs(xCoeff)}x ${yCoeff>=0?'+':'-'} ${Math.abs(yCoeff)}y ${constTerm>=0?'+':'-'} ${Math.abs(constTerm)} = 0`;
            mathExpression=`Complete the square to find the center and radius: \\( ${eq} \\).`;
            const ans=`center (${h}, ${k}), radius ${r}`;
            correct=ans;
            alternate=`(${h},${k}), ${r}`;
            display=ans;
            choices=[correct];
            choices.push(`center (${h+1}, ${k}), radius ${r}`);
            choices.push(`center (${h}, ${k+1}), radius ${r}`);
            choices.push(`center (${h}, ${k}), radius ${r+1}`);
            choices.push(`center (${-h}, ${-k}), radius ${r}`);
            expectedFormat="Enter as 'center (h,k), radius r'";
            break;
        }
    }
    let uniqueChoices=[...new Set(choices)];
    if(uniqueChoices.length>4) uniqueChoices=uniqueChoices.slice(0,4);
    if(!uniqueChoices.includes(correct)){
        if(uniqueChoices.length>0) uniqueChoices[Math.floor(rng()*uniqueChoices.length)]=correct;
        else uniqueChoices=[correct];
    }
    return {
        latex: mathExpression,
        correct: correct,
        alternate: alternate,
        display: display,
        choices: uniqueChoices,
        expectedFormat: expectedFormat
    };
}

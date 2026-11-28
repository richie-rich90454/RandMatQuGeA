/**
 * Exponential expressions: evaluate, solve, apply laws, growth factor, compare.
 * @fileoverview Generates exponent questions with MCQ distractors. Sets window.correctAnswer with correct result and display.
 * @date 2026-03-29
 * @returns QuestionDto
 */
import type {RngFn, QuestionDto} from "../../../types/global";
import {getMaxForDifficulty} from "../AlgebraUtils.js";
import {fmt, roundTo} from "../../shared/Numeric";
import {numberOptions} from "../../shared/Options.js";
export function generateExponent(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["basic","solve","laws","growth","compare"];
    let type=types[Math.floor(rng()*types.length)];
    let maxBase=getMaxForDifficulty(difficulty,4);
    let base=Math.floor(rng()*maxBase)+2;
    let exponent=Math.floor(rng()*5)+2;
    let hint="";
    let correct="";
    let alternate="";
    let display="";
    let mathExpression="";
    let choices:string[]=[];
    switch (type){
        case "basic":{
            let val=Math.pow(base,exponent).toString();
            correct=val;
            alternate=val;
            display=val;
            hint="Enter a number";
            mathExpression=`Evaluate: \\( ${base}^{${exponent}} \\)`;
            let numVal=parseInt(val);
            choices=numberOptions(numVal, [numVal+1, numVal-1, numVal*2, numVal/2], 0);
            break;
        }
        case "solve":{
            let power=Math.pow(base,exponent);
            correct=exponent.toString();
            alternate=correct;
            display=correct;
            hint="Enter a whole number";
            mathExpression=`Solve for \\( x \\): \\( ${base}^{x}=${power} \\)`;
            choices=numberOptions(exponent, [exponent+1, exponent-1, 0, exponent+2], 0);
            break;
        }
        case "laws":{
            let a=Math.floor(rng()*3)+2;
            let b=Math.floor(rng()*3)+2;
            let ansVal=Math.pow(base,a+b);
            let ansStr=ansVal.toString();
            let altExpr=`${base}^${a+b}`;
            correct=ansStr;
            alternate=altExpr;
            display=ansStr;
            hint="Enter a number (e.g., 32) or an expression (e.g., 2^5)";
            mathExpression=`Simplify: \\( (${base}^{${a}}) \\times (${base}^{${b}}) \\)`;
            let numVal=parseInt(ansStr);
            choices=numberOptions(numVal, [numVal+1, numVal-1, Math.pow(base,a), Math.pow(base,b)], 0);
            break;
        }
        case "growth":{
            let rate=(rng()*20+5).toFixed(1);
            let factorNum=roundTo(1+parseFloat(rate)/100,3);
            let factor=fmt(factorNum,3);
            correct=factor;
            alternate=factor;
            display=factor;
            hint="Enter a decimal (e.g., 1.05)";
            mathExpression=`A population grows at \\( ${rate}\\% \\) annually. What is the growth factor?`;
            choices=numberOptions(factorNum, [factorNum+0.01, factorNum-0.01, 1+parseFloat(rate)/100, parseFloat(rate)/100], 3);
            break;
        }
        case "compare":{
            let b1=Math.floor(rng()*3)+2;
            let b2=Math.floor(rng()*3)+2;
            let e1=Math.floor(rng()*4)+2;
            let e2=Math.floor(rng()*4)+2;
            let val1=Math.pow(b1,e1);
            let val2=Math.pow(b2,e2);
            // Equal values make "which is larger" unanswerable, so the second
            // expression is redrawn and then stepped once past the collision.
            let attempts=0;
            while(val1===val2&&attempts<16){
                b2=Math.floor(rng()*3)+2;
                e2=Math.floor(rng()*4)+2;
                val2=Math.pow(b2,e2);
                attempts++;
            }
            if(val1===val2){
                e2=e2===5?2:e2+1;
                val2=Math.pow(b2,e2);
            }
            let largerVal=Math.max(val1,val2);
            let largerExpr=val1>val2?`${b1}^${e1}`:`${b2}^${e2}`;
            correct=largerVal.toString();
            alternate=largerExpr;
            display=correct;
            hint="Enter the larger value (e.g., 32) or the expression (e.g., 2^5)";
            mathExpression=`Which is larger: \\( ${b1}^{${e1}} \\) or \\( ${b2}^{${e2}} \\)?`;
            let smaller=Math.min(val1,val2);
            choices=numberOptions(largerVal, [smaller, largerVal+1, largerVal-1, smaller+1], 0);
            break;
        }
    }
    let uniqueChoices=[...new Set(choices)];
    if (uniqueChoices.length>4) uniqueChoices=uniqueChoices.slice(0,4);
    if (!uniqueChoices.includes(correct)){
        if (uniqueChoices.length>0) uniqueChoices[Math.floor(rng()*uniqueChoices.length)]=correct;
        else uniqueChoices=[correct];
    }
    let latex=mathExpression;
    return {
        latex,
        correct,
        alternate,
        display,
        choices: uniqueChoices,
        expectedFormat: hint
    };
}

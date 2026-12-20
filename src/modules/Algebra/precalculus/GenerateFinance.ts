import type {RngFn, QuestionDto} from "../../../types/global";
import {fmt} from "../../shared/Numeric.js";
/**
 * Finance: compound interest, continuous, APY, annuity.
 * @fileoverview Generates finance questions with MCQ distractors.
 * @date 2026-04-18
 */
export function generateFinance(difficulty?: string, rng: RngFn = Math.random): QuestionDto{
    void difficulty;
    const types=["compound","continuous","apy","annuity"];
    const type=types[Math.floor(rng()*types.length)];
    let expectedFormat="";
    let correct="";
    let alternate="";
    let display="";
    let mathExpression="";
    let choices:string[]=[];
    const principal=Math.floor(rng()*5000)+1000;
    const rate=(rng()*0.05+0.02).toFixed(3);
    const years=Math.floor(rng()*10)+1;
    const n=Math.floor(rng()*4)+1;
    switch(type){
        case "compound":{
            mathExpression=`Find the amount after ${years} years if ${principal} dollars is invested at ${fmt(parseFloat(rate)*100,1)}% compounded ${n} times per year. (Round to the nearest hundredth.)`;
            const amount=principal*Math.pow(1+parseFloat(rate)/n,n*years);
            const ans=fmt(amount,2);
            correct=ans;
            alternate=ans;
            display=ans;
            let numAns=parseFloat(ans);
            choices=[ans];
            choices.push(fmt(numAns+1,2));
            choices.push(fmt(numAns-1,2));
            choices.push(fmt(principal*Math.pow(1+parseFloat(rate)/n,n*years+1),2));
            choices.push(fmt(principal*Math.pow(1+parseFloat(rate)/n,n*years-1),2));
            expectedFormat="Enter decimal (two decimals)";
            break;
        }
        case "continuous":{
            mathExpression=`Find the amount after ${years} years if ${principal} dollars is invested at ${fmt(parseFloat(rate)*100,1)}% compounded continuously. (Round to the nearest hundredth.)`;
            const amount=principal*Math.exp(parseFloat(rate)*years);
            const ans=fmt(amount,2);
            correct=ans;
            alternate=ans;
            display=ans;
            let numAns=parseFloat(ans);
            choices=[ans];
            choices.push(fmt(numAns+1,2));
            choices.push(fmt(numAns-1,2));
            choices.push(fmt(principal*Math.exp(parseFloat(rate)*(years+1)),2));
            choices.push(fmt(principal*Math.exp(parseFloat(rate)*(years-1)),2));
            expectedFormat="Enter decimal";
            break;
        }
        case "apy":{
            mathExpression=`Find the APY for a nominal rate of ${fmt(parseFloat(rate)*100,1)}% compounded ${n} times per year. (Round the percentage to the nearest hundredth.)`;
            const apy=(Math.pow(1+parseFloat(rate)/n,n)-1)*100;
            const ans=fmt(apy,2);
            correct=ans;
            alternate=ans;
            display=ans;
            let numAns=parseFloat(ans);
            choices=[ans];
            choices.push(fmt(numAns+0.1,2));
            choices.push(fmt(numAns-0.1,2));
            choices.push(fmt(parseFloat(rate)*100,2));
            choices.push(fmt(apy+0.5,2));
            expectedFormat="Enter percentage (e.g., 5.25)";
            break;
        }
        case "annuity":{
            const payment=Math.floor(rng()*500)+100;
            mathExpression=`You deposit ${payment} dollars at the end of each year into an account earning ${fmt(parseFloat(rate)*100,1)}% compounded annually. Find the future value after ${years} years. (Round to the nearest hundredth.)`;
            const fv=payment*((Math.pow(1+parseFloat(rate),years)-1)/parseFloat(rate));
            const ans=fmt(fv,2);
            correct=ans;
            alternate=ans;
            display=ans;
            let numAns=parseFloat(ans);
            choices=[ans];
            choices.push(fmt(numAns+1,2));
            choices.push(fmt(numAns-1,2));
            choices.push(fmt(payment*((Math.pow(1+parseFloat(rate),years+1)-1)/parseFloat(rate)),2));
            choices.push(fmt(payment*((Math.pow(1+parseFloat(rate),years-1)-1)/parseFloat(rate)),2));
            expectedFormat="Enter decimal";
            break;
        }
    }
    let uniqueChoices=[...new Set(choices)];
    if(uniqueChoices.length>4) uniqueChoices=uniqueChoices.slice(0,4);
    return {
        latex: mathExpression,
        correct: correct,
        alternate: alternate,
        display: display,
        choices: uniqueChoices,
        expectedFormat: expectedFormat
    };
}

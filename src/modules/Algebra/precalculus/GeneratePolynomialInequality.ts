import type {RngFn, QuestionDto} from "../../../types/global";
import {getMaxForDifficulty} from "../AlgebraUtils.js";
/**
 * Polynomial inequality: solve >0 with factoring.
 * @fileoverview Generates polynomial inequality questions with MCQ distractors.
 * @date 2026-04-18
 */
export function generatePolynomialInequality(difficulty?: string, rng: RngFn = Math.random): QuestionDto{
    let mathExpression="";
    let expectedFormat="Enter intervals like (-∞,1) ∪ (3,∞)";
    let correct="";
    let alternate="";
    let display="";
    let choices:string[]=[];
    const max=getMaxForDifficulty(difficulty,3);
    let roots: number[]=[];
    let guard=0;
    while(roots.length<3&&guard<100){
        const r=Math.floor(rng()*(2*max+1))-max;
        roots=Array.from(new Set([...roots, r]));
        guard++;
    }
    for(let candidate=-max; roots.length<2&&candidate<=max; candidate++){
        if(!roots.includes(candidate)) roots.push(candidate);
    }
    roots.sort((a,b)=>a-b);
    const factors=roots.map(r=>`(x ${r>=0?'-':'+'} ${Math.abs(r)})`).join('');
    const inequality=factors+">0";
    mathExpression=`Solve the inequality: \\( ${inequality} \\). (Enter intervals)`;
    const intervals: string[]=[];
    if(roots.length%2===0){
        intervals.push(`(-∞, ${roots[0]})`);
        intervals.push(`(${roots[roots.length-1]}, ∞)`);
    }else{
        intervals.push(`(${roots[0]}, ${roots[1]})`);
        for(let i=2;i<roots.length;i+=2){
            intervals.push(`(${roots[i]}, ∞)`);
        }
    }
    const answer=intervals.join(' ∪ ');
    correct=answer;
    alternate=answer.replace(/∞/g,'infinity');
    display=answer;
    choices=[correct];
    choices.push(intervals.slice(0,1).join(' ∪ '));
    choices.push(intervals.slice(1).join(' ∪ '));
    choices.push(`(-∞, ∞)`);
    choices.push(`∅`);
    let uniqueChoices=[...new Set(choices)];
    uniqueChoices=uniqueChoices.slice(0,4);
    return {
        latex: mathExpression,
        correct: correct,
        alternate: alternate,
        display: display,
        choices: uniqueChoices,
        expectedFormat: expectedFormat
    };
}

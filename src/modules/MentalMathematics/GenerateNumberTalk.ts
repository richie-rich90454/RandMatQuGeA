/**
 * @file Number-talk drills.
 * @description A talk is a string of related expressions built by the number-talk
 * domain module. The question asks for the last expression's value, and the
 * solution replays the whole string so the structure that relates the expressions
 * is visible beside their answers.
 */
import type{QuestionDto, RngFn}from"../../types/global";
import{buildNumberTalk}from"../../main/mental/NumberTalks";
import{numberOptions}from"../shared/Options.js";
/**
 * Builds one number-talk question.
 * @param difficulty - Sets how many expressions the string contains.
 * @param rng - The seeded random source.
 * @returns A multiple-choice question on the last expression of the string.
 */
export function generateNumberTalk(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let size=difficulty==="easy"?3:difficulty==="hard"?5:4;
    let talk=buildNumberTalk(rng, size);
    let last=talk.expressions[talk.expressions.length-1];
    let answer=last.answer;
    let previous=talk.expressions[Math.max(0, talk.expressions.length-2)].answer;
    let correct=String(answer);
    let choices=numberOptions(answer, [answer+1, answer-1, previous, answer+10]);
    let hints={
        rungs:[
            "A number talk is one structure seen several ways, so read the whole string before computing.",
            `The string changes in a regular way: ${talk.structure}`,
            "Use the answer you already found for an earlier expression and adjust it."
        ],
        concede:`The answer is ${correct}.`
    };
    let solution=[talk.structure, ...talk.expressions.map(item=>`${item.expression} = ${item.answer}`)];
    return{latex:`\\( ${last.expression.replace(/\*/g, "\\times")} \\)`, correct, alternate:correct, display:correct, choices, expectedFormat:"Enter a whole number", subskill:"problem_string", hints, solution};
}

/**
 * @file Fact-family drills for the mental-math path.
 * @description One arithmetic fact, drawn from the bounded fact families, with
 * the strategy the fact invites carried through to the DTO. The prompt and the
 * key are built from the same drawn operands, so the printed fact is the graded one.
 */
import type{QuestionDto, RngFn}from"../../types/global";
import type{FactFamily, FactOperation}from"../../main/mental/FactFamilies";
import{buildFactQuestion, factFamilies}from"../../main/mental/FactFamilies";
import{strategiesForFamily}from"../../main/mental/Strategies";
import{numberOptions}from"../shared/Options.js";
import{pick}from"../shared/Random";
let symbols: Record<FactOperation, string>={addition:"+", subtraction:"-", multiplication:"\\times", division:"\\div"};
let words: Record<FactOperation, string>={addition:"plus", subtraction:"minus", multiplication:"times", division:"divided by"};
/**
 * Narrows the drill families to the ones a difficulty should practice.
 * @param difficulty - The requested level.
 * @returns The families to draw from.
 */
function familiesFor(difficulty?: string): FactFamily[]{
    let all=factFamilies();
    if (difficulty==="easy") return all.filter(family=>family.operation==="addition"||family.operation==="subtraction");
    if (difficulty==="hard") return all.filter(family=>family.operation==="multiplication"||family.operation==="division");
    return all;
}
/**
 * Builds one fact drill.
 * @param difficulty - The requested level; easy stays within twenty, hard multiplies and divides.
 * @param rng - The seeded random source.
 * @returns A multiple-choice question whose key is the exact fact value.
 */
export function generateFactDrill(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let family=pick(rng, familiesFor(difficulty));
    let fact=buildFactQuestion(family, rng);
    let a=fact.operands[0];
    let b=fact.operands[1];
    let answer=fact.answer;
    let info=strategiesForFamily(fact.operation).find(item=>item.id===fact.strategyId)!;
    let correct=String(answer);
    let choices=numberOptions(answer, [answer+1, answer-1, answer+10, answer-10, a+b]);
    let hints={
        rungs:[
            `This fact invites ${info.label}: ${info.rationale}`,
            info.steps[0],
            `Write \\( ${a} ${symbols[fact.operation]} ${b} \\) and compare it with a nearby fact you already know.`
        ],
        concede:`The answer is ${answer}.`
    };
    let solution=[`${a} ${words[fact.operation]} ${b}`, ...info.steps, `The result is ${answer}`];
    return{latex:`\\( ${a} ${symbols[fact.operation]} ${b} \\)`, correct, alternate:correct, display:correct, choices, expectedFormat:"Enter a whole number", subskill:fact.strategyId, hints, solution};
}

/**
 * @file Ten-frame and number-bond visual questions for mental mathematics.
 * @description Each question paints through the visualization the same numbers
 * its prompt prints, so the drawing and the graded key agree.
 */
import type{QuestionDto, RngFn}from"../../types/global";
import{numberOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random";
let tenFrameTotal=10;
type NumberBondBranch="find_part"|"find_whole"|"missing_addend";
interface TenFrameBuilt{
    subskill: "make_ten"|"count_filled";
    filled: number;
    answer: number;
    prompt: string;
    rungs: string[];
    steps: string[];
    misconception: string;
    distractors: number[];
}
interface NumberBondBuilt{
    subskill: string;
    hidden: "whole"|"partA"|"partB";
    whole: number;
    partA: number;
    partB: number;
    answer: number;
    prompt: string;
    rungs: string[];
    steps: string[];
    misconception: string;
    distractors: number[];
}
/**
 * Chooses the filled-counter range for a ten-frame question.
 * @param difficulty - The requested level.
 * @returns The inclusive lower and upper bounds for filled counters.
 */
function tenFrameRange(difficulty?: string): [number, number]{
    if (difficulty==="easy") return[2, 5];
    if (difficulty==="hard") return[5, 9];
    return[3, 8];
}
/**
 * Builds one ten-frame question, asking either for the missing counters or the filled count.
 * @param rng - The seeded random source.
 * @param difficulty - Widens the filled-counter range at higher levels.
 * @returns The prompt, answer, hint ladder and option candidates.
 */
function buildTenFrame(rng: RngFn, difficulty?: string): TenFrameBuilt{
    let makeTen=rng()<0.5;
    let[low, high]=tenFrameRange(difficulty);
    let filled=randInt(rng, low, high);
    if (makeTen){
        let answer=tenFrameTotal-filled;
        return{
            subskill:"make_ten",
            filled,
            answer,
            prompt:`The ten frame shows ${filled} counters. How many more make 10?`,
            rungs:[
                "A ten frame has ten cells, so count the empty cells to see what is missing.",
                `The frame already shows ${filled} filled counters.`,
                `Subtract the filled counters from ${tenFrameTotal}, or count the empty outlines.`
            ],
            steps:[
                `The ten frame has ${tenFrameTotal} cells and ${filled} are filled.`,
                `${tenFrameTotal} - ${filled} = ${answer}.`
            ],
            misconception:"Counting the filled counters instead of the empty cells that complete ten",
            distractors:[filled, answer+1, answer-1, answer+10, filled+1]
        };
    }
    return{
        subskill:"count_filled",
        filled,
        answer:filled,
        prompt:"Look at the ten frame. How many counters are filled?",
        rungs:[
            "Count only the filled circles in the ten frame, not the empty outlines.",
            "Start at the top left and count the filled circles row by row.",
            "Each filled circle counts as one counter."
        ],
        steps:[
            "Count the filled circles in the ten frame.",
            `There are ${filled} filled counters.`
        ],
        misconception:"Counting the empty outlined cells as well as the filled counters",
        distractors:[tenFrameTotal-filled, filled+1, filled-1, tenFrameTotal, filled+2]
    };
}
/**
 * Builds one ten-frame visual question.
 * @param difficulty - The requested level.
 * @param rng - The seeded random source.
 * @returns A multiple-choice question whose key is an exact whole number.
 */
export function generateTenFrame(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let built=buildTenFrame(rng, difficulty);
    let correct=String(built.answer);
    let choices=numberOptions(built.answer, built.distractors);
    let hints={
        rungs:built.rungs,
        concede:`The answer is ${correct}.`
    };
    return{
        latex:built.prompt,
        correct,
        alternate:correct,
        display:correct,
        choices,
        expectedFormat:"Enter a whole number",
        subskill:built.subskill,
        hints,
        solution:built.steps,
        misconception:built.misconception,
        visualization:{shape:"tenFrame", params:{filled:built.filled, total:tenFrameTotal}}
    };
}
/**
 * Chooses the number ranges for a number-bond question.
 * @param difficulty - The requested level.
 * @returns Bounds for the whole and the parts.
 */
function numberBondRange(difficulty?: string): {maxWhole: number, maxPart: number}{
    if (difficulty==="easy") return{maxWhole:10, maxPart:5};
    if (difficulty==="hard") return{maxWhole:50, maxPart:25};
    return{maxWhole:20, maxPart:10};
}
/**
 * Builds one number-bond question with the missing quantity depending on the branch.
 * @param rng - The seeded random source.
 * @param difficulty - Widens the number ranges at higher levels.
 * @returns The bond values, prompt, answer, hint ladder and option candidates.
 */
function buildNumberBond(rng: RngFn, difficulty?: string): NumberBondBuilt{
    let branches: NumberBondBranch[]=["find_part", "find_whole", "missing_addend"];
    let branch=branches[Math.floor(rng()*branches.length)];
    let range=numberBondRange(difficulty);
    if (branch==="find_whole"){
        let partA=randInt(rng, 1, range.maxPart);
        let partB=randInt(rng, 1, range.maxPart);
        let whole=partA+partB;
        return{
            subskill:"find_whole",
            hidden:"whole",
            whole,
            partA,
            partB,
            answer:whole,
            prompt:`The number bond has two parts, ${partA} and ${partB}. What is the whole?`,
            rungs:[
                "The whole in a number bond is the total of its two parts.",
                `Combine the parts ${partA} and ${partB} by adding them.`,
                "Add the two parts in either order to find the whole."
            ],
            steps:[
                `The two parts are ${partA} and ${partB}.`,
                `${partA} + ${partB} = ${whole}.`
            ],
            misconception:"Subtracting the parts when the whole is the total of both parts",
            distractors:[Math.abs(partA-partB), whole+1, whole-1, whole+10, partA*partB]
        };
    }
    let whole=randInt(rng, 4, range.maxWhole);
    let knownPart=randInt(rng, 1, whole-1);
    let missingPart=whole-knownPart;
    if (branch==="find_part"){
        return{
            subskill:"find_part",
            hidden:"partB",
            whole,
            partA:knownPart,
            partB:missingPart,
            answer:missingPart,
            prompt:`The number bond has a whole of ${whole} and one part of ${knownPart}. What is the missing part?`,
            rungs:[
                "A number bond splits the whole into two parts that together make the whole.",
                `Start at the whole, ${whole}, and remove the part you know, ${knownPart}.`,
                "Subtract the known part from the whole to find the missing part."
            ],
            steps:[
                `The whole is ${whole} and one part is ${knownPart}.`,
                `${whole} - ${knownPart} = ${missingPart}.`
            ],
            misconception:"Using the known part as the answer instead of subtracting it from the whole",
            distractors:[knownPart, whole, missingPart+1, missingPart-1, whole+knownPart]
        };
    }
    return{
        subskill:"part_part_whole",
        hidden:"partA",
        whole,
        partA:missingPart,
        partB:knownPart,
        answer:missingPart,
        prompt:`The number bond has a whole of ${whole} and one part of ${knownPart}. What number completes ${knownPart} + ? = ${whole}?`,
        rungs:[
            "A missing addend is one of the two parts that combine to make the whole.",
            `The equation ${knownPart} + ? = ${whole} asks what completes the whole.`,
            `Subtract the known part, ${knownPart}, from the whole, ${whole}, to find the addend.`
        ],
        steps:[
            `${knownPart} + ? = ${whole}.`,
            "Subtract the known part from the whole.",
            `${whole} - ${knownPart} = ${missingPart}.`
        ],
        misconception:"Adding the known part to the whole instead of subtracting it",
        distractors:[knownPart, whole, missingPart+1, missingPart-1, whole+knownPart]
    };
}
/**
 * Builds one number-bond visual question.
 * @param difficulty - The requested level.
 * @param rng - The seeded random source.
 * @returns A multiple-choice question whose key is an exact whole number.
 */
export function generateNumberBond(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let built=buildNumberBond(rng, difficulty);
    let correct=String(built.answer);
    let choices=numberOptions(built.answer, built.distractors);
    let hints={
        rungs:built.rungs,
        concede:`The answer is ${correct}.`
    };
    return{
        latex:built.prompt,
        correct,
        alternate:correct,
        display:correct,
        choices,
        expectedFormat:"Enter a whole number",
        subskill:built.subskill,
        hints,
        solution:built.steps,
        misconception:built.misconception,
        visualization:{shape:"numberBond", params:{whole:built.whole, partA:built.partA, partB:built.partB, hidden:built.hidden}}
    };
}

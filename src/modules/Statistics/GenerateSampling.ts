/**
 * @file Sampling, bias and experimental design.
 * @description Recognizes a sampling method from a scenario, names the source
 * of bias, identifies the design feature a study used, and decides whether a
 * study can support a causal claim. Every scenario is built from the same
 * template that carries its answer, so the printed wording and the graded
 * answer cannot drift apart.
 */
import type{RngFn, HintLadder, QuestionDto}from"../../types/global";
import{randInt, pick}from"../shared/Random";
import{fourOptions}from"../shared/Options.js";
import{hintLadder}from"./StatUtils";

/** A scenario and the answer it demonstrates. */
interface Template{
    text: string;
    answer: string;
}

/** The four sampling methods offered. */
const SAMPLE_OPTIONS=["simple random sample", "stratified sample", "cluster sample", "systematic sample"];

/** The four sources of bias offered. */
const BIAS_OPTIONS=["nonresponse bias", "voluntary response bias", "undercoverage bias", "response bias"];

/** The four design features offered. */
const DESIGN_OPTIONS=["randomization", "blocking", "matched pairs", "control"];

/** The four conclusions about a study offered. */
const CLAIM_OPTIONS=["an observational study, which cannot establish causation", "an experiment, which can establish causation", "an observational study, which can establish causation", "an experiment, which cannot establish causation"];

/**
 * Builds the option set for a word answer, which is always the four offered
 * categories with the correct one first.
 * @param correct - The correct category.
 * @param all - Every category.
 * @returns Four distinct options.
 */
function wordOptions(correct: string, all: string[]): string[]{
    return fourOptions(correct, all.filter(option=>option!==correct));
}

/**
 * Generates one sampling or design question.
 * @param difficulty - Difficulty name; widens the counts in the scenarios.
 * @param rng - The injected random source.
 * @returns The question.
 */
export function generateSampling(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let branches=["sampling_method", "bias_source", "experiment_design", "causal_claim"];
    let branch=pick(rng, branches);
    let total=randInt(rng, difficulty==="hard"?800:200, difficulty==="easy"?400:900);
    let correct="";
    let latex="";
    let expectedFormat="Choose one option";
    let choices: string[]=[];
    let display="";
    let subskill=branch;
    let solution: string[]=[];
    let misconception: string|undefined;
    let hints: HintLadder=hintLadder("Read the scenario.", "Name the feature it describes.", "Match it to a category.", "See the solution.");
    switch(branch){
        case "sampling_method":{
            let chosen=randInt(rng, 20, 80);
            let blockSize=randInt(rng, 8, 20);
            let templates: Template[]=[
                {text:`A researcher numbers all ${total} students and uses a random number generator to choose ${chosen} of them.`, answer:"simple random sample"},
                {text:`A researcher divides ${total} students by grade level and randomly chooses ${blockSize} from each grade.`, answer:"stratified sample"},
                {text:`A researcher randomly selects ${randInt(rng, 3, 8)} classrooms and surveys every student in them.`, answer:"cluster sample"},
                {text:`A researcher surveys every ${randInt(rng, 5, 15)}th person who enters a building.`, answer:"systematic sample"}
            ];
            let drawn=pick(rng, templates);
            correct=drawn.answer;
            latex=drawn.text+" Which sampling method is this?";
            choices=wordOptions(correct, SAMPLE_OPTIONS);
            display=correct;
            solution=[`The scenario describes how the sample was chosen.`, `It matches the definition of a ${correct}.`];
            hints=hintLadder("Is a whole group selected at once, or individuals?", "Is the population divided into groups first?", "Is there a fixed interval between picks?", `This is a ${correct}.`);
            break;
        }
        case "bias_source":{
            let households=randInt(rng, 300, 900);
            let returned=randInt(rng, 50, 200);
            let templates: Template[]=[
                {text:`A survey is mailed to ${households} households and only ${returned} are returned.`, answer:"nonresponse bias"},
                {text:`A poll is posted online and anyone who finds it may respond.`, answer:"voluntary response bias"},
                {text:`A survey about exercise is conducted only at a gym.`, answer:"undercoverage bias"},
                {text:`A question asks: "Do you agree that the wasteful policy should end?"`, answer:"response bias"}
            ];
            let drawn=pick(rng, templates);
            correct=drawn.answer;
            latex=drawn.text+" What is the main source of bias?";
            choices=wordOptions(correct, BIAS_OPTIONS);
            display=correct;
            solution=[`Something about who is included or how they answer skews the result.`, `That is ${correct}.`];
            misconception="Bias comes from the design of the sample or the question, not from the sample being small.";
            hints=hintLadder("Ask who is left out or who chooses to respond.", "Ask whether the wording pushes an answer.", "Match that to a named bias.", `The main source is ${correct}.`);
            break;
        }
        case "experiment_design":{
            let ageGroups=randInt(rng, 2, 5);
            let weeks=randInt(rng, 2, 10);
            let templates: Template[]=[
                {text:`Subjects are randomly assigned to the treatment or the control group.`, answer:"randomization"},
                {text:`Subjects are first grouped by age, then randomly assigned within each of the ${ageGroups} age groups.`, answer:"blocking"},
                {text:`Pairs of similar subjects are formed, then one of each pair is randomly assigned to each treatment.`, answer:"matched pairs"},
                {text:`One group receives the treatment and a comparison group receives a placebo for ${weeks} weeks.`, answer:"control"}
            ];
            let drawn=pick(rng, templates);
            correct=drawn.answer;
            latex=drawn.text+" Which design feature is described?";
            choices=wordOptions(correct, DESIGN_OPTIONS);
            display=correct;
            solution=[`The scenario names one feature of an experiment.`, `That feature is ${correct}.`];
            hints=hintLadder("Is a comparison group involved, or only assignment?", "Are subjects grouped before assignment?", "Are pairs formed?", `The feature is ${correct}.`);
            break;
        }
        default:{
            let isExperiment=rng()<0.5;
            let subjects=randInt(rng, 100, 600);
            if (isExperiment) latex=`Researchers randomly assign ${subjects} people to take a supplement or a placebo, then compare their health. What kind of study is this, and can it establish causation?`;
            else latex=`Researchers record the supplement habits of ${subjects} people who choose their own intake, then compare their health. What kind of study is this, and can it establish causation?`;
            correct=isExperiment?CLAIM_OPTIONS[1]:CLAIM_OPTIONS[0];
            choices=wordOptions(correct, CLAIM_OPTIONS);
            display=correct;
            solution=[isExperiment?"The treatment was assigned at random.":"The treatment was chosen by the subjects.", isExperiment?"Random assignment supports a causal conclusion.":"Confounding variables can explain an association without causation.", `So this is ${correct}.`];
            misconception="Only random assignment of the treatment supports causation; a large sample does not.";
            hints=hintLadder("Was the treatment assigned or chosen?", "Assigned at random supports causation.", "Observed without assignment does not.", `This is ${correct}.`);
            break;
        }
    }
    return{latex, correct, alternate:correct, display, choices, expectedFormat, subskill, hints, solution, misconception};
}

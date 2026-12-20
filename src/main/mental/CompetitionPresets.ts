/**
 * @file The competition presets for the competition mental-session variant.
 * @description Each preset fixes the question count, total countdown and scoring
 * rules so a session cannot be configured into a format the event does not use.
 */
export interface CompetitionPreset{
    id: string;
    label: string;
    questions: number;
    seconds: number;
    pointsCorrect: number;
    pointsWrong: number;
    description: string;
}
/**
 * The supported competition presets in display order. Every entry and the list
 * itself are frozen so a session cannot mutate the rules it is scoring against.
 */
export let COMPETITION_PRESETS: readonly CompetitionPreset[]=Object.freeze([
    Object.freeze({id:"uil", label:"UIL Number Sense", questions:80, seconds:600, pointsCorrect:5, pointsWrong:-4, description:"80 questions in 10 minutes; +5 for a correct answer and -4 for an incorrect one."}),
    Object.freeze({id:"mathcounts-sprint", label:"MATHCOUNTS Sprint", questions:30, seconds:2400, pointsCorrect:1, pointsWrong:0, description:"30 questions in 40 minutes; +1 for a correct answer with no penalty."}),
    Object.freeze({id:"mathcounts-target", label:"MATHCOUNTS Target", questions:8, seconds:1440, pointsCorrect:1, pointsWrong:0, description:"8 questions in four 6-minute pairs; +1 for a correct answer with no penalty."}),
    Object.freeze({id:"mathcounts-countdown", label:"MATHCOUNTS Countdown", questions:1, seconds:45, pointsCorrect:1, pointsWrong:0, description:"1 question in 45 seconds; +1 for a correct answer with no penalty."})
]);
let byId: Map<string, CompetitionPreset>=new Map();
for (let preset of COMPETITION_PRESETS){
    byId.set(preset.id,preset);
}
let defaultPreset: CompetitionPreset=COMPETITION_PRESETS[0];
/**
 * Looks up one competition preset by id.
 * @param id - The preset id; a missing or unknown id falls back to "uil".
 * @returns The matching frozen preset.
 */
export function competitionPreset(id?: string): CompetitionPreset{
    return byId.get(id??"")??defaultPreset;
}
/**
 * Lists every competition preset in display order.
 * @returns A fresh array of the frozen presets.
 */
export function allCompetitionPresets(): CompetitionPreset[]{
    return COMPETITION_PRESETS.slice();
}

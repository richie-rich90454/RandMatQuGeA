/**
 * @file Tests for the competition preset catalog.
 * @description Pins the four event formats, the fallback to UIL, and the
 * immutability of the catalog and its entries.
 */
import{describe,it,expect}from"vitest";
import{COMPETITION_PRESETS,competitionPreset,allCompetitionPresets}from"../../../main/mental/CompetitionPresets";
import type{CompetitionPreset}from"../../../main/mental/CompetitionPresets";
describe("COMPETITION_PRESETS", ()=>{
    it("lists the four event formats in order with their rules", ()=>{
        expect(COMPETITION_PRESETS.map((preset: CompetitionPreset)=>preset.id)).toEqual(["uil", "mathcounts-sprint", "mathcounts-target", "mathcounts-countdown"]);
        expect(competitionPreset("uil")).toMatchObject({id:"uil", label:"UIL Number Sense", questions:80, seconds:600, pointsCorrect:5, pointsWrong:-4});
        expect(competitionPreset("mathcounts-sprint")).toMatchObject({id:"mathcounts-sprint", label:"MATHCOUNTS Sprint", questions:30, seconds:2400, pointsCorrect:1, pointsWrong:0});
        expect(competitionPreset("mathcounts-target")).toMatchObject({id:"mathcounts-target", label:"MATHCOUNTS Target", questions:8, seconds:1440, pointsCorrect:1, pointsWrong:0});
        expect(competitionPreset("mathcounts-countdown")).toMatchObject({id:"mathcounts-countdown", label:"MATHCOUNTS Countdown", questions:1, seconds:45, pointsCorrect:1, pointsWrong:0});
    });
    it("gives every preset a non-empty description", ()=>{
        for (let preset of COMPETITION_PRESETS){
            expect(preset.description.length).toBeGreaterThan(0);
        }
    });
    it("freezes the list and every entry", ()=>{
        expect(Object.isFrozen(COMPETITION_PRESETS)).toBe(true);
        for (let preset of COMPETITION_PRESETS){
            expect(Object.isFrozen(preset)).toBe(true);
            expect(()=>{
                (preset as {questions: number}).questions=99;
            }).toThrow();
        }
        expect(()=>{
            (COMPETITION_PRESETS as CompetitionPreset[]).push(competitionPreset("uil"));
        }).toThrow();
    });
});
describe("competitionPreset", ()=>{
    it("returns the registered entry for each known id", ()=>{
        for (let preset of COMPETITION_PRESETS){
            expect(competitionPreset(preset.id)).toBe(preset);
        }
    });
    it("falls back to UIL for a missing or undefined id", ()=>{
        let uil=competitionPreset("uil");
        expect(competitionPreset()).toBe(uil);
        expect(competitionPreset(undefined)).toBe(uil);
    });
    it("falls back to UIL for an unknown id", ()=>{
        let uil=competitionPreset("uil");
        expect(competitionPreset("unknown")).toBe(uil);
        expect(competitionPreset("")).toBe(uil);
    });
});
describe("allCompetitionPresets", ()=>{
    it("returns a fresh copy of the frozen presets", ()=>{
        let list=allCompetitionPresets();
        expect(list).toEqual(COMPETITION_PRESETS);
        expect(list).not.toBe(COMPETITION_PRESETS);
        list.pop();
        expect(allCompetitionPresets()).toHaveLength(4);
        expect(COMPETITION_PRESETS).toHaveLength(4);
        expect(allCompetitionPresets()[0]).toBe(competitionPreset("uil"));
    });
});

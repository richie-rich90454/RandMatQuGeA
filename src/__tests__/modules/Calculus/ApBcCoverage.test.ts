/**
 * @vitest-environment jsdom
 */
import{describe,it,expect}from"vitest";
import{topicRegistry}from"../../../main/services/TopicRegistry";
import"../../../modules/Calculus/RegisterTopics";
import{subSkillsFor}from"../../../modules/shared/SubSkills";
import{AP_BC_UNITS, isGap, summarizeGaps}from"../../../modules/Calculus/ApBcCoverage";
describe("AP Calculus BC coverage table",()=>{
    it("lists all ten units once, in order",()=>{
        expect(AP_BC_UNITS).toHaveLength(10);
        expect(AP_BC_UNITS.map(unit=>unit.unit)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
        expect(new Set(AP_BC_UNITS.map(unit=>unit.title)).size).toBe(10);
    });
    it("marks an entry either covered or a gap, never half of each",()=>{
        for(let unit of AP_BC_UNITS){
            for(let entry of unit.entries){
                let covered=entry.topicId!==null;
                expect(covered).toBe(entry.subskill!==null);
                if(isGap(entry)) expect(entry.note).toBeTruthy();
            }
        }
    });
    it("maps every covered entry to a registered topic and a declared sub-skill",()=>{
        for(let unit of AP_BC_UNITS){
            for(let entry of unit.entries){
                if(isGap(entry)) continue;
                expect(topicRegistry.getTopic(entry.topicId as string)).toBeDefined();
                expect(subSkillsFor(entry.topicId as string)).toContain(entry.subskill);
            }
        }
    });
    it("summarizes coverage and gaps per unit",()=>{
        let summaries=summarizeGaps();
        expect(summaries).toHaveLength(AP_BC_UNITS.length);
        let totalGaps=0;
        for(let i=0; i<AP_BC_UNITS.length; i++){
            let unit=AP_BC_UNITS[i];
            let summary=summaries[i];
            let gaps=unit.entries.filter(entry=>isGap(entry)).map(entry=>entry.procedure);
            expect(summary.unit).toBe(unit.unit);
            expect(summary.title).toBe(unit.title);
            expect(summary.gaps).toEqual(gaps);
            expect(summary.covered).toBe(unit.entries.length-gaps.length);
            expect(summary.covered+summary.gaps.length).toBe(unit.entries.length);
            totalGaps+=summary.gaps.length;
        }
        let nullEntries=0;
        for(let unit of AP_BC_UNITS) nullEntries+=unit.entries.filter(entry=>isGap(entry)).length;
        expect(totalGaps).toBe(nullEntries);
        expect(totalGaps).toBe(0);
    });
    it("reports an uncovered procedure as a gap",()=>{
        let summaries=summarizeGaps([{unit: 99, title: "Synthetic", entries: [
            {procedure: "Uncovered thing", topicId: null, subskill: null, note: "Future generator"},
            {procedure: "Covered thing", topicId: "lim", subskill: "algebraic"}
        ]}]);
        expect(summaries).toEqual([{unit: 99, title: "Synthetic", covered: 1, gaps: ["Uncovered thing"]}]);
    });
    it("summarizes only the units it is given",()=>{
        let first=summarizeGaps([AP_BC_UNITS[0]]);
        expect(first).toHaveLength(1);
        expect(first[0].unit).toBe(1);
        expect(first[0].gaps).toEqual([]);
    });
});

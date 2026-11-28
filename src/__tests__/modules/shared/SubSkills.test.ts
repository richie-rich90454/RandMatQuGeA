import{describe,it,expect}from"vitest";
import{subSkillsFor,hasSubSkills,allSubSkills,subSkillCount}from"../../../modules/shared/SubSkills";
describe("the sub-skill table",()=>{
    it("returns the declared procedures for a topic",()=>{
        expect(subSkillsFor("linear_eq")).toEqual(["one_step","two_step","both_sides","decimals","fractions","identity"]);
    });
    it("answers an empty list for a topic that declares none",()=>{
        expect(subSkillsFor("no_such_topic")).toEqual([]);
    });
    it("hands out a copy, so a caller cannot edit the table",()=>{
        let skills=subSkillsFor("add");
        skills.push("invented");
        expect(subSkillsFor("add")).not.toContain("invented");
    });
    it("reports which topics declare sub-skills",()=>{
        expect(hasSubSkills("add")).toBe(true);
        expect(hasSubSkills("no_such_topic")).toBe(false);
    });
    it("lists every topic with a copy of its sub-skills",()=>{
        let table=allSubSkills();
        expect(table.add).toEqual(subSkillsFor("add"));
        expect(Object.keys(table)).toHaveLength(204);
        table.add.push("invented");
        expect(subSkillsFor("add")).not.toContain("invented");
    });
    it("counts every declared sub-skill exactly once",()=>{
        let declared=0;
        for(let list of Object.values(allSubSkills())){
            declared+=list.length;
        }
        expect(subSkillCount()).toBe(declared);
        expect(subSkillCount()).toBeGreaterThan(0);
    });
});

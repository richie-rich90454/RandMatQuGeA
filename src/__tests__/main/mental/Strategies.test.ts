/**
 * @file Tests for the mental-math strategy registry.
 * @description Pins the ids the rest of the system is allowed to name, the phase
 * order, and the behavior of an unknown lookup.
 */
import{describe,it,expect}from"vitest";
import{strategy,strategiesForFamily,allStrategies,phaseOrder}from"../../../main/mental/Strategies";
describe("strategy", ()=>{
    it("returns the registered entry for a known id", ()=>{
        let found=strategy("make_ten");
        expect(found).toBeDefined();
        expect(found!.id).toBe("make_ten");
        expect(found!.family).toBe("addition");
        expect(found!.phase).toBe("deriving");
        expect(found!.steps.length).toBeGreaterThan(0);
        expect(found!.rationale.length).toBeGreaterThan(0);
    });
    it("returns undefined for an unknown id", ()=>{
        expect(strategy("does_not_exist")).toBeUndefined();
    });
    it("resolves an id shared by two families to a registered entry", ()=>{
        let addition=strategiesForFamily("addition").filter(s=>s.id==="compensation");
        let subtraction=strategiesForFamily("subtraction").filter(s=>s.id==="compensation");
        expect(addition).toHaveLength(1);
        expect(subtraction).toHaveLength(1);
        expect(strategy("compensation")!.id).toBe("compensation");
    });
});
describe("strategiesForFamily", ()=>{
    it("returns every addition strategy and nothing from another family", ()=>{
        let found=strategiesForFamily("addition");
        expect(found.map(s=>s.id)).toEqual(["make_ten", "doubles", "near_doubles", "bridging", "compensation", "left_to_right", "constant_difference"]);
        expect(found.every(s=>s.family==="addition")).toBe(true);
    });
    it("shares compatible numbers between division and estimation", ()=>{
        expect(strategiesForFamily("division").some(s=>s.id==="compatible_numbers")).toBe(true);
        expect(strategiesForFamily("estimation").some(s=>s.id==="compatible_numbers")).toBe(true);
    });
    it("returns an empty array for an unknown family", ()=>{
        expect(strategiesForFamily("calculus")).toEqual([]);
    });
});
describe("allStrategies", ()=>{
    it("lists each id exactly once", ()=>{
        let all=allStrategies();
        let ids=all.map(s=>s.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toContain("percent_anchors");
        expect(ids).toContain("divisibility_rules");
        expect(ids).toContain("adjust");
    });
    it("gives every strategy a valid phase and non-empty text", ()=>{
        for (let item of allStrategies()){
            expect(phaseOrder).toContain(item.phase);
            expect(item.label.length).toBeGreaterThan(0);
            expect(item.steps.length).toBeGreaterThan(0);
            expect(item.rationale.length).toBeGreaterThan(0);
        }
    });
});
describe("phaseOrder", ()=>{
    it("runs from counting through deriving to mastery", ()=>{
        expect(phaseOrder).toEqual(["counting", "deriving", "mastery"]);
    });
    it("is frozen", ()=>{
        expect(Object.isFrozen(phaseOrder)).toBe(true);
    });
});

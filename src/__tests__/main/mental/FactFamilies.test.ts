/**
 * @file Tests for the arithmetic fact-family drills.
 * @description Recomputes every answer from the printed operands, checks the
 * domain of each family, and pins the phase each kind of fact is practiced at.
 */
import{describe,it,expect}from"vitest";
import{factFamilies,buildFactQuestion}from"../../../main/mental/FactFamilies";
import type{FactFamily,FactQuestion}from"../../../main/mental/FactFamilies";
import{strategy,phaseOrder}from"../../../main/mental/Strategies";
import{seededRng}from"../../../main/core/Rng";
function recompute(q: FactQuestion): number{
    if (q.operation==="addition") return q.operands[0]+q.operands[1];
    if (q.operation==="subtraction") return q.operands[0]-q.operands[1];
    if (q.operation==="multiplication") return q.operands[0]*q.operands[1];
    return q.operands[0]/q.operands[1];
}
function family(id: string): FactFamily{
    return factFamilies().filter(f=>f.id===id)[0];
}
describe("factFamilies", ()=>{
    it("offers the four drills with their domains", ()=>{
        let families=factFamilies();
        expect(families.map(f=>f.id)).toEqual(["add_within_20", "sub_within_20", "mul_to_12", "div_to_12"]);
        expect(families.map(f=>f.max)).toEqual([20, 20, 12, 12]);
        expect(families.map(f=>f.operation)).toEqual(["addition", "subtraction", "multiplication", "division"]);
    });
    it("returns a fresh array each call", ()=>{
        let first=factFamilies();
        first.pop();
        expect(factFamilies()).toHaveLength(4);
    });
});
describe("buildFactQuestion", ()=>{
    it("is deterministic for a fixed seed", ()=>{
        for (let f of factFamilies()){
            let one=buildFactQuestion(f, seededRng(1234));
            let two=buildFactQuestion(f, seededRng(1234));
            expect(one).toEqual(two);
        }
    });
    it("keeps every fact in its domain and recomputes the answer", ()=>{
        for (let f of factFamilies()){
            for (let seed=0; seed<50; seed++){
                let q=buildFactQuestion(f, seededRng(seed));
                expect(q.operation).toBe(f.operation);
                expect(q.operands).toHaveLength(2);
                expect(q.answer).toBe(recompute(q));
                if (f.operation==="addition"){
                    expect(q.operands[0]+q.operands[1]).toBeLessThanOrEqual(f.max);
                    expect(q.operands.every(n=>n>=1)).toBe(true);
                }
                else if (f.operation==="subtraction"){
                    expect(q.operands[0]).toBeLessThanOrEqual(f.max);
                    expect(q.operands[1]).toBeLessThan(q.operands[0]);
                    expect(q.answer).toBeGreaterThan(0);
                }
                else if (f.operation==="multiplication"){
                    expect(q.operands.every(n=>n>=1&&n<=f.max)).toBe(true);
                    expect(q.answer).toBeLessThanOrEqual(f.max*f.max);
                }
                else{
                    expect(q.operands[1]).toBeGreaterThanOrEqual(1);
                    expect(q.operands[0]%q.operands[1]).toBe(0);
                    expect(q.answer).toBeLessThanOrEqual(f.max);
                }
            }
        }
    });
    it("reports a strategy that exists in the registry", ()=>{
        for (let f of factFamilies()){
            for (let seed=0; seed<20; seed++){
                let q=buildFactQuestion(f, seededRng(seed));
                expect(strategy(q.strategyId)).toBeDefined();
                expect(phaseOrder).toContain(q.phase);
            }
        }
    });
    it("can invite every strategy it maps", ()=>{
        let seen=new Set<string>();
        for (let f of factFamilies()){
            for (let seed=0; seed<300; seed++) seen.add(buildFactQuestion(f, seededRng(seed)).strategyId);
        }
        for (let id of ["doubles", "near_doubles", "make_ten", "bridging", "left_to_right", "compensation", "count_up", "x5_x25_x50", "difference_of_squares", "partial_products", "divisibility_rules", "compatible_numbers"]){
            expect(seen.has(id)).toBe(true);
        }
    });
    it("practices a doubles fact as deriving", ()=>{
        let found=false;
        for (let seed=0; seed<200&&!found; seed++){
            let q=buildFactQuestion(family("add_within_20"), seededRng(seed));
            if (q.operands[0]===q.operands[1]){
                expect(q.strategyId).toBe("doubles");
                expect(q.phase).toBe("deriving");
                found=true;
            }
        }
        expect(found).toBe(true);
    });
    it("practices a times-five fact as mastery", ()=>{
        let found=false;
        for (let seed=0; seed<200&&!found; seed++){
            let q=buildFactQuestion(family("mul_to_12"), seededRng(seed));
            if (q.operands[0]===5||q.operands[1]===5){
                expect(q.strategyId).toBe("x5_x25_x50");
                expect(q.phase).toBe("mastery");
                found=true;
            }
        }
        expect(found).toBe(true);
    });
    it("practices a small subtraction by counting up", ()=>{
        let found=false;
        for (let seed=0; seed<200&&!found; seed++){
            let q=buildFactQuestion(family("sub_within_20"), seededRng(seed));
            if (q.operands[1]<=3){
                expect(q.strategyId).toBe("count_up");
                expect(q.phase).toBe("counting");
                found=true;
            }
        }
        expect(found).toBe(true);
    });
});

/**
 * @file Tests for the estimation question builders.
 * @description Recomputes the exact answer from the printed operands and checks
 * that each mode's key really grades the answer it printed.
 */
import{describe,it,expect}from"vitest";
import{buildEstimation}from"../../../main/mental/Estimation";
import type{EstimationMode}from"../../../main/mental/Estimation";
import{seededRng}from"../../../main/core/Rng";
let modes: EstimationMode[]=["closest", "range", "over_under", "order_of_magnitude"];
describe("buildEstimation", ()=>{
    it("is deterministic for every mode and seed", ()=>{
        for (let mode of modes){
            let one=buildEstimation(mode, seededRng(77));
            let two=buildEstimation(mode, seededRng(77));
            expect(one).toEqual(two);
        }
    });
    it("recomputes the exact answer from the printed operands", ()=>{
        for (let mode of modes){
            for (let seed=0; seed<50; seed++){
                let q=buildEstimation(mode, seededRng(seed));
                let exact=q.operation==="+"?q.operands[0]+q.operands[1]:q.operands[0]*q.operands[1];
                expect(q.exact).toBe(exact);
                expect(q.operands.every(n=>n>0)).toBe(true);
                expect(q.prompt.length).toBeGreaterThan(0);
            }
        }
    });
    it("keys the closest mode to the nearest hundred", ()=>{
        for (let seed=0; seed<50; seed++){
            let q=buildEstimation("closest", seededRng(seed));
            expect(q.operation).toBe("+");
            expect(q.estimate).toBe(Math.round(q.exact/100)*100);
            expect(q.accepted).toEqual([q.estimate]);
            expect(q.tolerance).toBe(50);
            expect(q.prompt).toContain(`${q.operands[0]}+${q.operands[1]}`);
        }
    });
    it("keys the range mode to the bounds that contain the answer", ()=>{
        for (let seed=0; seed<50; seed++){
            let q=buildEstimation("range", seededRng(seed));
            expect(q.accepted).toHaveLength(2);
            let low=q.accepted[0] as number;
            let high=q.accepted[1] as number;
            expect(high-low).toBe(100);
            expect(low).toBeLessThanOrEqual(q.exact);
            expect(q.exact).toBeLessThanOrEqual(high);
            expect(q.tolerance).toBe(0);
            expect(q.prompt).toContain("hundreds");
        }
    });
    it("keys the over/under mode to the side of the landmark", ()=>{
        for (let seed=0; seed<50; seed++){
            let q=buildEstimation("over_under", seededRng(seed));
            expect(q.operation).toBe("*");
            expect(q.estimate%10).toBe(0);
            expect(q.estimate).not.toBe(q.exact);
            let expected=q.exact>q.estimate?"over":"under";
            expect(q.accepted).toEqual([expected]);
            expect(q.tolerance).toBe(0);
            expect(q.prompt).toContain(`${q.estimate}`);
        }
    });
    it("keys the order-of-magnitude mode to the power of ten", ()=>{
        for (let seed=0; seed<50; seed++){
            let q=buildEstimation("order_of_magnitude", seededRng(seed));
            let expected=Math.pow(10, Math.floor(Math.log10(q.exact)));
            expect(q.accepted).toEqual([expected]);
            expect(q.estimate).toBe(expected);
            expect(q.tolerance).toBe(0);
            expect(q.exact).toBeGreaterThanOrEqual(expected);
            expect(q.exact).toBeLessThan(expected*10);
        }
    });
    it("never leaves a tie between the exact answer and the over/under landmark", ()=>{
        let ties=0;
        for (let seed=0; seed<200; seed++){
            let q=buildEstimation("over_under", seededRng(seed));
            if (q.exact%10===0){
                ties++;
                expect(q.estimate).toBe(q.exact+10);
                expect(q.accepted).toEqual(["under"]);
            }
        }
        expect(ties).toBeGreaterThan(0);
    });
    it("rejects an unknown mode", ()=>{
        expect(()=>buildEstimation("guess" as EstimationMode, seededRng(1))).toThrow(/Unknown estimation mode/);
    });
    it("nudges the first operand when the second is already at the top of its range", ()=>{
        let firstDraw=(61-25+0.5)/65;
        let secondDraw=(89-25+0.5)/65;
        let values=[firstDraw, secondDraw];
        let q=buildEstimation("closest", ()=>values.shift() ?? 0);
        expect(q.operands).toEqual([62, 89]);
        expect(q.exact).toBe(151);
    });
});

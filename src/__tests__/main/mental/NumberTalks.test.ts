/**
 * @file Tests for deterministic number talks.
 * @description Checks that a talk is reproducible, that its size is honored and
 * clamped, that every answer is recomputed from the printed expression, and
 * that the strategies it names exist in the registry.
 */
import{describe,it,expect}from"vitest";
import{buildNumberTalk}from"../../../main/mental/NumberTalks";
import{strategy}from"../../../main/mental/Strategies";
import{seededRng}from"../../../main/core/Rng";
function product(expression: string): number{
    return expression.split("*").map(Number).reduce((acc, n)=>acc*n, 1);
}
describe("buildNumberTalk", ()=>{
    it("is deterministic for a fixed seed and size", ()=>{
        for (let size of [1, 4, 7]){
            let one=buildNumberTalk(seededRng(2024), size);
            let two=buildNumberTalk(seededRng(2024), size);
            expect(one).toEqual(two);
        }
    });
    it("defaults to four expressions", ()=>{
        expect(buildNumberTalk(seededRng(3)).expressions).toHaveLength(4);
    });
    it("clamps a size below one to a single expression", ()=>{
        expect(buildNumberTalk(seededRng(3), 0).expressions).toHaveLength(1);
        expect(buildNumberTalk(seededRng(3), -5).expressions).toHaveLength(1);
        expect(buildNumberTalk(seededRng(3), NaN).expressions).toHaveLength(1);
    });
    it("honors an ordinary size", ()=>{
        for (let size=1; size<=7; size++){
            expect(buildNumberTalk(seededRng(size), size).expressions).toHaveLength(size);
        }
    });
    it("recomputes every answer and keeps the expressions distinct", ()=>{
        for (let seed=0; seed<50; seed++){
            let talk=buildNumberTalk(seededRng(seed), 5);
            let seen=new Set<string>();
            for (let item of talk.expressions){
                expect(item.expression).toMatch(/^\d+\*\d+$/);
                expect(item.answer).toBe(product(item.expression));
                expect(seen.has(item.expression)).toBe(false);
                seen.add(item.expression);
            }
        }
    });
    it("names only strategies that exist in the registry", ()=>{
        for (let seed=0; seed<50; seed++){
            let talk=buildNumberTalk(seededRng(seed), 4);
            for (let item of talk.expressions){
                expect(item.strategyIds.length).toBeGreaterThan(0);
                for (let id of item.strategyIds){
                    expect(strategy(id)).toBeDefined();
                }
            }
        }
    });
    it("varies the structure across seeds", ()=>{
        let structures=new Set<string>();
        for (let seed=0; seed<100; seed++){
            let talk=buildNumberTalk(seededRng(seed), 4);
            expect(talk.structure.length).toBeGreaterThan(0);
            structures.add(talk.structure);
        }
        expect(structures.size).toBe(4);
    });
});

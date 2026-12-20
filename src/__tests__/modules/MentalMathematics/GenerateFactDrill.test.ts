import{describe,it,expect}from"vitest";
import{generateFactDrill}from"../../../modules/MentalMathematics/GenerateFactDrill";
import{allStrategies}from"../../../main/mental/Strategies";
import{seededRng}from"../../../main/core/Rng";
import{constant}from"../shared/ScriptRng";
import{binaryParts, binaryValue}from"./MentalCheck";
let strategyIds=new Set(allStrategies().map(item=>item.id));
let difficulties=["easy", "medium", "hard"];
describe("generateFactDrill",()=>{
    for(let difficulty of difficulties){
        it(`keys the printed fact at ${difficulty}`,()=>{
            for(let seed=1; seed<=40; seed++){
                let dto=generateFactDrill(difficulty, seededRng(seed));
                expect(Number(dto.correct)).toBe(binaryValue(dto.latex));
                expect(strategyIds.has(dto.subskill as string)).toBe(true);
                expect(dto.hints?.rungs).toHaveLength(3);
                expect(dto.solution?.length).toBeGreaterThan(1);
            }
        });
    }
    it("keeps easy drills within twenty",()=>{
        for(let seed=1; seed<=40; seed++){
            let[a, , b]=binaryParts(generateFactDrill("easy", seededRng(seed)).latex);
            expect(a).toBeLessThanOrEqual(20);
            expect(b).toBeLessThanOrEqual(20);
        }
    });
    it("draws every operation across the difficulty levels",()=>{
        let seen=new Set<string>();
        for(let difficulty of difficulties){
            for(let seed=1; seed<=80; seed++){
                let latex=generateFactDrill(difficulty, seededRng(seed)).latex;
                if (latex.includes("\\times")) seen.add("multiplication");
                else if (latex.includes("\\div")) seen.add("division");
                else if (latex.includes("+")) seen.add("addition");
                else seen.add("subtraction");
            }
        }
        expect(seen).toEqual(new Set(["addition", "subtraction", "multiplication", "division"]));
    });
    it("survives a constant random source",()=>{
        expect(Number(generateFactDrill("medium", constant(0.5)).correct)).toBeGreaterThan(0);
    });
    it("uses family-specific strategy text for equal factors and round subtrahends",()=>{
        let multiplication=generateFactDrill("medium", seededRng(2));
        expect(multiplication.latex).toContain("\\times");
        expect(multiplication.subskill).toBe("partial_products");
        expect(multiplication.solution?.join(" ")).toContain("Split one factor");
        let subtraction=generateFactDrill("easy", seededRng(25));
        expect(subtraction.latex).toContain("-");
        expect(subtraction.subskill).toBe("compensation");
        expect(subtraction.solution?.join(" ")).toContain("Round the subtrahend");
    });
    it("is deterministic for a fixed seed",()=>{
        expect(generateFactDrill("hard", seededRng(7))).toEqual(generateFactDrill("hard", seededRng(7)));
    });
});

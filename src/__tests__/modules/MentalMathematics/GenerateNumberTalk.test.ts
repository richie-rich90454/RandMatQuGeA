import{describe,it,expect}from"vitest";
import{generateNumberTalk}from"../../../modules/MentalMathematics/GenerateNumberTalk";
import{seededRng}from"../../../main/core/Rng";
import{binaryValue}from"./MentalCheck";
describe("generateNumberTalk",()=>{
    for(let[difficulty, size]of [["easy", 3], ["medium", 4], ["hard", 5]] as [string, number][]){
        it(`keys the last expression of a ${size}-expression string at ${difficulty}`,()=>{
            for(let seed=1; seed<=40; seed++){
                let dto=generateNumberTalk(difficulty, seededRng(seed));
                expect(Number(dto.correct)).toBe(binaryValue(dto.latex));
                expect(dto.subskill).toBe("problem_string");
                expect(dto.solution).toHaveLength(size+1);
            }
        });
    }
    it("reaches every number-talk theme",()=>{
        let structures=new Set<string>();
        for(let seed=1; seed<=400; seed++){
            structures.add(generateNumberTalk("medium", seededRng(seed)).solution?.[0] as string);
        }
        expect(structures.size).toBe(4);
    });
    it("is deterministic for a fixed seed",()=>{
        expect(generateNumberTalk("medium", seededRng(5))).toEqual(generateNumberTalk("medium", seededRng(5)));
    });
});

import{describe,it,expect}from"vitest";
import{generateSquares}from"../../../modules/MentalMathematics/GenerateSquares";
import{seededRng}from"../../../main/core/Rng";
import{branchRng} from"../shared/ScriptRng";
import{binaryValue, squareBase}from"./MentalCheck";
import type{QuestionDto}from"../../../types/global";
/**
 * Recomputes a squares answer from the printed expression.
 */
function expectedAnswer(dto: QuestionDto): number{
    if (dto.latex.includes("^2")){
        let n=squareBase(dto.latex);
        return n*n;
    }
    return binaryValue(dto.latex);
}
describe("generateSquares branch selection",()=>{
    it("selects the near-base square and names near_100 at base one hundred",()=>{
        let dto=generateSquares("hard", branchRng(0, 2, [0.95, 0.5, 0.2]));
        expect(dto.subskill).toBe("near_100");
        expect(Number(dto.correct)).toBe(expectedAnswer(dto));
    });
    it("selects the near-base square and names compensation below one hundred",()=>{
        let dto=generateSquares("medium", branchRng(0, 2, [0.1, 0.5, 0.2]));
        expect(dto.subskill).toBe("compensation");
        expect(Number(dto.correct)).toBe(expectedAnswer(dto));
    });
    it("selects the equidistant product and names difference_of_squares",()=>{
        let dto=generateSquares("medium", branchRng(1, 2));
        expect(dto.subskill).toBe("difference_of_squares");
        expect(Number(dto.correct)).toBe(expectedAnswer(dto));
    });
});
describe("generateSquares answers",()=>{
    it("recomputes every answer across difficulties and seeds",()=>{
        for(let difficulty of ["easy", "medium", "hard"]){
            for(let seed=1; seed<=60; seed++){
                let dto=generateSquares(difficulty, seededRng(seed));
                expect(Number(dto.correct)).toBe(expectedAnswer(dto));
            }
        }
    });
    it("handles a square below its base",()=>{
        let dto=generateSquares("medium", branchRng(0, 2, [0.1, 0.5, 0.1]));
        expect(dto.solution?.[0]).toContain(" - ");
        expect(Number(dto.correct)).toBe(expectedAnswer(dto));
    });
    it("handles a square above its base",()=>{
        let dto=generateSquares("medium", branchRng(0, 2, [0.1, 0.5, 0.9]));
        expect(dto.solution?.[0]).toContain(" + ");
        expect(Number(dto.correct)).toBe(expectedAnswer(dto));
    });
    it("is deterministic for a fixed seed",()=>{
        expect(generateSquares("hard", seededRng(17))).toEqual(generateSquares("hard", seededRng(17)));
    });
});

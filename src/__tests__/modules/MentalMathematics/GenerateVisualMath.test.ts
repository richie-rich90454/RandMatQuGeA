import{describe,it,expect}from"vitest";
import{generateTenFrame,generateNumberBond}from"../../../modules/MentalMathematics/index";
import{seededRng}from"../../../main/core/Rng";
import{branchRng}from"../shared/ScriptRng";
import type{QuestionDto}from"../../../types/global";
interface BondParams{
    whole: number;
    partA: number;
    partB: number;
    hidden: "whole"|"partA"|"partB";
}
interface FrameParams{
    filled: number;
    total: number;
}
function bondParams(dto: QuestionDto): BondParams{
    return dto.visualization!.params as unknown as BondParams;
}
function frameParams(dto: QuestionDto): FrameParams{
    return dto.visualization!.params as unknown as FrameParams;
}
function expectExactOptions(dto: QuestionDto): void{
    let choices=dto.choices as string[];
    expect(choices).toHaveLength(4);
    expect(choices[0]).toBe(dto.correct);
    expect(new Set(choices).size).toBe(4);
    expect(choices.filter(choice=>Number(choice)===Number(dto.correct))).toHaveLength(1);
    for (let choice of choices){
        expect(choice).toMatch(/^-?\d+$/);
    }
}
function expectLadder(dto: QuestionDto): void{
    expect(dto.hints?.rungs).toHaveLength(3);
    expect(dto.hints?.concede).toContain(dto.correct);
    expect(dto.solution?.length).toBeGreaterThan(0);
    expect(dto.misconception?.length).toBeGreaterThan(0);
    expect(dto.expectedFormat).toBe("Enter a whole number");
}
function expectTenFrameAnswer(dto: QuestionDto): void{
    let params=frameParams(dto);
    expect(dto.visualization?.shape).toBe("tenFrame");
    expect(Object.keys(params).sort()).toEqual(["filled", "total"]);
    expect(params.total).toBe(10);
    expect(Number.isInteger(params.filled)).toBe(true);
    expect(params.filled).toBeGreaterThanOrEqual(0);
    expect(params.filled).toBeLessThanOrEqual(10);
    if (dto.subskill==="make_ten"){
        let match=dto.latex.match(/^The ten frame shows (\d+) counters\. How many more make 10\?$/);
        expect(match).not.toBeNull();
        expect(Number(match![1])).toBe(params.filled);
        expect(Number(dto.correct)).toBe(10-params.filled);
    }else{
        expect(dto.subskill).toBe("count_filled");
        expect(dto.latex).toBe("Look at the ten frame. How many counters are filled?");
        expect(Number(dto.correct)).toBe(params.filled);
    }
}
function expectNumberBondAnswer(dto: QuestionDto): void{
    let params=bondParams(dto);
    expect(dto.visualization?.shape).toBe("numberBond");
    expect(Object.keys(params).sort()).toEqual(["hidden", "partA", "partB", "whole"]);
    expect(Number.isInteger(params.whole)).toBe(true);
    expect(Number.isInteger(params.partA)).toBe(true);
    expect(Number.isInteger(params.partB)).toBe(true);
    if (dto.subskill==="find_whole"){
        let match=dto.latex.match(/^The number bond has two parts, (\d+) and (\d+)\. What is the whole\?$/);
        expect(match).not.toBeNull();
        expect(params.hidden).toBe("whole");
        expect(Number(match![1])).toBe(params.partA);
        expect(Number(match![2])).toBe(params.partB);
        expect(params.whole).toBe(params.partA+params.partB);
        expect(Number(dto.correct)).toBe(params.partA+params.partB);
    }else if (dto.subskill==="find_part"){
        let match=dto.latex.match(/^The number bond has a whole of (\d+) and one part of (\d+)\. What is the missing part\?$/);
        expect(match).not.toBeNull();
        expect(params.hidden).toBe("partB");
        expect(Number(match![1])).toBe(params.whole);
        expect(Number(match![2])).toBe(params.partA);
        expect(params.whole).toBe(params.partA+params.partB);
        expect(Number(dto.correct)).toBe(params.whole-params.partA);
    }else{
        expect(dto.subskill).toBe("part_part_whole");
        let match=dto.latex.match(/^The number bond has a whole of (\d+) and one part of (\d+)\. What number completes (\d+) \+ \? = (\d+)\?$/);
        expect(match).not.toBeNull();
        expect(params.hidden).toBe("partA");
        expect(Number(match![1])).toBe(params.whole);
        expect(Number(match![2])).toBe(params.partB);
        expect(Number(match![3])).toBe(params.partB);
        expect(Number(match![4])).toBe(params.whole);
        expect(params.whole).toBe(params.partA+params.partB);
        expect(Number(dto.correct)).toBe(params.whole-params.partB);
    }
}
describe("generateTenFrame branches",()=>{
    it("asks how many more make ten for the make_ten branch",()=>{
        let dto=generateTenFrame("medium", branchRng(0, 2));
        expect(dto.subskill).toBe("make_ten");
        expect(dto.latex).toContain("How many more make 10?");
        expectTenFrameAnswer(dto);
    });
    it("asks for the filled count for the count_filled branch",()=>{
        let dto=generateTenFrame("medium", branchRng(1, 2));
        expect(dto.subskill).toBe("count_filled");
        expect(dto.latex).toBe("Look at the ten frame. How many counters are filled?");
        expectTenFrameAnswer(dto);
    });
    it("hints at empty cells rather than the answer on the make_ten branch",()=>{
        let dto=generateTenFrame("easy", branchRng(0, 2));
        expect(dto.hints?.rungs[0]).toContain("empty cells");
        expect(dto.hints?.rungs.join(" ")).not.toContain(`answer is ${dto.correct}`);
        expectLadder(dto);
    });
    it("hints at counting filled circles on the count_filled branch",()=>{
        let dto=generateTenFrame("hard", branchRng(1, 2));
        expect(dto.hints?.rungs[0]).toContain("filled circles");
        expectLadder(dto);
    });
});
describe("generateNumberBond branches",()=>{
    it("finds the missing part for the find_part branch",()=>{
        let dto=generateNumberBond("medium", branchRng(0, 3));
        expect(dto.subskill).toBe("find_part");
        expect(dto.latex).toContain("What is the missing part?");
        expectNumberBondAnswer(dto);
    });
    it("finds the whole for the find_whole branch",()=>{
        let dto=generateNumberBond("medium", branchRng(1, 3));
        expect(dto.subskill).toBe("find_whole");
        expect(dto.latex).toContain("What is the whole?");
        expectNumberBondAnswer(dto);
    });
    it("finds the missing addend for the missing_addend branch",()=>{
        let dto=generateNumberBond("medium", branchRng(2, 3));
        expect(dto.subskill).toBe("part_part_whole");
        expect(dto.latex).toContain("+ ? =");
        expectNumberBondAnswer(dto);
    });
    it("gives each branch its own opening hint and misconception",()=>{
        let openers=new Set<string>();
        let misconceptions=new Set<string>();
        for (let index=0; index<3; index++){
            let dto=generateNumberBond("easy", branchRng(index, 3));
            openers.add(dto.hints!.rungs[0]);
            misconceptions.add(dto.misconception!);
            expectLadder(dto);
        }
        expect(openers.size).toBe(3);
        expect(misconceptions.size).toBe(3);
    });
});
describe("visual math contracts",()=>{
    it("recomputes every ten-frame answer across difficulties and seeds",()=>{
        let subskills=new Set<string>();
        for (let difficulty of ["easy", "medium", "hard"]){
            for (let seed=1; seed<=60; seed++){
                let dto=generateTenFrame(difficulty, seededRng(seed));
                subskills.add(dto.subskill as string);
                expectTenFrameAnswer(dto);
                expectExactOptions(dto);
                expectLadder(dto);
            }
        }
        expect(subskills).toEqual(new Set(["make_ten", "count_filled"]));
    });
    it("recomputes every number-bond answer across difficulties and seeds",()=>{
        let subskills=new Set<string>();
        for (let difficulty of ["easy", "medium", "hard"]){
            for (let seed=1; seed<=60; seed++){
                let dto=generateNumberBond(difficulty, seededRng(seed));
                subskills.add(dto.subskill as string);
                expectNumberBondAnswer(dto);
                expectExactOptions(dto);
                expectLadder(dto);
            }
        }
        expect(subskills).toEqual(new Set(["find_part", "find_whole", "part_part_whole"]));
    });
    it("keeps the ten-frame total at ten and the filled count inside the difficulty range",()=>{
        let ranges: Record<string, [number, number]>={easy:[2, 5], medium:[3, 8], hard:[5, 9]};
        for (let difficulty of ["easy", "medium", "hard"]){
            for (let seed=1; seed<=40; seed++){
                let dto=generateTenFrame(difficulty, seededRng(seed));
                let params=frameParams(dto);
                expect(params.total).toBe(10);
                expect(params.filled).toBeGreaterThanOrEqual(ranges[difficulty][0]);
                expect(params.filled).toBeLessThanOrEqual(ranges[difficulty][1]);
            }
        }
    });
    it("widens the number-bond ranges with difficulty",()=>{
        let maxWhole: Record<string, number>={easy:10, medium:20, hard:50};
        let maxPart: Record<string, number>={easy:5, medium:10, hard:25};
        for (let difficulty of ["easy", "medium", "hard"]){
            let sawWhole=0;
            let sawPart=0;
            for (let seed=1; seed<=80; seed++){
                let dto=generateNumberBond(difficulty, seededRng(seed));
                let params=bondParams(dto);
                expect(params.whole).toBeLessThanOrEqual(maxWhole[difficulty]);
                sawWhole=Math.max(sawWhole, params.whole);
                if (dto.subskill==="find_whole"){
                    expect(params.partA).toBeLessThanOrEqual(maxPart[difficulty]);
                    expect(params.partB).toBeLessThanOrEqual(maxPart[difficulty]);
                    sawPart=Math.max(sawPart, params.partA, params.partB);
                }
            }
            expect(sawWhole).toBeGreaterThan(0);
            expect(sawPart).toBeGreaterThan(0);
        }
    });
    it("is deterministic for a fixed seed",()=>{
        for (let seed of [1, 7, 2024]){
            for (let difficulty of ["easy", "medium", "hard"]){
                expect(generateTenFrame(difficulty, seededRng(seed))).toEqual(generateTenFrame(difficulty, seededRng(seed)));
                expect(generateNumberBond(difficulty, seededRng(seed))).toEqual(generateNumberBond(difficulty, seededRng(seed)));
            }
        }
    });
    it("defaults to Math.random when no source is supplied",()=>{
        let dto=generateTenFrame("medium");
        expectTenFrameAnswer(dto);
        let bond=generateNumberBond("medium");
        expectNumberBondAnswer(bond);
    });
});

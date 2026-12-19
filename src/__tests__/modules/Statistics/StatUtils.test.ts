/**
 * @file Tests for the shared statistics helpers.
 * @description Each helper's contract, including the empty-list and even-length
 * cases that a generator's data never reaches.
 */
import{describe,it,expect}from"vitest";
import{meanOf, medianOf, quartiles, dataList, clamp, span, hintLadder}from"../../../modules/Statistics/StatUtils";

describe("StatUtils",()=>{
    it("averages a list and answers zero for an empty one",()=>{
        expect(meanOf([])).toBe(0);
        expect(meanOf([1, 2, 3])).toBe(2);
    });
    it("takes the middle value of a sorted list at either length",()=>{
        expect(medianOf([])).toBe(0);
        expect(medianOf([1, 2, 3])).toBe(2);
        expect(medianOf([1, 2, 3, 4])).toBe(2.5);
    });
    it("splits an odd list into halves around the median",()=>{
        expect(quartiles([1, 2, 3, 4, 5, 6, 7, 8, 9])).toEqual({q1:2.5, median:5, q3:7.5});
    });
    it("joins a data set for a prompt",()=>{
        expect(dataList([1, 2, 3])).toBe("1, 2, 3");
    });
    it("clamps to the inclusive range",()=>{
        expect(clamp(-1, 0, 10)).toBe(0);
        expect(clamp(5, 0, 10)).toBe(5);
        expect(clamp(11, 0, 10)).toBe(10);
    });
    it("selects the magnitude for each difficulty",()=>{
        expect(span("easy", 1, 2, 3)).toBe(1);
        expect(span("hard", 1, 2, 3)).toBe(3);
        expect(span(undefined, 1, 2, 3)).toBe(2);
    });
    it("builds a three-rung ladder with a concession",()=>{
        let ladder=hintLadder("a", "b", "c", "answer");
        expect(ladder.rungs).toEqual(["a", "b", "c"]);
        expect(ladder.concede).toBe("answer");
    });
});

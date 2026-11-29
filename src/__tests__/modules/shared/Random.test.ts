import{describe,it,expect}from"vitest";
import{randInt,randStep,randDecimal,randNonZero,pick,pickMany,shuffle}from"../../../modules/shared/Random";
describe("randInt",()=>{
    it("draws within the inclusive range",()=>{
        expect(randInt(()=>0,1,6)).toBe(1);
        expect(randInt(()=>0.999,1,6)).toBe(6);
    });
    it("accepts a reversed range",()=>{
        expect(randInt(()=>0,6,1)).toBe(1);
        expect(randInt(()=>0.999,6,1)).toBe(6);
    });
});
describe("randStep",()=>{
    it("draws a multiple of the step within the range",()=>{
        expect(randStep(()=>0,10,40,5)).toBe(10);
        expect(randStep(()=>0.999,10,40,5)).toBe(40);
    });
    it("falls back to a plain draw for a non-positive step",()=>{
        expect(randStep(()=>0,3,7,0)).toBe(3);
        expect(randStep(()=>0.999,3,7,-2)).toBe(7);
    });
    it("answers the lower bound when the range holds no multiple",()=>{
        expect(randStep(()=>0,6,9,10)).toBe(6);
    });
});
describe("randDecimal",()=>{
    it("quantises to the requested places",()=>{
        expect(randDecimal(()=>1/3,0,1,2)).toBe(0.33);
        expect(randDecimal(()=>0.5,0,10,0)).toBe(5);
    });
    it("normalises a negative zero to zero",()=>{
        expect(randDecimal(()=>0,-0.001,0.001,2)).toBe(0);
    });
    it("keeps the drawn value inside a range the rounding would leave",()=>{
        expect(randDecimal(()=>1,0,0.996,2)).toBe(0.996);
        expect(randDecimal(()=>0,0.004,1,2)).toBe(0.004);
    });
});
describe("randNonZero",()=>{
    it("draws until it has a non-zero value",()=>{
        let draws=[0,0.5];
        let index=0;
        expect(randNonZero(()=>draws[index++],-0.04,0.2,1)).toBe(0.1);
    });
    it("falls back to the upper bound when every draw is zero",()=>{
        expect(randNonZero(()=>0,0,2,0)).toBe(2);
    });
    it("falls back to the lower bound when neither bound is positive",()=>{
        expect(randNonZero(()=>0,-0.004,-0.002,2)).toBe(-0.004);
    });
});
describe("pick",()=>{
    it("draws from the list",()=>{
        expect(pick(()=>0,["a","b"])).toBe("a");
        expect(pick(()=>0.999,["a","b"])).toBe("b");
    });
    it("reports an empty list rather than returning undefined",()=>{
        expect(()=>pick(()=>0,[])).toThrow("pick: empty list");
    });
});
describe("pickMany",()=>{
    it("draws distinct values in list order",()=>{
        expect(pickMany(()=>0,[1,2,3,4],2)).toEqual([2,3]);
    });
    it("never asks for more values than the list holds",()=>{
        expect(pickMany(()=>0,[1,2],5)).toEqual([1,2]);
    });
    it("answers nothing when nothing is asked for",()=>{
        expect(pickMany(()=>0,[1,2],0)).toEqual([]);
    });
});
describe("shuffle",()=>{
    it("shuffles in place and returns the same array",()=>{
        let items=[1,2,3];
        expect(shuffle(()=>0,items)).toBe(items);
        expect(items).toEqual([2,3,1]);
    });
    it("leaves a one-element or empty array alone",()=>{
        expect(shuffle(()=>0,[])).toEqual([]);
        expect(shuffle(()=>0,[1])).toEqual([1]);
    });
});

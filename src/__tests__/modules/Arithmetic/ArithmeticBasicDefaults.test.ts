/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{generateAddition,generateSubtraction,generateMultiplication,generateDivision}from"../../../modules/Arithmetic/ArithmeticBasic.js";
import{constant}from"../shared/ScriptRng";
describe("ArithmeticBasic difficulty default",()=>{
    let generators=[generateAddition, generateSubtraction, generateMultiplication, generateDivision];
    for(let generator of generators){
        it(generator.name+" falls back to the medium range when difficulty is omitted",()=>{
            let dto=generator(undefined, constant(0.5));
            expect(dto.expectedFormat).toBeTruthy();
            expect(dto.choices?.length).toBe(4);
        });
        it(generator.name+" falls back to the medium range for an empty difficulty",()=>{
            let dto=generator("", constant(0.5));
            expect(dto.correct).toBeDefined();
        });
    }
    it("keeps distinct options in each generator",()=>{
        for(let generator of generators){
            let dto=generator("medium", constant(0.5));
            let choices=dto.choices as string[];
            expect(choices[0]).toBe(dto.correct);
            expect(new Set(choices).size).toBe(choices.length);
        }
    });
    it("replaces a zero divisor",()=>{
        let dto=generateDivision("medium", constant(0.0));
        let divisor=Number(/\\div ([-\d.]+)=/.exec(dto.latex)?.[1]);
        expect(divisor).not.toBe(0);
        expect(Number.isFinite(Number(dto.correct))).toBe(true);
    });
});

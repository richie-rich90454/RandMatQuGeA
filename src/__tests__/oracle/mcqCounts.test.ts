/** @vitest-environment jsdom */
import{describe,it,expect}from"vitest";
import{registeredTopicIds,sampleQuestion}from"./Harness";
import{buildChoiceSet}from"../../main/Mcq";
import{seededRng}from"../../main/core/Rng";
import{canonicalNumeric,sameNumericValue,equivalentWordAnswers}from"../../main/AnswerFormat";
import type{QuestionDto}from"../../types/global";
function same(a: string, b: string, decimals: number): boolean{
    if (equivalentWordAnswers(a, b)) return true;
    if (canonicalNumeric(a)===canonicalNumeric(b)) return true;
    return sameNumericValue(a, b, decimals);
}
describe("configured MCQ counts across every registered topic",()=>{
    it("offers exactly 2-6 options with one correct",async()=>{
        let failures:string[]=[];
        for(let topicId of registeredTopicIds()){
            for(let difficulty of ["easy","medium","hard"]){
                for(let seed=1; seed<=3; seed++){
                    let sample=await sampleQuestion(topicId, difficulty, seed);
                    let dto:QuestionDto=sample.dto;
                    for(let count=2; count<=6; count++){
                        let options=buildChoiceSet(dto.correct, dto.choices, seededRng(seed), count);
                        let numericKey=Number.isFinite(Number(dto.correct));
                        if(numericKey&&options.length!==count){
                            failures.push(topicId+"/"+difficulty+"/seed"+seed+"/count"+count+": offered "+options.length+" options for numeric "+JSON.stringify(dto.correct));
                            continue;
                        }
                        if(!numericKey&&(options.length<2||options.length>count)){
                            failures.push(topicId+"/"+difficulty+"/seed"+seed+"/count"+count+": offered "+options.length+" options for word answer "+JSON.stringify(dto.correct));
                            continue;
                        }
                        let decimals=Math.max(2,((dto.correct.match(/\.(\d+)/)||[,""])[1]||"").length);
                        let correct=options.filter(option=>same(option, dto.correct, decimals)).length;
                        if(correct!==1){
                            failures.push(topicId+"/"+difficulty+"/seed"+seed+"/count"+count+": "+correct+" correct options in "+JSON.stringify(options));
                        }
                    }
                }
            }
        }
        expect(failures.slice(0,40)).toEqual([]);
    },900000);
});

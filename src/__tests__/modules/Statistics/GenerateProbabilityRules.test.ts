/**
 * @file Tests for generateProbabilityRules.
 * @description Determinism, the option contract, every branch, and a
 * recomputation of each probability from the values printed in the prompt.
 */
import{describe,it,expect}from"vitest";
import{generateProbabilityRules}from"../../../modules/Statistics/GenerateProbabilityRules";
import{fmt, roundTo}from"../../../modules/shared/Numeric";
import{expectContract, expectDeterministic, expectBranches, drive}from"./StatTestSupport";

/** The four independence statements, spelled as the generator spells them. */
const INDEPENDENT="independent, since P(A and B) = P(A)P(B)";
const NOT_INDEPENDENT="not independent, since P(A and B) does not equal P(A)P(B)";

/**
 * Reads a decimal that follows a fixed label.
 * @param text - The prompt.
 * @param label - The label, already escaped for a regular expression.
 * @returns The value.
 */
function valueAfter(text: string, label: string): number{
    let match=text.match(new RegExp(label+"(-?[\\d.]+)"));
    if (!match) throw new Error("missing "+label+" in "+text);
    return Number(match[1]);
}

describe("generateProbabilityRules",()=>{
    it("is deterministic for a fixed seed",()=>{
        for(let seed=1; seed<=20; seed++) expectDeterministic(generateProbabilityRules, "hard", seed);
    });
    it("satisfies the DTO and option contract",()=>{
        for(let dto of drive(generateProbabilityRules)) expectContract(dto);
    });
    it("reaches every branch",()=>{
        expectBranches(generateProbabilityRules, ["addition_rule", "conditional_probability", "independence_check", "two_way_table", "bayes"]);
    });
    it("adds the marginal probabilities and subtracts the overlap once",()=>{
        let checked=0;
        for(let dto of drive(generateProbabilityRules)){
            if (dto.subskill!=="addition_rule") continue;
            let a=valueAfter(dto.latex, "P\\(A\\)=");
            let b=valueAfter(dto.latex, "P\\(B\\)=");
            let both=valueAfter(dto.latex, "P\\(A \\\\cap B\\)=");
            expect(dto.correct).toBe(fmt(roundTo(a+b-both, 2), 2));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("divides the joint probability by the given event",()=>{
        let checked=0;
        for(let dto of drive(generateProbabilityRules)){
            if (dto.subskill!=="conditional_probability") continue;
            let both=valueAfter(dto.latex, "P\\(A \\\\cap B\\)=");
            let given=valueAfter(dto.latex, "P\\(B\\)=");
            expect(dto.correct).toBe(fmt(roundTo(both/given, 4), 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("decides independence by comparing the joint probability with the product",()=>{
        let checked=0;
        for(let dto of drive(generateProbabilityRules)){
            if (dto.subskill!=="independence_check") continue;
            let a=valueAfter(dto.latex, "P\\(A\\)=");
            let b=valueAfter(dto.latex, "P\\(B\\)=");
            let both=valueAfter(dto.latex, "P\\(A \\\\cap B\\)=");
            let independent=roundTo(a*b, 2)===roundTo(both, 2);
            expect(dto.correct).toBe(independent?INDEPENDENT:NOT_INDEPENDENT);
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("conditions on the junior total in the two-way table",()=>{
        let checked=0;
        for(let dto of drive(generateProbabilityRules)){
            if (dto.subskill!=="two_way_table") continue;
            let printed=dto.latex.match(/(\d+) juniors who play a sport and (\d+) who do not, and (\d+) seniors who play a sport and (\d+) who do not/);
            expect(printed).not.toBeNull();
            let play=Number(printed![1]);
            let notPlay=Number(printed![2]);
            expect(dto.correct).toBe(fmt(roundTo(play/(play+notPlay), 4), 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
    it("divides true positives by all positives in the Bayes question",()=>{
        let checked=0;
        for(let dto of drive(generateProbabilityRules)){
            if (dto.subskill!=="bayes") continue;
            let printed=dto.latex.match(/Of those, (\d+) test positive\. Of the (\d+) people without the disease, (\d+) test positive/);
            expect(printed).not.toBeNull();
            let truePositive=Number(printed![1]);
            let falsePositive=Number(printed![3]);
            expect(dto.correct).toBe(fmt(roundTo(truePositive/(truePositive+falsePositive), 4), 4));
            checked++;
        }
        expect(checked).toBeGreaterThan(0);
    });
});

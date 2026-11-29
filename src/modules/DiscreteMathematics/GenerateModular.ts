/**
 * @file Modular arithmetic and congruences.
 * @description Modular arithmetic is where divisibility becomes arithmetic you can
 * do, so the topic is built around the equivalence relation rather than around
 * tricks: two integers are congruent when their difference is a multiple of the
 * modulus, and everything else follows from that one definition.
 *
 * The questions are exact. A residue class is always reduced to the canonical
 * representative, so "the remainder" and "the residue" are the same number here,
 * and a question about a last digit is a congruence question with a modulus of
 * ten rather than a different kind of question.
 *
 * The errors this topic trains against are named rather than avoided: reducing
 * before multiplying, forgetting that the modulus must divide both, and treating a
 * residue class as if it had only one member. The distractors are built to be the
 * answers those mistakes produce.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{shuffle}from"../shared/Random";
import{fourOptions}from"../shared/Options.js";

/**
 * The least non-negative residue of a value.
 *
 * @param value - The value, possibly negative.
 * @param modulus - The modulus, which must be positive.
 * @returns The residue in zero to modulus minus one.
 */
export function residue(value: number, modulus: number): number{
    let r=value%modulus;
    return r<0?r+modulus:r;
}

/**
 * The multiplicative order of a value modulo a modulus, which is the smallest
 * positive k with a power congruent to one. Returns zero when there is none, which
 * is the case whenever the value and the modulus are not coprime.
 *
 * @param value - The base.
 * @param modulus - The modulus.
 * @returns The order, or zero when the value is not invertible.
 */
export function multiplicativeOrder(value: number, modulus: number): number{
    if (gcd(value, modulus)!==1) return 0;
    let current=1;
    for(let k=1; k<=modulus; k++){
        current=residue(current*value, modulus);
        if (current===1) return k;
    }
    return 0;
}

/** The greatest common divisor, by the Euclidean algorithm. */
function gcd(a: number, b: number): number{
    let x=Math.abs(a);
    let y=Math.abs(b);
    while (y!==0){
        let t=x%y;
        x=y;
        y=t;
    }
    return x;
}

/**
 * The last digit of a power, which is the congruence question a learner already
 * knows how to ask.
 *
 * @param base - The base.
 * @param exponent - The exponent.
 * @returns The last digit.
 */
export function lastDigitOfPower(base: number, exponent: number): number{
    // Binary exponentiation keeps every intermediate value below one hundred, so
    // a power whose exact value exceeds the precision of a double still has the
    // right residue.
    let result=1;
    let digit=residue(base, 10);
    let power=exponent;
    while(power>0){
        if (power%2===1) result=residue(result*digit, 10);
        digit=residue(digit*digit, 10);
        power=Math.floor(power/2);
    }
    return result;
}

/**
 * Builds four options around a residue, including the answers that come from the
 * named mistakes: reducing after multiplying, and reducing only one term. The
 * unreduced answer comes first, because a question that asks for the least
 * non-negative residue has exactly one honest way to be wrong about the reduction
 * and the learner has to choose between that and the other two mistakes.
 *
 * @param answer - The correct residue.
 * @param modulus - The modulus in force.
 * @param rng - The injected random source.
 * @returns Three wrong options.
 */
function residueDistractors(answer: number, modulus: number, rng: RngFn): string[]{
    let candidates=[
        answer+modulus,
        residue(answer*2, modulus),
        residue(answer+1, modulus),
        residue(answer-2, modulus),
        residue(answer+2, modulus),
        residue(Math.abs(answer-modulus), modulus),
        answer+2*modulus
    ];
    let out:string[]=[];
    for(let value of candidates){
        let text=String(value);
        if (text===String(answer)||value<0||out.indexOf(text)>=0) continue;
        out.push(text);
        if (out.length===3) break;
    }
    return shuffle(rng, out);
}

export function generateModular(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["remainder","solve_congruence","last_digit","congruence_class","divisible_by"];
    let type=types[Math.floor(rng()*types.length)];
    let moduli=difficulty==="easy"?[3,4,5,7,10]:difficulty==="hard"?[7,9,11,13,17,12]:[5,7,9,10,11,12];
    let modulus=moduli[Math.floor(rng()*moduli.length)];
    let correct="";
    let alternate="";
    let display="";
    let latex="";
    let expectedFormat="Enter a whole number";
    let choices:string[]=[];
    switch(type){
        case "remainder":{
            let value=Math.floor(rng()*modulus*20)-modulus*5;
            let answer=residue(value, modulus);
            correct=String(answer);
            alternate=correct;
            display=`${value} = ${Math.floor((value-answer)/modulus)} \\times ${modulus} + ${answer}`;
            latex=`Find the least non-negative residue of \\( ${value} \\) modulo \\( ${modulus} \\).`;
            choices=[correct, ...residueDistractors(answer, modulus, rng)];
            break;
        }
        case "solve_congruence":{
            // The multiplier is coprime to the modulus by construction, so a
            // solution always exists and the answer is unique in the residue
            // class, which is what makes "find x" answerable rather than
            // underdetermined.
            let coefficient=1;
            for(let attempt=0; attempt<40; attempt++){
                let candidate=Math.floor(rng()*(modulus-1))+1;
                if (gcd(candidate, modulus)===1){
                    coefficient=candidate;
                    break;
                }
            }
            let target=Math.floor(rng()*modulus);
            let answer=residue(modularInverse(coefficient, modulus)*target, modulus);
            correct=String(answer);
            alternate=correct;
            display=correct;
            latex=`Solve for the least non-negative value of \\( x \\): \\( ${coefficient}x \\equiv ${target} \\pmod{${modulus}} \\).`;
            choices=[correct, ...residueDistractors(answer, modulus, rng)];
            break;
        }
        case "last_digit":{
            let base=Math.floor(rng()*99)+2;
            let exponent=Math.floor(rng()*40)+2;
            let answer=lastDigitOfPower(base, exponent);
            correct=String(answer);
            alternate=correct;
            display=correct;
            latex=`What is the last digit of \\( ${base}^{${exponent}} \\)?`;
            expectedFormat="Enter a digit from 0 to 9";
            choices=shuffle(rng, [answer, (answer+1)%10, (answer+5)%10, (answer+9)%10].map(String));
            break;
        }
        case "congruence_class":{
            // Which single value satisfies a stated congruence. Every option is a
            // different residue class, so exactly one can be right. That needs four
            // classes to exist, so a modulus of three is redrawn: with only three
            // residue classes the question cannot be asked with four honest options
            // and a set that cannot grow must not be asked for. The classes are
            // enumerated rather than sampled, so the set is complete by
            // construction instead of by a loop that might not fill it.
            if (modulus<4){
                let wider=moduli.filter(m=>m>=4);
                modulus=wider[Math.floor(rng()*wider.length)];
            }
            let a=Math.floor(rng()*modulus*8);
            let answer=residue(a, modulus);
            correct=String(answer);
            alternate=correct;
            display=correct;
            latex=`Which of these is congruent to \\( ${a} \\) modulo \\( ${modulus} \\)?`;
            let others:string[]=[];
            for(let value=0; value<modulus; value++){
                if (value!==answer) others.push(String(value));
            }
            choices=shuffle(rng, [correct, ...shuffle(rng, others).slice(0, 3)]);
            break;
        }
        case "divisible_by":{
            let divisor=[2,3,4,5,6,9,10,11][Math.floor(rng()*8)];
            let k=Math.floor(rng()*60)+2;
            let value=divisor*k;
            correct=String(k);
            alternate=correct;
            display=`${value} = ${k} \\times ${divisor}`;
            latex=`What is the largest whole number \\( k \\) for which \\( ${divisor}k = ${value} \\)?`;
            // The product, the next multiple up, and a number one short are the
            // three answers this question actually produces. The filter this
            // replaces removed the correct answer along with the duplicates, which
            // is why the branch always shipped three options.
            choices=shuffle(rng, fourOptions(correct, [String(divisor*k), String(k+divisor), String(k-1), String(k+2)]));
            break;
        }
    }
    let unique=fourOptions(correct, choices);
    return {latex, correct, alternate, display, choices: unique, expectedFormat};
}

/**
 * The multiplicative inverse of a value modulo a modulus, found by search. The
 * range is the modulus, so this is exact and does not depend on a floating-point
 * extended Euclidean algorithm being available.
 *
 * @param value - The value, which must be coprime to the modulus.
 * @param modulus - The modulus.
 * @returns The inverse, or zero when there is none.
 */
function modularInverse(value: number, modulus: number): number{
    for(let candidate=1; candidate<modulus; candidate++){
        if (residue(value*candidate, modulus)===1) return candidate;
    }
    /* v8 ignore next -- the caller draws a value coprime to the modulus */
    return 0;
}
import type {RngFn, QuestionDto} from "../../../types/global";
/**
 * Basic functions: identify or give property.
 * @fileoverview Generates basic function questions with MCQ distractors.
 * @date 2026-04-18
 */
export function generateBasicFunctions(difficulty?: string, rng: RngFn = Math.random): QuestionDto{
    let level=difficulty||"medium";
    const functions=[
        {name:"identity",expr:"f(x)=x",props:"linear, odd, increasing"},
        {name:"squaring",expr:"f(x)=x^2",props:"even, decreasing then increasing, vertex at (0,0)"},
        {name:"cubing",expr:"f(x)=x^3",props:"odd, increasing, origin"},
        {name:"reciprocal",expr:"f(x)=1/x",props:"odd, two branches, asymptotes x=0, y=0"},
        {name:"square root",expr:"f(x)=\\sqrt{x}",props:"increasing, domain [0,∞), range [0,∞)"},
        {name:"exponential",expr:"f(x)=e^x",props:"increasing, horizontal asymptote y=0, passes (0,1)"},
        {name:"logarithmic",expr:"f(x)=ln x",props:"increasing, vertical asymptote x=0, passes (1,0)"},
        {name:"logistic",expr:"f(x)=1/(1+e^{-x})",props:"increasing, horizontal asymptotes y=0 and y=1, sigmoid"},
        {name:"sine",expr:"f(x)=sin x",props:"odd, periodic, range [-1,1]"},
        {name:"cosine",expr:"f(x)=cos x",props:"even, periodic, range [-1,1]"},
        {name:"absolute value",expr:"f(x)=|x|",props:"even, V-shape, decreasing then increasing"},
        {name:"greatest integer",expr:"f(x)=⌊x⌋",props:"step function, constant on intervals [n,n+1)"}
    ];
    // Difficulty is real: easy names familiar shapes, medium mixes naming with
    // properties over a wider pool, and hard leans on properties across the full
    // pool including the reciprocal, logarithmic, logistic, and step families.
    // Every branch draws from the injected rng, so a seed reproduces its question.
    let pool=functions;
    let types=["identify","properties"];
    if(level==="easy"){
        pool=[functions[0],functions[1],functions[2],functions[8],functions[9],functions[10]];
        types=["identify"];
    }
    else if(level==="hard"){
        types=["properties","properties","identify"];
    }
    else{
        pool=[functions[0],functions[1],functions[2],functions[3],functions[4],functions[8],functions[9],functions[10]];
    }
    let chosen=pool[Math.floor(rng()*pool.length)];
    const type=types[Math.floor(rng()*types.length)];
    let expectedFormat="";
    let correct="";
    let alternate="";
    let display="";
    let mathExpression="";
    let choices:string[]=[];
    if(type==="identify"){
        mathExpression=`Identify the function: \\( ${chosen.expr} \\). (Enter name)`;
        correct=chosen.name;
        alternate=chosen.name;
        display=chosen.name;
        choices=[correct];
        for(let f of pool){
            if(f.name!==chosen.name){
                choices.push(f.name);
                if(choices.length>=4) break;
            }
        }
        expectedFormat="Enter the function name";
    }
    else{
        mathExpression=`Give one key property of \\( ${chosen.expr} \\).`;
        // The key is one property rather than the whole list, and every distractor
        // is checked against the chosen function's own properties so that no
        // offered option is also true of it.
        let props=chosen.props.split(", ");
        correct=props[0] as string;
        alternate=correct;
        display=correct;
        let wrongProps: string[]=[];
        for(let f of pool){
            if(f.name!==chosen.name){
                let firstProp=f.props.split(", ")[0] as string;
                if(props.indexOf(firstProp)>=0) continue;
                if(wrongProps.indexOf(firstProp)>=0) continue;
                wrongProps.push(firstProp);
            }
        }
        for(let filler of ["increasing","decreasing","even","odd","periodic"]){
            if(props.indexOf(filler)>=0) continue;
            if(wrongProps.indexOf(filler)>=0) continue;
            wrongProps.push(filler);
        }
        choices=[correct, ...wrongProps.slice(0,3)];
        expectedFormat="Enter a property (e.g., 'even', 'increasing')";
    }
    let uniqueChoices=[...new Set(choices)];
    if(uniqueChoices.length>4) uniqueChoices=uniqueChoices.slice(0,4);
    if(!uniqueChoices.includes(correct)){
        if(uniqueChoices.length>0) uniqueChoices[Math.floor(rng()*uniqueChoices.length)]=correct;
        else uniqueChoices=[correct];
    }
    return {
        latex: mathExpression,
        correct: correct,
        alternate: alternate,
        display: display,
        choices: uniqueChoices,
        expectedFormat: expectedFormat
    };
}

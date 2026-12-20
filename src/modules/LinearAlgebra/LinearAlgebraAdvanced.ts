/**
 * Linear algebra advanced topics: 3x3 systems, row echelon, partial fractions, linear programming, 3D vectors, lines, planes.
 * @fileoverview Generates advanced linear algebra questions with MCQ distractors. Returns a QuestionDto with LaTeX display, plain text alternate, and plausible wrong answers.
 * @date 2026-03-29
 */
import type {RngFn, QuestionDto} from "../../types/global";
import {getRange} from "./LinearAlgebraUtils.js";
import {fourOptions} from "../shared/Options.js";
import {roundTo} from "../shared/Numeric";
/**
 * Rounds every component of a vector to the two decimal places the prompt prints,
 * so a value shown to the learner is the same value the answer is computed from.
 *
 * @param v - The drawn vector.
 * @returns The vector with each component rounded to two places.
 */
function roundToVector(v: { x: number; y: number; z: number }): { x: number; y: number; z: number }{
    return {x: roundTo(v.x, 2), y: roundTo(v.y, 2), z: roundTo(v.z, 2)};
}
function linearForm(coeffs: number[], variables: string[]): string{
    return coeffs.map((coeff, index)=>{
        let magnitude=Math.abs(coeff).toFixed(2);
        if(index===0) return (coeff<0?"-":"")+magnitude+variables[index];
        return (coeff<0?" - ":" + ")+magnitude+variables[index];
    }).join("");
}
function generate3x3Matrix(range: number, rng: RngFn): number[][]{
    let mat: number[][]=[];
    for(let i=0;i<3;i++){
        let row: number[]=[];
        for(let j=0;j<3;j++){
            row.push(+(rng()*range*2-range).toFixed(2));
        }
        mat.push(row);
    }
    return mat;
}
function generateRandomVector3D(range: number, rng: RngFn): { x: number; y: number; z: number }{
    let x: number, y: number, z: number;
    let attempts=0;
    do{
        x=roundTo(rng()*range*2-range, 2);
        y=roundTo(rng()*range*2-range, 2);
        z=roundTo(rng()*range*2-range, 2);
        attempts++;
    }while(Math.abs(x)<0.01&&Math.abs(y)<0.01&&Math.abs(z)<0.01&&attempts<100);
    if(Math.abs(x)<0.01&&Math.abs(y)<0.01&&Math.abs(z)<0.01){
        x=1;
        y=0;
        z=0;
    }
    return{ x, y, z };
}
function determinant3(m: number[][]): number{
    return m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])
        -m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])
        +m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
}
function gcdValue(a: number, b: number): number{
    while(b!==0){
        let next=a%b;
        a=b;
        b=next;
    }
    return Math.abs(a);
}
function lcmValue(a: number, b: number): number{
    return Math.abs(a*b)/gcdValue(a, b);
}
export function generateSystem3x3(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    const range=getRange(difficulty)*2;
    let x=Math.floor(rng()*range)+1;
    let y=Math.floor(rng()*range)+1;
    let z=Math.floor(rng()*range)+1;
    let A=generate3x3Matrix(range, rng);
    let guard=0;
    while(Math.abs(determinant3(A))<0.001&&guard<64){
        A=generate3x3Matrix(range, rng);
        guard++;
    }
    if(Math.abs(determinant3(A))<0.001){
        A=[[1,0,0],[0,1,0],[0,0,1]];
    }
    let b: number[]=[];
    for(let i=0;i<3;i++){
        let sum=A[i][0]*x+A[i][1]*y+A[i][2]*z;
        b.push(+(sum).toFixed(2));
    }
    let mathExpression=`Solve the system using Gaussian elimination:<br>
        \\( \\begin{cases}
        ${linearForm([A[0][0],A[0][1],A[0][2]],["x","y","z"])} = ${b[0].toFixed(2)} \\\\
        ${linearForm([A[1][0],A[1][1],A[1][2]],["x","y","z"])} = ${b[1].toFixed(2)} \\\\
        ${linearForm([A[2][0],A[2][1],A[2][2]],["x","y","z"])} = ${b[2].toFixed(2)}
        \\end{cases} \\)`;
    let correctLaTeX=`x=${x}, y=${y}, z=${z}`;
    let choices=[correctLaTeX];
    choices.push(`x=${x+1}, y=${y}, z=${z}`);
    choices.push(`x=${x}, y=${y+1}, z=${z}`);
    choices.push(`x=${x}, y=${y}, z=${z+1}`);
    choices.push(`x=${x-1}, y=${y}, z=${z}`);
    let uniqueChoices=fourOptions(correctLaTeX, choices);
    return {
        latex: mathExpression,
        correct: correctLaTeX,
        alternate: `x=${x}, y=${y}, z=${z}`,
        display: correctLaTeX,
        choices: uniqueChoices,
        expectedFormat: "Enter as x=..., y=..., z=... or (x,y,z)"
    };
}
export function rowEchelon3x3(A: number[][]): number[][]{
    if(Math.abs(A[0][0])<0.1) A[0][0]=1;
    let factor1=A[1][0]/A[0][0];
    let factor2=A[2][0]/A[0][0];
    let row2=[0, A[1][1]-factor1*A[0][1], A[1][2]-factor1*A[0][2]];
    let row3=[0, A[2][1]-factor2*A[0][1], A[2][2]-factor2*A[0][2]];
    if(Math.abs(row2[1])<0.01&&Math.abs(row3[1])>=0.01){
        let swap=row2;
        row2=row3;
        row3=swap;
    }
    if(Math.abs(row2[1])>=0.01){
        let factor3=row3[1]/row2[1];
        row3=[0,0,row3[2]-factor3*row2[2]];
    }
    else if(Math.abs(row2[2])<0.01&&Math.abs(row3[2])>=0.01){
        let swap=row2;
        row2=row3;
        row3=swap;
    }
    if(Math.abs(row2[1])<0.01&&Math.abs(row2[2])>=0.01){
        row3=[0,0,0];
    }
    return [
        [A[0][0],A[0][1],A[0][2]],
        [0,roundTo(row2[1],2),roundTo(row2[2],2)],
        [0,roundTo(row3[1],2),roundTo(row3[2],2)]
    ];
}
export function generateRowEchelon3x3(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    const range=getRange(difficulty);
    let A=generate3x3Matrix(range, rng);
    if(Math.abs(A[0][0])<0.1) A[0][0]=1;
    let result=rowEchelon3x3(A.map(row=>row.slice()));
    let mathExpression=`Find the row echelon form of the matrix:<br>
        \\( \\begin{bmatrix}
        ${A[0][0].toFixed(2)} & ${A[0][1].toFixed(2)} & ${A[0][2].toFixed(2)} \\\\
        ${A[1][0].toFixed(2)} & ${A[1][1].toFixed(2)} & ${A[1][2].toFixed(2)} \\\\
        ${A[2][0].toFixed(2)} & ${A[2][1].toFixed(2)} & ${A[2][2].toFixed(2)}
        \\end{bmatrix} \\)`;
    let correctLaTeX=`\\begin{bmatrix} ${result[0][0].toFixed(2)} & ${result[0][1].toFixed(2)} & ${result[0][2].toFixed(2)} \\\\ ${result[1][0].toFixed(2)} & ${result[1][1].toFixed(2)} & ${result[1][2].toFixed(2)} \\\\ ${result[2][0].toFixed(2)} & ${result[2][1].toFixed(2)} & ${result[2][2].toFixed(2)} \\end{bmatrix}`;
    let alternateStr=`[${result[0][0].toFixed(2)},${result[0][1].toFixed(2)},${result[0][2].toFixed(2)};${result[1][0].toFixed(2)},${result[1][1].toFixed(2)},${result[1][2].toFixed(2)};${result[2][0].toFixed(2)},${result[2][1].toFixed(2)},${result[2][2].toFixed(2)}]`;
    let choices=[correctLaTeX];
    let wrongRow1=result.map(r=>[r[0],r[1]+1,r[2]]);
    let wrongLaTeX1=`\\begin{bmatrix} ${wrongRow1[0][0].toFixed(2)} & ${wrongRow1[0][1].toFixed(2)} & ${wrongRow1[0][2].toFixed(2)} \\\\ ${wrongRow1[1][0].toFixed(2)} & ${wrongRow1[1][1].toFixed(2)} & ${wrongRow1[1][2].toFixed(2)} \\\\ ${wrongRow1[2][0].toFixed(2)} & ${wrongRow1[2][1].toFixed(2)} & ${wrongRow1[2][2].toFixed(2)} \\end{bmatrix}`;
    choices.push(wrongLaTeX1);
    let wrongRow2=result.map(r=>[r[0],r[1],r[2]+1]);
    let wrongLaTeX2=`\\begin{bmatrix} ${wrongRow2[0][0].toFixed(2)} & ${wrongRow2[0][1].toFixed(2)} & ${wrongRow2[0][2].toFixed(2)} \\\\ ${wrongRow2[1][0].toFixed(2)} & ${wrongRow2[1][1].toFixed(2)} & ${wrongRow2[1][2].toFixed(2)} \\\\ ${wrongRow2[2][0].toFixed(2)} & ${wrongRow2[2][1].toFixed(2)} & ${wrongRow2[2][2].toFixed(2)} \\end{bmatrix}`;
    choices.push(wrongLaTeX2);
    let wrongRow3=result.map(r=>[r[0],r[1],r[2]]);
    wrongRow3[1]=[0,0,0];
    let wrongLaTeX3=`\\begin{bmatrix} ${wrongRow3[0][0].toFixed(2)} & ${wrongRow3[0][1].toFixed(2)} & ${wrongRow3[0][2].toFixed(2)} \\\\ ${wrongRow3[1][0].toFixed(2)} & ${wrongRow3[1][1].toFixed(2)} & ${wrongRow3[1][2].toFixed(2)} \\\\ ${wrongRow3[2][0].toFixed(2)} & ${wrongRow3[2][1].toFixed(2)} & ${wrongRow3[2][2].toFixed(2)} \\end{bmatrix}`;
    choices.push(wrongLaTeX3);
    let uniqueChoices=fourOptions(correctLaTeX, choices);
    return {
        latex: mathExpression,
        correct: correctLaTeX,
        alternate: alternateStr,
        display: correctLaTeX,
        choices: uniqueChoices,
        expectedFormat: "Enter as [a,b,c;d,e,f;g,h,i]"
    };
}
export function generatePartialFractions(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    const types=["distinct","repeated","quadratic"];
    let type: string;
    if(difficulty==="easy") type="distinct";
    else if(difficulty==="hard") type=types[Math.floor(rng()*types.length)];
    else type=types[Math.floor(rng()*2)];
    let numerator=Math.floor(rng()*5)+1;
    let a=Math.floor(rng()*3)+1;
    let b=Math.floor(rng()*3)+1;
    if(type==="distinct"){
        let attempts=0;
        while(b===a&&attempts<10){
            b=Math.floor(rng()*3)+1;
            attempts++;
        }
        if(b===a) b=a+1;
    }
    let c=Math.floor(rng()*3)+1;
    let question="";
    let answer="";
    let alternate="";
    let choices: string[]=[];
    if(type==="distinct"){
        question=`Decompose into partial fractions: \\( \\frac{${numerator}}{(x+${a})(x+${b})} \\)`;
        let A=numerator/(b-a);
        let B=-numerator/(b-a);
        answer=`\\frac{${A.toFixed(2)}}{x+${a}} + \\frac{${B.toFixed(2)}}{x+${b}}`;
        alternate=`${A.toFixed(2)}/(x+${a}) + ${B.toFixed(2)}/(x+${b})`;
        choices=[answer];
        choices.push(`\\frac{${(A+1).toFixed(2)}}{x+${a}} + \\frac{${(B-1).toFixed(2)}}{x+${b}}`);
        choices.push(`\\frac{${A.toFixed(2)}}{x+${a}} + \\frac{${(B+1).toFixed(2)}}{x+${b}}`);
        choices.push(`\\frac{${numerator}}{x+${a}} + \\frac{0}{x+${b}}`);
        choices.push(`\\frac{${A.toFixed(2)}}{x+${b}} + \\frac{${B.toFixed(2)}}{x+${a}}`);
    }
    else if(type==="repeated"){
        question=`Decompose into partial fractions: \\( \\frac{${numerator}}{(x+${a})^2} \\)`;
        answer=`\\frac{${numerator}}{(x+${a})^2}`;
        alternate=`${numerator}/(x+${a})^2`;
        choices=[answer];
        choices.push(`\\frac{${numerator}}{x+${a}} + \\frac{0}{(x+${a})^2}`);
        choices.push(`\\frac{${numerator+1}}{(x+${a})^2}`);
        choices.push(`\\frac{${numerator}}{(x+${a})} + \\frac{0}{(x+${a})^2}`);
        choices.push(`\\frac{${numerator}}{(x+${a})^2} + \\frac{1}{x+${a}}`);
    }
    else{
        question=`Decompose into partial fractions: \\( \\frac{${numerator}x + ${a}}{x^2 + ${b}x + ${c}} \\) (assume irreducible)`;
        answer=`\\frac{${numerator}x + ${a}}{x^2 + ${b}x + ${c}}`;
        alternate=`(${numerator}x+${a})/(x^2+${b}x+${c})`;
        choices=[answer];
        choices.push(`\\frac{${numerator}}{x+${b}} + \\frac{${a}}{x+${c}}`);
        choices.push(`\\frac{${numerator+1}x + ${a}}{x^2 + ${b}x + ${c}}`);
        choices.push(`\\frac{${numerator}x + ${a+1}}{x^2 + ${b}x + ${c}}`);
        choices.push(`\\frac{${numerator}}{x^2 + ${b}x + ${c}}`);
    }
    let uniqueChoices=fourOptions(answer, choices);
    return {
        latex: question,
        correct: answer,
        alternate,
        display: answer,
        choices: uniqueChoices,
        expectedFormat: "Enter the partial fractions expression"
    };
}
export function generateLinearProgramming(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    const range=getRange(difficulty);
    let a1=1, b1=1, c1=6, a2=1, b2=2, c2=8;
    let found=false;
    for(let attempt=0; attempt<64&&!found; attempt++){
        let na1=Math.floor(rng()*3)+1;
        let nb1=Math.floor(rng()*3)+1;
        let na2=Math.floor(rng()*3)+1;
        let nb2=Math.floor(rng()*3)+1;
        let nc1=lcmValue(na1, nb1)*(Math.floor(rng()*range)+1);
        let nc2=lcmValue(na2, nb2)*(Math.floor(rng()*range)+1);
        let det=na1*nb2-na2*nb1;
        if(det===0) continue;
        let xNum=nc1*nb2-nc2*nb1;
        let yNum=na1*nc2-na2*nc1;
        if(xNum%det!==0||yNum%det!==0) continue;
        a1=na1; b1=nb1; c1=nc1;
        a2=na2; b2=nb2; c2=nc2;
        found=true;
    }
    let p=Math.floor(rng()*3)+1;
    let q=Math.floor(rng()*3)+1;
    let opt=rng()<0.5?"maximize":"minimize";
    let corners: { x: number; y: number }[]=[];
    let det=a1*b2-a2*b1;
    let x1=(c1*b2-c2*b1)/det;
    let y1=(a1*c2-a2*c1)/det;
    if(x1>=0&&y1>=0) corners.push({ x: x1, y: y1 });
    corners.push({ x: c1/a1, y: 0 });
    corners.push({ x: 0, y: c1/b1 });
    corners.push({ x: c2/a2, y: 0 });
    corners.push({ x: 0, y: c2/b2 });
    corners.push({ x: 0, y: 0 });
    let uniqueCorners: { x: number; y: number }[]=[];
    for(let pt of corners){
        if(!uniqueCorners.some(p=>Math.abs(p.x-pt.x)<0.01&&Math.abs(p.y-pt.y)<0.01)){
            uniqueCorners.push(pt);
        }
    }
    let bestVal=opt==="maximize"?-Infinity:Infinity;
    let bestPoint: { x: number; y: number }={ x: 0, y: 0 };
    for(let pt of uniqueCorners){
        if(a1*pt.x+b1*pt.y<=c1+0.001&&a2*pt.x+b2*pt.y<=c2+0.001&&pt.x>=-0.001&&pt.y>=-0.001){
            let val=p*pt.x+q*pt.y;
            if(opt==="maximize"&&val>bestVal){
                bestVal=val;
                bestPoint=pt;
            }
            else if(opt==="minimize"&&val<bestVal){
                bestVal=val;
                bestPoint=pt;
            }
        }
    }
    let mathExpression=`Consider the linear programming problem:<br>
        ${opt} \\( z = ${p}x + ${q}y \\) subject to:<br>
        \\( ${a1}x + ${b1}y \\le ${c1} \\)<br>
        \\( ${a2}x + ${b2}y \\le ${c2} \\)<br>
        \\( x \\ge 0, y \\ge 0 \\)<br>
        Find the optimal value and the point where it occurs.`;
    let answer="";
    let choices:string[]=[];
    // The point is printed at two decimal places, so the value printed beside
    // it is computed from those same two-decimal coordinates.
    let shownX=roundTo(bestPoint.x, 2);
    let shownY=roundTo(bestPoint.y, 2);
    let shownVal=roundTo(p*shownX+q*shownY, 2);
    answer=`z = ${shownVal.toFixed(2)} at (${shownX.toFixed(2)}, ${shownY.toFixed(2)})`;
    choices=[answer];
    choices.push(`z = ${(shownVal+1).toFixed(2)} at (${shownX.toFixed(2)}, ${shownY.toFixed(2)})`);
    choices.push(`z = ${(shownVal-1).toFixed(2)} at (${shownX.toFixed(2)}, ${shownY.toFixed(2)})`);
    choices.push(`z = ${shownVal.toFixed(2)} at (${(shownX+1).toFixed(2)}, ${shownY.toFixed(2)})`);
    choices.push(`z = ${shownVal.toFixed(2)} at (${shownX.toFixed(2)}, ${(shownY+1).toFixed(2)})`);
    let uniqueChoices=fourOptions(answer, choices);
    return {
        latex: mathExpression,
        correct: answer,
        alternate: answer,
        display: answer,
        choices: uniqueChoices,
        expectedFormat: "Enter as 'z = value at (x,y)'"
    };
}
export function generateVector3D(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    const range=getRange(difficulty)*2;
    const v=generateRandomVector3D(range, rng);
    const types=["magnitude","unit","dot","angle","projection"];
    const type=types[Math.floor(rng()*types.length)];
    let question="";
    let answer="";
    let alternate="";
    let hint="";
    let choices: string[]=[];
    if(type==="magnitude"){
        let mag=Math.sqrt(v.x*v.x+v.y*v.y+v.z*v.z).toFixed(2);
        question=`Find the magnitude of \\( \\langle ${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)} \\rangle \\).`;
        answer=mag;
        alternate=mag;
        hint="Enter a number (e.g., 5.83)";
        let magNum=parseFloat(mag);
        choices=[mag];
        choices.push((magNum+0.5).toFixed(2));
        choices.push((magNum-0.5).toFixed(2));
        choices.push((Math.abs(v.x)+Math.abs(v.y)+Math.abs(v.z)).toFixed(2));
        choices.push((Math.sqrt(v.x*v.x+v.y*v.y)).toFixed(2));
    }
    else if(type==="unit"){
        let mag=Math.sqrt(v.x*v.x+v.y*v.y+v.z*v.z);
        let ux=(v.x/mag).toFixed(2);
        let uy=(v.y/mag).toFixed(2);
        let uz=(v.z/mag).toFixed(2);
        question=`Find the unit vector in the direction of \\( \\langle ${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)} \\rangle \\).`;
        answer=`\\langle ${ux}, ${uy}, ${uz} \\rangle`;
        alternate=`<${ux}, ${uy}, ${uz}>`;
        hint="Enter as <x, y, z>";
        choices=[answer];
        choices.push(`\\langle ${(v.x/(mag+0.5)).toFixed(2)}, ${(v.y/(mag+0.5)).toFixed(2)}, ${(v.z/(mag+0.5)).toFixed(2)} \\rangle`);
        choices.push(`\\langle ${(v.x/mag+0.1).toFixed(2)}, ${(v.y/mag).toFixed(2)}, ${(v.z/mag).toFixed(2)} \\rangle`);
        choices.push(`\\langle ${(v.x/mag).toFixed(2)}, ${(v.y/mag+0.1).toFixed(2)}, ${(v.z/mag).toFixed(2)} \\rangle`);
        choices.push(`\\langle ${(v.x/mag).toFixed(2)}, ${(v.y/mag).toFixed(2)}, ${(v.z/mag+0.1).toFixed(2)} \\rangle`);
    }
    else if(type==="dot"){
        const w=generateRandomVector3D(range, rng);
        let dot=(v.x*w.x+v.y*w.y+v.z*w.z).toFixed(2);
        question=`Calculate the dot product of \\( \\langle ${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)} \\rangle \\) and \\( \\langle ${w.x.toFixed(2)}, ${w.y.toFixed(2)}, ${w.z.toFixed(2)} \\rangle \\).`;
        answer=dot;
        alternate=dot;
        hint="Enter a number";
        let dotNum=parseFloat(dot);
        choices=[dot];
        choices.push((dotNum+1).toFixed(2));
        choices.push((dotNum-1).toFixed(2));
        choices.push((v.x*w.x+v.y*w.y).toFixed(2));
        choices.push((v.x*w.x).toFixed(2));
    }
    else if(type==="angle"){
        const w=generateRandomVector3D(range, rng);
        let dot=v.x*w.x+v.y*w.y+v.z*w.z;
        let magV=Math.sqrt(v.x*v.x+v.y*v.y+v.z*v.z);
        let magW=Math.sqrt(w.x*w.x+w.y*w.y+w.z*w.z);
        let cosTheta=dot/(magV*magW);
        if(cosTheta>1) cosTheta=1;
        if(cosTheta<-1) cosTheta=-1;
        let angle=(Math.acos(cosTheta)*180/Math.PI).toFixed(1);
        question=`Find the angle (in degrees) between \\( \\langle ${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)} \\rangle \\) and \\( \\langle ${w.x.toFixed(2)}, ${w.y.toFixed(2)}, ${w.z.toFixed(2)} \\rangle \\).`;
        answer=`${angle}^{\\circ}`;
        alternate=angle;
        hint="Enter a number (degrees)";
        let angleNum=parseFloat(angle);
        choices=[answer];
        choices.push(`${(angleNum+10).toFixed(1)}^{\\circ}`);
        choices.push(`${(angleNum-10).toFixed(1)}^{\\circ}`);
        choices.push(`${(Math.acos(Math.abs(cosTheta))*180/Math.PI).toFixed(1)}^{\\circ}`);
        choices.push(`${(Math.asin(cosTheta)*180/Math.PI).toFixed(1)}^{\\circ}`);
    }
    else{
        const w=generateRandomVector3D(range, rng);
        let dot=v.x*w.x+v.y*w.y+v.z*w.z;
        let magWSq=w.x*w.x+w.y*w.y+w.z*w.z;
        let projx=(dot/magWSq*w.x).toFixed(2);
        let projy=(dot/magWSq*w.y).toFixed(2);
        let projz=(dot/magWSq*w.z).toFixed(2);
        question=`Find the projection of \\( \\langle ${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)} \\rangle \\) onto \\( \\langle ${w.x.toFixed(2)}, ${w.y.toFixed(2)}, ${w.z.toFixed(2)} \\rangle \\).`;
        answer=`\\langle ${projx}, ${projy}, ${projz} \\rangle`;
        alternate=`<${projx}, ${projy}, ${projz}>`;
        hint="Enter as <x, y, z>";
        choices=[answer];
        let wrongProjX=(dot/(magWSq+0.5)*w.x).toFixed(2);
        let wrongProjY=(dot/(magWSq+0.5)*w.y).toFixed(2);
        let wrongProjZ=(dot/(magWSq+0.5)*w.z).toFixed(2);
        choices.push(`\\langle ${wrongProjX}, ${wrongProjY}, ${wrongProjZ} \\rangle`);
        choices.push(`\\langle ${(parseFloat(projx)+0.1).toFixed(2)}, ${projy}, ${projz} \\rangle`);
        choices.push(`\\langle ${projx}, ${(parseFloat(projy)+0.1).toFixed(2)}, ${projz} \\rangle`);
        choices.push(`\\langle ${projx}, ${projy}, ${(parseFloat(projz)+0.1).toFixed(2)} \\rangle`);
    }
    let uniqueChoices=fourOptions(answer, choices);
    return {
        latex: question,
        correct: answer,
        alternate,
        display: answer,
        choices: uniqueChoices,
        expectedFormat: hint
    };
}
export function generateLine3D(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    const range=getRange(difficulty)*2;
    const point=generateRandomVector3D(range, rng);
    const dir=generateRandomVector3D(range, rng);
    const t=Math.floor(rng()*3)+1;
    let mathExpression=`A line is given by parametric equations:<br>
        \\( x = ${point.x.toFixed(2)} + ${dir.x.toFixed(2)}t, \\quad y = ${point.y.toFixed(2)} + ${dir.y.toFixed(2)}t, \\quad z = ${point.z.toFixed(2)} + ${dir.z.toFixed(2)}t \\)<br>
        Find the point on the line when \\( t = ${t} \\).`;
    let px=point.x+dir.x*t;
    let py=point.y+dir.y*t;
    let pz=point.z+dir.z*t;
    let answer=`(${px.toFixed(2)}, ${py.toFixed(2)}, ${pz.toFixed(2)})`;
    let choices=[answer];
    choices.push(`(${(px+1).toFixed(2)}, ${py.toFixed(2)}, ${pz.toFixed(2)})`);
    choices.push(`(${px.toFixed(2)}, ${(py+1).toFixed(2)}, ${pz.toFixed(2)})`);
    choices.push(`(${px.toFixed(2)}, ${py.toFixed(2)}, ${(pz+1).toFixed(2)})`);
    choices.push(`(${point.x.toFixed(2)}, ${point.y.toFixed(2)}, ${point.z.toFixed(2)})`);
    let uniqueChoices=fourOptions(answer, choices);
    return {
        latex: mathExpression,
        correct: answer,
        alternate: answer,
        display: answer,
        choices: uniqueChoices,
        expectedFormat: "Enter as (x, y, z)"
    };
}
export function generatePlane3D(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    const range=getRange(difficulty)*2;
    // Every component of the plane is rounded where it is drawn, and the plane's
    // constant is computed from the rounded components and rounded in turn, so the
    // plane printed in the prompt is the plane the distance is measured from. The
    // previous version printed two-decimal coefficients and measured the distance
    // from the unrounded ones, which is an answer the learner cannot reproduce.
    const normal=roundToVector(generateRandomVector3D(range, rng));
    const point=roundToVector(generateRandomVector3D(range, rng));
    const dExact=normal.x*point.x+normal.y*point.y+normal.z*point.z;
    const d=roundTo(dExact, 2);
    const dEq=roundTo(dExact, 4);
    const planeForm=linearForm([normal.x,normal.y,normal.z],["x","y","z"]);
    const type=rng()<0.5?"point-distance":"equation";
    let mathExpression="";
    let answer="";
    let alternate="";
    let choices: string[]=[];
    let expectedFormat="";
    if(type==="point-distance"){
        const q=roundToVector(generateRandomVector3D(range, rng));
        // The numerator and the length of the normal are not rounded: they are
        // computed from the two-decimal numbers the prompt prints, and rounding them
        // again would grade the learner against a value they were never shown.
        let numerator=Math.abs(normal.x*q.x+normal.y*q.y+normal.z*q.z-d);
        let denom=Math.sqrt(normal.x*normal.x+normal.y*normal.y+normal.z*normal.z);
        let dist=roundTo(numerator/denom, 2);
        mathExpression=`Find the distance from the point \\( (${q.x.toFixed(2)}, ${q.y.toFixed(2)}, ${q.z.toFixed(2)}) \\) to the plane \\( ${planeForm} = ${d.toFixed(2)} \\).`;
        let correct=dist.toFixed(2);
        answer=correct;
        alternate=correct;
        // The two named mistakes are the numerator on its own, which forgets to
        // divide by the length of the normal vector, and the distance from the
        // origin to the plane, which is the same formula at a different point.
        // Neither is a second spelling of the answer, which is what the two
        // candidates this replaces both were.
        choices=fourOptions(correct, [
            (dist+0.5).toFixed(2),
            (dist-0.5).toFixed(2),
            numerator.toFixed(2),
            (Math.abs(d)/denom).toFixed(2)
        ]);
        expectedFormat="Enter a number";
    }
    else{
        mathExpression=`Find the equation of the plane that passes through \\( (${point.x.toFixed(2)}, ${point.y.toFixed(2)}, ${point.z.toFixed(2)}) \\) and has normal vector \\( \\langle ${normal.x.toFixed(2)}, ${normal.y.toFixed(2)}, ${normal.z.toFixed(2)} \\rangle \\).`;
        let eq=`${planeForm} = ${dEq.toFixed(4)}`;
        let correct=eq;
        answer=correct;
        alternate=correct;
        choices=fourOptions(correct, [
            `${planeForm} = ${(dEq+1).toFixed(4)}`,
            `${linearForm([normal.x+1,normal.y,normal.z],["x","y","z"])} = ${dEq.toFixed(4)}`,
            `${linearForm([normal.x,normal.y+1,normal.z],["x","y","z"])} = ${dEq.toFixed(4)}`,
            `${linearForm([normal.x,normal.y,normal.z+1],["x","y","z"])} = ${dEq.toFixed(4)}`
        ]);
        expectedFormat="Enter as ax + by + cz = d";
    }
    return {
        latex: mathExpression,
        correct: answer,
        alternate,
        display: answer,
        choices,
        expectedFormat
    };
}

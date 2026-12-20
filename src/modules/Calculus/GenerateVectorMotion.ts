/**
 * @file Vector-valued motion: velocity, speed, acceleration, and recovering
 * position from a velocity.
 * @description The existing parametric topic asks for the speed of a circular
 * motion, which is constant and hides the two things a learner must do: take the
 * derivative of each component, and evaluate it at a point. Every answer here is
 * a vector or a whole number built from the printed components and the printed
 * time, so the question and the key are the same problem.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt} from"../shared/Random.js";
import{roundTo} from"../shared/Numeric.js";
/** Pythagorean parameter sets [x rate, y quadratic, time], so the speed is whole. */
const SPEED_TRIPLES: number[][]=[[3, 1, 2], [8, 1, 3], [6, 2, 2], [5, 2, 3], [9, 2, 3], [5, 1, 6]];
export function generateVectorMotion(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["velocity_vector","speed","acceleration_vector","position_from_velocity"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let key="";
    let wrong:string[]=[];
    let latex="";
    let display="";
    let expectedFormat="Enter a vector like <3, 4>";
    let rungs:string[]=[];
    let steps:string[]=[];
    let misconception="";
    switch(type){
        case "velocity_vector":{
            let a=randInt(rng, 1, wide?4:3);
            let b=randInt(rng, 1, wide?3:2);
            let t=randInt(rng, 1, wide?3:2);
            let vy=2*b*t;
            key=`<${a}, ${vy}>`;
            wrong=[`<${a}, ${2*b}>`, `<${a*t}, ${b*t*t}>`, `<${a*t}, ${vy}>`, `<${-a}, ${-vy}>`, `<0, ${vy}>`];
            latex=`A particle has position \\( \\mathbf{r}(t) = \\langle ${a}t, ${b}t^{2} \\rangle \\). Find its velocity vector at \\( t = ${t} \\).`;
            display=`\\mathbf{v}(t) = \\mathbf{r}'(t) = \\langle ${a}, ${2*b}t \\rangle`;
            rungs=[
                "Velocity is the derivative of position, taken component by component.",
                `The x component is the derivative of \\( ${a}t \\), which is \\( ${a} \\); the y component is the derivative of \\( ${b}t^{2} \\), which is \\( ${2*b}t \\).`,
                `Substitute \\( t = ${t} \\) into both components.`
            ];
            steps=[
                `\\( \\mathbf{r}(t) = \\langle ${a}t, ${b}t^{2} \\rangle \\).`,
                `Differentiating each component gives \\( \\mathbf{v}(t) = \\langle ${a}, ${2*b}t \\rangle \\).`,
                `At \\( t = ${t} \\) that is \\( \\langle ${a}, ${vy} \\rangle \\), and that is the answer.`
            ];
            misconception="The position vector is not the velocity vector: the y component has been differentiated, so it carries a factor of 2.";
            break;
        }
        case "speed":{
            let index=randInt(rng, 0, wide?SPEED_TRIPLES.length-1:2);
            let p=SPEED_TRIPLES[index][0];
            let q=SPEED_TRIPLES[index][1];
            let t=SPEED_TRIPLES[index][2];
            let vy=2*q*t;
            let speed=roundTo(Math.sqrt(p*p+vy*vy), 2);
            key=String(speed);
            wrong=[String(p+vy), String(vy), String(p), String(speed*speed), String(speed+1)];
            latex=`A particle has position \\( \\mathbf{r}(t) = \\langle ${p}t, ${q}t^{2} \\rangle \\). Find its speed at \\( t = ${t} \\).`;
            display=`\\left\\| \\mathbf{v}(${t}) \\right\\| = \\sqrt{${p}^{2} + ${vy}^{2}} = ${key}`;
            expectedFormat="Enter a whole number";
            rungs=[
                "Speed is the magnitude of the velocity vector, not the velocity vector itself.",
                `The velocity is \\( \\langle ${p}, ${2*q}t \\rangle \\), so at \\( t = ${t} \\) it is \\( \\langle ${p}, ${vy} \\rangle \\).`,
                `Take the square root of the sum of the squares: \\( \\sqrt{${p*p} + ${vy*vy}} \\).`
            ];
            steps=[
                `\\( \\mathbf{v}(t) = \\langle ${p}, ${2*q}t \\rangle \\), so \\( \\mathbf{v}(${t}) = \\langle ${p}, ${vy} \\rangle \\).`,
                `The speed is \\( \\sqrt{${p}^{2} + ${vy}^{2}} = \\sqrt{${p*p+vy*vy}} \\).`,
                `That is \\( ${key} \\), and that is the answer.`
            ];
            misconception="Adding the components gives a plausible-looking number, but speed is the square root of the sum of their squares.";
            break;
        }
        case "acceleration_vector":{
            let a=randInt(rng, 1, wide?4:3);
            let b=randInt(rng, 1, wide?3:2);
            let t=randInt(rng, 1, wide?3:2);
            let ax=2*a;
            let ay=6*b*t;
            key=`<${ax}, ${ay}>`;
            wrong=[`<${2*a*t}, ${6*b*t*t}>`, `<${a}, ${3*b}>`, `<${ax}, ${3*b*t}>`, `<${2*a*t}, ${3*b*t*t}>`, `<${-ax}, ${-ay}>`];
            latex=`A particle has position \\( \\mathbf{r}(t) = \\langle ${a}t^{2}, ${b}t^{3} \\rangle \\). Find its acceleration vector at \\( t = ${t} \\).`;
            display=`\\mathbf{a}(t) = \\mathbf{r}''(t) = \\langle ${ax}, ${6*b}t \\rangle`;
            rungs=[
                "Acceleration is the second derivative of position, or the first derivative of velocity.",
                `The velocity is \\( \\langle ${2*a}t, ${3*b}t^{2} \\rangle \\), so the acceleration is \\( \\langle ${ax}, ${6*b}t \\rangle \\).`,
                `Substitute \\( t = ${t} \\) into the acceleration.`
            ];
            steps=[
                `\\( \\mathbf{r}(t) = \\langle ${a}t^{2}, ${b}t^{3} \\rangle \\).`,
                `\\( \\mathbf{v}(t) = \\langle ${2*a}t, ${3*b}t^{2} \\rangle \\) and \\( \\mathbf{a}(t) = \\langle ${ax}, ${6*b}t \\rangle \\).`,
                `At \\( t = ${t} \\) that is \\( \\langle ${ax}, ${ay} \\rangle \\), and that is the answer.`
            ];
            misconception="The velocity is not the acceleration: differentiating twice leaves the coefficients 2 and 6, not the original a and b.";
            break;
        }
        default:{
            let a=randInt(rng, 1, wide?4:3);
            let b=2*randInt(rng, 1, wide?3:2);
            let t=randInt(rng, 1, wide?3:2);
            let c=randInt(rng, 1, wide?3:2);
            let d=randInt(rng, 1, wide?3:2);
            let x=c+a*t;
            let y=d+(b/2)*t*t;
            key=`<${x}, ${y}>`;
            wrong=[`<${x}, ${d+b*t*t}>`, `<${c+a}, ${d+b*t}>`, `<${c}, ${d}>`, `<${a*t}, ${(b/2)*t*t}>`, `<${x}, ${d+b*t}>`];
            latex=`A particle has velocity \\( \\mathbf{v}(t) = \\langle ${a}, ${b}t \\rangle \\) and initial position \\( \\mathbf{r}(0) = \\langle ${c}, ${d} \\rangle \\). Find its position vector at \\( t = ${t} \\).`;
            display=`\\mathbf{r}(t) = \\mathbf{r}(0) + \\int_{0}^{t} \\mathbf{v}(u)\\,du`;
            rungs=[
                "Position is the integral of velocity, plus the initial position.",
                `Integrating gives \\( \\mathbf{r}(t) = \\langle ${c} + ${a}t, ${d} + ${b/2}t^{2} \\rangle \\).`,
                `Substitute \\( t = ${t} \\) into both components.`
            ];
            steps=[
                `\\( \\int \\mathbf{v}(t)\\,dt = \\langle ${a}t, ${b/2}t^{2} \\rangle \\).`,
                `Adding the initial position gives \\( \\mathbf{r}(t) = \\langle ${c} + ${a}t, ${d} + ${b/2}t^{2} \\rangle \\).`,
                `At \\( t = ${t} \\) that is \\( \\langle ${x}, ${y} \\rangle \\), and that is the answer.`
            ];
            misconception="The y component integrates to half of b times t squared; forgetting the half is the most common slip.";
            break;
        }
    }
    return{
        latex,
        correct: key,
        alternate: key,
        display,
        choices: fourOptions(key, wrong),
        expectedFormat,
        subskill: type,
        hints: {rungs, concede: "The answer is "+key+"."},
        solution: steps,
        misconception
    };
}

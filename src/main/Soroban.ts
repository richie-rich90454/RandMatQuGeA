/**
 * @file The soroban (Japanese abacus) visualization and anzan trainer.
 * @description Renders bead boards for values and runs two exercise modes:
 * anzan, where the first operand is shown as beads and the learner computes
 * the sum or difference, and reading, where the learner names the number on
 * the board. The score is session-only and lives in module state.
 */
import{dom}from"./core/DomRegistry";
import{setHidden}from"./core/DomVisibility";
let svgNs="http://www.w3.org/2000/svg";
// Two correct answers unlock three-digit operands.
let digitThreshold=2;
let pad=8;
let rodWidth=32;
let beadWidth=24;
let beadHeight=12;
let beadGap=4;
let heavenHeight=44;
let barY=pad+heavenHeight;
let earthTop=barY+4;
let earthBottom=earthTop+4*beadHeight+3*beadGap+4;
let boardHeight=earthBottom+pad;
interface Exercise{
    prompt: string;
    answer: number;
    beadsValue: number;
    beadsRods: number;
    answered: boolean;
}
interface SorobanScore{
    correct: number;
    total: number;
}
let initialized=false;
let random: ()=>number=Math.random;
let current: Exercise|null=null;
let score: SorobanScore={correct:0,total:0};
/**
 * Splits a non-negative integer into rod digits, most significant first.
 * Invalid values (negative, non-integer or non-finite) and non-positive or
 * non-integer rod counts return an empty array. Values wider than the rod
 * count keep their lowest rods digits.
 *
 * @param value - The non-negative integer to show.
 * @param rods - The number of rods on the board.
 * @returns Exactly rods digits, or an empty array for invalid input.
 */
export function sorobanDigits(value: number, rods: number): number[]{
    if(!Number.isInteger(value)||value<0) return [];
    if(!Number.isInteger(rods)||rods<1) return [];
    let digits=String(value).slice(-rods).split("").map(Number);
    while(digits.length<rods) digits.unshift(0);
    return digits;
}
/**
 * Returns how the heaven and earth beads sit on one rod for a digit.
 * Non-integer digits are treated as zero and digits outside 0..9 are clamped.
 *
 * @param digit - The rod digit.
 * @returns Whether the heaven bead is active and how many earth beads are active.
 */
export function beadPositions(digit: number):{heavenActive: boolean, earthActive: number}{
    let d=Number.isInteger(digit)?Math.min(9,Math.max(0,digit)):0;
    return{heavenActive:d>=5,earthActive:d%5};
}
function svgElement(tag: string, attrs: Record<string,string>): SVGElement{
    let el=document.createElementNS(svgNs,tag) as SVGElement;
    for(let [name,value] of Object.entries(attrs)) el.setAttribute(name,value);
    return el;
}
function bead(cx: number, cy: number, active: boolean, kind: string): SVGEllipseElement{
    return svgElement("ellipse",{
        cx: String(cx),
        cy: String(cy),
        rx: String(beadWidth/2),
        ry: String(beadHeight/2),
        "class": "soroban-bead soroban-"+kind+(active?" active":""),
        fill: active?"#1e293b":"#cbd5e1",
        stroke: "#475569"
    }) as SVGEllipseElement;
}
/**
 * Builds the SVG bead board for a value. Invalid values produce an empty
 * board with no rods rather than throwing.
 *
 * @param value - The non-negative integer to show.
 * @param rods - The number of rods on the board.
 * @returns An SVG element carrying class soroban-svg.
 */
export function sorobanSvg(value: number, rods: number): SVGSVGElement{
    let digits=sorobanDigits(value,rods);
    let width=pad*2+digits.length*rodWidth;
    let svg=svgElement("svg",{
        "class": "soroban-svg",
        width: String(width),
        height: String(boardHeight),
        viewBox: "0 0 "+width+" "+boardHeight,
        "aria-hidden": "true"
    }) as SVGSVGElement;
    svg.appendChild(svgElement("rect",{
        "class": "soroban-frame",
        x: "2",
        y: "2",
        width: String(width-4),
        height: String(boardHeight-4),
        rx: "6",
        fill: "none",
        stroke: "#334155",
        "stroke-width": "2"
    }));
    svg.appendChild(svgElement("line",{
        "class": "soroban-bar",
        x1: "4",
        y1: String(barY),
        x2: String(width-4),
        y2: String(barY),
        stroke: "#334155",
        "stroke-width": "3"
    }));
    for(let i=0;i<digits.length;i++){
        let cx=pad+i*rodWidth+rodWidth/2;
        let rod=svgElement("g",{"class":"soroban-rod"});
        rod.appendChild(svgElement("line",{
            "class": "soroban-rod-line",
            x1: String(cx),
            y1: "4",
            x2: String(cx),
            y2: String(boardHeight-4),
            stroke: "#94a3b8",
            "stroke-width": "1"
        }));
        let state=beadPositions(digits[i]);
        let heavenY=state.heavenActive?barY-beadHeight-6:pad+beadHeight+2;
        rod.appendChild(bead(cx,heavenY,state.heavenActive,"heaven"));
        let earthActive=state.earthActive;
        let inactive=4-earthActive;
        let restTop=earthBottom-inactive*beadHeight-Math.max(0,inactive-1)*beadGap;
        for(let j=0;j<4;j++){
            let y=j<earthActive?earthTop+beadHeight/2+j*(beadHeight+beadGap):restTop+beadHeight/2+(j-earthActive)*(beadHeight+beadGap);
            rod.appendChild(bead(cx,y,j<earthActive,"earth"));
        }
        svg.appendChild(rod);
    }
    return svg;
}
function randomInt(min: number, max: number): number{
    return min+Math.floor(random()*(max-min+1));
}
function currentMode(): "anzan"|"read"{
    let select=dom.getElement<HTMLSelectElement>("soroban-mode");
    return select&&select.value==="read"?"read":"anzan";
}
function nextAnzan(): Exercise{
    let threeDigit=score.correct>=digitThreshold;
    let min=threeDigit?100:10;
    let max=threeDigit?999:99;
    let adding=random()<0.5;
    let a=randomInt(min,max);
    let b=randomInt(min,max);
    if(adding){
        return{
            prompt: a+" + "+b+" =",
            answer: a+b,
            beadsValue: a,
            beadsRods: String(a).length,
            answered: false
        };
    }
    if(b>a){
        let swap=a;
        a=b;
        b=swap;
    }
    return{
        prompt: a+" - "+b+" =",
        answer: a-b,
        beadsValue: a,
        beadsRods: String(a).length,
        answered: false
    };
}
function nextRead(): Exercise{
    let threeDigit=random()<0.5;
    let value=threeDigit?randomInt(100,999):randomInt(10,99);
    return{
        prompt: "Read the soroban. What number is shown?",
        answer: value,
        beadsValue: value,
        beadsRods: String(value).length,
        answered: false
    };
}
function renderScore(): void{
    let el=dom.getElement<HTMLElement>("soroban-score");
    if(el) el.textContent="Correct: "+score.correct+" / "+score.total;
}
function renderExercise(exercise: Exercise): void{
    let prompt=dom.getElement<HTMLElement>("soroban-prompt");
    if(prompt) prompt.textContent=exercise.prompt;
    let beads=dom.getElement<HTMLElement>("soroban-beads");
    if(beads) beads.replaceChildren(sorobanSvg(exercise.beadsValue,exercise.beadsRods));
    let input=dom.getElement<HTMLInputElement>("soroban-input");
    if(input) input.value="";
    let feedback=dom.getElement<HTMLElement>("soroban-feedback");
    if(feedback) feedback.textContent="";
    renderScore();
}
function startExercise(): void{
    current=currentMode()==="read"?nextRead():nextAnzan();
    renderExercise(current);
}
function openSoroban(): void{
    let modal=dom.getElement<HTMLElement>("soroban-modal");
    if(modal){
        modal.classList.add("show");
        setHidden(modal,false);
    }
    startExercise();
}
function closeSoroban(): void{
    let modal=dom.getElement<HTMLElement>("soroban-modal");
    if(!modal) return;
    modal.classList.remove("show");
    setHidden(modal,true);
}
function checkAnswer(): void{
    if(!current||current.answered) return;
    let input=dom.getElement<HTMLInputElement>("soroban-input");
    let feedback=dom.getElement<HTMLElement>("soroban-feedback");
    let raw=input?input.value.trim():"";
    if(raw===""){
        if(feedback) feedback.textContent="Enter a number.";
        return;
    }
    let parsed=Number(raw);
    let correct=Number.isInteger(parsed)&&parsed===current.answer;
    current.answered=true;
    score.total+=1;
    if(correct) score.correct+=1;
    if(feedback) feedback.textContent=(correct?"Correct! ":"Incorrect. ")+"The answer is "+current.answer+".";
    renderScore();
}
/**
 * Wires the trainer controls once and seeds the random source used for new
 * exercises. A second call is a no-op, including its rng argument.
 *
 * @param rng - Random source returning values in [0, 1); defaults to Math.random.
 */
export function initSoroban(rng: ()=>number=Math.random): void{
    if(initialized) return;
    initialized=true;
    random=rng;
    let openBtn=dom.getElement<HTMLElement>("soroban-btn");
    if(openBtn) openBtn.addEventListener("click",openSoroban);
    let closeBtn=dom.getElement<HTMLElement>("soroban-close");
    if(closeBtn) closeBtn.addEventListener("click",closeSoroban);
    let modeSelect=dom.getElement<HTMLSelectElement>("soroban-mode");
    if(modeSelect) modeSelect.addEventListener("change",startExercise);
    let checkBtn=dom.getElement<HTMLElement>("soroban-check");
    if(checkBtn) checkBtn.addEventListener("click",checkAnswer);
    let nextBtn=dom.getElement<HTMLElement>("soroban-next");
    if(nextBtn) nextBtn.addEventListener("click",startExercise);
}

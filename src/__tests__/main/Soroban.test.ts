/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
import{loadAppDom}from"./domFixture";
import{sorobanDigits,beadPositions,sorobanSvg}from"../../main/Soroban";
function byId<T extends HTMLElement>(id: string): T{
    return document.getElementById(id) as T;
}
function constantRng(value: number): ()=>number{
    return()=>value;
}
function sequenceRng(values: number[]): ()=>number{
    let index=0;
    return()=>values[index++%values.length];
}
async function loadSoroban(): Promise<typeof import("../../main/Soroban")>{
    vi.resetModules();
    return await import("../../main/Soroban");
}
beforeEach(()=>{
    loadAppDom();
    vi.clearAllMocks();
});
afterEach(()=>{
    document.body.innerHTML="";
});
describe("soroban digits",()=>{
    it("splits a non-negative integer into padded rod digits",()=>{
        expect(sorobanDigits(42,3)).toEqual([0,4,2]);
        expect(sorobanDigits(7,2)).toEqual([0,7]);
        expect(sorobanDigits(9,1)).toEqual([9]);
    });
    it("keeps zero padded to the requested rods",()=>{
        expect(sorobanDigits(0,3)).toEqual([0,0,0]);
        expect(sorobanDigits(0,1)).toEqual([0]);
    });
    it("keeps only the lowest rods digits when the value is too wide",()=>{
        expect(sorobanDigits(12345,3)).toEqual([3,4,5]);
        expect(sorobanDigits(1234,2)).toEqual([3,4]);
    });
    it("returns no digits for invalid values or rod counts",()=>{
        expect(sorobanDigits(-1,2)).toEqual([]);
        expect(sorobanDigits(1.5,2)).toEqual([]);
        expect(sorobanDigits(NaN,2)).toEqual([]);
        expect(sorobanDigits(Infinity,2)).toEqual([]);
        expect(sorobanDigits(5,0)).toEqual([]);
        expect(sorobanDigits(5,-2)).toEqual([]);
        expect(sorobanDigits(5,2.5)).toEqual([]);
    });
});
describe("soroban bead positions",()=>{
    it("splits each digit into a heaven bead and earth beads",()=>{
        expect(beadPositions(0)).toEqual({heavenActive:false,earthActive:0});
        expect(beadPositions(4)).toEqual({heavenActive:false,earthActive:4});
        expect(beadPositions(5)).toEqual({heavenActive:true,earthActive:0});
        expect(beadPositions(9)).toEqual({heavenActive:true,earthActive:4});
    });
    it("treats non-integer digits as zero and clamps out-of-range digits",()=>{
        expect(beadPositions(-1)).toEqual({heavenActive:false,earthActive:0});
        expect(beadPositions(10)).toEqual({heavenActive:true,earthActive:4});
        expect(beadPositions(2.5)).toEqual({heavenActive:false,earthActive:0});
        expect(beadPositions(NaN)).toEqual({heavenActive:false,earthActive:0});
    });
});
describe("soroban svg",()=>{
    it("builds a framed board with one rod and five beads per digit",()=>{
        let svg=sorobanSvg(42,2);
        expect(svg.tagName.toLowerCase()).toBe("svg");
        expect(svg.classList.contains("soroban-svg")).toBe(true);
        expect(svg.getAttribute("width")).toBe("80");
        expect(svg.getAttribute("height")).toBe("128");
        expect(svg.getAttribute("viewBox")).toBe("0 0 80 128");
        expect(svg.querySelectorAll(".soroban-frame").length).toBe(1);
        expect(svg.querySelectorAll(".soroban-bar").length).toBe(1);
        expect(svg.querySelectorAll(".soroban-rod").length).toBe(2);
        expect(svg.querySelectorAll(".soroban-rod-line").length).toBe(2);
        expect(svg.querySelectorAll(".soroban-heaven").length).toBe(2);
        expect(svg.querySelectorAll(".soroban-earth").length).toBe(8);
        expect(svg.querySelectorAll(".soroban-heaven.active").length).toBe(0);
        expect(svg.querySelectorAll(".soroban-earth.active").length).toBe(6);
        for(let rod of Array.from(svg.querySelectorAll(".soroban-rod"))){
            expect(rod.querySelectorAll(".soroban-heaven").length).toBe(1);
            expect(rod.querySelectorAll(".soroban-earth").length).toBe(4);
        }
        expect(svg.querySelector(".soroban-earth.active")?.getAttribute("fill")).toBe("#1e293b");
        expect(svg.querySelector(".soroban-earth:not(.active)")?.getAttribute("fill")).toBe("#cbd5e1");
        expect(svg.textContent).toBe("");
    });
    it("moves the heaven bead down and all four earth beads up for nine",()=>{
        let svg=sorobanSvg(9,1);
        expect(svg.querySelectorAll(".soroban-heaven.active").length).toBe(1);
        expect(svg.querySelectorAll(".soroban-earth.active").length).toBe(4);
        expect(svg.querySelector(".soroban-heaven.active")?.getAttribute("fill")).toBe("#1e293b");
        let zero=sorobanSvg(0,1);
        expect(zero.querySelectorAll(".soroban-heaven.active").length).toBe(0);
        expect(zero.querySelectorAll(".soroban-earth.active").length).toBe(0);
        expect(zero.querySelector(".soroban-heaven")?.getAttribute("fill")).toBe("#cbd5e1");
    });
    it("clamps values wider than the rod count",()=>{
        let svg=sorobanSvg(1234,2);
        expect(svg.querySelectorAll(".soroban-rod").length).toBe(2);
        expect(svg.querySelectorAll(".soroban-earth.active").length).toBe(7);
        expect(svg.querySelectorAll(".soroban-heaven.active").length).toBe(0);
    });
    it("renders an empty board for invalid input or no rods",()=>{
        for(let svg of [sorobanSvg(-5,2),sorobanSvg(NaN,2),sorobanSvg(5,0)]){
            expect(svg.classList.contains("soroban-svg")).toBe(true);
            expect(svg.querySelectorAll(".soroban-rod").length).toBe(0);
            expect(svg.getAttribute("width")).toBe("16");
            expect(svg.getAttribute("viewBox")).toBe("0 0 16 128");
        }
    });
});
describe("soroban trainer wiring",()=>{
    it("wires the trainer once so a second init keeps the first rng and listeners",async()=>{
        let soroban=await loadSoroban();
        let rng=vi.fn(constantRng(0));
        let other=vi.fn(constantRng(0.9));
        soroban.initSoroban(rng);
        soroban.initSoroban(other);
        byId<HTMLButtonElement>("soroban-btn").click();
        expect(rng).toHaveBeenCalledTimes(3);
        expect(other).not.toHaveBeenCalled();
        expect(byId<HTMLElement>("soroban-prompt").textContent).toBe("10 + 10 =");
    });
    it("opens the modal with the first exercise and closes it again",async()=>{
        let soroban=await loadSoroban();
        soroban.initSoroban(constantRng(0));
        let modal=byId<HTMLElement>("soroban-modal");
        byId<HTMLButtonElement>("soroban-btn").click();
        expect(modal.classList.contains("show")).toBe(true);
        expect(modal.classList.contains("hidden")).toBe(false);
        expect(modal.hidden).toBe(false);
        expect(byId<HTMLElement>("soroban-prompt").textContent).toBe("10 + 10 =");
        expect(byId<HTMLElement>("soroban-beads").querySelector(".soroban-svg")).not.toBeNull();
        expect(byId<HTMLInputElement>("soroban-input").value).toBe("");
        expect(byId<HTMLElement>("soroban-feedback").textContent).toBe("");
        expect(byId<HTMLElement>("soroban-score").textContent).toBe("Correct: 0 / 0");
        byId<HTMLButtonElement>("soroban-close").click();
        expect(modal.classList.contains("show")).toBe(false);
        expect(modal.classList.contains("hidden")).toBe(true);
        expect(modal.hidden).toBe(true);
    });
});
describe("soroban anzan exercises",()=>{
    it("grades a trimmed correct answer once and shows the answer on a miss",async()=>{
        let soroban=await loadSoroban();
        soroban.initSoroban(constantRng(0));
        byId<HTMLButtonElement>("soroban-btn").click();
        let input=byId<HTMLInputElement>("soroban-input");
        let check=byId<HTMLButtonElement>("soroban-check");
        let next=byId<HTMLButtonElement>("soroban-next");
        let feedback=byId<HTMLElement>("soroban-feedback");
        let scoreEl=byId<HTMLElement>("soroban-score");
        input.value=" 20 ";
        check.click();
        expect(feedback.textContent).toBe("Correct! The answer is 20.");
        expect(scoreEl.textContent).toBe("Correct: 1 / 1");
        check.click();
        expect(scoreEl.textContent).toBe("Correct: 1 / 1");
        next.click();
        expect(input.value).toBe("");
        expect(feedback.textContent).toBe("");
        expect(byId<HTMLElement>("soroban-prompt").textContent).toBe("10 + 10 =");
        expect(scoreEl.textContent).toBe("Correct: 1 / 1");
        input.value="19";
        check.click();
        expect(feedback.textContent).toBe("Incorrect. The answer is 20.");
        expect(scoreEl.textContent).toBe("Correct: 1 / 2");
        check.click();
        expect(scoreEl.textContent).toBe("Correct: 1 / 2");
        next.click();
        expect(scoreEl.textContent).toBe("Correct: 1 / 2");
    });
    it("asks for a number when the input is empty or whitespace",async()=>{
        let soroban=await loadSoroban();
        soroban.initSoroban(constantRng(0));
        byId<HTMLButtonElement>("soroban-btn").click();
        let input=byId<HTMLInputElement>("soroban-input");
        let check=byId<HTMLButtonElement>("soroban-check");
        let feedback=byId<HTMLElement>("soroban-feedback");
        let scoreEl=byId<HTMLElement>("soroban-score");
        check.click();
        expect(feedback.textContent).toBe("Enter a number.");
        expect(scoreEl.textContent).toBe("Correct: 0 / 0");
        input.value="   ";
        check.click();
        expect(feedback.textContent).toBe("Enter a number.");
        expect(scoreEl.textContent).toBe("Correct: 0 / 0");
        input.value="20";
        check.click();
        expect(feedback.textContent).toBe("Correct! The answer is 20.");
        expect(scoreEl.textContent).toBe("Correct: 1 / 1");
    });
    it("counts non-numeric input as an incorrect answer",async()=>{
        let soroban=await loadSoroban();
        soroban.initSoroban(constantRng(0));
        byId<HTMLButtonElement>("soroban-btn").click();
        byId<HTMLInputElement>("soroban-input").value="abc";
        byId<HTMLButtonElement>("soroban-check").click();
        expect(byId<HTMLElement>("soroban-feedback").textContent).toBe("Incorrect. The answer is 20.");
        expect(byId<HTMLElement>("soroban-score").textContent).toBe("Correct: 0 / 1");
    });
    it("escalates to three-digit operands after two correct answers",async()=>{
        let soroban=await loadSoroban();
        soroban.initSoroban(constantRng(0));
        byId<HTMLButtonElement>("soroban-btn").click();
        let input=byId<HTMLInputElement>("soroban-input");
        let check=byId<HTMLButtonElement>("soroban-check");
        let next=byId<HTMLButtonElement>("soroban-next");
        input.value="20";
        check.click();
        next.click();
        expect(byId<HTMLElement>("soroban-prompt").textContent).toBe("10 + 10 =");
        input.value="20";
        check.click();
        next.click();
        expect(byId<HTMLElement>("soroban-prompt").textContent).toBe("100 + 100 =");
        expect(byId<HTMLElement>("soroban-beads").querySelectorAll(".soroban-rod").length).toBe(3);
        input.value="200";
        check.click();
        expect(byId<HTMLElement>("soroban-feedback").textContent).toBe("Correct! The answer is 200.");
        expect(byId<HTMLElement>("soroban-score").textContent).toBe("Correct: 3 / 3");
    });
    it("subtracts with the larger operand first by swapping when needed",async()=>{
        let soroban=await loadSoroban();
        soroban.initSoroban(sequenceRng([0.9,0,0.5]));
        byId<HTMLButtonElement>("soroban-btn").click();
        expect(byId<HTMLElement>("soroban-prompt").textContent).toBe("55 - 10 =");
        let beads=byId<HTMLElement>("soroban-beads");
        expect(beads.querySelectorAll(".soroban-rod").length).toBe(2);
        expect(beads.querySelectorAll(".soroban-heaven.active").length).toBe(2);
        byId<HTMLInputElement>("soroban-input").value="45";
        byId<HTMLButtonElement>("soroban-check").click();
        expect(byId<HTMLElement>("soroban-feedback").textContent).toBe("Correct! The answer is 45.");
        expect(byId<HTMLElement>("soroban-score").textContent).toBe("Correct: 1 / 1");
    });
    it("keeps subtraction operands in order when the second is not larger",async()=>{
        let soroban=await loadSoroban();
        soroban.initSoroban(constantRng(0.9));
        byId<HTMLButtonElement>("soroban-btn").click();
        expect(byId<HTMLElement>("soroban-prompt").textContent).toBe("91 - 91 =");
        byId<HTMLInputElement>("soroban-input").value="0";
        byId<HTMLButtonElement>("soroban-check").click();
        expect(byId<HTMLElement>("soroban-feedback").textContent).toBe("Correct! The answer is 0.");
        expect(byId<HTMLElement>("soroban-score").textContent).toBe("Correct: 1 / 1");
    });
    it("starts a new exercise without changing the score on next",async()=>{
        let soroban=await loadSoroban();
        soroban.initSoroban(constantRng(0));
        byId<HTMLButtonElement>("soroban-btn").click();
        byId<HTMLInputElement>("soroban-input").value="5";
        byId<HTMLButtonElement>("soroban-next").click();
        expect(byId<HTMLInputElement>("soroban-input").value).toBe("");
        expect(byId<HTMLElement>("soroban-feedback").textContent).toBe("");
        expect(byId<HTMLElement>("soroban-score").textContent).toBe("Correct: 0 / 0");
        expect(byId<HTMLElement>("soroban-prompt").textContent).toBe("10 + 10 =");
    });
});
describe("soroban read exercises",()=>{
    it("serves two-digit and three-digit read exercises",async()=>{
        let soroban=await loadSoroban();
        soroban.initSoroban(sequenceRng([0.9,0.9,0.2,0.5]));
        let select=byId<HTMLSelectElement>("soroban-mode");
        select.value="read";
        select.dispatchEvent(new Event("change"));
        expect(byId<HTMLElement>("soroban-prompt").textContent).toBe("Read the soroban. What number is shown?");
        let beads=byId<HTMLElement>("soroban-beads");
        expect(beads.querySelectorAll(".soroban-rod").length).toBe(2);
        byId<HTMLInputElement>("soroban-input").value="91";
        byId<HTMLButtonElement>("soroban-check").click();
        expect(byId<HTMLElement>("soroban-feedback").textContent).toBe("Correct! The answer is 91.");
        expect(byId<HTMLElement>("soroban-score").textContent).toBe("Correct: 1 / 1");
        byId<HTMLButtonElement>("soroban-next").click();
        expect(byId<HTMLElement>("soroban-prompt").textContent).toBe("Read the soroban. What number is shown?");
        expect(beads.querySelectorAll(".soroban-rod").length).toBe(3);
        byId<HTMLInputElement>("soroban-input").value="550";
        byId<HTMLButtonElement>("soroban-check").click();
        expect(byId<HTMLElement>("soroban-feedback").textContent).toBe("Correct! The answer is 550.");
        expect(byId<HTMLElement>("soroban-score").textContent).toBe("Correct: 2 / 2");
    });
    it("starts a fresh exercise when the mode changes and keeps the score",async()=>{
        let soroban=await loadSoroban();
        soroban.initSoroban(constantRng(0));
        byId<HTMLButtonElement>("soroban-btn").click();
        let input=byId<HTMLInputElement>("soroban-input");
        input.value="12";
        byId<HTMLButtonElement>("soroban-check").click();
        expect(byId<HTMLElement>("soroban-feedback").textContent).toBe("Incorrect. The answer is 20.");
        expect(byId<HTMLElement>("soroban-score").textContent).toBe("Correct: 0 / 1");
        let select=byId<HTMLSelectElement>("soroban-mode");
        select.value="read";
        select.dispatchEvent(new Event("change"));
        expect(byId<HTMLElement>("soroban-prompt").textContent).toBe("Read the soroban. What number is shown?");
        expect(input.value).toBe("");
        expect(byId<HTMLElement>("soroban-feedback").textContent).toBe("");
        expect(byId<HTMLElement>("soroban-score").textContent).toBe("Correct: 0 / 1");
        expect(byId<HTMLElement>("soroban-beads").querySelectorAll(".soroban-rod").length).toBe(3);
    });
});
describe("soroban missing elements",()=>{
    it("initializes without throwing when every trainer element is absent",async()=>{
        document.body.innerHTML="";
        let soroban=await loadSoroban();
        expect(()=>soroban.initSoroban()).not.toThrow();
    });
    it("keeps every handler safe when the modal, display and select elements are missing",async()=>{
        let close=byId<HTMLButtonElement>("soroban-close");
        let check=byId<HTMLButtonElement>("soroban-check");
        let next=byId<HTMLButtonElement>("soroban-next");
        document.body.appendChild(close);
        document.body.appendChild(check);
        document.body.appendChild(next);
        byId<HTMLElement>("soroban-modal").remove();
        for(let id of ["soroban-mode","soroban-prompt","soroban-beads","soroban-input","soroban-feedback","soroban-score"]){
            document.getElementById(id)?.remove();
        }
        let soroban=await loadSoroban();
        soroban.initSoroban(constantRng(0));
        check.click();
        byId<HTMLButtonElement>("soroban-btn").click();
        check.click();
        next.click();
        close.click();
        expect(true).toBe(true);
    });
    it("grades without a feedback or score element present",async()=>{
        document.getElementById("soroban-feedback")?.remove();
        document.getElementById("soroban-score")?.remove();
        let soroban=await loadSoroban();
        soroban.initSoroban(constantRng(0));
        byId<HTMLButtonElement>("soroban-btn").click();
        byId<HTMLInputElement>("soroban-input").value="20";
        expect(()=>byId<HTMLButtonElement>("soroban-check").click()).not.toThrow();
    });
});

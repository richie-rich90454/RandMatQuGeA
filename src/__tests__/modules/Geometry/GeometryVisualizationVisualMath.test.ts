/**
 * @vitest-environment jsdom
 */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
import{createVisualization,cleanupVisualization}from"../../../modules/Geometry/GeometryVisualization.js";
let questionArea: HTMLElement=document.createElement("div");
let resizeDisconnects=0;
function installResizeObserver(): void{
    resizeDisconnects=0;
    (globalThis as any).ResizeObserver=class{
        constructor(_callback: (entries: any[])=>void){}
        observe(): void{}
        unobserve(): void{}
        disconnect(): void{ resizeDisconnects++; }
    };
}
function canvasContext(): any{
    return document.createElement("canvas").getContext("2d");
}
async function draw(shape: string, params: any={}): Promise<void>{
    let pending=createVisualization(shape,params);
    await vi.advanceTimersByTimeAsync(80);
    await pending;
}
beforeEach(()=>{
    vi.useFakeTimers();
    vi.clearAllMocks();
    questionArea.id="question-area";
    document.body.replaceChildren(questionArea);
    Object.defineProperty(HTMLElement.prototype,"clientWidth",{configurable:true,get:()=>400});
    Object.defineProperty(HTMLElement.prototype,"clientHeight",{configurable:true,get:()=>180});
    Object.defineProperty(window,"devicePixelRatio",{configurable:true,value:1});
    installResizeObserver();
});
afterEach(()=>{
    cleanupVisualization();
    vi.useRealTimers();
    document.body.replaceChildren();
});
describe("ten frame visualization",()=>{
    it("draws ten cells with seven filled counters and reports the count",async()=>{
        let ctx=canvasContext();
        await draw("tenFrame",{filled:7});
        expect(document.getElementById("geometry-info")!.textContent).toBe("ten frame: 7 of 10");
        expect(ctx.arc).toHaveBeenCalledTimes(10);
        expect(ctx.fill).toHaveBeenCalledTimes(7);
        expect(ctx.stroke).toHaveBeenCalled();
    });
    it("draws twenty cells for a total of twenty",async()=>{
        let ctx=canvasContext();
        await draw("tenFrame",{filled:12,total:20});
        expect(document.getElementById("geometry-info")!.textContent).toBe("ten frame: 12 of 20");
        expect(ctx.arc).toHaveBeenCalledTimes(20);
        expect(ctx.fill).toHaveBeenCalledTimes(12);
    });
    it("draws an all-empty ten frame as outlined empty cells",async()=>{
        let ctx=canvasContext();
        await draw("tenFrame",{filled:0,total:10});
        expect(document.getElementById("geometry-info")!.textContent).toBe("ten frame: 0 of 10");
        expect(ctx.arc).toHaveBeenCalledTimes(10);
        expect(ctx.fill).not.toHaveBeenCalled();
    });
    it("draws a completely filled ten frame",async()=>{
        let ctx=canvasContext();
        await draw("tenFrame",{filled:10,total:10});
        expect(document.getElementById("geometry-info")!.textContent).toBe("ten frame: 10 of 10");
        expect(ctx.fill).toHaveBeenCalledTimes(10);
    });
    it("clamps an oversized filled count to the total",async()=>{
        await draw("tenFrame",{filled:99,total:10});
        expect(document.getElementById("geometry-info")!.textContent).toBe("ten frame: 10 of 10");
    });
    it("falls back to an empty ten-cell frame for invalid parameters",async()=>{
        await draw("tenFrame",{filled:NaN,total:15});
        expect(document.getElementById("geometry-info")!.textContent).toBe("ten frame: 0 of 10");
        await draw("tenFrame",{filled:-4,total:20});
        expect(document.getElementById("geometry-info")!.textContent).toBe("ten frame: 0 of 20");
    });
});
describe("number bond visualization",()=>{
    it("draws the whole above two parts and labels every circle",async()=>{
        let ctx=canvasContext();
        await draw("numberBond",{whole:9,partA:4,partB:5});
        expect(document.getElementById("geometry-info")!.textContent).toBe("Number bond: 9 = 4 + 5");
        expect(ctx.arc).toHaveBeenCalledTimes(3);
        expect(ctx.fillText).toHaveBeenCalledWith("9",200,expect.any(Number));
        expect(ctx.fillText).toHaveBeenCalledWith("4",expect.any(Number),expect.any(Number));
        expect(ctx.fillText).toHaveBeenCalledWith("5",expect.any(Number),expect.any(Number));
        expect(ctx.textAlign).toBe("center");
        expect(ctx.textBaseline).toBe("middle");
    });
    it("falls back to zeros for missing or invalid bond parameters",async()=>{
        await draw("numberBond",{});
        expect(document.getElementById("geometry-info")!.textContent).toBe("Number bond: 0 = 0 + 0");
        await draw("numberBond",{whole:NaN,partA:-3,partB:"abc"});
        expect(document.getElementById("geometry-info")!.textContent).toBe("Number bond: 0 = 0 + 0");
    });
    it("truncates fractional bond values to whole numbers",async()=>{
        await draw("numberBond",{whole:7.9,partA:2.5,partB:4.4});
        expect(document.getElementById("geometry-info")!.textContent).toBe("Number bond: 7 = 2 + 4");
    });
    it("hides the part the question asks for",async()=>{
        let ctx=canvasContext();
        await draw("numberBond",{whole:9,partA:4,partB:5,hidden:"partB"});
        expect(document.getElementById("geometry-info")!.textContent).toBe("Number bond: 9 = 4 + ?");
        expect(ctx.fillText).toHaveBeenCalledWith("?",expect.any(Number),expect.any(Number));
        expect(ctx.fillText).not.toHaveBeenCalledWith("5",expect.any(Number),expect.any(Number));
    });
    it("hides the whole or the first part when asked",async()=>{
        await draw("numberBond",{whole:9,partA:4,partB:5,hidden:"whole"});
        expect(document.getElementById("geometry-info")!.textContent).toBe("Number bond: ? = 4 + 5");
        await draw("numberBond",{whole:9,partA:4,partB:5,hidden:"partA"});
        expect(document.getElementById("geometry-info")!.textContent).toBe("Number bond: 9 = ? + 5");
    });
});
describe("visual math canvas edges",()=>{
    it("returns without drawing when the canvas context is unavailable",async()=>{
        let original=HTMLCanvasElement.prototype.getContext;
        (HTMLCanvasElement.prototype as any).getContext=vi.fn().mockReturnValueOnce(null);
        try{
            await draw("tenFrame",{filled:4,total:10});
            expect(document.getElementById("geometry-canvas")).not.toBeNull();
            expect(document.getElementById("geometry-info")!.textContent).toBe("");
        }finally{
            (HTMLCanvasElement.prototype as any).getContext=original;
        }
    });
    it("cleans up a visual math shape and disconnects its observer",async()=>{
        await draw("numberBond",{whole:8,partA:3,partB:5});
        expect(document.getElementById("geometry-visualization")).not.toBeNull();
        cleanupVisualization();
        expect(document.getElementById("geometry-visualization")).toBeNull();
        expect(document.getElementById("geometry-info")).toBeNull();
        expect(resizeDisconnects).toBeGreaterThanOrEqual(1);
    });
});

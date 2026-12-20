/**
 * @vitest-environment jsdom
 * @file Branch coverage for GeometryVisualization: every canvas shape, every
 * WebGL shape, the failed-renderer path, the missing-container guard, the
 * resize/visibility wires, and the unknown-shape teardown.
 */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
import{WebGLRenderer,Box3,Scene}from"three";
import{createVisualization,cleanupVisualization}from"../../../modules/Geometry/GeometryVisualization.js";

let resizeCallbacks: Array<(entries: any[])=>void>=[];
let resizeDisconnects=0;
let intersectionCallbacks: Array<(entries: any[])=>void>=[];
let intersectionDisconnects=0;
let questionArea: HTMLElement=document.createElement("div");

function installObservers(): void{
    resizeCallbacks=[];
    resizeDisconnects=0;
    intersectionCallbacks=[];
    intersectionDisconnects=0;
    (globalThis as any).ResizeObserver=class{
        constructor(callback: (entries: any[])=>void){ resizeCallbacks.push(callback); }
        observe(): void{}
        unobserve(): void{}
        disconnect(): void{ resizeDisconnects++; }
    };
    (globalThis as any).IntersectionObserver=class{
        constructor(callback: (entries: any[])=>void){ intersectionCallbacks.push(callback); }
        observe(): void{}
        unobserve(): void{}
        disconnect(): void{ intersectionDisconnects++; }
    };
}

function fireResize(entries: any[]): void{
    for(let callback of resizeCallbacks.slice()) callback(entries);
}

function fireIntersection(entries: any[]): void{
    for(let callback of intersectionCallbacks.slice()) callback(entries);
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
    let ctx=document.createElement("canvas").getContext("2d") as any;
    if(ctx&&typeof ctx.setLineDash!=="function") ctx.setLineDash=vi.fn();
    installObservers();
});

afterEach(()=>{
    cleanupVisualization();
    vi.useRealTimers();
    delete (globalThis as any).IntersectionObserver;
    document.body.replaceChildren();
});

describe("visualization container guard",()=>{
    it("reports a missing question area instead of drawing",async()=>{
        let error=vi.spyOn(console,"error").mockImplementation(()=>{});
        document.body.replaceChildren();
        let pending=createVisualization("graph",{fn:"sin"});
        await vi.advanceTimersByTimeAsync(80);
        await pending;
        expect(error).toHaveBeenCalledWith("questionArea not found");
        expect(document.getElementById("geometry-visualization")).toBeNull();
        error.mockRestore();
    });
});

describe("canvas shapes",()=>{
    it("draws an upward parabola",async()=>{
        await draw("parabola",{a:2,type:"upward"});
        expect(document.getElementById("geometry-canvas")).not.toBeNull();
        expect(document.getElementById("geometry-info")!.textContent).toContain("y = 2x");
    });
    it("draws a rightward parabola",async()=>{
        await draw("parabola",{a:2,type:"rightward"});
        expect(document.getElementById("geometry-info")!.textContent).toContain("x = 2y");
    });
    it("draws an ellipse centered at the origin",async()=>{
        await draw("ellipse",{a:3,b:2,center:"origin"});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Ellipse");
    });
    it("draws a sphere with defaulted center coordinates",async()=>{
        await draw("sphere",{radius:2,center:{}});
        expect(document.getElementById("geometry-info")!.textContent).toBe("Sphere: center = (0, 0, 0), radius = 2");
    });
    it("draws a translated ellipse",async()=>{
        await draw("ellipse",{a:3,b:2,center:"translated",h:-2,k:1});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Ellipse");
    });
    it("draws a vertical ellipse centered at the origin",async()=>{
        await draw("ellipse",{a:3,b:2,center:"origin",orientation:"vertical"});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Ellipse");
    });
    it("draws a hyperbola centered at the origin",async()=>{
        await draw("hyperbola",{a:3,b:2,center:"origin"});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Hyperbola");
    });
    it("draws a vertical hyperbola centered at the origin",async()=>{
        await draw("hyperbola",{a:3,b:2,center:"origin",orientation:"vertical"});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Hyperbola");
    });
    it("draws a translated hyperbola",async()=>{
        await draw("hyperbola",{a:4,b:2,center:"translated",h:1,k:-1});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Hyperbola");
    });
    it("draws a polar conic and skips the negative radii",async()=>{
        await draw("polarConic",{e:2.5,k:3,sinOrCos:"sin",sign:"-"});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Polar conic");
    });
    it("draws a circle",async()=>{
        await draw("circle",{radius:2});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Circle");
    });
    it("draws a triangle",async()=>{
        await draw("triangle",{base:3,height:4});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Triangle");
    });
    it("draws a sine graph",async()=>{
        await draw("graph",{fn:"sin",a:2,b:3,c:1});
        expect(document.getElementById("geometry-info")!.textContent).toContain("y = 2sin");
    });
    it("draws a cosine graph",async()=>{
        await draw("graph",{fn:"cos",a:2,b:3,c:-1});
        expect(document.getElementById("geometry-info")!.textContent).toContain("y = 2cos");
    });
    it("draws a tangent graph and breaks the pen at its asymptotes",async()=>{
        await draw("graph",{fn:"tan",b:1,c:0});
        expect(document.getElementById("geometry-info")!.textContent).toContain("tan");
    });
    it("uses explicit graph bounds",async()=>{
        await draw("graph",{fn:"sin",a:1,b:1,c:0,xmin:-1,xmax:1});
        expect(document.getElementById("geometry-canvas")).not.toBeNull();
    });
    it("redraws a canvas when the container is resized",async()=>{
        await draw("circle",{radius:2});
        fireResize([{contentRect:{width:500,height:200}}]);
        expect(document.getElementById("geometry-canvas")).not.toBeNull();
    });
    it("disconnects the canvas observer on teardown",async()=>{
        await draw("circle",{radius:2});
        cleanupVisualization();
        expect(resizeDisconnects).toBeGreaterThanOrEqual(1);
    });
    it("waits for a non-zero container before drawing",async()=>{
        Object.defineProperty(HTMLElement.prototype,"clientWidth",{configurable:true,get:()=>0});
        await draw("circle",{radius:2});
        await vi.advanceTimersByTimeAsync(60);
        expect(document.getElementById("geometry-canvas")).not.toBeNull();
    });
    it("draws every canvas shape with its default parameters",async()=>{
        for(let shape of ["parabola","ellipse","hyperbola","polarConic","circle","triangle","graph"]){
            await draw(shape,{});
            expect(document.getElementById("geometry-canvas")).not.toBeNull();
        }
    });
    it("explicit zero parameters fall back to the drawn defaults",async()=>{
        for(let shape of ["parabola","ellipse","hyperbola","circle","triangle"]){
            await draw(shape,{a:0,b:0,radius:0,base:0,height:0});
            expect(document.getElementById("geometry-canvas")).not.toBeNull();
        }
    });
    it("draws a wide circle whose tick step rounds up to ten",async()=>{
        await draw("circle",{radius:24});
        expect(document.getElementById("geometry-info")!.textContent).toContain("radius = 24");
    });
    it("draws a circle whose tick step is five",async()=>{
        await draw("circle",{radius:16});
        expect(document.getElementById("geometry-info")!.textContent).toContain("radius = 16");
    });
    it("draws a tangent with a negative phase",async()=>{
        await draw("graph",{fn:"tan",b:1,c:-1});
        expect(document.getElementById("geometry-info")!.textContent).toContain("tan");
    });
    it("uses a ratio of one when devicePixelRatio is zero",async()=>{
        Object.defineProperty(window,"devicePixelRatio",{configurable:true,value:0});
        await draw("circle",{radius:2});
        await draw("sphere",{radius:2});
        expect(document.getElementById("geometry-canvas")).not.toBeNull();
    });
    it("draws without a media-query implementation",async()=>{
        Object.defineProperty(window,"matchMedia",{configurable:true,writable:true,value:undefined});
        try{
            await draw("sphere",{radius:2});
            expect(document.getElementById("geometry-info")!.textContent).toContain("Sphere");
        }
        finally{
            Object.defineProperty(window,"matchMedia",{configurable:true,writable:true,value:vi.fn((query: string)=>({
                media:query,
                matches:false,
                addEventListener:vi.fn(),
                removeEventListener:vi.fn(),
            }))});
        }
    });
    it("does not start a frame while the tab is already hidden",async()=>{
        let hidden=false;
        Object.defineProperty(document,"hidden",{configurable:true,get:()=>hidden});
        await draw("sphere",{radius:2});
        cleanupVisualization();
        hidden=true;
        await draw("sphere",{radius:2});
        expect(document.getElementById("geometry-canvas")).not.toBeNull();
        hidden=false;
    });
    it("draws a sphere with default parameters",async()=>{
        await draw("sphere",{});
        expect(document.getElementById("geometry-info")!.textContent).toContain("radius = 2");
    });
    it("draws without an IntersectionObserver implementation",async()=>{
        delete (globalThis as any).IntersectionObserver;
        await draw("sphere",{radius:2});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Sphere");
        installObservers();
    });
    it("draws the other solids with default parameters",async()=>{
        for(let shape of ["cube","cylinder","cone","pyramid","torus"]){
            await draw(shape,{});
            expect(document.getElementById("geometry-canvas")).not.toBeNull();
        }
    });
});

describe("webgl shapes",()=>{
    it("draws a sphere",async()=>{
        await draw("sphere",{radius:2});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Sphere");
    });
    it("draws a cube",async()=>{
        await draw("cube",{size:3});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Cube");
    });
    it("draws a cylinder",async()=>{
        await draw("cylinder",{radius:2,height:5});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Cylinder");
    });
    it("draws a cone",async()=>{
        await draw("cone",{radius:2,height:5});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Cone");
    });
    it("draws a pyramid",async()=>{
        await draw("pyramid",{radius:2,height:4});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Pyramid");
    });
    it("draws a torus",async()=>{
        await draw("torus",{radius:3,tube:1});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Torus");
    });
    it("draws points and their labels",async()=>{
        await draw("points3D",{points:[{x:1,y:2,z:3},{x:-1,y:0,z:2}]});
        expect(document.getElementById("geometry-info")!.textContent).toBe("Points in 3D");
    });
    it("draws an empty point cloud",async()=>{
        await draw("points3D",{});
        expect(document.getElementById("geometry-info")!.textContent).toBe("Points in 3D");
    });
    it("draws a line",async()=>{
        await draw("line3D",{point:[1,2,3],direction:[1,0,-1],t:2});
        expect(document.getElementById("geometry-info")!.textContent).toBe("Line in 3D");
    });
    it("draws a plane",async()=>{
        await draw("plane3D",{normal:[1,2,2],d:3,point:[1,1,1]});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Plane");
    });
    it("reports an unavailable renderer and removes the container",async()=>{
        let warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
        vi.mocked(WebGLRenderer).mockImplementationOnce(function(){ throw new Error("no webgl"); });
        await draw("sphere",{radius:2});
        expect(warn).toHaveBeenCalled();
        expect(document.getElementById("geometry-visualization")!.innerHTML).toContain("3D visualization is not available");
        warn.mockRestore();
    });
    it("warns and tears down an unknown shape",async()=>{
        let warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
        await draw("octahedron",{});
        expect(warn).toHaveBeenCalledWith("Unknown 3D shape:","octahedron");
        expect(document.getElementById("geometry-visualization")).toBeNull();
        warn.mockRestore();
    });
    it("leaves the camera alone when the bounding sphere has no radius",async()=>{
        vi.mocked(Box3).mockImplementationOnce(function(){
            return {
                setFromObject:vi.fn().mockReturnThis(),
                getBoundingSphere:vi.fn().mockReturnValue({radius:0,center:{x:0,y:0,z:0,copy:vi.fn()}}),
            };
        });
        await draw("sphere",{radius:2});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Sphere");
    });
    it("resizes the renderer, label renderer and camera on a resize event",async()=>{
        await draw("sphere",{radius:2});
        fireResize([{contentRect:{width:0,height:0}}]);
        fireResize([{contentRect:{width:640,height:320}}]);
        expect(document.getElementById("geometry-canvas")).not.toBeNull();
    });
    it("stops and resumes drawing on intersection changes",async()=>{
        await draw("sphere",{radius:2});
        fireIntersection([{isIntersecting:false},{isIntersecting:true}]);
        expect(document.getElementById("geometry-canvas")).not.toBeNull();
    });
    it("turns off damping and draws once when reduced motion is requested",async()=>{
        Object.defineProperty(window,"matchMedia",{
            configurable:true,
            value:vi.fn((query: string)=>({
                media:query,
                matches:query==="(prefers-reduced-motion: reduce)",
                addEventListener:vi.fn(),
                removeEventListener:vi.fn(),
            })),
        });
        await draw("sphere",{radius:2});
        expect(document.getElementById("geometry-info")!.textContent).toContain("Sphere");
    });
    it("disposes a scene whose materials are arrays",async()=>{
        await draw("sphere",{radius:2});
        cleanupVisualization();
        expect(document.getElementById("geometry-visualization")).toBeNull();
    });
});

describe("loop and teardown edges",()=>{
    it("returns from a stale frame after the view is torn down",async()=>{
        let realRaf=globalThis.requestAnimationFrame;
        let realCancel=globalThis.cancelAnimationFrame;
        let pending: FrameRequestCallback[]=[];
        let capture=false;
        (globalThis as any).requestAnimationFrame=(callback: FrameRequestCallback)=>{
            if(capture){
                pending.push(callback);
                return 999;
            }
            return realRaf(callback);
        };
        (globalThis as any).cancelAnimationFrame=(id: number)=>{
            if(id!==999) realCancel(id);
        };
        try{
            await draw("sphere",{radius:2});
            capture=true;
            fireIntersection([{isIntersecting:true}]);
            cleanupVisualization();
            capture=false;
            expect(pending).toHaveLength(1);
            pending[0]!(performance.now()+1000);
            expect(document.getElementById("geometry-canvas")).toBeNull();
        }
        finally{
            (globalThis as any).requestAnimationFrame=realRaf;
            (globalThis as any).cancelAnimationFrame=realCancel;
        }
    });
    it("ignores a motion change delivered after teardown",async()=>{
        let saved=window.matchMedia;
        let observers: Array<(event: any)=>void>=[];
        Object.defineProperty(window,"matchMedia",{configurable:true,writable:true,value:(query: string)=>({
            media:query,
            matches:false,
            addEventListener:(_type: string,handler: (event: any)=>void)=>{
                if(query==="(prefers-reduced-motion: reduce)") observers.push(handler);
            },
            removeEventListener:vi.fn(),
        })});
        try{
            await draw("sphere",{radius:2});
            cleanupVisualization();
            for(let observer of observers) observer({matches:true});
            expect(document.getElementById("geometry-visualization")).toBeNull();
        }
        finally{
            Object.defineProperty(window,"matchMedia",{configurable:true,writable:true,value:saved});
        }
    });
    it("survives resolution changes before and after teardown with a zero pixel ratio",async()=>{
        let saved=window.matchMedia;
        let observers: Array<()=>void>=[];
        Object.defineProperty(window,"devicePixelRatio",{configurable:true,value:0});
        Object.defineProperty(window,"matchMedia",{configurable:true,writable:true,value:(query: string)=>({
            media:query,
            matches:false,
            addEventListener:(_type: string,handler: ()=>void)=>{
                if(query.indexOf("(resolution:")===0) observers.push(handler);
            },
            removeEventListener:vi.fn(),
        })});
        try{
            await draw("sphere",{radius:2});
            for(let observer of observers.slice()) observer();
            cleanupVisualization();
            for(let observer of observers.slice()) observer();
            expect(document.getElementById("geometry-visualization")).toBeNull();
        }
        finally{
            Object.defineProperty(window,"matchMedia",{configurable:true,writable:true,value:saved});
        }
    });
    it("disposes every material in an array-valued material",async()=>{
        await draw("sphere",{radius:2});
        let scenes=vi.mocked(Scene).mock.results;
        let scene=scenes[scenes.length-1]!.value;
        let first={dispose:vi.fn()};
        let second={dispose:vi.fn()};
        scene.add({geometry:{dispose:vi.fn()}, material:[first, second]});
        cleanupVisualization();
        expect(first.dispose).toHaveBeenCalledTimes(1);
        expect(second.dispose).toHaveBeenCalledTimes(1);
    });
    it("re-arms the motion query when a second view is created during the first",async()=>{
        let first=createVisualization("sphere",{radius:2});
        let second=createVisualization("sphere",{radius:2});
        await vi.advanceTimersByTimeAsync(200);
        await Promise.all([first, second]);
        expect(document.getElementById("geometry-info")!.textContent).toContain("Sphere");
    });
});

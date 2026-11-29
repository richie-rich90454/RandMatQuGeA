/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const h=vi.hoisted(()=>({area:null as unknown}));
vi.mock("../../../main/core/DomRegistry.js",()=>({dom:{displays:{
    get questionArea(){return h.area;}
}}}));
type SkeletonModule=typeof import("../../../main/ui/Skeleton.js");
let skeleton:SkeletonModule;
beforeEach(async()=>{
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    document.body.innerHTML="";
    h.area=document.createElement("div");
    document.body.appendChild(h.area as HTMLElement);
    vi.resetModules();
    skeleton=await import("../../../main/ui/Skeleton.js");
});
afterEach(()=>{
    vi.useRealTimers();
});
describe("showing the skeleton",()=>{
    it("starts inactive",()=>{
        expect(skeleton.isSkeletonActive()).toBe(false);
    });
    it("does nothing when the question area is absent",()=>{
        h.area=null;
        skeleton.showQuestionSkeleton();
        expect(skeleton.isSkeletonActive()).toBe(false);
    });
    it("renders the placeholder and marks the area",()=>{
        skeleton.showQuestionSkeleton();
        let area=h.area as HTMLElement;
        expect(skeleton.isSkeletonActive()).toBe(true);
        expect(area.innerHTML).toContain("skeleton-container");
        expect(area.classList.contains("skeleton-active")).toBe(true);
        expect(skeleton.getLastSkeletonTime()).toBe(1000);
    });
    it("works with an area that has no class list",()=>{
        h.area={innerHTML:""};
        expect(()=>skeleton.showQuestionSkeleton()).not.toThrow();
        expect((h.area as {innerHTML: string}).innerHTML).toContain("skeleton-container");
    });
});
describe("hiding the skeleton",()=>{
    it("does nothing when no skeleton is showing",()=>{
        expect(()=>skeleton.hideQuestionSkeleton()).not.toThrow();
        expect(skeleton.isSkeletonActive()).toBe(false);
    });
    it("removes the placeholder once it has been visible long enough",()=>{
        let area=h.area as HTMLElement;
        skeleton.showQuestionSkeleton();
        vi.advanceTimersByTime(200);
        skeleton.hideQuestionSkeleton();
        expect(skeleton.isSkeletonActive()).toBe(false);
        expect(area.classList.contains("skeleton-active")).toBe(false);
    });
    it("keeps the placeholder for the minimum duration and then removes it",()=>{
        let area=h.area as HTMLElement;
        skeleton.showQuestionSkeleton();
        vi.advanceTimersByTime(50);
        skeleton.hideQuestionSkeleton();
        expect(skeleton.isSkeletonActive()).toBe(true);
        expect(area.classList.contains("skeleton-active")).toBe(true);
        vi.advanceTimersByTime(150);
        expect(skeleton.isSkeletonActive()).toBe(false);
        expect(area.classList.contains("skeleton-active")).toBe(false);
    });
    it("works when the area disappears before the minimum duration ends",()=>{
        skeleton.showQuestionSkeleton();
        vi.advanceTimersByTime(50);
        h.area=null;
        skeleton.hideQuestionSkeleton();
        vi.advanceTimersByTime(150);
        expect(skeleton.isSkeletonActive()).toBe(false);
    });
    it("works when the area has no class list at hide time",()=>{
        h.area={innerHTML:"",classList:undefined};
        skeleton.showQuestionSkeleton();
        vi.advanceTimersByTime(200);
        expect(()=>skeleton.hideQuestionSkeleton()).not.toThrow();
        expect(skeleton.isSkeletonActive()).toBe(false);
    });
});

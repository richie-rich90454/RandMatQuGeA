/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const h=vi.hoisted(()=>{
    let elements=new Map<string,HTMLElement>();
    let getElement=vi.fn((id:string):HTMLElement|null=>elements.get(id)??null);
    return{
        elements:elements,
        getElement:getElement,
        getPerformanceStats:vi.fn(),
        getWeakTopics:vi.fn(),
        topicName:vi.fn((id:string)=>id),
        effectivePersistence:vi.fn()
    };
});
vi.mock("../../main/core/DomRegistry",()=>({dom:{getElement:h.getElement}}));
vi.mock("../../main/services/Backend",()=>({getPerformanceStats:h.getPerformanceStats,getWeakTopics:h.getWeakTopics}));
vi.mock("../../main/Topics",()=>({topicName:h.topicName}));
vi.mock("../../main/Settings",()=>({effectivePersistence:h.effectivePersistence}));
let names: Record<string,string>={};
function addElement(id: string,tag: string,className?: string): HTMLElement{
    let el=document.createElement(tag) as HTMLElement;
    el.id=id;
    if(className) el.className=className;
    h.elements.set(id,el);
    document.body.appendChild(el);
    return el;
}
function buildElements(): void{
    h.elements.clear();
    document.body.innerHTML="";
    addElement("dashboard-btn","button");
    addElement("dashboard-close","button");
    addElement("dashboard-refresh","button");
    addElement("dashboard-modal","div","modal hidden");
    addElement("dashboard-summary","div","dashboard-summary");
    addElement("dashboard-weak","div");
    addElement("dashboard-table","div");
}
function stat(topicId: string,accuracy: number,attempts: number): {topic_id: string,difficulty: string,accuracy: number,attempts: number}{
    return{topic_id:topicId,difficulty:"medium",accuracy:accuracy,attempts:attempts};
}
function rowTexts(row: Element): Array<string|null>{
    return Array.from(row.children).map(el=>el.textContent);
}
async function loadDashboard(): Promise<typeof import("../../main/Dashboard")>{
    vi.resetModules();
    return await import("../../main/Dashboard");
}
beforeEach(()=>{
    vi.clearAllMocks();
    names={};
    buildElements();
    h.effectivePersistence.mockReturnValue("desktop");
    h.getPerformanceStats.mockResolvedValue([]);
    h.getWeakTopics.mockResolvedValue([]);
    h.topicName.mockImplementation((id:string)=>names[id]??id);
});
afterEach(()=>{
    vi.restoreAllMocks();
    document.body.innerHTML="";
});
describe("dashboard wiring",()=>{
    it("wires the controls once and keeps a second init from stacking listeners",async()=>{
        let dash=await loadDashboard();
        let modal=h.elements.get("dashboard-modal") as HTMLElement;
        let summary=h.elements.get("dashboard-summary") as HTMLElement;
        dash.initDashboard();
        dash.initDashboard();
        (h.elements.get("dashboard-btn") as HTMLElement).click();
        expect(h.getPerformanceStats).toHaveBeenCalledTimes(1);
        expect(h.getPerformanceStats).toHaveBeenCalledWith(null,null);
        await vi.waitFor(()=>expect(summary.children.length).toBe(3));
        expect(modal.classList.contains("show")).toBe(true);
        expect(modal.classList.contains("hidden")).toBe(false);
        expect(modal.hidden).toBe(false);
        (h.elements.get("dashboard-close") as HTMLElement).click();
        expect(modal.classList.contains("show")).toBe(false);
        expect(modal.classList.contains("hidden")).toBe(true);
        expect(modal.hidden).toBe(true);
        summary.replaceChildren();
        (h.elements.get("dashboard-refresh") as HTMLElement).click();
        expect(h.getPerformanceStats).toHaveBeenCalledTimes(2);
        await vi.waitFor(()=>expect(summary.children.length).toBe(3));
        expect(h.getWeakTopics).toHaveBeenCalledWith(3);
    });
    it("does nothing when the dashboard controls are absent",async()=>{
        h.elements.delete("dashboard-btn");
        h.elements.delete("dashboard-close");
        h.elements.delete("dashboard-refresh");
        let dash=await loadDashboard();
        expect(()=>{
            dash.initDashboard();
            dash.initDashboard();
        }).not.toThrow();
        expect(h.getPerformanceStats).not.toHaveBeenCalled();
    });
});
describe("dashboard modal",()=>{
    it("opens the modal with show and without hidden then refreshes",async()=>{
        let dash=await loadDashboard();
        let modal=h.elements.get("dashboard-modal") as HTMLElement;
        await dash.openDashboard();
        expect(modal.classList.contains("show")).toBe(true);
        expect(modal.classList.contains("hidden")).toBe(false);
        expect(modal.hidden).toBe(false);
        expect(h.getPerformanceStats).toHaveBeenCalledWith(null,null);
        expect(h.getWeakTopics).toHaveBeenCalledWith(3);
    });
    it("closes the modal by removing show and adding hidden",async()=>{
        let dash=await loadDashboard();
        let modal=h.elements.get("dashboard-modal") as HTMLElement;
        modal.classList.add("show");
        modal.classList.remove("hidden");
        dash.closeDashboard();
        expect(modal.classList.contains("show")).toBe(false);
        expect(modal.classList.contains("hidden")).toBe(true);
        expect(modal.hidden).toBe(true);
    });
    it("refreshes when the modal is absent and closing without it is safe",async()=>{
        h.elements.delete("dashboard-modal");
        let dash=await loadDashboard();
        await expect(dash.openDashboard()).resolves.toBeUndefined();
        expect(h.getPerformanceStats).toHaveBeenCalledWith(null,null);
        expect(()=>dash.closeDashboard()).not.toThrow();
    });
});
describe("dashboard rendering",()=>{
    it("shows only session counters and a session-only label in a private session",async()=>{
        let dash=await loadDashboard();
        h.effectivePersistence.mockReturnValue("zdr");
        names={add:"Addition",frac:"Fractions",geo:"Geometry"};
        h.getPerformanceStats.mockResolvedValue([stat("geo",1,10)]);
        h.getWeakTopics.mockResolvedValue([]);
        dash.recordSessionAttempt("add",true);
        dash.recordSessionAttempt("add",false);
        dash.recordSessionAttempt("frac",false);
        await dash.refreshDashboard();
        let summary=h.elements.get("dashboard-summary") as HTMLElement;
        let weak=h.elements.get("dashboard-weak") as HTMLElement;
        let table=h.elements.get("dashboard-table") as HTMLElement;
        expect(Array.from(summary.children).map(el=>el.textContent)).toEqual(["Answered: 3","Accuracy: 33%","Topics practiced: 2","Session only"]);
        expect(weak.textContent).toBe("No weak topics yet.");
        let rows=Array.from(table.children);
        expect(rows.length).toBe(2);
        expect(rowTexts(rows[0])).toEqual(["Fractions","Attempts: 1","Accuracy: 0%"]);
        expect(rowTexts(rows[1])).toEqual(["Addition","Attempts: 2","Accuracy: 50%"]);
        expect(table.textContent).not.toContain("Geometry");
        expect(h.getPerformanceStats).toHaveBeenCalledWith(null,null);
    });
    it("aggregates stored rows by topic, sorts weakest first and lists weak topic names",async()=>{
        let dash=await loadDashboard();
        names={add:"Addition",frac:"Fractions"};
        h.getPerformanceStats.mockResolvedValue([
            stat("add",0.5,4),
            stat("zero",0.9,0),
            stat("frac",0.25,4),
            stat("add",1,2)
        ]);
        h.getWeakTopics.mockResolvedValue([
            {topic_id:"frac",accuracy:0.25,attempts:4},
            {topic_id:"add",accuracy:0.7,attempts:6}
        ]);
        await dash.refreshDashboard();
        let summary=h.elements.get("dashboard-summary") as HTMLElement;
        let weak=h.elements.get("dashboard-weak") as HTMLElement;
        let table=h.elements.get("dashboard-table") as HTMLElement;
        expect(Array.from(summary.children).map(el=>el.textContent)).toEqual(["Answered: 10","Accuracy: 50%","Topics practiced: 2"]);
        expect(weak.textContent).toBe("Weak topics: Fractions, Addition");
        let rows=Array.from(table.children);
        expect(rows.length).toBe(2);
        expect(rowTexts(rows[0])).toEqual(["Fractions","Attempts: 4","Accuracy: 25%"]);
        expect(rowTexts(rows[1])).toEqual(["Addition","Attempts: 6","Accuracy: 67%"]);
        expect(summary.textContent).not.toContain("Session only");
    });
    it("renders an empty state when nothing is recorded",async()=>{
        let dash=await loadDashboard();
        await dash.refreshDashboard();
        let summary=h.elements.get("dashboard-summary") as HTMLElement;
        let weak=h.elements.get("dashboard-weak") as HTMLElement;
        let table=h.elements.get("dashboard-table") as HTMLElement;
        expect(Array.from(summary.children).map(el=>el.textContent)).toEqual(["Answered: 0","Accuracy: 0%","Topics practiced: 0"]);
        expect(weak.textContent).toBe("No weak topics yet.");
        expect(table.textContent).toBe("No practice recorded yet.");
        expect(table.querySelector(".empty-state")).not.toBeNull();
        expect(table.querySelectorAll(".dashboard-row").length).toBe(0);
    });
    it("writes topic names as text rather than markup",async()=>{
        let dash=await loadDashboard();
        let unsafe="<img src=x onerror=alert(1)>";
        h.topicName.mockImplementation(()=>unsafe);
        h.getPerformanceStats.mockResolvedValue([stat("weird",0.5,2)]);
        h.getWeakTopics.mockResolvedValue([{topic_id:"weird2",accuracy:0.5,attempts:2}]);
        await dash.refreshDashboard();
        let weak=h.elements.get("dashboard-weak") as HTMLElement;
        let table=h.elements.get("dashboard-table") as HTMLElement;
        expect(table.querySelector("img")).toBeNull();
        expect(table.textContent).toContain(unsafe);
        expect(weak.querySelector("img")).toBeNull();
        expect(weak.textContent).toContain(unsafe);
    });
    it("skips rendering when the dashboard body is absent",async()=>{
        h.elements.delete("dashboard-summary");
        h.elements.delete("dashboard-weak");
        h.elements.delete("dashboard-table");
        let dash=await loadDashboard();
        h.getPerformanceStats.mockResolvedValue([stat("add",0.5,2)]);
        h.getWeakTopics.mockResolvedValue([{topic_id:"add",accuracy:0.5,attempts:2}]);
        await expect(dash.refreshDashboard()).resolves.toBeUndefined();
    });
});
describe("dashboard errors",()=>{
    it("warns and shows an error message when a backend call rejects",async()=>{
        let dash=await loadDashboard();
        let failure=new Error("stats unavailable");
        h.getPerformanceStats.mockRejectedValue(failure);
        let warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
        let summary=h.elements.get("dashboard-summary") as HTMLElement;
        let weak=h.elements.get("dashboard-weak") as HTMLElement;
        let table=h.elements.get("dashboard-table") as HTMLElement;
        summary.appendChild(document.createElement("span"));
        weak.appendChild(document.createElement("span"));
        table.appendChild(document.createElement("span"));
        await expect(dash.refreshDashboard()).resolves.toBeUndefined();
        expect(warn).toHaveBeenCalledWith("Failed to refresh dashboard:",failure);
        expect(summary.textContent).toBe("Could not load progress data.");
        expect(summary.querySelector(".dashboard-error")).not.toBeNull();
        expect(weak.children.length).toBe(0);
        expect(table.children.length).toBe(0);
    });
    it("warns when the weak topics call rejects",async()=>{
        let dash=await loadDashboard();
        let failure=new Error("weak topics unavailable");
        h.getPerformanceStats.mockResolvedValue([stat("add",0.5,2)]);
        h.getWeakTopics.mockRejectedValue(failure);
        let warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
        await expect(dash.refreshDashboard()).resolves.toBeUndefined();
        expect(warn).toHaveBeenCalledWith("Failed to refresh dashboard:",failure);
        let summary=h.elements.get("dashboard-summary") as HTMLElement;
        expect(summary.textContent).toBe("Could not load progress data.");
    });
    it("handles a rejected read when the dashboard body is absent",async()=>{
        h.elements.delete("dashboard-summary");
        h.elements.delete("dashboard-weak");
        h.elements.delete("dashboard-table");
        let dash=await loadDashboard();
        h.getPerformanceStats.mockRejectedValue(new Error("offline"));
        let warn=vi.spyOn(console,"warn").mockImplementation(()=>{});
        await expect(dash.refreshDashboard()).resolves.toBeUndefined();
        expect(warn).toHaveBeenCalled();
    });
});

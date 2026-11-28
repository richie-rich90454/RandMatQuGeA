/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
vi.mock("../../main/Topics.js",()=>({
    selectTopic:vi.fn(),
    topicName:vi.fn((id:string)=>id==="algebra"?"Algebra":id)
}));
vi.mock("../../main/Generation.js",()=>({
    generateQuestion:vi.fn(()=>Promise.resolve())
}));
vi.mock("../../main/Settings.js",()=>({
    settings:{showWeakTopicsPopup:true},
    effectivePersistence:()=>"desktop"
}));
vi.mock("../../main/Ui.js",()=>({showNotification:vi.fn()}));
import{checkAndShowWeakTopicsPopup}from"../../main/WeakTopics";
import{selectTopic}from"../../main/Topics";
import{generateQuestion}from"../../main/Generation";
import{settings}from"../../main/Settings";
import{showNotification}from"../../main/Ui";
import{appState}from"../../main/core/StateStore";
import{invoke}from"@tauri-apps/api/core";
interface Parts{
    modal:HTMLElement;
    list:HTMLElement;
    dismiss?:HTMLButtonElement;
    practiceAll?:HTMLButtonElement;
    close?:HTMLButtonElement;
}
function mount(parts:{list?:boolean;dismiss?:boolean;practiceAll?:boolean;close?:boolean}={}):Parts{
    let modal=document.createElement("div");
    modal.id="weak-topics-modal";
    let list=document.createElement("div");
    list.id="weak-topics-list";
    document.body.appendChild(modal);
    if(parts.list!==false) document.body.appendChild(list);
    let extra:Parts={modal,list};
    if(parts.dismiss){
        extra.dismiss=document.createElement("button");
        extra.dismiss.id="weak-topics-dismiss";
        document.body.appendChild(extra.dismiss);
    }
    if(parts.practiceAll){
        extra.practiceAll=document.createElement("button");
        extra.practiceAll.id="weak-topics-practice-all";
        document.body.appendChild(extra.practiceAll);
    }
    if(parts.close){
        extra.close=document.createElement("button");
        extra.close.id="weak-topics-close";
        document.body.appendChild(extra.close);
    }
    return extra;
}
function cleanup(parts:Parts):void{
    parts.modal.remove();
    parts.list.remove();
    parts.dismiss?.remove();
    parts.practiceAll?.remove();
    parts.close?.remove();
}
beforeEach(()=>{
    vi.mocked(invoke).mockReset();
    vi.mocked(selectTopic).mockReset();
    vi.mocked(generateQuestion).mockReset();
    vi.mocked(generateQuestion).mockResolvedValue(undefined);
    vi.mocked(showNotification).mockReset();
    settings.showWeakTopicsPopup=true;
    appState.weakTopicQueue=[];
    (globalThis as any).__TAURI_INTERNALS__={};
});
afterEach(()=>{
    document.body.innerHTML="";
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});
describe("when the popup is not shown",()=>{
    it("does nothing when the learner switched the popup off",async()=>{
        settings.showWeakTopicsPopup=false;
        let parts=mount();
        await checkAndShowWeakTopicsPopup();
        expect(invoke).not.toHaveBeenCalled();
        expect(parts.modal.classList.contains("show")).toBe(false);
        cleanup(parts);
    });
    it("does nothing when the list is absent",async()=>{
        vi.mocked(invoke).mockResolvedValue([{topic_id:"algebra",accuracy:0.5,attempts:5}]);
        let parts=mount({list:false});
        await checkAndShowWeakTopicsPopup();
        expect(parts.modal.classList.contains("show")).toBe(false);
        cleanup(parts);
    });
    it("does nothing when the modal is absent",async()=>{
        vi.mocked(invoke).mockResolvedValue([{topic_id:"algebra",accuracy:0.5,attempts:5}]);
        let list=document.createElement("div");
        list.id="weak-topics-list";
        document.body.appendChild(list);
        await checkAndShowWeakTopicsPopup();
        expect(list.children).toHaveLength(0);
        list.remove();
    });
});
describe("practice controls",()=>{
    it("ignores a click that is not on a practice button",async()=>{
        vi.mocked(invoke).mockResolvedValue([{topic_id:"algebra",accuracy:0.5,attempts:5}]);
        let parts=mount();
        await checkAndShowWeakTopicsPopup();
        parts.list.click();
        expect(selectTopic).not.toHaveBeenCalled();
        expect(generateQuestion).not.toHaveBeenCalled();
        cleanup(parts);
    });
    it("starts the topic the learner picked",async()=>{
        vi.mocked(invoke).mockResolvedValue([{topic_id:"algebra",accuracy:0.5,attempts:5}]);
        let parts=mount();
        await checkAndShowWeakTopicsPopup();
        (parts.list.querySelector(".practice-topic-btn") as HTMLElement).click();
        expect(selectTopic).toHaveBeenCalledWith("algebra");
        expect(generateQuestion).toHaveBeenCalledWith("algebra");
        expect(parts.modal.classList.contains("show")).toBe(false);
        cleanup(parts);
    });
    it("reports a failed practice start with an Error message",async()=>{
        vi.mocked(invoke).mockResolvedValue([{topic_id:"algebra",accuracy:0.5,attempts:5}]);
        vi.mocked(generateQuestion).mockRejectedValue(new Error("bad topic"));
        let parts=mount();
        await checkAndShowWeakTopicsPopup();
        (parts.list.querySelector(".practice-topic-btn") as HTMLElement).click();
        await vi.waitFor(()=>expect(showNotification).toHaveBeenCalledWith("Failed to generate question: bad topic","warning"));
        cleanup(parts);
    });
    it("reports a failed practice start that carries no message",async()=>{
        vi.mocked(invoke).mockResolvedValue([{topic_id:"algebra",accuracy:0.5,attempts:5}]);
        vi.mocked(generateQuestion).mockRejectedValue("boom");
        let parts=mount();
        await checkAndShowWeakTopicsPopup();
        (parts.list.querySelector(".practice-topic-btn") as HTMLElement).click();
        await vi.waitFor(()=>expect(showNotification).toHaveBeenCalledWith("Failed to generate question: boom","warning"));
        cleanup(parts);
    });
    it("dismisses the popup from its dismiss and close controls",async()=>{
        vi.mocked(invoke).mockResolvedValue([{topic_id:"algebra",accuracy:0.5,attempts:5}]);
        let parts=mount({dismiss:true,close:true});
        await checkAndShowWeakTopicsPopup();
        parts.dismiss!.click();
        expect(parts.modal.classList.contains("show")).toBe(false);
        await checkAndShowWeakTopicsPopup();
        parts.close!.click();
        expect(parts.modal.classList.contains("show")).toBe(false);
        cleanup(parts);
    });
    it("queues every weak topic and starts the first one",async()=>{
        vi.mocked(invoke).mockResolvedValue([
            {topic_id:"algebra",accuracy:0.5,attempts:5},
            {topic_id:"calculus",accuracy:0.4,attempts:6}
        ]);
        let parts=mount({practiceAll:true});
        await checkAndShowWeakTopicsPopup();
        parts.practiceAll!.click();
        expect(selectTopic).toHaveBeenCalledWith("algebra");
        expect(generateQuestion).toHaveBeenCalledWith("algebra");
        expect(appState.weakTopicQueue).toEqual(["calculus"]);
        expect(showNotification).toHaveBeenCalledWith("Practicing all weak topics — click Generate to continue through the queue.","info");
        expect(parts.modal.classList.contains("show")).toBe(false);
        cleanup(parts);
    });
    it("reports a failed start of the queued practice",async()=>{
        vi.mocked(invoke).mockResolvedValue([{topic_id:"algebra",accuracy:0.5,attempts:5}]);
        vi.mocked(generateQuestion).mockRejectedValue(new Error("bad topic"));
        let parts=mount({practiceAll:true});
        await checkAndShowWeakTopicsPopup();
        parts.practiceAll!.click();
        await vi.waitFor(()=>expect(showNotification).toHaveBeenCalledWith("Failed to generate question: bad topic","warning"));
        expect(parts.modal.classList.contains("show")).toBe(false);
        cleanup(parts);
    });
    it("ignores a practice button that names no topic",async()=>{
        vi.mocked(invoke).mockResolvedValue([{topic_id:"",accuracy:0.5,attempts:5}]);
        let parts=mount();
        await checkAndShowWeakTopicsPopup();
        (parts.list.querySelector(".practice-topic-btn") as HTMLElement).click();
        expect(selectTopic).not.toHaveBeenCalled();
        expect(generateQuestion).not.toHaveBeenCalled();
        cleanup(parts);
    });
    it("reports a failed start of the queued practice without a message",async()=>{
        vi.mocked(invoke).mockResolvedValue([{topic_id:"algebra",accuracy:0.5,attempts:5}]);
        vi.mocked(generateQuestion).mockRejectedValue("boom");
        let parts=mount({practiceAll:true});
        await checkAndShowWeakTopicsPopup();
        parts.practiceAll!.click();
        await vi.waitFor(()=>expect(showNotification).toHaveBeenCalledWith("Failed to generate question: boom","warning"));
        expect(parts.modal.classList.contains("show")).toBe(false);
        cleanup(parts);
    });
    it("queues an empty topic id but starts nothing",async()=>{
        vi.mocked(invoke).mockResolvedValue([{topic_id:"",accuracy:0.5,attempts:5}]);
        let parts=mount({practiceAll:true});
        await checkAndShowWeakTopicsPopup();
        parts.practiceAll!.click();
        expect(selectTopic).not.toHaveBeenCalled();
        expect(generateQuestion).not.toHaveBeenCalled();
        expect(parts.modal.classList.contains("show")).toBe(false);
        cleanup(parts);
    });
});

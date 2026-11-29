/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const gridHost=vi.hoisted(()=>document.createElement("div"));
const chipHost=vi.hoisted(()=>document.createElement("div"));
const domState=vi.hoisted(()=>({
    displays:{
        topicGrid:null as HTMLElement|null,
        topicCategoryFilter:null as HTMLElement|null,
        topicCount:null as {textContent:string}|null,
        currentTopicDisplay:null as {textContent:string}|null
    },
    inputs:{
        topicSearch:null as {value:string,disabled:boolean,focus:unknown}|null,
        scopeSelect:null as {value:string,disabled:boolean}|null,
        mentalScopeSelect:null as {value:string,disabled:boolean}|null
    },
    buttons:{
        generateQuestionButton:null as {disabled:boolean,setAttribute:unknown}|null
    }
}));
const stateVars=vi.hoisted(()=>({
    selectedTopic:null as string|null,
    currentMode:"single" as "single"|"mental",
    scope:"base",
    mentalScope:"base",
    topicCategory:"all",
    sessionActive:false
}));
vi.mock("../../main/core/DomRegistry",()=>({dom:domState}));
vi.mock("../../main/core/StateStore",()=>({
    appState:{
        get selectedTopic(){return stateVars.selectedTopic;},
        set selectedTopic(v:string|null){stateVars.selectedTopic=v;},
        get currentMode(){return stateVars.currentMode;},
        get scope(){return stateVars.scope;},
        set scope(v:string){stateVars.scope=v;},
        get mentalScope(){return stateVars.mentalScope;},
        set mentalScope(v:string){stateVars.mentalScope=v;},
        get topicCategory(){return stateVars.topicCategory;},
        set topicCategory(v:string){stateVars.topicCategory=v;},
        get sessionActive(){return stateVars.sessionActive;},
        set sessionActive(v:boolean){stateVars.sessionActive=v;}
    }
}));
const updateUIState=vi.hoisted(()=>vi.fn());
vi.mock("../../main/Ui.js",()=>({updateUIState}));
vi.mock("../../main/Constants.js",()=>({
    // "ghost" names a scope the tables do not define, which is the state an
    // older release can leave behind.
    scopeLadder:["ghost","base","algebra","all"]
}));
vi.mock("../../main/TopicData.js",()=>({
    topics:[
        {id:"add",name:"Addition",icon:"+",category:"Arithmetic"},
        {id:"subtrt",name:"Subtraction",icon:"-",category:"Arithmetic"},
        {id:"mult",name:"Multiplication",icon:"×",category:"Arithmetic"},
        {id:"linEq",name:"Linear Equations",icon:"=",category:"Algebra"},
        {id:"orphan",name:"Orphan Topic",icon:"?",category:"Orphan"}
    ],
    scopeTopics:{
        base:["add","subtrt","mult"],
        algebra:["add","subtrt","mult","linEq"],
        all:["add","subtrt","mult","linEq"],
        empty:[],
        withGhost:["add","ghostTopic"]
    }
}));
import*as topics from"../../main/Topics.js";
beforeEach(async()=>{
    await topics.ensureTopicData();
    vi.clearAllMocks();
    gridHost.innerHTML="";
    chipHost.innerHTML="";
    domState.displays.topicGrid=gridHost;
    domState.displays.topicCategoryFilter=chipHost;
    domState.displays.topicCount={textContent:""};
    domState.displays.currentTopicDisplay={textContent:""};
    domState.inputs.topicSearch={value:"",disabled:false,focus:vi.fn()};
    domState.inputs.scopeSelect={value:"base",disabled:false};
    domState.inputs.mentalScopeSelect={value:"base",disabled:false};
    domState.buttons.generateQuestionButton={disabled:false,setAttribute:vi.fn()};
    stateVars.selectedTopic=null;
    stateVars.currentMode="single";
    stateVars.scope="base";
    stateVars.mentalScope="base";
    stateVars.topicCategory="all";
    stateVars.sessionActive=false;
    topics.setTopicFiltersDisabled(false);
    topics.resetTopicGrid();
});
afterEach(()=>{
    stateVars.sessionActive=false;
    topics.setTopicFiltersDisabled(false);
    topics.resetTopicGrid();
});
/**
 * Finds a pill the grid built for a topic.
 *
 * @param id - The topic id.
 * @returns The pill element.
 */
function pill(id: string): HTMLElement{
    return gridHost.querySelector(`[data-topic-id="${id}"]`) as HTMLElement;
}
/**
 * Finds a category chip.
 *
 * @param category - The chip's data-category value.
 * @returns The chip element.
 */
function chip(category: string): HTMLElement{
    return chipHost.querySelector(`[data-category="${category}"]`) as HTMLElement;
}
function click(element: HTMLElement): void{
    element.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true}));
}
describe("topic lookups",()=>{
    it("lists every topic in curriculum order",()=>{
        expect(topics.allTopics().map(topic=>topic.id)).toEqual(["add","subtrt","mult","linEq","orphan"]);
    });
    it("names a known topic and falls back to the id",()=>{
        expect(topics.topicName("add")).toBe("Addition");
        expect(topics.topicName("gone")).toBe("gone");
    });
    it("copies a scope list, falls back, then answers empty",()=>{
        expect(topics.scopeIds("base")).toEqual(["add","subtrt","mult"]);
        expect(topics.scopeIds("gone","base")).toEqual(["add","subtrt","mult"]);
        expect(topics.scopeIds("gone")).toEqual([]);
        expect(topics.scopeTopicIds("base")).toEqual(["add","subtrt","mult"]);
        expect(topics.scopeTopicIds("gone")).toEqual([]);
    });
    it("reports scope membership and falls back on an unknown scope",()=>{
        expect(topics.isTopicInScope("add")).toBe(true);
        expect(topics.isTopicInScope("linEq")).toBe(false);
        stateVars.scope="gone";
        expect(topics.isTopicInScope("add")).toBe(false);
    });
});
describe("grid interaction",()=>{
    it("selects a topic from its pill",()=>{
        topics.renderTopicGrid();
        click(pill("subtrt"));
        expect(stateVars.selectedTopic).toBe("subtrt");
        expect(updateUIState).toHaveBeenCalled();
    });
    it("ignores a click on the chip row itself",()=>{
        topics.renderTopicGrid();
        expect(()=>click(chipHost)).not.toThrow();
        expect(stateVars.topicCategory).toBe("all");
    });
    it("ignores a fabricated category that has no topics at all",()=>{
        topics.renderTopicGrid();
        let fake=document.createElement("button");
        fake.dataset.category="Missing";
        chipHost.appendChild(fake);
        click(fake);
        expect(stateVars.scope).toBe("base");
    });
    it("does nothing on a chip while the filters are locked",()=>{
        topics.renderTopicGrid();
        topics.setTopicFiltersDisabled(true);
        click(chip("Algebra"));
        expect(stateVars.topicCategory).toBe("Algebra");
        expect(stateVars.scope).toBe("base");
    });
    it("clears the search even when the search box is gone",()=>{
        domState.inputs.topicSearch!.value="zzz";
        topics.renderTopicGrid();
        domState.inputs.topicSearch=null;
        let clear=gridHost.querySelector(".topic-empty-state button") as HTMLElement;
        expect(()=>click(clear)).not.toThrow();
        expect(gridHost.querySelector(".topic-empty-state")!.classList.contains("hidden")).toBe(true);
    });
});
describe("scope widening",()=>{
    it("widens the scope for a search the current scope does not answer",()=>{
        domState.inputs.topicSearch!.value="linear";
        topics.renderTopicGrid();
        expect(stateVars.scope).toBe("algebra");
        expect(pill("linEq").classList.contains("hidden")).toBe(false);
    });
    it("widens an unknown scope to whatever answers the search",()=>{
        stateVars.scope="noscope";
        domState.inputs.topicSearch!.value="add";
        topics.renderTopicGrid();
        expect(stateVars.scope).toBe("base");
        expect(pill("add").classList.contains("hidden")).toBe(false);
    });
    it("renders and counts an unknown scope with no topics at all",()=>{
        stateVars.scope="noscope";
        topics.renderTopicGrid();
        expect(domState.displays.topicCount!.textContent).toBe("0 of 0 topics");
        expect(stateVars.selectedTopic).toBeNull();
        expect(pill("add").classList.contains("hidden")).toBe(true);
    });
    it("moves the mental scope and its control when a chip needs a wider one",()=>{
        stateVars.currentMode="mental";
        topics.renderTopicGrid();
        click(chip("Algebra"));
        expect(stateVars.mentalScope).toBe("algebra");
        expect(domState.inputs.mentalScopeSelect!.value).toBe("algebra");
    });
    it("moves the mental scope without a control to show it",()=>{
        stateVars.currentMode="mental";
        domState.inputs.mentalScopeSelect=null;
        topics.renderTopicGrid();
        click(chip("Algebra"));
        expect(stateVars.mentalScope).toBe("algebra");
    });
    it("leaves the scope alone when no scope can reach the category",()=>{
        topics.renderTopicGrid();
        click(chip("Orphan"));
        expect(stateVars.scope).toBe("base");
        expect(pill("orphan").classList.contains("hidden")).toBe(true);
    });
    it("widens a scope the tables do not define when a chip needs one",()=>{
        stateVars.scope="noscope";
        topics.renderTopicGrid();
        click(chip("Arithmetic"));
        expect(stateVars.scope).toBe("base");
    });
});
describe("rendering without surfaces",()=>{
    it("returns when there is no grid",()=>{
        domState.displays.topicGrid=null;
        expect(()=>topics.renderTopicGrid()).not.toThrow();
    });
    it("renders without a topic count",()=>{
        domState.displays.topicCount=null;
        expect(()=>topics.renderTopicGrid()).not.toThrow();
        expect(pill("add").classList.contains("hidden")).toBe(false);
    });
    it("resets without a grid or a chip row",()=>{
        domState.displays.topicGrid=null;
        domState.displays.topicCategoryFilter=null;
        expect(()=>topics.resetTopicGrid()).not.toThrow();
    });
    it("selects without a generate button",()=>{
        domState.buttons.generateQuestionButton=null;
        topics.selectTopic("add");
        expect(stateVars.selectedTopic).toBe("add");
    });
    it("keeps a session's selection when its own pill is reselected",()=>{
        topics.renderTopicGrid();
        expect(stateVars.selectedTopic).toBe("add");
        stateVars.sessionActive=true;
        topics.selectTopic("add");
        expect(stateVars.selectedTopic).toBe("add");
    });
    it("clears a selection without a topic display or a generate button",()=>{
        stateVars.selectedTopic="add";
        domState.displays.currentTopicDisplay=null;
        domState.buttons.generateQuestionButton=null;
        topics.selectTopic("add");
        expect(stateVars.selectedTopic).toBeNull();
    });
});
describe("selection through unknown topics",()=>{
    it("keeps a session alive when the selected topic has no pill",()=>{
        stateVars.scope="withGhost";
        stateVars.selectedTopic="ghostTopic";
        stateVars.sessionActive=true;
        expect(()=>topics.renderTopicGrid()).not.toThrow();
        expect(stateVars.selectedTopic).toBe("ghostTopic");
    });
    it("drops an unknown topic that is in the scope but not in the curriculum",()=>{
        stateVars.scope="withGhost";
        stateVars.topicCategory="Arithmetic";
        stateVars.selectedTopic="ghostTopic";
        topics.renderTopicGrid();
        expect(stateVars.selectedTopic).toBeNull();
    });
    it("keeps an unknown topic selected when every category is shown",()=>{
        stateVars.scope="withGhost";
        stateVars.selectedTopic="ghostTopic";
        stateVars.topicCategory="all";
        expect(()=>topics.renderTopicGrid()).not.toThrow();
        expect(stateVars.selectedTopic).toBe("ghostTopic");
    });
    it("counts a search against a scope entry that has no topic",()=>{
        stateVars.scope="withGhost";
        domState.inputs.topicSearch!.value="add";
        expect(()=>topics.renderTopicGrid()).not.toThrow();
        expect(chip("all").textContent).toBe("All 1");
    });
});
describe("automatic selection",()=>{
    it("selects nothing when the scope is empty",()=>{
        stateVars.scope="empty";
        topics.renderTopicGrid();
        expect(stateVars.selectedTopic).toBeNull();
        expect(domState.displays.topicCount!.textContent).toBe("0 of 0 topics");
    });
    it("picks a random topic only from a scope that has one",()=>{
        expect(["add","subtrt","mult"]).toContain(topics.pickRandomTopic());
        stateVars.scope="empty";
        expect(topics.pickRandomTopic()).toBeNull();
        stateVars.scope="gone";
        expect(topics.pickRandomTopic()).toBeNull();
    });
});

import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const plugins=vi.hoisted(()=>({
    open:vi.fn(),
    save:vi.fn(),
    check:vi.fn(),
    relaunch:vi.fn(),
    getCurrentWindow:vi.fn()
}));
vi.mock("@tauri-apps/api/core",()=>({invoke:vi.fn()}));
vi.mock("@tauri-apps/plugin-dialog",()=>({open:plugins.open,save:plugins.save}));
vi.mock("@tauri-apps/plugin-updater",()=>({check:plugins.check}));
vi.mock("@tauri-apps/plugin-process",()=>({relaunch:plugins.relaunch}));
vi.mock("@tauri-apps/api/window",()=>({getCurrentWindow:plugins.getCurrentWindow}));
const reviewMock=vi.hoisted(()=>({allStates:vi.fn<()=>Array<{key: string, state: {stability: number, difficulty: number, reviews: number, correctReviews: number, aoa: number}}>>(()=>[])})); 
vi.mock("../../../main/services/ReviewStore",()=>({allStates:reviewMock.allStates}));
import{invoke}from"@tauri-apps/api/core";
import*as backend from"../../../main/services/Backend.js";
let savedTauri:unknown;
function setTauri():void{
    Object.defineProperty(window,"__TAURI_INTERNALS__",{configurable:true,writable:true,value:{}});
}
function clearTauri():void{
    delete (window as unknown as Record<string,unknown>).__TAURI_INTERNALS__;
}
beforeEach(()=>{
    savedTauri=(globalThis as Record<string,unknown>).__TAURI_INTERNALS__;
    setTauri();
    vi.mocked(invoke).mockReset();
    vi.mocked(invoke).mockResolvedValue(undefined);
    reviewMock.allStates.mockReset();
    reviewMock.allStates.mockReturnValue([]);
    plugins.open.mockReset();
    plugins.save.mockReset();
    plugins.check.mockReset();
    plugins.relaunch.mockReset();
    plugins.getCurrentWindow.mockReset();
    vi.spyOn(console,"warn").mockImplementation(()=>{});
});
afterEach(()=>{
    (globalThis as Record<string,unknown>).__TAURI_INTERNALS__=savedTauri;
    vi.restoreAllMocks();
});
describe("outside the desktop runtime",()=>{
    beforeEach(()=>{
        clearTauri();
    });
    it("resolves the write commands without invoking anything",async()=>{
        await backend.savePerformance("t","easy",true,1000,null);
        await backend.deletePerformanceRecord("t","easy");
        await backend.clearPerformance();
        await backend.resetAllData();
        await backend.saveSkillSchedule([]);
        await backend.relaunchApp();
        await backend.deleteScore(1);
        expect(invoke).not.toHaveBeenCalled();
    });
    it("returns empty lists, null dialogs and no update",async()=>{
        expect(await backend.getWeakTopics(5)).toEqual([]);
        expect(await backend.getPerformanceStats(null,null)).toEqual([]);
        expect(await backend.loadScores()).toEqual([]);
        expect(await backend.loadSkillSchedule()).toEqual([]);
        expect(await backend.openFileDialog({multiple:false})).toBeNull();
        expect(await backend.saveFileDialog({defaultPath:"x"})).toBeNull();
        expect(await backend.checkForUpdate()).toBeNull();
        expect(backend.getAppWindow()).toBeNull();
        expect(invoke).not.toHaveBeenCalled();
    });
    it("derives the recommendation from the browser record",async()=>{
        await expect(backend.getNextQuestionRecommendation(null,"medium")).resolves.toEqual({difficulty:"medium",weak_topic:null});
        expect(invoke).not.toHaveBeenCalled();
    });
    it("lists browser performance rows and weak topics from the review record",async()=>{
        reviewMock.allStates.mockReturnValue([
            {key:"add",state:{stability:1,difficulty:5,reviews:4,correctReviews:3,aoa:0}},
            {key:"mult",state:{stability:1,difficulty:5,reviews:2,correctReviews:0,aoa:0}}
        ]);
        await expect(backend.getPerformanceStats(null,null)).resolves.toEqual([
            {topic_id:"add",difficulty:"all",accuracy:0.75,attempts:4},
            {topic_id:"mult",difficulty:"all",accuracy:0,attempts:2}
        ]);
        await expect(backend.getWeakTopics(3)).resolves.toEqual([
            {topic_id:"mult",accuracy:0,attempts:2},
            {topic_id:"add",accuracy:0.75,attempts:4}
        ]);
        await expect(backend.getNextQuestionRecommendation("add","medium")).resolves.toEqual({difficulty:"medium",weak_topic:"mult"});
        expect(invoke).not.toHaveBeenCalled();
    });
    it("rejects the commands that have no browser equivalent",async()=>{
        await expect(backend.saveScore({topic:"t",score:1,total:1,difficulty:"easy",date:"2026-11-28"})).rejects.toThrow("only available in the desktop app");
        await expect(backend.exportLearningRecord(null)).rejects.toThrow("Not running in Tauri environment");
        await expect(backend.importLearningRecord("path","merge")).rejects.toThrow("Not running in Tauri environment");
        await expect(backend.saveAttempt("t","", "easy",true,1,null,null,0)).rejects.toThrow("Not running in Tauri environment");
        await expect(backend.generateWorksheetSeed()).rejects.toThrow("Not running in Tauri environment");
        await expect(backend.exportWorksheetPdf([],{},"out.pdf")).rejects.toThrow("Not running in Tauri environment");
    });
});
describe("inside the desktop runtime",()=>{
    it("records an answer in the aggregate",async()=>{
        await backend.savePerformance("t","hard",false,4200,"sign");
        expect(invoke).toHaveBeenCalledWith("save_performance",{
            topicId:"t",difficulty:"hard",correct:false,responseTimeMs:4200,errorType:"sign"
        });
    });
    it("asks for a recommendation and the weak topics",async()=>{
        vi.mocked(invoke).mockResolvedValueOnce({difficulty:"hard",weak_topic:"t"});
        await expect(backend.getNextQuestionRecommendation("t","easy")).resolves.toEqual({difficulty:"hard",weak_topic:"t"});
        vi.mocked(invoke).mockResolvedValueOnce([{topic_id:"t",accuracy:0.5,attempts:2}]);
        await expect(backend.getWeakTopics(3)).resolves.toHaveLength(1);
        expect(invoke).toHaveBeenCalledWith("get_next_question_recommendation",{currentTopic:"t",currentDifficulty:"easy"});
        expect(invoke).toHaveBeenCalledWith("get_weak_topics",{limit:3});
    });
    it("lists the aggregate with its filters",async()=>{
        vi.mocked(invoke).mockResolvedValueOnce([]);
        await backend.getPerformanceStats("hard",30);
        expect(invoke).toHaveBeenCalledWith("get_performance_stats",{difficulty:"hard",days:30});
    });
    it("deletes one record, clears everything and resets all data",async()=>{
        await backend.deletePerformanceRecord("t","easy");
        await backend.clearPerformance();
        await backend.resetAllData();
        expect(invoke).toHaveBeenNthCalledWith(1,"delete_performance_record",{topicId:"t",difficulty:"easy"});
        expect(invoke).toHaveBeenNthCalledWith(2,"clear_performance");
        expect(invoke).toHaveBeenNthCalledWith(3,"reset_all_data");
    });
    it("saves and loads scores and deletes one",async()=>{
        await backend.saveScore({topic:"t",score:1,total:2,difficulty:"easy",date:"2026-11-28"});
        expect(invoke).toHaveBeenCalledWith("save_score",{entry:{topic:"t",score:1,total:2,difficulty:"easy",date:"2026-11-28"}});
        vi.mocked(invoke).mockResolvedValueOnce([{id:1,topic:"t",score:1,total:2,difficulty:"easy",date:"d"}]);
        await expect(backend.loadScores()).resolves.toHaveLength(1);
        await backend.deleteScore(7);
        expect(invoke).toHaveBeenCalledWith("delete_score",{id:7});
    });
    it("exports and imports the learning record",async()=>{
        vi.mocked(invoke).mockResolvedValueOnce({version:2,records:{}});
        await expect(backend.exportLearningRecord("out.json")).resolves.toEqual({version:2,records:{}});
        expect(invoke).toHaveBeenCalledWith("export_learning_record",{path:"out.json"});
        vi.mocked(invoke).mockResolvedValueOnce({mode:"merge",attempts:1,skills:1,stats:1,records:0});
        await expect(backend.importLearningRecord("in.json","merge")).resolves.toEqual({mode:"merge",attempts:1,skills:1,stats:1,records:0});
        expect(invoke).toHaveBeenCalledWith("import_learning_record",{path:"in.json",mode:"merge"});
    });
    it("loads the skill schedule and writes one back",async()=>{
        vi.mocked(invoke).mockResolvedValueOnce([{topic_id:"t",stability:2}]);
        await expect(backend.loadSkillSchedule()).resolves.toHaveLength(1);
        await backend.saveSkillSchedule([{
            topicId:"t",subSkill:"s",stability:2,difficulty:5,lastReview:null,due:null,reviews:1,correctReviews:1,aoa:0
        }]);
        expect(invoke).toHaveBeenCalledWith("save_skill_schedule",{skills:[expect.objectContaining({topicId:"t"})]});
    });
    it("records the full attempt",async()=>{
        vi.mocked(invoke).mockResolvedValueOnce(9);
        await expect(backend.saveAttempt("t","s","hard",true,42,"low",null,1000)).resolves.toBe(9);
        expect(invoke).toHaveBeenCalledWith("save_attempt",{
            topicId:"t",subSkill:"s",difficulty:"hard",correct:true,responseMs:42,confidence:"low",errorType:null,answeredAt:1000
        });
    });
    it("draws a worksheet seed and exports a worksheet",async()=>{
        vi.mocked(invoke).mockResolvedValueOnce(123);
        await expect(backend.generateWorksheetSeed()).resolves.toBe(123);
        await backend.exportWorksheetPdf([{latex:"x"}],{title:"sheet"},"out.pdf");
        expect(invoke).toHaveBeenCalledWith("generate_worksheet_seed");
        expect(invoke).toHaveBeenCalledWith("export_worksheet_pdf",{questions:[{latex:"x"}],opts:{title:"sheet"},filepath:"out.pdf"});
    });
    it("opens the file and save dialogs",async()=>{
        plugins.open.mockResolvedValue("chosen.json");
        plugins.save.mockResolvedValue("saved.pdf");
        await expect(backend.openFileDialog({multiple:false})).resolves.toBe("chosen.json");
        await expect(backend.saveFileDialog({defaultPath:"x"})).resolves.toBe("saved.pdf");
        expect(plugins.open).toHaveBeenCalledWith({multiple:false});
        expect(plugins.save).toHaveBeenCalledWith({defaultPath:"x"});
    });
    it("checks for an update and relaunches after installing it",async()=>{
        let update={version:"2.0.0"};
        plugins.check.mockResolvedValue(update);
        await expect(backend.checkForUpdate()).resolves.toBe(update);
        await backend.relaunchApp();
        expect(plugins.check).toHaveBeenCalledTimes(1);
        expect(plugins.relaunch).toHaveBeenCalledTimes(1);
    });
    it("exposes the current window through lazily loaded methods",async()=>{
        let windowLike={
            theme:vi.fn(async()=>"dark"),
            setTheme:vi.fn(async()=>{}),
            onThemeChanged:vi.fn(async()=>(()=>{}))
        };
        plugins.getCurrentWindow.mockReturnValue(windowLike);
        let appWindow=backend.getAppWindow();
        expect(appWindow).not.toBeNull();
        await expect(appWindow!.theme()).resolves.toBe("dark");
        await appWindow!.setTheme("light" as never);
        let handler=vi.fn();
        await appWindow!.onThemeChanged(handler as never);
        expect(windowLike.theme).toHaveBeenCalledTimes(1);
        expect(windowLike.setTheme).toHaveBeenCalledWith("light");
        expect(windowLike.onThemeChanged).toHaveBeenCalledWith(handler);
    });
});

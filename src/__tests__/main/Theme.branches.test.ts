/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
const applied=vi.hoisted(()=>[] as string[]);
const saveSettings=vi.hoisted(()=>vi.fn());
const settingsState=vi.hoisted(()=>({theme:"system"}));
const domState=vi.hoisted(()=>({
    appWindow:null as any,
    buttons:{themeToggle:null as any},
    settings:undefined as any
}));
vi.mock("../../main/core/DomRegistry",()=>({dom:domState}));
vi.mock("../../main/Settings.js",()=>({
    get settings(){return settingsState;},
    applyTheme:(theme: string)=>{applied.push(theme);},
    saveSettings:saveSettings
}));
import{initializeTheme}from"../../main/Theme.js";
let originalMatchMedia: typeof window.matchMedia;
beforeEach(()=>{
    originalMatchMedia=window.matchMedia;
    applied.length=0;
    settingsState.theme="system";
    domState.appWindow=null;
    domState.buttons.themeToggle=null;
    domState.settings=undefined;
    vi.clearAllMocks();
});
afterEach(()=>{
    Object.defineProperty(window,"matchMedia",{writable:true,value:originalMatchMedia});
});
/**
 * Installs a matchMedia that reports the given system preference and records
 * the change handler, so a test can drive it directly.
 *
 * @param matches - Whether the system preference is dark.
 * @returns The change handler, once initialization has registered it.
 */
function systemPrefers(matches: boolean){
    let listener: ((event: {matches:boolean})=>void)|null=null;
    Object.defineProperty(window,"matchMedia",{writable:true,value:vi.fn(()=>({
        matches,
        addEventListener:(_type: string,handler: (event: {matches:boolean})=>void)=>{listener=handler;}
    }))});
    return{
        fire(next: boolean): void{listener?.({matches:next});},
        get listener(){return listener;}
    };
}
describe("window theme",()=>{
    it("falls back to light when the window reports no theme",async()=>{
        domState.appWindow={theme:vi.fn().mockResolvedValue(null),onThemeChanged:vi.fn().mockResolvedValue(vi.fn())};
        systemPrefers(false);
        await initializeTheme();
        expect(applied).toEqual(["light"]);
    });
    it("applies a stored non-system theme even when the window prefers another",async()=>{
        settingsState.theme="dark";
        domState.appWindow={theme:vi.fn().mockResolvedValue("light"),onThemeChanged:vi.fn().mockResolvedValue(vi.fn())};
        await initializeTheme();
        expect(applied).toEqual(["dark"]);
    });
    it("replaces the previous theme change listener",async()=>{
        let first=vi.fn();
        let second=vi.fn();
        domState.appWindow={theme:vi.fn().mockResolvedValue("dark"),onThemeChanged:vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second)};
        await initializeTheme();
        await initializeTheme();
        expect(first).toHaveBeenCalled();
        expect(second).not.toHaveBeenCalled();
    });
    it("follows window changes only while the preference is system",async()=>{
        let handler: ((event: {payload:string})=>void)|null=null;
        domState.appWindow={
            theme:vi.fn().mockResolvedValue("light"),
            onThemeChanged:vi.fn(async (callback: (event: {payload:string})=>void)=>{handler=callback;return vi.fn();})
        };
        await initializeTheme();
        applied.length=0;
        handler!({payload:"dark"});
        expect(applied).toEqual(["dark"]);
        settingsState.theme="light";
        handler!({payload:"dark"});
        expect(applied).toEqual(["dark"]);
    });
    it("falls back to the system preference when the window query fails",async()=>{
        domState.appWindow={theme:vi.fn().mockRejectedValue(new Error("denied")),onThemeChanged:vi.fn()};
        systemPrefers(true);
        await initializeTheme();
        expect(applied).toEqual(["dark"]);
    });
});
describe("system preference",()=>{
    it("applies light when matchMedia is missing",async()=>{
        Object.defineProperty(window,"matchMedia",{writable:true,value:undefined});
        await initializeTheme();
        expect(applied).toEqual(["light"]);
    });
    it("follows system changes only while the preference is system",async()=>{
        let system=systemPrefers(true);
        await initializeTheme();
        applied.length=0;
        system.fire(false);
        expect(applied).toEqual(["light"]);
        system.fire(true);
        expect(applied).toEqual(["light","dark"]);
        settingsState.theme="dark";
        system.fire(false);
        expect(applied).toEqual(["light","dark"]);
    });
});
describe("the toolbar toggle",()=>{
    /**
     * Attaches the cycle handler to a recording button.
     *
     * @returns The registered click handler.
     */
    function attachToggle(){
        let handler: (()=>Promise<void>)|null=null;
        domState.buttons.themeToggle={addEventListener:vi.fn((_type: string,callback: ()=>Promise<void>)=>{handler=callback;})};
        return{get handler(){return handler!;}};
    }
    it("cycles through every theme, writes the settings control and saves",async()=>{
        let toggle=attachToggle();
        let system=systemPrefers(false);
        domState.settings={settingsTheme:{value:"system"}};
        await initializeTheme();
        await toggle.handler();
        expect(settingsState.theme).toBe("dark");
        expect(domState.settings.settingsTheme.value).toBe("dark");
        expect(applied).toContain("dark");
        await toggle.handler();
        expect(settingsState.theme).toBe("light");
        await toggle.handler();
        expect(settingsState.theme).toBe("system");
        system.fire(true);
        expect(saveSettings).toHaveBeenCalledTimes(3);
    });
    it("skips the settings control when the dialog is not built yet",async()=>{
        let toggle=attachToggle();
        systemPrefers(false);
        domState.settings={settingsTheme:null};
        await initializeTheme();
        await toggle.handler();
        expect(settingsState.theme).toBe("dark");
        domState.settings=undefined;
        await toggle.handler();
        expect(settingsState.theme).toBe("light");
    });
    it("asks the window for the theme when the cycle returns to system",async()=>{
        let toggle=attachToggle();
        systemPrefers(false);
        settingsState.theme="light";
        domState.appWindow={theme:vi.fn().mockResolvedValue(null),onThemeChanged:vi.fn().mockResolvedValue(vi.fn())};
        await initializeTheme();
        applied.length=0;
        await toggle.handler();
        expect(settingsState.theme).toBe("system");
        expect(applied).toEqual(["light"]);
    });
    it("uses the system preference when the cycle returns to system without a window",async()=>{
        let toggle=attachToggle();
        systemPrefers(true);
        settingsState.theme="light";
        await initializeTheme();
        applied.length=0;
        await toggle.handler();
        expect(settingsState.theme).toBe("system");
        expect(applied).toEqual(["dark"]);
    });
    it("falls back to the system preference when the window query fails during the cycle",async()=>{
        let toggle=attachToggle();
        settingsState.theme="light";
        domState.appWindow={theme:vi.fn().mockRejectedValue(new Error("denied")),onThemeChanged:vi.fn().mockResolvedValue(vi.fn())};
        systemPrefers(false);
        await initializeTheme();
        applied.length=0;
        await toggle.handler();
        expect(applied).toEqual(["light"]);
        settingsState.theme="light";
        systemPrefers(true);
        await toggle.handler();
        expect(applied).toEqual(["light","dark"]);
    });
});

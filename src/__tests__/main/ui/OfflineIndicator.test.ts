/** @vitest-environment jsdom */
import{describe,it,expect,beforeEach,afterEach}from"vitest";
import{OfflineIndicator,offlineIndicator}from"../../../main/ui/OfflineIndicator.js";
let savedOnLine:boolean;
function setOnline(value:boolean):void{
    Object.defineProperty(navigator,"onLine",{configurable:true,value});
}
beforeEach(()=>{
    document.body.innerHTML="";
    savedOnLine=navigator.onLine;
});
afterEach(()=>{
    setOnline(savedOnLine);
});
describe("the offline badge",()=>{
    it("adds a polite status badge to the page and hides it while online",()=>{
        setOnline(true);
        let indicator=new OfflineIndicator();
        indicator.init();
        let badge=indicator.getBadgeElement();
        expect(badge).not.toBeNull();
        expect(badge!.getAttribute("role")).toBe("status");
        expect(badge!.getAttribute("aria-live")).toBe("polite");
        expect(badge!.classList.contains("hidden")).toBe(true);
        expect(indicator.getStatus()).toBe(false);
    });
    it("prefers the header, then the application header, then the body",()=>{
        let header=document.createElement("header");
        document.body.appendChild(header);
        let first=new OfflineIndicator();
        first.init();
        expect(header.contains(first.getBadgeElement())).toBe(true);
        first.destroy();
        header.remove();
        let appHeader=document.createElement("div");
        appHeader.className="app-header";
        document.body.appendChild(appHeader);
        let second=new OfflineIndicator();
        second.init();
        expect(appHeader.contains(second.getBadgeElement())).toBe(true);
        second.destroy();
        appHeader.remove();
        let third=new OfflineIndicator();
        third.init();
        expect(document.body.contains(third.getBadgeElement())).toBe(true);
        third.destroy();
    });
    it("shows the badge after an offline event and hides it after an online event",()=>{
        setOnline(true);
        let indicator=new OfflineIndicator();
        indicator.init();
        window.dispatchEvent(new Event("offline"));
        expect(indicator.getStatus()).toBe(true);
        expect(indicator.getBadgeElement()!.classList.contains("hidden")).toBe(false);
        expect(indicator.getBadgeElement()!.getAttribute("aria-hidden")).toBe("false");
        window.dispatchEvent(new Event("online"));
        expect(indicator.getStatus()).toBe(false);
        expect(indicator.getBadgeElement()!.classList.contains("hidden")).toBe(true);
        expect(indicator.getBadgeElement()!.getAttribute("aria-hidden")).toBe("true");
    });
    it("starts offline when the browser is offline",()=>{
        setOnline(false);
        let indicator=new OfflineIndicator();
        indicator.init();
        expect(indicator.getStatus()).toBe(true);
        expect(indicator.getBadgeElement()!.classList.contains("hidden")).toBe(false);
    });
    it("removes the badge and its listeners on destroy",()=>{
        setOnline(true);
        let indicator=new OfflineIndicator();
        indicator.init();
        indicator.destroy();
        expect(indicator.getBadgeElement()).toBeNull();
        expect(()=>indicator.destroy()).not.toThrow();
        window.dispatchEvent(new Event("offline"));
        expect(indicator.getStatus()).toBe(false);
    });
    it("exports one shared indicator",()=>{
        expect(offlineIndicator).toBeInstanceOf(OfflineIndicator);
        expect(typeof offlineIndicator.getStatus()).toBe("boolean");
    });
});

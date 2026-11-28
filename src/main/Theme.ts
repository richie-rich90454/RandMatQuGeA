import{dom}from"./core/DomRegistry";
import * as settings from"./Settings";
// TODO(Settings.ts owner): applyTheme still writes the resolved theme to
// localStorage. Theme.ts no longer keeps its own copy, but a private session
// still leaves that key behind; the write belongs behind Storage like every
// other persisted value.
let themeChangedUnlisten:(()=>void)|null=null;
export async function initializeTheme():Promise<void>{
    // Settings is the one place the choice is kept; anything unrecognized is the
    // system preference.
    let stored=settings.settings.theme;
    let theme: "system"|"light"|"dark"=stored==="light"||stored==="dark"?stored:"system";
    let applied:boolean=false;
    if (dom.appWindow){
        try{
            let tauriTheme=await dom.appWindow.theme();
            if (theme==="system"){
                settings.applyTheme(tauriTheme??"light");
            }
            else{
                settings.applyTheme(theme);
            }
            applied=true;
            if (themeChangedUnlisten){
                themeChangedUnlisten();
                themeChangedUnlisten=null;
            }
            themeChangedUnlisten=await dom.appWindow.onThemeChanged(({payload})=>{
                if (settings.settings.theme==="system"){
                    settings.applyTheme(payload as "light"|"dark");
                }
            });
        }
        catch(e){
            console.log("Failed to get Tauri theme, falling back.",e);
        }
    }
    if (!applied){
        if (theme==="system"){
            if (typeof window.matchMedia==="function"){
                let prefersDark=window.matchMedia("(prefers-color-scheme: dark)").matches;
                settings.applyTheme(prefersDark?"dark":"light");
                window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",(e)=>{
                    if (settings.settings.theme==="system"){
                        settings.applyTheme(e.matches?"dark":"light");
                    }
                });
            }
            else{
                settings.applyTheme("light");
            }
        }
        else{
            settings.applyTheme(theme);
        }
    }
    if (dom.buttons.themeToggle){
        dom.buttons.themeToggle.addEventListener("click",async ()=>{
            let current=settings.settings.theme==="system"?"system":settings.settings.theme==="dark"?"dark":"light";
            let next: "system"|"light"|"dark"=current==="system"?"dark":current==="dark"?"light":"system";
            settings.settings.theme=next;
            if(dom.settings&&dom.settings.settingsTheme){
                dom.settings.settingsTheme.value=next;
            }
            settings.saveSettings();
            if (next==="system"){
                if (dom.appWindow){
                    try{
                        let tauriTheme=await dom.appWindow.theme();
                        settings.applyTheme(tauriTheme??"light");
                    }
                    catch(e){
                        let prefersDark=window.matchMedia("(prefers-color-scheme: dark)").matches;
                        settings.applyTheme(prefersDark?"dark":"light");
                    }
                }
                else{
                    let prefersDark=window.matchMedia("(prefers-color-scheme: dark)").matches;
                    settings.applyTheme(prefersDark?"dark":"light");
                }
            }
            else{
                settings.applyTheme(next);
            }
        });
    }
}

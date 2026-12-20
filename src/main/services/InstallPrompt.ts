/**
 * @file The browser's install prompt, surfaced through the Settings button.
 * @description The button is hidden wherever installing is not on offer: in the
 * Tauri shell, inside an installed standalone window, and in any browser that has
 * not fired `beforeinstallprompt`. The saved event is used once and then
 * discarded, because a browser fires a new one only when installing becomes
 * available again.
 */
import{dom}from"../core/DomRegistry";
import{setHidden}from"../core/DomVisibility";
import{isTauri}from"../../utils/envUtils";
/** The Chromium event that offers a deferred install prompt. */
export interface BeforeInstallPromptEvent extends Event{
    prompt(): Promise<void>;
    userChoice: Promise<{outcome: "accepted"|"dismissed"}>;
}
/** Whether the listeners have already been installed. */
let initialized=false;
/** The deferred install event, or null while installing is not on offer. */
let deferredPrompt: BeforeInstallPromptEvent|null=null;
/**
 * Reports whether the app is running as an installed standalone window.
 *
 * @returns True when the browser reports the standalone display mode.
 */
function isStandalone(): boolean{
    if(typeof window.matchMedia!=="function") return false;
    return window.matchMedia("(display-mode: standalone)").matches;
}
/**
 * Wires the install button to the browser's deferred install prompt. Calling it
 * more than once does not add a second set of listeners.
 *
 * @returns Nothing.
 */
export function initInstallPrompt(): void{
    if(initialized) return;
    initialized=true;
    let button=dom.getElement<HTMLButtonElement>("install-app-btn");
    if(isTauri()||isStandalone()){
        setHidden(button,true);
        return;
    }
    setHidden(button,true);
    if(!button) return;
    window.addEventListener("beforeinstallprompt",(event: Event)=>{
        event.preventDefault();
        deferredPrompt=event as BeforeInstallPromptEvent;
        setHidden(button,false);
    });
    window.addEventListener("appinstalled",()=>{
        deferredPrompt=null;
        setHidden(button,true);
    });
    button.addEventListener("click",async()=>{
        let prompt=deferredPrompt;
        if(!prompt){
            setHidden(button,true);
            return;
        }
        deferredPrompt=null;
        try{
            await prompt.prompt();
            await prompt.userChoice;
        }
        catch(err){
            console.warn("Could not show the install prompt:",err);
        }
        finally{
            setHidden(button,true);
        }
    });
}

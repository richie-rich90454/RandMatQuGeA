/**
 * @file The desktop's global shortcuts, as the interface sees them.
 * @description The shortcuts are registered in the backend because a shortcut
 * has to work while the window is hidden. The only thing the frontend owns is
 * the reaction: the backend emits `global-generate` after it has shown the
 * window, and this module hands that event to the caller.
 */
import{listen}from"@tauri-apps/api/event";
import{isTauri}from"../../utils/envUtils";
/**
 * Listens for the backend's global generate shortcut.
 *
 * @param onGenerate - What to do when Ctrl+Shift+G is pressed.
 * @returns A promise resolving to the function that stops listening, or a
 *          no-op where the desktop runtime is absent.
 */
export async function initGlobalShortcuts(onGenerate: () => void): Promise<() => void>{
    if(!isTauri()) return ()=>{};
    try{
        return await listen("global-generate",()=>onGenerate());
    }
    catch(err){
        console.error("Could not listen for the global generate shortcut:",err);
        return ()=>{};
    }
}

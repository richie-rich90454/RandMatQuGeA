import"./style.css";
import * as settings from"./main/Settings";
import * as ui from"./main/Ui";
import * as session from"./main/Session";
import * as events from"./main/Events";
import * as theme from"./main/Theme";
import{watchVisualViewport}from"./main/services/Viewport";
import{questionState}from"./main/core/QuestionState";
import{appState}from"./main/core/StateStore";
import{isTauri}from"./utils/envUtils";
import{offlineIndicator}from"./main/ui/OfflineIndicator";
questionState.correctAnswer={correct:"",alternate:"",display:""};
questionState.expectedFormat="";
questionState.hasQuestion=false;
/**
 * Runs one boot step and reports its failure without letting it end the others.
 * Start-up is a sequence of independent services, and a settings document that
 * cannot be read must not take the event listeners and the ready flag with it.
 *
 * @param step - The name to log the failure under.
 * @param run - The step.
 * @returns A promise resolving once the step has settled.
 */
async function attempt(step: string, run: ()=>Promise<void>|void): Promise<void>{
    try{
        await run();
    }
    catch(err){
        console.error(step+" failed:",err);
    }
}
async function initApp(): Promise<void>{
    try{
        // The stored settings are read before the persistence choice is applied,
        // and that order is the whole fix. The choice is itself one of the stored
        // settings, so applying it from a document that has not arrived yet means
        // applying the default: a learner who chose to keep their record came back
        // to a private session every time, and nothing was written after that.
        await attempt("installPrompt",async()=>{
            let installPrompt=await import("./main/services/InstallPrompt");
            installPrompt.initInstallPrompt();
        });
        await attempt("loadSettings",()=>settings.loadSettings());
        let store: typeof import("./main/services/Storage")|null=null;
        try{
            store=await import("./main/services/Storage");
        }
        catch(err){
            console.error("storage failed:",err);
        }
        // The curriculum tables travel in their own chunk rather than the entry
        // chunk, so they are awaited before anything renders: the grid, the scope
        // restore, and the mode switches below all read them, and a render that ran
        // first would show an empty grid with no way back to a full one.
        await attempt("loadTopicData",async()=>{
            let topics=await import("./main/Topics");
            await topics.ensureTopicData();
        });
        // The persistence decision is settled before anything is written, because
        // the rule is about what leaves the device and a write that happens first
        // cannot be taken back.
        await attempt("applyPersistence",()=>settings.applyPersistence(settings.settings.persistence));
        await attempt("persistenceVisibility",()=>settings.applyPersistenceVisibility());
        // Settled at boot for the same reason as the storage decision above: a
        // surface that must not exist in this runtime should never be painted and
        // then taken away, and a preference that cannot be honored should not be
        // read back.
        await attempt("adaptiveVisibility",()=>settings.applyAdaptiveVisibility());
        // A browser that cannot actually write must fall back to a private session
        // rather than leaving the interface promising a record it cannot keep. The
        // probe runs before any record is read, so a mode that cannot persist never
        // loads one.
        if(store&&settings.settings.persistence==="indexed"&&!(await store.isPersistenceUsableHere())){
            await attempt("persistenceFallback",()=>settings.applyPersistence("zdr"));
            await attempt("persistenceFallbackVisibility",()=>settings.applyPersistenceVisibility());
        }
        // A private session keeps nothing, so a record left by an earlier session
        // is not loaded: reading it would put the previous learner's history on
        // screen and back into the store the learner chose to leave.
        if(store&&store.getPersistenceMode()!=="zdr"){
            // Loaded on demand: the schedule and its storage are only needed once
            // there is a record to restore, and keeping them out of the initial
            // payload is what leaves room for the first paint.
            await attempt("loadRecords",async()=>{
                let reviewStore=await import("./main/services/ReviewStore");
                await reviewStore.loadRecords();
            });
            await attempt("loadCompleted",async()=>{
                let dailyMode=await import("./main/services/DailyMode");
                await dailyMode.loadCompleted();
            });
        }
        await attempt("syncSettings",()=>ui.syncSettingsToState());
        await attempt("defaultMode",()=>{
            let requested=new URLSearchParams(window.location.search).get("mode");
            if (requested==="daily"&&typeof events.switchToDaily==="function"){
                events.switchToDaily();
            }
            else if (settings.settings.defaultMode==="mental"){
                events.switchToMental();
            }
            else{
                events.switchToSingle();
            }
        });
        await attempt("setupEventListeners",()=>events.setupEventListeners());
        await attempt("mistakesNotebook",async()=>{
            let mistakes=await import("./main/services/Mistakes");
            mistakes.initMistakes();
        });
        await attempt("dashboard",async()=>{
            let dashboard=await import("./main/Dashboard");
            dashboard.initDashboard();
        });
        await attempt("customPractice",async()=>{
            let customPractice=await import("./main/CustomPractice");
            customPractice.initCustomPractice();
        });
        await attempt("commandPalette",async()=>{
            let palette=await import("./main/CommandPalette");
            palette.initCommandPalette();
        });
        await attempt("soroban",async()=>{
            let soroban=await import("./main/Soroban");
            soroban.initSoroban();
        });
        await attempt("globalShortcuts",async()=>{
            let shortcuts=await import("./main/services/GlobalShortcuts");
            await shortcuts.initGlobalShortcuts(()=>{
                // The desktop shortcut can arrive before the learner has picked
                // anything, and a generate with no topic only says so. A random
                // topic from the current scope makes the shortcut do what it says.
                import("./main/Topics").then(async topics=>{
                    if(!appState.selectedTopic){
                        let topic=topics.pickRandomTopic();
                        if(topic) topics.selectTopic(topic);
                    }
                    let generation=await import("./main/Generation");
                    generation.debounceGenerate();
                }).catch((err:unknown)=>console.error("global generate failed:",err));
            });
        });
        await attempt("initializeTheme",()=>theme.initializeTheme());
        watchVisualViewport().catch((err:unknown)=>console.warn("viewport watcher unavailable:",err));
        await attempt("updateUIState",()=>ui.updateUIState());
        await attempt("restoreSessionSnapshot",()=>session.restoreSessionSnapshot());
        await attempt("updateLeaderboard",()=>session.updateLeaderboard());
        await attempt("showOnboarding",()=>ui.showOnboarding());
        await attempt("offlineIndicator",()=>offlineIndicator.init());
        if (import.meta.env.PROD){
            if (isTauri()){
                // A desktop profile can still hold the web build's worker from an
                // earlier version, and that worker serves the old index and chunks
                // after a rebuild. Removing it is what makes the first launch show
                // the build that is actually installed.
                if ("serviceWorker" in navigator){
                    navigator.serviceWorker.getRegistrations().then(registrations=>Promise.all(registrations.map(registration=>registration.unregister()))).catch(()=>{
                        // An old registration that cannot be removed is not fatal.
                    });
                }
            }
            else if ("serviceWorker" in navigator){
                navigator.serviceWorker.register(import.meta.env.BASE_URL+"sw.js").catch(()=>{
                    // SW registration failed - app still works
                });
            }
        }
    }
    finally{
        // Start-up is over. The attribute is the only honest signal that it is:
        // boot reads stored settings and a review record before anything is
        // interactive, so a test that starts acting on the first thing it can see
        // is acting on a half-built app. It is set in `finally`, so a rejected
        // boot dependency cannot leave the app waiting forever for a flag that
        // never arrives.
        document.documentElement.setAttribute("data-app-ready","true");
    }
}
function startApp(): void{
    ready=initApp().catch((err: unknown)=>console.error("initApp failed:",err));
}
/**
 * Resolves once start-up has finished. Start-up is asynchronous because the privacy
 * decision is settled before anything is written, so this exists so a test can wait
 * for the app to be up rather than asserting against whatever happened to have run
 * by the time the assertion executed.
 */
export let ready: Promise<void>=Promise.resolve();
if (document.readyState==="loading"){
    document.addEventListener("DOMContentLoaded",startApp);
}
else{
    startApp();
}
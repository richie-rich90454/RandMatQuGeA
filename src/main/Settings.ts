import{dom}from"./core/DomRegistry";
import{applyGates}from"./core/GatedSurfaces";
import{setFavoriteIds}from"./core/Favorites";
import{appState}from"./core/StateStore";
import{questionState}from"./core/QuestionState";
import{generateChoicesForCurrentQuestion}from"./Mcq";
import{isTauri,adaptiveAvailable}from"../utils/envUtils";
import type{PersistenceMode}from"./services/Storage";
import{canonicalNumeric,latexToPlain}from"./AnswerFormat";
import{SESSION_STORAGE_KEY}from"./Constants";
/**
 * The storage module, loaded on demand. Nothing is written before the privacy
 * decision is settled, and that decision is settled before the first render is
 * worth waiting for, so keeping this out of the initial payload costs a learner
 * nothing and leaves the budget for the first paint.
 */
let storageModule: typeof import("./services/Storage")|null=null;
/**
 * The settings as they were when the dialog opened, so closing without saving
 * can discard every live preview rather than leaving the last one in force.
 */
let settingsSnapshot:string|null=null;
/** Invalidates an in-flight settings read once the dialog is saved, cancelled or previewed. */
let settingsLoadToken=0;
async function useStorage(): Promise<typeof import("./services/Storage")>{
    if (!storageModule) storageModule=await import("./services/Storage");
    return storageModule;
}
let THEME_ICON_SYSTEM=`<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm0-14c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6z"/></svg>`;
let THEME_ICON_DARK=`<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-2.98 0-5.4-2.42-5.4-5.4 0-1.81.89-3.42 2.26-4.4C12.92 3.04 12.46 3 12 3z"/></svg>`;
let THEME_ICON_LIGHT=`<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58c-.39-.39-1.03-.39-1.41 0-.39.39-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37c-.39-.39-1.03-.39-1.41 0-.39.39-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0 .39-.39.39-1.03 0-1.41l-1.06-1.06zm1.06-10.96c.39-.39.39-1.03 0-1.41-.39-.39-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06zM7.05 18.36c.39-.39.39-1.03 0-1.41-.39-.39-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06z"/></svg>`;
function updateThemeIcon(theme:"system"|"dark"|"light"):void{
    let btn=dom.buttons.themeToggle;
    if (!btn) return;
    if (theme==="system") btn.innerHTML=THEME_ICON_SYSTEM;
    else if (theme==="dark") btn.innerHTML=THEME_ICON_DARK;
    else btn.innerHTML=THEME_ICON_LIGHT;
}
let mathjsModule: any=null;
async function ensureMathjs(): Promise<any>{
    if(mathjsModule) return mathjsModule;
    mathjsModule=await import("mathjs");
    return mathjsModule;
}
export let settings={
    theme:"system",
    defaultMode:"single",
    autoContinue:false,
    shuffle:false,
    mentalShuffle:false,
    scope:"simple",
    mentalScope:"simple",
    difficulty:"medium",
    timer:30,
    maxQuestions:5,
    font:"default",
    perfMaster:false,
    perfWave:true,
    perfBlur:true,
    perfPreview:true,
    perfAnimations:true,
    fpsCap:0,
    notifications:true,
    autoCheckDelay:800,
    decimalPlaces:2,
    sound:false,
    vibration:false,
    unlimitedMode:false,
    mcqMode:false,
    mcqChoicesCount:4,
    adaptive:true,
    showWeakTopicsPopup:true,
    onboardingShown:false,
    /** Topics the learner starred for quick practice and worksheet selection. */
    favorites:[] as string[],
    textScale:"normal" as "normal"|"large"|"xlarge",
    highContrast:false,
    mentalVariant:"focus" as "focus"|"sprint"|"quiz"|"competition",
    competitionPreset:"uil" as "uil"|"mathcounts-sprint"|"mathcounts-target"|"mathcounts-countdown",
    /** Where the browser build keeps the learner's record. */
    persistence:"zdr" as PersistenceMode
};
/**
 * The keys this app has historically kept in localStorage.
 *
 * `sessionState` is an earlier name for the mental session snapshot; the live key is
 * imported from Constants rather than written out here, because a second literal is a
 * second thing to forget. When it was missing, the migration could not remove the one
 * key a private session was supposed to leave behind.
 */
const LEGACY_KEYS=["appSettings","sessionState","uiPreferences","theme",SESSION_STORAGE_KEY];
/** Where the settings document is kept, which is whatever store the mode allows. */
const SETTINGS_KEY="appSettings";
/**
 * Applies the persistence choice, moving anything this app previously wrote to
 * localStorage into whichever store the new choice uses and removing it from
 * there. Without the move, choosing a private session would leave the records
 * the earlier build had already written sitting in localStorage, which is the one
 * thing a private session must not do.
 *
 * @param chosen - The mode the learner selected.
 */
export async function applyPersistence(chosen: PersistenceMode): Promise<void>{
    let effective:PersistenceMode=isTauri()?"desktop":chosen;
    settings.persistence=effective;
    let store=await useStorage();
    store.setPersistenceMode(effective);
    // The mode choice is the one durable marker allowed in every mode: without it
    // a reload would read the older settings document and silently re-enter the
    // previous indexed session, which is the opposite of what Private promised.
    await store.writeModePreference(effective);
    await store.migrateFromLocalStorage(LEGACY_KEYS);
    if (effective==="zdr"){
        await refreshRetainedHistory();
        return;
    }
    await saveSettings(false);
    await refreshRetainedHistory();
}
/**
 * Re-evaluates whether an earlier history still exists on disk, and keeps the
 * erase control reachable while it does. A private session keeps no new record,
 * but the learner must still be able to delete the one they chose to retain.
 */
export async function refreshRetainedHistory(): Promise<void>{
    let store=await useStorage();
    let retained=await store.hasPersisted("reviewRecords");
    applyGates({
        adaptive:adaptiveAvailable(effectivePersistence()),
        record:effectivePersistence()!=="zdr"||retained,
        tauri:isTauri()
    });
}
/**
 * Reports the store that is actually in force, which is not always the one the
 * learner chose.
 *
 * The desktop build has exactly one store and writes it to disk, so a private
 * session is not something it can offer: choosing one would have to mean erasing,
 * and the control is disabled rather than offering that. What it must not do is
 * display "nothing is stored" while keeping everything, which is what reading the
 * stored choice straight into the control came to produce, and what made the
 * adaptive surfaces look like a contradiction rather than a consequence.
 *
 * @returns The mode that is really in force.
 */
export function effectivePersistence(): PersistenceMode{
    return isTauri()?"desktop":settings.persistence;
}
/**
 * Hides or shows the controls that only work where something is kept, so a build
 * or a mode that cannot remember does not offer a control that quietly discards
 * what the learner did.
 */
export function applyPersistenceVisibility(): void{
    let mode=effectivePersistence();
    let persistenceSelect=dom.settings.settingsPersistence;
    if (persistenceSelect){
        // The select reflects the mode in force, which is not always the mode that
        // was chosen: a browser that cannot write falls back to a private session,
        // and the control has to say so rather than claiming a record is kept.
        persistenceSelect.value=mode;
        persistenceSelect.disabled=isTauri();
    }
    let help=dom.settings.settingsPersistenceHelp;
    if (help){
        help.textContent=mode==="zdr"
            ? "A private session stores no new practice data. Existing history is retained only if you keep it, is not read or updated, and can be deleted at any time."
            : mode==="indexed"
                ? "Your settings are stored in this browser only, and never sent anywhere."
                : "Your review schedule and streak are stored on this computer only, and never sent anywhere.";
    }
    // The gates depend on the mode, so they are decided here rather than only at
    // start-up. A learner who turns a private session on in the browser has just
    // removed the record, and leaving the controls for it on screen after that would
    // be offering a button whose only honest answer is that there is nothing to act on.
    applyAdaptiveVisibility();
    refreshRetainedHistory().catch((err:unknown)=>console.warn("Could not check retained history:",err));
}
/**
 * Removes every surface that cannot work where it currently is, and turns the adaptive
 * preference off so nothing can act on it.
 *
 * This is the single place a surface is decided. The list lives in `GatedSurfaces`, and the
 * three gates it names are three different questions: adaptive learning needs a store
 * that will still hold the record tomorrow; anything that exports,
 * imports, erases or displays a record needs a store at all; the updater needs the desktop
 * runtime. Deciding each of them where the surface is built is how four of them were missed
 * while three were hidden.
 *
 * The stored adaptive preference is forced off as well, not merely hidden. A value that the
 * interface no longer offers must not survive in storage and be read back by code that
 * cannot see why it is meaningless.
 */
export function applyAdaptiveVisibility(): void{
    let mode=effectivePersistence();
    if (!adaptiveAvailable(mode)) settings.adaptive=false;
    applyGates({
        adaptive:adaptiveAvailable(mode),
        record:mode!=="zdr",
        tauri:isTauri()
    });
}
function decimalPlacesFrom(value: unknown): number{
    if(value===null||value===undefined) return 2;
    if(typeof value==="string"&&value.trim()==="") return 2;
    let parsed=Number(value);
    if(!Number.isFinite(parsed)) return 2;
    return Math.max(0, Math.min(6, Math.trunc(parsed)));
}
export function loadSettings(): Promise<void>{
    // The controls are filled from the defaults immediately so the interface never
    // waits on storage, and the stored copy replaces them as soon as it arrives,
    // because IndexedDB cannot be read synchronously. The promise is returned so a
    // caller that needs the stored values in place can wait for them rather than
    // assuming they are already there.
    let token=++settingsLoadToken;
    fillControls();
    return useStorage().then(async store=>{
    // The durable read comes first, and it is the only way this document can be
    // read at all: the mode is still the default private session at this point, and
    // the mode is one of the things this document says. Reading it the ordinary way
    // answers nothing, so a browser that had been told to keep its record came back
    // on every reload showing the defaults while its own document sat unread.
    let stored: typeof settings|undefined=await store.readPersisted<typeof settings>(SETTINGS_KEY)
        ?? await store.read<typeof settings>(SETTINGS_KEY);
        // The mode preference is the one durable marker that survives a private
        // session, because the choice itself has to survive a reload. It overrides
        // whatever the older settings document said, so choosing Private cannot
        // resurrect the previous indexed mode.
        let modePreference=await store.readModePreference();
        if(token!==settingsLoadToken)return;
        if (modePreference){
            stored={...(stored??settings), persistence:modePreference};
        }
        if (!stored){
            // An earlier build kept these in localStorage. Reading them here is
            // what makes the upgrade real: a learner who has never opened the data
            // setting would otherwise silently lose their preferences, because the
            // migration only runs when that setting is touched.
            stored=readLegacy()??undefined;
        }
        if (!stored) return;
        settings={...settings, ...stored};
        if (stored.adaptive===undefined) settings.adaptive=true;
        if (stored.showWeakTopicsPopup===undefined) settings.showWeakTopicsPopup=true;
        if (stored.onboardingShown===undefined) settings.onboardingShown=false;
        settings.decimalPlaces=decimalPlacesFrom(settings.decimalPlaces);
        settings.mcqChoicesCount=Math.max(2, Math.min(6, Number(settings.mcqChoicesCount)||4));
        if(settings.textScale!=="large"&&settings.textScale!=="xlarge") settings.textScale="normal";
        settings.highContrast=settings.highContrast===true;
        if(settings.mentalVariant!=="sprint"&&settings.mentalVariant!=="quiz"&&settings.mentalVariant!=="competition") settings.mentalVariant="focus";
        if(settings.competitionPreset!=="mathcounts-sprint"&&settings.competitionPreset!=="mathcounts-target"&&settings.competitionPreset!=="mathcounts-countdown") settings.competitionPreset="uil";
        if(!Array.isArray(settings.favorites)) settings.favorites=[];
        settings.favorites=[...new Set(settings.favorites.filter(id=>typeof id==="string"&&id.length>0))];
        setFavoriteIds(settings.favorites);
        if(settingsSnapshot)settingsSnapshot=JSON.stringify(settings);
        fillControls();
        applySettingsToApp().catch((err:unknown)=>console.error("applySettingsToApp failed:",err));
    }).catch((e:unknown)=>{
        console.warn("Failed to read settings", e);
    });
}
/**
 * Reads the settings an earlier build left in local storage, if any. This is the
 * upgrade path, not a second source of truth: the value is carried into the store
 * the current mode allows and the old copy is removed, so there is never a second
 * place the learner's preferences live.
 *
 * @returns The stored settings, or null when there are none or they are unreadable.
 */
function readLegacy(): typeof settings|null{
    let raw:string|null=null;
    try{
        raw=localStorage.getItem(SETTINGS_KEY);
    }
    catch{
        return null;
    }
    if (raw===null) return null;
    try{
        return JSON.parse(raw) as typeof settings;
    }
    catch(e){
        console.warn("Failed to parse settings", e);
        return null;
    }
}
/**
 * Writes the current settings into the controls, so what the learner sees matches
 * what the module holds.
 */
function fillControls(): void{
    if (dom.settings.settingsTheme) dom.settings.settingsTheme.value=settings.theme;
    if (dom.settings.settingsDefaultMode) dom.settings.settingsDefaultMode.value=settings.defaultMode;
    if (dom.settings.settingsAutoContinue) dom.settings.settingsAutoContinue.checked=settings.autoContinue;
    if (dom.settings.settingsShuffle) dom.settings.settingsShuffle.checked=settings.shuffle;
    if (dom.settings.settingsScope) dom.settings.settingsScope.value=settings.scope;
    if (dom.settings.settingsDifficulty) dom.settings.settingsDifficulty.value=settings.difficulty;
    if (dom.settings.settingsTimer) dom.settings.settingsTimer.value=settings.timer.toString();
    if (dom.settings.settingsMaxQuestions) dom.settings.settingsMaxQuestions.value=settings.maxQuestions.toString();
    if (dom.settings.settingsFont) dom.settings.settingsFont.value=settings.font;
    if (dom.settings.settingsTextScale) dom.settings.settingsTextScale.value=settings.textScale;
    if (dom.settings.settingsHighContrast) dom.settings.settingsHighContrast.checked=settings.highContrast;
    if (dom.settings.settingsMentalVariant) dom.settings.settingsMentalVariant.value=settings.mentalVariant;
    if (dom.settings.settingsCompetitionPreset) dom.settings.settingsCompetitionPreset.value=settings.competitionPreset;
    if (dom.inputs.mentalVariantSelect) dom.inputs.mentalVariantSelect.value=settings.mentalVariant;
    if (dom.inputs.mentalCompetitionPreset) dom.inputs.mentalCompetitionPreset.value=settings.competitionPreset;
    if (dom.settings.settingsPerfMaster) dom.settings.settingsPerfMaster.checked=settings.perfMaster;
    if (dom.settings.settingsPerfWave) dom.settings.settingsPerfWave.checked=settings.perfWave;
    if (dom.settings.settingsPerfBlur) dom.settings.settingsPerfBlur.checked=settings.perfBlur;
    if (dom.settings.settingsPerfPreview) dom.settings.settingsPerfPreview.checked=settings.perfPreview;
    if (dom.settings.settingsPerfAnimations) dom.settings.settingsPerfAnimations.checked=settings.perfAnimations;
    if (dom.settings.settingsFpsCap) dom.settings.settingsFpsCap.value=settings.fpsCap.toString();
    if (dom.settings.settingsNotifications) dom.settings.settingsNotifications.checked=settings.notifications;
    if (dom.settings.settingsAutoCheckDelay) dom.settings.settingsAutoCheckDelay.value=settings.autoCheckDelay.toString();
    if (dom.settings.settingsDecimalPlaces) dom.settings.settingsDecimalPlaces.value=settings.decimalPlaces.toString();
    if (dom.settings.settingsSound) dom.settings.settingsSound.checked=settings.sound;
    if (dom.settings.settingsVibration) dom.settings.settingsVibration.checked=settings.vibration;
    if (dom.inputs.unlimitedToggle) dom.inputs.unlimitedToggle.checked=settings.unlimitedMode;
    if (dom.inputs.mcqToggle) dom.inputs.mcqToggle.checked=settings.mcqMode;
    if (dom.inputs.mentalScopeSelect) dom.inputs.mentalScopeSelect.value=settings.mentalScope;
    if (dom.inputs.mentalShuffleToggle) dom.inputs.mentalShuffleToggle.checked=settings.mentalShuffle;
    if (dom.settings.settingsMcqChoices) dom.settings.settingsMcqChoices.value=settings.mcqChoicesCount.toString();
    if (dom.settings.settingsAdaptive) dom.settings.settingsAdaptive.checked=settings.adaptive;
    if (dom.settings.settingsPersistence) dom.settings.settingsPersistence.value=settings.persistence;
}
export function saveSettings(readControls: boolean=true):void{
    settingsLoadToken++;
    if(readControls){
        settingsSnapshot=null;
        if (dom.settings.settingsTheme) settings.theme=dom.settings.settingsTheme.value as "system"|"light"|"dark";
        if (dom.settings.settingsDefaultMode) settings.defaultMode=dom.settings.settingsDefaultMode.value as "single"|"mental";
        if (dom.settings.settingsAutoContinue) settings.autoContinue=dom.settings.settingsAutoContinue.checked;
        if (dom.settings.settingsShuffle) settings.shuffle=dom.settings.settingsShuffle.checked;
        if (dom.settings.settingsScope) settings.scope=dom.settings.settingsScope.value;
        if (dom.settings.settingsDifficulty) settings.difficulty=dom.settings.settingsDifficulty.value;
        if (dom.settings.settingsTimer) settings.timer=parseInt(dom.settings.settingsTimer.value)||30;
        if (dom.settings.settingsMaxQuestions) settings.maxQuestions=parseInt(dom.settings.settingsMaxQuestions.value)||5;
        if (dom.settings.settingsFont) settings.font=dom.settings.settingsFont.value;
        if (dom.settings.settingsTextScale) settings.textScale=dom.settings.settingsTextScale.value as "normal"|"large"|"xlarge";
        if (dom.settings.settingsHighContrast) settings.highContrast=dom.settings.settingsHighContrast.checked;
        if (dom.settings.settingsMentalVariant) settings.mentalVariant=dom.settings.settingsMentalVariant.value as "focus"|"sprint"|"quiz"|"competition";
        if (dom.settings.settingsCompetitionPreset) settings.competitionPreset=dom.settings.settingsCompetitionPreset.value as "uil"|"mathcounts-sprint"|"mathcounts-target"|"mathcounts-countdown";
        if (dom.inputs.mentalVariantSelect) settings.mentalVariant=dom.inputs.mentalVariantSelect.value as "focus"|"sprint"|"quiz"|"competition";
        if (dom.inputs.mentalCompetitionPreset) settings.competitionPreset=dom.inputs.mentalCompetitionPreset.value as "uil"|"mathcounts-sprint"|"mathcounts-target"|"mathcounts-countdown";
        if (dom.settings.settingsPerfMaster) settings.perfMaster=dom.settings.settingsPerfMaster.checked;
        if (dom.settings.settingsPerfWave) settings.perfWave=dom.settings.settingsPerfWave.checked;
        if (dom.settings.settingsPerfBlur) settings.perfBlur=dom.settings.settingsPerfBlur.checked;
        if (dom.settings.settingsPerfPreview) settings.perfPreview=dom.settings.settingsPerfPreview.checked;
        if (dom.settings.settingsPerfAnimations) settings.perfAnimations=dom.settings.settingsPerfAnimations.checked;
        if (dom.settings.settingsFpsCap) settings.fpsCap=parseInt(dom.settings.settingsFpsCap.value)||0;
        if (dom.settings.settingsNotifications) settings.notifications=dom.settings.settingsNotifications.checked;
        if (dom.settings.settingsAutoCheckDelay) settings.autoCheckDelay=parseInt(dom.settings.settingsAutoCheckDelay.value)||800;
        if (dom.settings.settingsDecimalPlaces) settings.decimalPlaces=decimalPlacesFrom(dom.settings.settingsDecimalPlaces.value);
        if (dom.settings.settingsSound) settings.sound=dom.settings.settingsSound.checked;
        if (dom.settings.settingsVibration) settings.vibration=dom.settings.settingsVibration.checked;
        if (dom.inputs.unlimitedToggle) settings.unlimitedMode=dom.inputs.unlimitedToggle.checked;
        if (dom.inputs.mcqToggle) settings.mcqMode=dom.inputs.mcqToggle.checked;
        if (dom.inputs.mentalScopeSelect) settings.mentalScope=dom.inputs.mentalScopeSelect.value;
        if (dom.inputs.mentalShuffleToggle) settings.mentalShuffle=dom.inputs.mentalShuffleToggle.checked;
        if (dom.settings.settingsMcqChoices){
            let newCount=Math.max(2, Math.min(6, parseInt(dom.settings.settingsMcqChoices.value)||4));
            if (settings.mcqChoicesCount!==newCount){
                settings.mcqChoicesCount=newCount;
                if (appState.mcqMode&&questionState.hasQuestion&&questionState.correctAnswer.correct){
                    generateChoicesForCurrentQuestion().catch((e: unknown)=>console.error("generateChoicesForCurrentQuestion failed:",e));
                }
            }
        }
        if (dom.settings.settingsAdaptive) settings.adaptive=dom.settings.settingsAdaptive.checked;
    }
    // The select is left as the learner set it: saving the form must not quietly
    // rewrite the privacy decision back to a stored default.
    applyPersistenceVisibility();
    // A live write made while the dialog is open must not carry unsaved
    // previews into storage. Only edits that are themselves persisted
    // immediately (adaptive, persistence and favorites) join the snapshot.
    let persisted: typeof settings=settings;
    if(settingsSnapshot){
        let baseline=JSON.parse(settingsSnapshot) as typeof settings;
        persisted={
            ...baseline,
            adaptive:settings.adaptive,
            persistence:settings.persistence,
            favorites:settings.favorites.slice(),
            showWeakTopicsPopup:settings.showWeakTopicsPopup,
            onboardingShown:settings.onboardingShown
        };
        settingsSnapshot=JSON.stringify(persisted);
    }
    // Written through the storage module, so a private session writes nothing
    // anywhere. Settings are the learner's own choices and belong in the same
    // promise as their history.
    useStorage().then(store=>store.write(SETTINGS_KEY, persisted)).catch((e:unknown)=>console.warn("Failed to persist settings", e));
    applySettingsToApp().catch((err: unknown)=>console.error("applySettingsToApp failed:",err));
}
export async function previewSetting(field:string,value:any):Promise<void>{
    settingsLoadToken++;
    switch (field){
        case "theme":
            if (value==="system"){
                if (dom.appWindow){
                    try{
                        let tauriTheme=await dom.appWindow.theme();
                        applyTheme(tauriTheme??"light");
                    }
                    catch(e){
                        let prefersDark=window.matchMedia("(prefers-color-scheme: dark)").matches;
                        applyTheme(prefersDark?"dark":"light");
                    }
                }
                else{
                    let prefersDark=window.matchMedia("(prefers-color-scheme: dark)").matches;
                    applyTheme(prefersDark?"dark":"light");
                }
            }
            else{
                applyTheme(value);
            }
            break;
        case "defaultMode":
            break;
        case "autoContinue":
            if (dom.inputs.autocontinueToggle) dom.inputs.autocontinueToggle.checked=value;
            break;
        case "shuffle":
            if (dom.inputs.shuffleToggle) dom.inputs.shuffleToggle.checked=value;
            if (dom.inputs.mentalShuffleToggle) dom.inputs.mentalShuffleToggle.checked=value;
            break;
        case "scope":
            if (dom.inputs.scopeSelect) dom.inputs.scopeSelect.value=value;
            if (dom.inputs.mentalScopeSelect) dom.inputs.mentalScopeSelect.value=value;
            break;
        case "difficulty":
            if (dom.inputs.difficultySelect) dom.inputs.difficultySelect.value=value;
            break;
        case "timer":
            break;
        case "maxQuestions":
            break;
        case "font":
            applyFont(value);
            break;
        case "textScale":
            settings.textScale=value;
            applyDisplayPreferences();
            break;
        case "highContrast":
            settings.highContrast=value;
            applyDisplayPreferences();
            break;
        case "mentalVariant":
            settings.mentalVariant=value;
            if (dom.inputs.mentalVariantSelect) dom.inputs.mentalVariantSelect.value=value;
            break;
        case "competitionPreset":
            settings.competitionPreset=value;
            if (dom.inputs.mentalCompetitionPreset) dom.inputs.mentalCompetitionPreset.value=value;
            if (dom.settings.settingsCompetitionPreset) dom.settings.settingsCompetitionPreset.value=value;
            break;
        case "perfMaster":
            settings.perfMaster=value;
            applyPerformanceMaster(value);
            break;
        case "perfWave":
            settings.perfWave=value;
            if (!settings.perfMaster) applyWaveBackground(value);
            break;
        case "perfBlur":
            settings.perfBlur=value;
            if (!settings.perfMaster) applyBlurEffects(value);
            break;
        case "perfPreview":
            settings.perfPreview=value;
            if (!settings.perfMaster) applyLivePreview(value);
            break;
        case "perfAnimations":
            settings.perfAnimations=value;
            if (!settings.perfMaster) applyAnimations(value);
            break;
        case "fpsCap":
            settings.fpsCap=parseInt(value)||0;
            applyFPSCap(settings.fpsCap);
            break;
        case "notifications":
            settings.notifications=value;
            break;
        case "autoCheckDelay":
            settings.autoCheckDelay=parseInt(value)||800;
            break;
        case "decimalPlaces":
            settings.decimalPlaces=decimalPlacesFrom(value);
            break;
        case "sound":
            settings.sound=value;
            break;
        case "vibration":
            settings.vibration=value;
            break;
        case "unlimitedMode":
            if (dom.inputs.unlimitedToggle) dom.inputs.unlimitedToggle.checked=value;
            break;
        case "mcqMode":
            if (dom.inputs.mcqToggle) dom.inputs.mcqToggle.checked=value;
            break;
        case "mcqChoicesCount":
            if (dom.settings.settingsMcqChoices) dom.settings.settingsMcqChoices.value=value;
            break;
        case "adaptive":
            settings.adaptive=value;
            break;
    }
}
export async function applySettingsToApp():Promise<void>{
    if (settings.theme==="system"){
        if (dom.appWindow){
            try{
                let tauriTheme=await dom.appWindow.theme();
                applyTheme(tauriTheme??"light");
            }
            catch(e){
                let prefersDark=window.matchMedia("(prefers-color-scheme: dark)").matches;
                applyTheme(prefersDark?"dark":"light");
            }
        }
        else{
            let prefersDark=window.matchMedia("(prefers-color-scheme: dark)").matches;
            applyTheme(prefersDark?"dark":"light");
        }
    }
    else{
        applyTheme(settings.theme as "light"|"dark");
    }
    applyFont(settings.font);
    applyDisplayPreferences();
    if (dom.inputs.mentalVariantSelect) dom.inputs.mentalVariantSelect.value=settings.mentalVariant;
    if (dom.inputs.mentalCompetitionPreset) dom.inputs.mentalCompetitionPreset.value=settings.competitionPreset;
    if (dom.settings.settingsCompetitionPreset) dom.settings.settingsCompetitionPreset.value=settings.competitionPreset;
    if (dom.inputs.autocontinueToggle) dom.inputs.autocontinueToggle.checked=settings.autoContinue;
    if (dom.inputs.shuffleToggle) dom.inputs.shuffleToggle.checked=settings.shuffle;
    if (dom.inputs.mentalShuffleToggle) dom.inputs.mentalShuffleToggle.checked=settings.mentalShuffle;
    if (dom.inputs.scopeSelect) dom.inputs.scopeSelect.value=settings.scope;
    if (dom.inputs.mentalScopeSelect) dom.inputs.mentalScopeSelect.value=settings.mentalScope;
    if (dom.inputs.difficultySelect) dom.inputs.difficultySelect.value=settings.difficulty;
    if (dom.inputs.unlimitedToggle) dom.inputs.unlimitedToggle.checked=settings.unlimitedMode;
    if (dom.inputs.mcqToggle) dom.inputs.mcqToggle.checked=settings.mcqMode;
    if (dom.settings.settingsMcqChoices) dom.settings.settingsMcqChoices.value=settings.mcqChoicesCount.toString();
    if (dom.settings.settingsAdaptive) dom.settings.settingsAdaptive.checked=settings.adaptive;
    if (settings.perfMaster){
        applyPerformanceMaster(true);
    }
    else{
        applyWaveBackground(settings.perfWave);
        applyBlurEffects(settings.perfBlur);
        applyLivePreview(settings.perfPreview);
        applyAnimations(settings.perfAnimations);
    }
    applyFPSCap(settings.fpsCap);
}
export function resetSettings():void{
    if (dom.settings.settingsTheme) dom.settings.settingsTheme.value="system";
    if (dom.settings.settingsDefaultMode) dom.settings.settingsDefaultMode.value="single";
    if (dom.settings.settingsAutoContinue) dom.settings.settingsAutoContinue.checked=false;
    if (dom.settings.settingsShuffle) dom.settings.settingsShuffle.checked=false;
    if (dom.settings.settingsScope) dom.settings.settingsScope.value="simple";
    if (dom.settings.settingsDifficulty) dom.settings.settingsDifficulty.value="medium";
    if (dom.settings.settingsTimer) dom.settings.settingsTimer.value="30";
    if (dom.settings.settingsMaxQuestions) dom.settings.settingsMaxQuestions.value="5";
    if (dom.settings.settingsFont) dom.settings.settingsFont.value="default";
    if (dom.settings.settingsTextScale) dom.settings.settingsTextScale.value="normal";
    if (dom.settings.settingsHighContrast) dom.settings.settingsHighContrast.checked=false;
    if (dom.settings.settingsMentalVariant) dom.settings.settingsMentalVariant.value="focus";
    if (dom.settings.settingsCompetitionPreset) dom.settings.settingsCompetitionPreset.value="uil";
    if (dom.inputs.mentalVariantSelect) dom.inputs.mentalVariantSelect.value="focus";
    if (dom.inputs.mentalCompetitionPreset) dom.inputs.mentalCompetitionPreset.value="uil";
    if (dom.settings.settingsPerfMaster) dom.settings.settingsPerfMaster.checked=false;
    if (dom.settings.settingsPerfWave) dom.settings.settingsPerfWave.checked=true;
    if (dom.settings.settingsPerfBlur) dom.settings.settingsPerfBlur.checked=true;
    if (dom.settings.settingsPerfPreview) dom.settings.settingsPerfPreview.checked=true;
    if (dom.settings.settingsPerfAnimations) dom.settings.settingsPerfAnimations.checked=true;
    if (dom.settings.settingsFpsCap) dom.settings.settingsFpsCap.value="0";
    if (dom.settings.settingsNotifications) dom.settings.settingsNotifications.checked=true;
    if (dom.settings.settingsAutoCheckDelay) dom.settings.settingsAutoCheckDelay.value="800";
    if (dom.settings.settingsDecimalPlaces) dom.settings.settingsDecimalPlaces.value="2";
    if (dom.settings.settingsSound) dom.settings.settingsSound.checked=false;
    if (dom.settings.settingsVibration) dom.settings.settingsVibration.checked=false;
    if (dom.inputs.unlimitedToggle) dom.inputs.unlimitedToggle.checked=false;
    if (dom.inputs.mcqToggle) dom.inputs.mcqToggle.checked=false;
    if (dom.inputs.mentalScopeSelect) dom.inputs.mentalScopeSelect.value="simple";
    if (dom.inputs.mentalShuffleToggle) dom.inputs.mentalShuffleToggle.checked=false;
    if (dom.settings.settingsMcqChoices) dom.settings.settingsMcqChoices.value="4";
    if (dom.settings.settingsAdaptive) dom.settings.settingsAdaptive.checked=true;
    saveSettings();
}
export function openSettings():void{
    settingsSnapshot=JSON.stringify(settings);
    loadSettings();
    if (dom.modals.settingsModal){ dom.modals.settingsModal.classList.remove("hidden"); dom.modals.settingsModal.classList.add("show"); }
}
export function closeSettings():void{
    settingsLoadToken++;
    if (dom.modals.settingsModal){ dom.modals.settingsModal.classList.remove("show"); dom.modals.settingsModal.classList.add("hidden"); }
}
/**
 * Closes the dialog and discards every unsaved preview by refilling from the
 * stored document. Preview controls apply immediately, so closing without this
 * left a discarded theme or font live.
 */
export function cancelSettings():void{
    settingsLoadToken++;
    if(settingsSnapshot){
        settings={...settings, ...JSON.parse(settingsSnapshot) as typeof settings};
        settingsSnapshot=null;
        fillControls();
        applySettingsToApp().catch((err:unknown)=>console.error("cancelSettings failed:",err));
        applyPersistenceVisibility();
    }
    closeSettings();
}
export function applyTheme(theme:"light"|"dark"):void{
    let root=document.documentElement;
    if (theme==="dark"){
        root.classList.add("dark");
        root.classList.remove("light");
    }
    else{
        root.classList.add("light");
        root.classList.remove("dark");
    }
    updateThemeIcon(settings.theme as "system"|"dark"|"light");
    updateMathJaxColors();
    if (dom.appWindow){
        dom.appWindow.setTheme(theme).catch(err=>console.log("Failed to set window theme:",err));
    }
}
export function applyFont(font:string):void{
    document.body.classList.remove("font-opendyslexic");
    if (font==="opendyslexic"){
        document.body.classList.add("font-opendyslexic");
    }
}
/**
 * Applies the learner's display preferences: the text scale and the high
 * contrast palette. Both live on the root element so every surface, including
 * dialogs rendered after the setting changed, reads the same decision.
 */
export function applyDisplayPreferences():void{
    let root=document.documentElement;
    root.dataset.textScale=settings.textScale;
    root.classList.toggle("high-contrast",settings.highContrast);
}
/**
 * Reports whether a topic is starred.
 *
 * @param topicId - The topic to test.
 * @returns True when the learner has starred it.
 */
export function isFavorite(topicId:string):boolean{
    return settings.favorites.indexOf(topicId)>=0;
}
/**
 * Stars or unstars a topic, persisting the choice through the settings store.
 *
 * @param topicId - The topic to toggle.
 * @returns True when the topic is now starred.
 */
export function toggleFavorite(topicId:string):boolean{
    if(!topicId) return false;
    let starred=isFavorite(topicId);
    settings.favorites=starred?settings.favorites.filter(id=>id!==topicId):[...settings.favorites,topicId];
    setFavoriteIds(settings.favorites);
    saveSettings(false);
    return !starred;
}
export function applyWaveBackground(enabled:boolean):void{
    let wave=document.getElementById("wave-container");
    if (wave) wave.classList.toggle("hidden", !enabled);
}
export function applyBlurEffects(enabled:boolean):void{
    let root=document.documentElement;
    if (enabled) root.classList.remove("no-blur");
    else root.classList.add("no-blur");
}
export function applyLivePreview(enabled:boolean):void{
    if (dom.displays.previewDiv) dom.displays.previewDiv.classList.toggle("hidden", !enabled);
}
export function applyAnimations(enabled:boolean):void{
    let root=document.documentElement;
    if (enabled) root.classList.remove("reduce-motion");
    else root.classList.add("reduce-motion");
}
export function applyFPSCap(value:number):void{
    let wave=document.querySelector(".liquid-bg") as HTMLElement;
    if (wave){
        if (value>0){
            let baseFlow=18;
            let baseDrift=[22,19,26];
            let scale=60/value;
            wave.style.animationDuration=
                (baseFlow*scale)+"s, "+
                (baseDrift[0]*scale)+"s, "+
                (baseDrift[1]*scale)+"s";
        }
        else{
            wave.style.animationDuration="";
        }
    }
}
export function applyPerformanceMaster(enabled:boolean):void{
    if (enabled){
        applyWaveBackground(false);
        applyBlurEffects(false);
        applyLivePreview(false);
        applyAnimations(false);
    }
    else{
        applyWaveBackground(settings.perfWave);
        applyBlurEffects(settings.perfBlur);
        applyLivePreview(settings.perfPreview);
        applyAnimations(settings.perfAnimations);
    }
}
async function updateMathJaxColors():Promise<void>{
    if(!window.MathJax||!window.MathJax.typesetPromise)return;
    try{
        if(window.MathJax.startup&&window.MathJax.startup.promise){
            await window.MathJax.startup.promise;
        }
        await window.MathJax.typesetPromise();
    }
    catch(err){
        console.log("MathJax re-render error:",err);
    }
}
/**
 * Grades a typed answer, in every build. This is the one function that decides.
 *
 * The desktop build used to ask the Rust `check_math` command first and fall
 * back to this function only when Rust said no. Two checkers meant the same
 * question could be graded differently depending on which build asked, and the
 * Rust one could not read a fraction, a LaTeX fraction or an expression at all.
 * Grading runs once per answer, so nothing was ever bought by the second
 * checker, and this one already reads every form the app can print. `check_math`
 * is still a registered command and is still callable; nothing grades through it.
 *
 * @param userInput - What the learner typed.
 * @param correct - The answer key.
 * @param alternate - An equivalent spelling of the key, if the topic has one.
 * @param expectedFormat - The prompt's stated format, whose precision decides the tolerance.
 * @returns True when the answer is right.
 */
export async function isAnswerCorrect(userInput:string,correct:string,alternate?:string,expectedFormat?:string):Promise<boolean>{
    function prepareForEval(expr:string):string{
        // log is base 10 in this curriculum and ln is the natural log. Mapping
        // every log to log10 keeps the two apart, where mathjs would read log as
        // the natural log and equate them.
        return expr.replace(/\\?π/g,"pi").replace(/\\?θ/g,"theta").replace(/[°˚]|deg(rees?)?/g,"").replace(/rad(ians?)?/g,"").replace(/\blog\b/g,"log10").replace(/\s+/g,"");
    }
    async function evaluateExpression(expr:string):Promise<number|null>{
        try{
            let cleaned=prepareForEval(expr);
            let result=(await ensureMathjs()).evaluate(cleaned);
            if (typeof result==="number"&&!isNaN(result)){
                return result;
            }
            return null;
        }
        catch{
            return null;
        }
    }
    /**
     * The tolerance a key at this precision can defend. A key printed to two
     * decimal places cannot distinguish 2.30 from 2.304, while a key printed to
     * four can. The global setting only supplies a default when the key itself
     * carries no decimal; it is clamped so a stored or hand-edited value cannot
     * widen the band.
     *
     * @param key - The key, already out of LaTeX.
     * @param format - The prompt's expected format, when the generator named one.
     * @returns The half-unit band at the key's precision, or zero for an exact answer.
     */
    function toleranceFor(key:string,format?:string):number{
        if((format!==undefined&&/exact|surd|symbolic|expression|fraction|in terms of/i.test(format))||/[a-df-z]/i.test(key)) return 0;
        // A prompt that states a precision is the one the learner was asked to
        // round to; the key may hold more digits than that, and 2.30 has to match
        // a key of 2.304 when the question asked for two decimal places.
        let asked=format===undefined?null:format.match(/(\d+)\s*decimal places?/i);
        if(asked){
            return 0.5*Math.pow(10,-Math.min(6,Math.max(0,Number(asked[1]))));
        }
        let decimals=key.match(/\.(\d+)/);
        let places=decimals?Math.min(6,decimals[1].length):0;
        if(places===0){
            let configured=Number(settings.decimalPlaces);
            places=Number.isFinite(configured)?Math.min(6,Math.max(0,Math.floor(configured))):2;
        }
        return 0.5*Math.pow(10,-places);
    }
    let tolerance=toleranceFor(latexToPlain(correct),expectedFormat);
    let trimmedInput=userInput.trim();
    if (!trimmedInput) return false;
    // The key and the alternate are rewritten out of LaTeX before anything
    // compares them, because a fraction, its LaTeX spelling and the decimal it
    // denotes are one answer and a generator is free to print whichever of them
    // it likes. The learner's own text goes through the same rewrite so that a
    // pasted expression is read the same way as the key it is compared to.
    let answerText=latexToPlain(trimmedInput);
    let key=latexToPlain(correct);
    let alt=alternate===undefined?undefined:latexToPlain(alternate);
    // Exact rational comparison runs before evaluation, because "14/3" evaluates
    // to nothing while "28/6" evaluates to a float, and a learner who writes the
    // fraction they were asked for must not be marked wrong for writing a fraction.
    let userExact=canonicalNumeric(answerText);
    if (userExact===canonicalNumeric(key)) return true;
    if (alt&&userExact===canonicalNumeric(alt)) return true;
    let userNum=await evaluateExpression(answerText);
    if (userNum!==null){
        let correctNum=await evaluateExpression(key);
        if (correctNum!==null){
            if (Math.abs(userNum-correctNum)<=tolerance) return true;
        }
        if (alt){
            let altNum=await evaluateExpression(alt);
            if (altNum!==null){
                if (Math.abs(userNum-altNum)<=tolerance) return true;
            }
        }
    }
    function normalizeSymbolic(input:string):string{
        return input.replace(/\s+/g,"").toLowerCase()
            .replace(/\\?π/g,"pi")
            .replace(/\\?θ/g,"theta")
            .replace(/[°˚]|deg(rees?)?/g,"")
            .replace(/rad(ians?)?/g,"")
            .replace(/\blog\b/g,"log10");
    }
    let userSym=normalizeSymbolic(answerText);
    let correctSym=normalizeSymbolic(key);
    if (userSym===correctSym) return true;
    if (alt){
        let altSym=normalizeSymbolic(alt);
        if (userSym===altSym) return true;
    }
    // The simple comparison that used to sit here (spaces removed and
    // lower-cased) could only ever agree when the normalized comparison above
    // already had: normalizeSymbolic applies that same rewrite first.
    return false;
}

/**
 * @file update-manifest.js
 * @description Generates the Tauri updater manifest (latest.json) from the signed artifacts attached to a GitHub release.
 */
import{existsSync,readFileSync,readdirSync,writeFileSync}from"node:fs";
import{join,resolve}from"node:path";
import{pathToFileURL}from"node:url";
let defaultRepository="richie-rich90454/RandMatQuGeA";
let macosRules=[
    {suffix:"-macos-intel.app.tar.gz",platforms:["darwin-x86_64-app","darwin-x86_64"]},
    {suffix:"-macos-arm.app.tar.gz",platforms:["darwin-aarch64-app","darwin-aarch64"]}
];
/**
 * An error raised when a release cannot produce a valid updater manifest.
 */
export class ManifestError extends Error{
    /**
     * @param{string} message - What is wrong with the manifest or its inputs.
     */
    constructor(message){
        super(message);
        this.name="ManifestError";
    }
}
/**
 * Maps a release asset name to the updater target keys it can serve.
 * @param{string} fileName - The asset file name, without a directory.
 * @returns{string[]} The target keys, or an empty array when the asset is not an updater payload.
 */
export function platformEntriesForAsset(fileName){
    if (fileName.endsWith("_x64-setup.exe")) return["windows-x86_64-nsis","windows-x86_64"];
    if (fileName.endsWith("_amd64.AppImage")) return["linux-x86_64-appimage","linux-x86_64"];
    if (fileName.endsWith("_amd64.deb")) return["linux-x86_64-deb"];
    for (let rule of macosRules){
        if (fileName.endsWith(rule.suffix)) return rule.platforms.slice();
    }
    return[];
}
/**
 * Builds the updater manifest from signed release assets.
 * @param{{tag: string, version: string, notes?: string, pubDate?: string, repository?: string, assets: Array<{name: string, signature?: string}>}} input - Release metadata and the signature contents of each asset.
 * @returns{{version: string, notes: string, pub_date?: string, platforms: Record<string, {signature: string, url: string}>}} The manifest Tauri reads; pub_date is omitted unless it is a valid timestamp.
 */
export function buildManifest(input){
    if (!input||typeof input.tag!=="string"||input.tag.length===0) throw new ManifestError("A release tag is required");
    if (typeof input.version!=="string"||input.version.length===0) throw new ManifestError("A release version is required");
    let repository=input.repository||defaultRepository;
    let baseUrl="https://github.com/"+repository+"/releases/download/"+input.tag+"/";
    let platforms={};
    for (let asset of input.assets||[]){
        let targets=platformEntriesForAsset(asset.name);
        if (targets.length===0) throw new ManifestError(`Unknown artifact ${asset.name}`);
        if (asset.signature===undefined) throw new ManifestError(`Missing signature for ${asset.name}`);
        for (let target of targets){
            platforms[target]={signature:asset.signature,url:baseUrl+asset.name};
        }
    }
    let manifest={version:input.version,notes:input.notes||"",platforms};
    let pubDate=input.pubDate||"";
    // Tauri deserializes pub_date as an RFC 3339 timestamp and rejects the whole
    // manifest when it is empty, so an unusable date is left out entirely.
    if (pubDate.length>0&&!Number.isNaN(Date.parse(pubDate))) manifest.pub_date=pubDate;
    return manifest;
}
/**
 * Checks that every target implied by the release is present and points at a released asset with a signature.
 * @param{{platforms: Record<string, {signature: string, url: string}>}} manifest - The manifest to check.
 * @param{string[]} assetNames - The asset file names attached to the release.
 * @returns{void}
 */
export function assertManifest(manifest,assetNames){
    if (!manifest||!manifest.platforms) throw new ManifestError("A manifest with platforms is required");
    if (Object.keys(manifest.platforms).length===0) throw new ManifestError("A manifest must name at least one platform");
    let released=new Set(assetNames);
    for (let name of assetNames){
        for (let target of platformEntriesForAsset(name)){
            if (!manifest.platforms[target]) throw new ManifestError(`Missing required platform ${target}`);
        }
    }
    for (let target of Object.keys(manifest.platforms)){
        let entry=manifest.platforms[target];
        if (typeof entry.signature!=="string"||entry.signature.trim().length===0) throw new ManifestError(`Platform ${target} has an empty signature`);
        let asset=entry.url.split("/").pop()||"";
        if (!released.has(asset)) throw new ManifestError(`Platform ${target} points at ${asset}, which is not in the release`);
    }
}
/**
 * Parses the command-line arguments for the manifest generator.
 * @param{string[]} argv - The arguments after the script name.
 * @returns{{directory: string, tag: string, version: string, notesFile: string|null, out: string}} The resolved options.
 */
export function parseCliArgs(argv){
    let options={directory:null,tag:null,version:null,notesFile:null,out:"latest.json"};
    let valueFlags={"--tag":"tag","--version":"version","--notes":"notesFile","--out":"out"};
    for (let i=0;i<argv.length;i++){
        let arg=argv[i];
        if (arg.startsWith("--")){
            let key=valueFlags[arg];
            if (!key) throw new ManifestError(`Unknown option ${arg}`);
            let value=argv[i+1];
            if (value===undefined||value.startsWith("--")) throw new ManifestError(`Option ${arg} needs a value`);
            options[key]=value;
            i++;
        }
        else if (options.directory===null) options.directory=arg;
        else throw new ManifestError(`Unexpected argument ${arg}`);
    }
    if (!options.directory) throw new ManifestError("An artifact directory is required");
    if (!options.tag) throw new ManifestError("--tag is required");
    if (!options.version) options.version=options.tag.replace(/^v/,"");
    return options;
}
/**
 * Walks a directory of downloaded release artifacts and keeps every updater payload, or any file with a ".sig" companion.
 * @param{string} directory - The directory of downloaded release artifacts.
 * @param{string} [out] - The manifest path to skip, so a previous run's output is never treated as an asset.
 * @returns{Array<{name: string, signature: string|undefined}>} The assets, with undefined signatures where a ".sig" file is missing.
 */
export function collectAssets(directory,out){
    let outPath=resolve(out||"latest.json");
    let assets=[];
    let walk=(current)=>{
        let entries=readdirSync(current,{withFileTypes:true});
        for (let entry of entries){
            let filePath=join(current,entry.name);
            if (entry.isDirectory()){
                walk(filePath);
                continue;
            }
            if (!entry.isFile()) continue;
            if (entry.name.endsWith(".sig")) continue;
            if (resolve(filePath)===outPath) continue;
            let signaturePath=filePath+".sig";
            let hasSignature=existsSync(signaturePath);
            if (platformEntriesForAsset(entry.name).length===0&&!hasSignature) continue;
            let signature=hasSignature?readFileSync(signaturePath,"utf8").trim():undefined;
            assets.push({name:entry.name,signature});
        }
    };
    walk(directory);
    return assets;
}
/**
 * Runs the generator and writes latest.json, setting a non-zero exit code on failure.
 * @param{string[]} argv - The arguments after the script name.
 * @returns{void}
 */
function runCli(argv){
    try{
        let options=parseCliArgs(argv);
        let assets=collectAssets(options.directory,options.out);
        let notes=options.notesFile?readFileSync(options.notesFile,"utf8"):"";
        let manifest=buildManifest({tag:options.tag,version:options.version,notes,pubDate:new Date().toISOString(),assets});
        assertManifest(manifest,assets.map(asset=>asset.name));
        writeFileSync(options.out,JSON.stringify(manifest,null,2)+"\n");
        let targets=Object.keys(manifest.platforms);
        console.log(`Wrote ${options.out} for ${manifest.version} with ${targets.length} platforms`);
        for (let target of targets) console.log(`  ${target}`);
    }
    catch(error){
        let message=error instanceof Error?error.message:String(error);
        console.error(`update-manifest: ${message}`);
        process.exitCode=1;
    }
}
let isMain=process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href;
if (isMain) runCli(process.argv.slice(2));

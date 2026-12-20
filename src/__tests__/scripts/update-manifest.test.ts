/**
 * @file update-manifest.test.ts
 * @description Covers the release manifest generator, its target mapping and its command-line parsing.
 */
import{describe,it,expect,afterEach}from"vitest";
// @ts-ignore - the unit project does not load Node's global types
import{mkdirSync,mkdtempSync,rmSync,writeFileSync}from"node:fs";
// @ts-ignore - the unit project does not load Node's global types
import{tmpdir}from"node:os";
// @ts-ignore - the unit project does not load Node's global types
import{join}from"node:path";
// @ts-ignore - update-manifest.js is plain ESM JavaScript outside the TypeScript project
import{ManifestError,platformEntriesForAsset,buildManifest,assertManifest,parseCliArgs,collectAssets}from"../../../scripts/update-manifest.js";
let tag="v3.0.0";
let windowsAsset="RandMatQuGeA_3.0.0_x64-setup.exe";
let appImageAsset="RandMatQuGeA_3.0.0_amd64.AppImage";
let debAsset="RandMatQuGeA_3.0.0_amd64.deb";
let macIntelAsset="RandMatQuGeA.app-macos-intel.app.tar.gz";
let macArmAsset="RandMatQuGeA.app-macos-arm.app.tar.gz";
function signedAssets(){
    return[
        {name:windowsAsset,signature:"windows-sig"},
        {name:appImageAsset,signature:"appimage-sig"},
        {name:debAsset,signature:"deb-sig"},
        {name:macIntelAsset,signature:"intel-sig"},
        {name:macArmAsset,signature:"arm-sig"}
    ];
}
function manifestFor(assets: Array<{name: string, signature?: string}>){
    return buildManifest({tag,version:"3.0.0",notes:"Release notes",pubDate:"2026-12-19T00:00:00Z",assets});
}
let tempDirs: string[]=[];
function makeTempDir(): string{
    let dir=mkdtempSync(join(tmpdir(),"update-manifest-"));
    tempDirs.push(dir);
    return dir;
}
afterEach(()=>{
    for (let dir of tempDirs) rmSync(dir,{recursive:true,force:true});
    tempDirs=[];
});
describe("platformEntriesForAsset",()=>{
    it("maps the Windows NSIS installer to the installer and generic targets",()=>{
        expect(platformEntriesForAsset(windowsAsset)).toEqual(["windows-x86_64-nsis","windows-x86_64"]);
    });
    it("maps the Linux AppImage to the AppImage and generic targets",()=>{
        expect(platformEntriesForAsset(appImageAsset)).toEqual(["linux-x86_64-appimage","linux-x86_64"]);
    });
    it("maps the Linux deb to its own target",()=>{
        expect(platformEntriesForAsset(debAsset)).toEqual(["linux-x86_64-deb"]);
    });
    it("maps the Intel macOS archive to the app and generic targets",()=>{
        expect(platformEntriesForAsset(macIntelAsset)).toEqual(["darwin-x86_64-app","darwin-x86_64"]);
    });
    it("maps the Apple silicon macOS archive to the app and generic targets",()=>{
        expect(platformEntriesForAsset(macArmAsset)).toEqual(["darwin-aarch64-app","darwin-aarch64"]);
    });
    it("returns no targets for an unknown asset",()=>{
        expect(platformEntriesForAsset("SHA256SUMS")).toEqual([]);
    });
});
describe("buildManifest",()=>{
    it("builds a GitHub release URL for every platform",()=>{
        let manifest=manifestFor([{name:windowsAsset,signature:"windows-sig"}]);
        expect(manifest.platforms["windows-x86_64"].url).toBe("https://github.com/richie-rich90454/RandMatQuGeA/releases/download/v3.0.0/RandMatQuGeA_3.0.0_x64-setup.exe");
        expect(manifest.platforms["windows-x86_64-nsis"].url).toBe("https://github.com/richie-rich90454/RandMatQuGeA/releases/download/v3.0.0/RandMatQuGeA_3.0.0_x64-setup.exe");
    });
    it("copies one signature into every target the asset serves",()=>{
        let manifest=manifestFor([{name:macArmAsset,signature:"arm-sig"}]);
        expect(manifest.platforms["darwin-aarch64-app"].signature).toBe("arm-sig");
        expect(manifest.platforms["darwin-aarch64"].signature).toBe("arm-sig");
    });
    it("keeps the version, notes and publication date",()=>{
        let manifest=manifestFor([]);
        expect(manifest.version).toBe("3.0.0");
        expect(manifest.notes).toBe("Release notes");
        expect(manifest.pub_date).toBe("2026-12-19T00:00:00Z");
    });
    it("omits pub_date when no date is given",()=>{
        let manifest=buildManifest({tag,version:"3.0.0",assets:[]});
        expect("pub_date" in manifest).toBe(false);
    });
    it("omits pub_date when the date is not a valid timestamp",()=>{
        let manifest=buildManifest({tag,version:"3.0.0",pubDate:"yesterday",assets:[]});
        expect("pub_date" in manifest).toBe(false);
    });
    it("throws when an asset has no signature",()=>{
        expect(()=>manifestFor([{name:windowsAsset}])).toThrow(ManifestError);
    });
    it("throws on an unknown artifact",()=>{
        expect(()=>manifestFor([{name:"SHA256SUMS",signature:"x"}])).toThrow(ManifestError);
    });
});
describe("assertManifest",()=>{
    it("accepts a manifest that covers every released asset",()=>{
        let assets=signedAssets();
        let manifest=manifestFor(assets);
        expect(()=>assertManifest(manifest,assets.map(asset=>asset.name))).not.toThrow();
    });
    it("rejects a platform entry with an empty signature",()=>{
        let manifest=manifestFor([{name:windowsAsset,signature:"windows-sig"}]);
        manifest.platforms["windows-x86_64"].signature="";
        expect(()=>assertManifest(manifest,[windowsAsset])).toThrow(ManifestError);
    });
    it("rejects a URL whose asset is not in the release",()=>{
        let manifest=manifestFor([{name:windowsAsset,signature:"windows-sig"}]);
        expect(()=>assertManifest(manifest,["some-other.exe"])).toThrow(ManifestError);
    });
    it("rejects a manifest that is missing a required target",()=>{
        let manifest=manifestFor([{name:windowsAsset,signature:"windows-sig"}]);
        delete manifest.platforms["windows-x86_64"];
        expect(()=>assertManifest(manifest,[windowsAsset])).toThrow(ManifestError);
    });
});
describe("collectAssets",()=>{
    it("walks subdirectories and pairs every payload with its signature",()=>{
        let dir=makeTempDir();
        let nested=join(dir,"nsis");
        mkdirSync(nested,{recursive:true});
        writeFileSync(join(nested,windowsAsset),"installer");
        writeFileSync(join(nested,windowsAsset+".sig"),"windows-sig\n");
        expect(collectAssets(dir,join(dir,"latest.json"))).toEqual([{name:windowsAsset,signature:"windows-sig"}]);
    });
    it("ignores files that are not updater payloads",()=>{
        let dir=makeTempDir();
        writeFileSync(join(dir,"RandMatQuGeA_3.0.0_aarch64.dmg"),"dmg");
        writeFileSync(join(dir,"SHA256SUMS"),"hash");
        expect(collectAssets(dir,join(dir,"latest.json"))).toEqual([]);
    });
    it("keeps a recognized payload without a signature so the manifest step fails",()=>{
        let dir=makeTempDir();
        writeFileSync(join(dir,windowsAsset),"installer");
        let assets=collectAssets(dir,join(dir,"latest.json"));
        expect(assets).toEqual([{name:windowsAsset,signature:undefined}]);
        expect(()=>manifestFor(assets)).toThrow(ManifestError);
    });
    it("skips an existing manifest named by the output path",()=>{
        let dir=makeTempDir();
        writeFileSync(join(dir,"latest.json"),"{}");
        writeFileSync(join(dir,"latest.json.sig"),"old-sig");
        expect(collectAssets(dir,join(dir,"latest.json"))).toEqual([]);
    });
});
describe("parseCliArgs",()=>{
    it("parses every option",()=>{
        let options=parseCliArgs(["artifacts","--tag","v3.0.0","--version","3.0.0","--notes","notes.md","--out","out/latest.json"]);
        expect(options).toEqual({directory:"artifacts",tag:"v3.0.0",version:"3.0.0",notesFile:"notes.md",out:"out/latest.json"});
    });
    it("derives the version from the tag and defaults the output",()=>{
        let options=parseCliArgs(["artifacts","--tag","v3.0.0"]);
        expect(options.version).toBe("3.0.0");
        expect(options.out).toBe("latest.json");
        expect(options.notesFile).toBeNull();
    });
    it("rejects an unknown option",()=>{
        expect(()=>parseCliArgs(["artifacts","--tag","v3.0.0","--bogus","x"])).toThrow(ManifestError);
    });
    it("rejects an option without a value",()=>{
        expect(()=>parseCliArgs(["artifacts","--tag"])).toThrow(ManifestError);
    });
    it("rejects a missing directory",()=>{
        expect(()=>parseCliArgs(["--tag","v3.0.0"])).toThrow(ManifestError);
    });
    it("rejects a missing tag",()=>{
        expect(()=>parseCliArgs(["artifacts"])).toThrow(ManifestError);
    });
});

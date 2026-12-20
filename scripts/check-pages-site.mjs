/**
 * @file check-pages-site.mjs
 * @description Validates the assembled GitHub Pages artifact: the app is mounted
 * at the app base and the VitePress docs at the docs base, and every local asset
 * or page reference resolves to a file inside the artifact.
 */
import{existsSync,readFileSync,readdirSync,statSync}from"node:fs";
import{join,resolve,sep}from"node:path";
import{posix}from"node:path";

let [siteArg="_site",appBase="/RandMatQuGeA/",docsBase="/RandMatQuGeA/docs/"]=process.argv.slice(2);
let siteDir=resolve(siteArg);
let errors=[];
function fail(message){
    errors.push(message);
}
function normalizeBase(base){
    let value=base.startsWith("/")?base:"/"+base;
    return value.endsWith("/")?value:value+"/";
}
appBase=normalizeBase(appBase);
docsBase=normalizeBase(docsBase);
if(!docsBase.startsWith(appBase)) fail(`docs base ${docsBase} must sit under the app base ${appBase}`);
function walk(dir,out=[]){
    for(let entry of readdirSync(dir)){
        let full=join(dir,entry);
        if(statSync(full).isDirectory()) walk(full,out);
        else out.push(full);
    }
    return out;
}
function relPath(full){
    return full.slice(siteDir.length+1).split(sep).join("/");
}
function isFileAt(rel){
    let target=resolve(siteDir,...rel.split("/"));
    if(target!==siteDir&&!target.startsWith(siteDir+sep)) return false;
    return existsSync(target)&&statSync(target).isFile();
}
function resolveRelative(rel){
    let clean=rel.replace(/^\/+/,"");
    if(clean.length===0) clean="index.html";
    else if(clean.endsWith("/")) clean+="index.html";
    let candidates=[clean];
    if(posix.extname(clean)==="") candidates.push(clean+".html",clean+"/index.html");
    for(let candidate of candidates){
        if(isFileAt(candidate)) return candidate;
    }
    return null;
}
function localReference(raw,fromFile,attr,allowFontFallback=false){
    if(!raw) return;
    let value=raw.trim();
    if(value.length===0||value.startsWith("#")) return;
    if(/^(?:https?:)?\/\//i.test(value)||/^(?:data|mailto|tel|javascript|blob):/i.test(value)) return;
    let pathPart=value.split("#")[0].split("?")[0];
    if(!pathPart) return;
    try{
        pathPart=decodeURIComponent(pathPart);
    }
    catch{
        fail(`${fromFile}: invalid URL encoding in ${attr}="${raw}"`);
        return;
    }
    let rel=null;
    if(pathPart.startsWith("/")){
        if(pathPart===appBase.slice(0,-1)){
            rel="";
        }
        else if(pathPart.startsWith(appBase)){
            rel=pathPart.slice(appBase.length);
        }
        else{
            fail(`${fromFile}: ${attr}="${raw}" is outside the app base ${appBase}`);
            return;
        }
    }
    else{
        rel=posix.normalize(posix.join(posix.dirname(fromFile),pathPart));
        if(rel.startsWith("..")){
            fail(`${fromFile}: ${attr}="${raw}" escapes ${siteDir}`);
            return;
        }
    }
    if(resolveRelative(rel)===null){
        // A font-face src list may include woff/ttf fallbacks for older engines
        // beside the woff2 the build ships. The optional fallback is fine when
        // its woff2 sibling exists; any other missing reference is not.
        if(allowFontFallback&&/\.(?:woff|ttf)$/i.test(rel)&&resolveRelative(rel.replace(/\.(?:woff|ttf)$/i,".woff2"))!==null) return;
        fail(`${fromFile}: ${attr}="${raw}" does not resolve to a file in the artifact`);
    }
}
function checkHtml(rel){
    let text=readFileSync(join(siteDir,...rel.split("/")),"utf8");
    let refs=0;
    for(let match of text.matchAll(/(?:href|src)="([^"]*)"/g)){
        refs++;
        localReference(match[1],rel,match[0].startsWith("href")?"href":"src");
    }
    return refs;
}
function checkCss(rel){
    let text=readFileSync(join(siteDir,...rel.split("/")),"utf8").replace(/\/\*[\s\S]*?\*\//g,"");
    let refs=0;
    for(let match of text.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]+))\s*\)/g)){
        refs++;
        localReference(match[1]??match[2]??match[3]??"",rel,"url",true);
    }
    return refs;
}
for(let required of ["index.html","404.html","docs/index.html",".nojekyll"]){
    if(!isFileAt(required)) fail(`missing required Pages file ${required}`);
}
if(errors.length===0){
    let appHtml=readFileSync(join(siteDir,"index.html"),"utf8");
    let docsHtml=readFileSync(join(siteDir,"docs","index.html"),"utf8");
    if(!appHtml.includes(appBase+"assets/")&&!appHtml.includes(appBase+"index-")){
        fail(`app index.html does not reference assets under ${appBase}`);
    }
    if(!docsHtml.includes(docsBase+"assets/")){
        fail(`docs index.html does not reference assets under ${docsBase}`);
    }
    let files=walk(siteDir);
    let checked=0;
    let htmlCount=0;
    for(let full of files){
        let rel=relPath(full);
        if(rel.endsWith(".html")){
            htmlCount++;
            checked+=checkHtml(rel);
        }
        else if(rel.endsWith(".css")){
            checked+=checkCss(rel);
        }
    }
    if(htmlCount<2) fail("expected at least the app and docs HTML pages");
    if(errors.length===0) console.log(`Pages site OK: ${htmlCount} HTML pages, ${checked} local references checked in ${siteDir}`);
}
if(errors.length>0){
    console.error(`Pages site check failed with ${errors.length} problem(s):`);
    for(let error of errors.slice(0,40)) console.error("  - "+error);
    if(errors.length>40) console.error(`  ... and ${errors.length-40} more`);
    process.exit(1);
}

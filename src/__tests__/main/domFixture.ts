import{vi}from"vitest";
import html from"../../index.html?raw";
const bodyStart=html.indexOf("<body>")+"<body>".length;
const bodyEnd=html.indexOf("</body>");
// The shell is parsed into an inert template and its script elements are
// removed through the DOM. A regex over the raw string cannot see `</script >`
// or nested variants, which is exactly what CodeQL flags.
function withoutScripts(source: string): string{
    let template=document.createElement("template");
    template.innerHTML=source;
    for(let script of Array.from(template.content.querySelectorAll("script"))){
        script.remove();
    }
    return template.innerHTML;
}
const bodyHtml=withoutScripts(html.slice(bodyStart,bodyEnd));
/**
 * Replaces the document with the real application shell, so listeners and
 * selectors run against the elements the app actually ships rather than a
 * partial mock that can agree with a bug.
 */
export function loadAppDom(): void{
    document.body.innerHTML=bodyHtml;
    document.documentElement.className="";
    document.head.innerHTML="";
}
/**
 * Records the document-level listeners a setup call installs, so a test can
 * invoke the latest handler directly instead of dispatching an event every
 * earlier setup would also answer.
 */
export function captureDocumentListeners(){
    let handlers: Record<string, Array<(event: any)=>any>>={keydown:[],click:[]};
    let spy=vi.spyOn(document,"addEventListener");
    return{
        handlers,
        restore(): void{
            for(let call of spy.mock.calls){
                let type=String(call[0]);
                if(type in handlers) handlers[type].push(call[1] as (event: any)=>any);
            }
            spy.mockRestore();
        }
    };
}

/** @vitest-environment jsdom */
import{describe,it,expect,vi,beforeEach,afterEach}from"vitest";
import{dom}from"../../../main/core/DomRegistry.js";
import{ErrorHandler,getErrorHandler}from"../../../main/core/ErrorHandler.js";
function area():HTMLElement|null{
    return document.getElementById("question-area");
}
function attachArea():HTMLElement{
    let el=document.createElement("div");
    el.id="question-area";
    document.body.appendChild(el);
    dom.invalidateAll();
    return el;
}
function detachArea():void{
    area()?.remove();
    dom.invalidateAll();
}
beforeEach(()=>{
    document.body.innerHTML="";
    dom.invalidateAll();
    vi.spyOn(console,"error").mockImplementation(()=>{});
});
afterEach(()=>{
    detachArea();
    vi.useRealTimers();
    vi.restoreAllMocks();
});
describe("showing an error",()=>{
    it("renders a card with a working retry",()=>{
        attachArea();
        let handler=new ErrorHandler();
        let retry=vi.fn();
        handler.showError("could not load",retry);
        let card=area()?.querySelector(".error-card");
        expect(card).not.toBeNull();
        expect(area()?.querySelector(".error-message")?.textContent).toBe("could not load");
        (area()?.querySelector(".error-retry-btn") as HTMLButtonElement).click();
        expect(retry).toHaveBeenCalledTimes(1);
        expect(handler.getRetryFunction()).toBe(retry);
    });
    it("renders a retry button that does nothing when no retry was given",()=>{
        attachArea();
        let handler=new ErrorHandler();
        handler.showError("nothing to retry",null);
        expect(()=>(area()?.querySelector(".error-retry-btn") as HTMLButtonElement).click()).not.toThrow();
    });
    it("does nothing when the question area is absent",()=>{
        let handler=new ErrorHandler();
        handler.showError("nowhere",null);
        expect(handler.getRetryFunction()).toBeNull();
    });
    it("renders a titled card and wires its retry",()=>{
        attachArea();
        let handler=new ErrorHandler();
        let retry=vi.fn();
        handler.showErrorWithTitle("Generation failed","try again",retry);
        expect(area()?.querySelector(".error-title")?.textContent).toBe("Generation failed");
        (area()?.querySelector(".error-retry-btn") as HTMLButtonElement).click();
        expect(retry).toHaveBeenCalledTimes(1);
    });
    it("renders a titled card whose retry button does nothing without a retry",()=>{
        attachArea();
        let handler=new ErrorHandler();
        handler.showErrorWithTitle("Title","message",null);
        expect(()=>(area()?.querySelector(".error-retry-btn") as HTMLButtonElement).click()).not.toThrow();
    });
    it("skips the titled card when the question area is absent, and when it cannot find its button",()=>{
        let handler=new ErrorHandler();
        handler.showErrorWithTitle("Title","message",null);
        let el=attachArea();
        el.querySelector=()=>null;
        expect(()=>handler.showErrorWithTitle("Title","message",null)).not.toThrow();
    });
});
describe("the error record",()=>{
    it("tracks the last error, the count and the retry function",()=>{
        let handler=new ErrorHandler();
        handler.handleError(new Error("first"));
        handler.handleError("second");
        expect(handler.getLastError()).toBe("second");
        expect(handler.hasError()).toBe(true);
        expect(handler.getErrorCount()).toBe(2);
        handler.resetCount();
        expect(handler.getErrorCount()).toBe(0);
        handler.clearError();
        expect(handler.hasError()).toBe(false);
        expect(handler.getRetryFunction()).toBeNull();
    });
    it("runs a stored retry once and clears it first",()=>{
        let handler=new ErrorHandler();
        let retry=vi.fn(()=>{
            expect(handler.getRetryFunction()).toBeNull();
        });
        handler.showError("failed",retry);
        handler.retry();
        expect(retry).toHaveBeenCalledTimes(1);
        handler.retry();
        expect(retry).toHaveBeenCalledTimes(1);
    });
    it("shares one handler through the accessor",()=>{
        expect(getErrorHandler()).toBe(getErrorHandler());
    });
});
describe("wrappers",()=>{
    it("runs a wrapped call that succeeds and one that fails without rethrowing",()=>{
        let handler=new ErrorHandler();
        expect(handler.wrap(()=>4)).toBe(4);
        expect(handler.wrap(()=>{throw new Error("wrapped");})).toBeUndefined();
        expect(handler.getLastError()).toBe("wrapped");
    });
    it("awaits a wrapped async call that succeeds and one that rejects",async()=>{
        let handler=new ErrorHandler();
        await expect(handler.wrapAsync(async()=>"ok")).resolves.toBe("ok");
        await expect(handler.wrapAsync(async()=>{throw new Error("async wrapped");})).resolves.toBeUndefined();
        expect(handler.getLastError()).toBe("async wrapped");
    });
    it("wraps a synchronous call that succeeds and one that fails",()=>{
        let handler=new ErrorHandler();
        expect(handler.wrapSync(()=>4)).toBe(4);
        expect(handler.wrapSync(()=>{throw new Error("sync");})).toBeUndefined();
        expect(handler.getLastError()).toBe("sync");
    });
    it("falls back only when the call fails",()=>{
        let handler=new ErrorHandler();
        expect(handler.wrapWithFallback(()=>1,9)).toBe(1);
        expect(handler.wrapWithFallback(()=>{throw new Error("fallback");},9)).toBe(9);
        expect(handler.getLastError()).toBe("fallback");
    });
    it("retries until a call succeeds",()=>{
        let handler=new ErrorHandler();
        let calls=0;
        let value=handler.wrapWithRetry(()=>{
            calls++;
            if(calls<3) throw new Error("not yet");
            return "ok";
        },3);
        expect(value).toBe("ok");
        expect(calls).toBe(3);
        expect(handler.getLastError()).toBeNull();
    });
    it("reports the last failure once every retry is spent",()=>{
        let handler=new ErrorHandler();
        let calls=0;
        let value=handler.wrapWithRetry(()=>{
            calls++;
            throw new Error("always");
        },2);
        expect(value).toBeUndefined();
        expect(calls).toBe(3);
        expect(handler.getLastError()).toBe("always");
    });
    it("runs without retries when none are allowed",()=>{
        let handler=new ErrorHandler();
        let calls=0;
        expect(handler.wrapWithRetry(()=>{calls++;throw new Error("once");},0)).toBeUndefined();
        expect(calls).toBe(1);
    });
    it("reports failure without running when the retry budget is negative",()=>{
        let handler=new ErrorHandler();
        let calls=0;
        expect(handler.wrapWithRetry(()=>{calls++;return 1;},-1)).toBeUndefined();
        expect(calls).toBe(0);
        expect(handler.getError()).toBeNull();
    });
});
describe("asynchronous wrappers",()=>{
    it("resolves a value that arrives before the timeout and clears the timer",async()=>{
        vi.useFakeTimers();
        let handler=new ErrorHandler();
        let pending=handler.wrapAsyncWithTimeout(async()=>{
            await new Promise<void>(resolve=>setTimeout(resolve,10));
            return "done";
        },100);
        await vi.advanceTimersByTimeAsync(10);
        await expect(pending).resolves.toBe("done");
        expect(vi.getTimerCount()).toBe(0);
    });
    it("reports a rejection instead of rejecting the caller",async()=>{
        vi.useFakeTimers();
        let handler=new ErrorHandler();
        let pending=handler.wrapAsyncWithTimeout(async()=>{
            throw new Error("async failure");
        },100);
        await vi.advanceTimersByTimeAsync(0);
        await expect(pending).resolves.toBeUndefined();
        expect(handler.getLastError()).toBe("async failure");
    });
    it("answers undefined when the work outlives the timeout",async()=>{
        vi.useFakeTimers();
        let handler=new ErrorHandler();
        let pending=handler.wrapAsyncWithTimeout(()=>new Promise<string>(()=>{}),50);
        await vi.advanceTimersByTimeAsync(50);
        await expect(pending).resolves.toBeUndefined();
        expect(handler.getLastError()).toBeNull();
    });
});

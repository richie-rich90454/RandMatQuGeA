/**
 * @file Parsing helpers that recover the printed numbers from a mental-math DTO,
 * so a test can recompute the answer independently of the generator.
 */
export function binaryParts(latex: string): [number, string, number]{
    let match=latex.match(/(\d+)\s*(\+|-|\\times|\\div)\s*(\d+)/);
    if (!match) throw new Error("No binary expression in: "+latex);
    return[Number(match[1]), match[2], Number(match[3])];
}
export function binaryValue(latex: string): number{
    let[a, op, b]=binaryParts(latex);
    if (op==="+") return a+b;
    if (op==="-") return a-b;
    if (op==="\\times") return a*b;
    return a/b;
}
export function squareBase(latex: string): number{
    let match=latex.match(/(\d+)\^2/);
    if (!match) throw new Error("No square in: "+latex);
    return Number(match[1]);
}
export function percentParts(latex: string): [number, number]{
    let percent=latex.match(/(\d+)\\%/);
    let base=latex.match(/of \\\(\s*(\d+)/);
    if (!percent||!base) throw new Error("No percent question in: "+latex);
    return[Number(percent[1]), Number(base[1])];
}

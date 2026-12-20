/**
 * @file First-order linear systems X' = AX read through their eigenvalues.
 * @description The matrix is printed as its entries and the answer is the
 * eigenvalue list, so the learner has to compute the characteristic polynomial
 * rather than recognize a template. The distinct-real branch builds the matrix
 * from a chosen eigenbasis, the repeated branch is a Jordan block, and the
 * complex branch is a rotation-scaling matrix, so each answer shape really does
 * occur.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{fourOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";

/** The eigenvalue shapes this topic can ask about. */
const BRANCHES=["distinct_real_eigenvalues","repeated_eigenvalue","complex_eigenvalues"];

/**
 * Generates a linear system eigenvalue question.
 *
 * @param difficulty - Widens the eigenvalues when "hard".
 * @param rng - The injected random source.
 * @returns A question whose answer lists the eigenvalues of the printed matrix.
 */
export function generateSystem(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let level=difficulty==="easy"?1:difficulty==="hard"?3:2;
    let branch=BRANCHES[Math.floor(rng()*BRANCHES.length)];
    let a=0;
    let b=0;
    let c=0;
    let d=0;
    let key="";
    let wrong:string[]=[];
    let rungs:string[]=[];
    let steps:string[]=[];
    let misconception="";
    if (branch==="distinct_real_eigenvalues"){
        let lo=randInt(rng, -level, 0);
        if (lo===0) lo=-1;
        let hi=randInt(rng, 1, level+1);
        a=2*lo-hi;
        b=hi-lo;
        c=2*(lo-hi);
        d=2*hi-lo;
        key=`\\lambda_1=${lo},\\ \\lambda_2=${hi}`;
        wrong=[
            `\\lambda_1=${-lo},\\ \\lambda_2=${-hi}`,
            `\\lambda_1=${lo},\\ \\lambda_2=${-hi}`,
            `\\lambda_1=${lo+1},\\ \\lambda_2=${hi+1}`,
            `\\lambda_1=${lo*hi},\\ \\lambda_2=0`
        ];
        rungs=[
            "The eigenvalues solve the characteristic equation det(A - lambda I) = 0.",
            "That equation is lambda squared minus the trace times lambda plus the determinant, so compute the trace and the determinant.",
            "The two roots of that quadratic are the eigenvalues."
        ];
        steps=[
            `The trace is $ ${a+d} $ and the determinant is $ ${a*d-b*c} $.`,
            `So $ \\lambda^2${a+d===0?"":"-("+(a+d)+")"}\\lambda+${a*d-b*c}=0 $, with roots $ ${lo} $ and $ ${hi} $.`,
            `The eigenvalues are $ ${key} $, which is the answer.`
        ];
        misconception="Reading the diagonal entries as the eigenvalues when the matrix is not triangular";
    }
    else if (branch==="repeated_eigenvalue"){
        let lambda=randInt(rng, 1, level+1)*(rng()<0.5?-1:1);
        a=lambda;
        b=1;
        c=0;
        d=lambda;
        key=`\\lambda=${lambda}\\ \\text{(double)}`;
        wrong=[
            `\\lambda=${lambda}\\ \\text{(simple)}`,
            `\\lambda=${-lambda}`,
            `\\lambda=${2*lambda}`,
            `\\lambda=${lambda}\\pm ${Math.abs(lambda)}i`
        ];
        rungs=[
            "The matrix is triangular, so its diagonal entries are already eigenvalues.",
            "Both diagonal entries are the same, so the eigenvalue is repeated.",
            "A repeated eigenvalue still has to be reported as repeated, because the solution gains a factor of t."];
        steps=[
            `The characteristic polynomial is $ (\\lambda-${lambda})^2 $.`,
            `So the only eigenvalue is $ ${lambda} $, with multiplicity two.`,
            `The answer is $ ${key} $.`
        ];
        misconception="Reporting a repeated eigenvalue once, as though it were simple";
    }
    else{
        let alpha=randInt(rng, 1, level+1);
        let beta=randInt(rng, 1, level+1);
        a=alpha;
        b=-beta;
        c=beta;
        d=alpha;
        let imaginary=beta===1?"i":beta+"i";
        key=`\\lambda=${alpha}\\pm ${imaginary}`;
        wrong=[
            `\\lambda=${alpha}\\pm ${beta+1}i`,
            `\\lambda=${-alpha}\\pm ${imaginary}`,
            `\\lambda=${beta}\\pm ${alpha===1?"i":alpha+"i"}`,
            `\\lambda=${alpha}\\pm ${beta}`
        ];
        rungs=[
            "The eigenvalues solve the characteristic equation det(A - lambda I) = 0.",
            "The trace is twice the real part and the determinant is the real part squared plus the imaginary part squared.",
            "A negative discriminant means the roots are a conjugate pair.",
        ];
        steps=[
            `The trace is $ ${a+d} $ and the determinant is $ ${a*d-b*c} $.`,
            `So $ \\lambda^2-${a+d}\\lambda+${a*d-b*c}=0 $, whose discriminant is negative.`,
            `The roots are $ ${key} $, which is the answer.`
        ];
        misconception="Using the off-diagonal entry as the imaginary part without checking the determinant";
    }
    let latex=`Find the eigenvalues of \\( X'=AX \\) where \\( A=\\begin{pmatrix}${a}&${b}\\\\${c}&${d}\\end{pmatrix} \\).`;
    return {
        latex,
        correct: key,
        choices: fourOptions(key, wrong),
        expectedFormat: "Enter the eigenvalues separated by a comma",
        subskill: branch,
        hints: {rungs, concede: "The answer is "+key+". Compute the trace and determinant of the matrix and check that the roots match."},
        solution: steps,
        misconception
    };
}

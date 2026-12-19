/**
 * @file The trapezoidal rule, the error it makes on a convex function, and the
 * estimate it gives from a table of values.
 * @description Every quantity here is an integer or a half-integer, so the keys
 * are exact at two decimal places and nothing is rounded on the way to a printed
 * answer. The error branch is the reason the file exists: a trapezoid on a
 * concave-up function overestimates the integral, and the size of that
 * overestimate is a value the learner can compute exactly rather than a
 * judgement about the picture.
 */
import type{RngFn, QuestionDto}from"../../types/global";
import{numberOptions}from"../shared/Options.js";
import{randInt}from"../shared/Random.js";
import{fmt, roundTo}from"../shared/Numeric.js";
/**
 * Squares a value, which is the integrand every branch uses.
 *
 * @param x - The value.
 * @returns x squared.
 */
function square(x: number): number{
    return x*x;
}
export function generateTrapezoidalRule(difficulty?: string, rng: RngFn=Math.random): QuestionDto{
    let types=["trapezoidal_sum","error_estimate","from_table"];
    let type=types[Math.floor(rng()*types.length)];
    let wide=difficulty==="hard";
    let keyValue=0;
    let wrong:number[]=[];
    let latex="";
    let display="";
    let expectedFormat="Enter a number, rounded to two decimal places";
    let rungs:string[]=[];
    let steps:string[]=[];
    let misconception="";
    switch(type){
        case "trapezoidal_sum":{
            let a=randInt(rng, 1, wide?4:3);
            let dx=randInt(rng, 1, wide?3:2);
            let n=randInt(rng, 2, wide?5:4);
            let b=a+n*dx;
            let xs:number[]=[];
            let heights:number[]=[];
            for(let i=0; i<=n; i++){
                xs.push(a+i*dx);
                heights.push(square(a+i*dx));
            }
            let left=0;
            let right=0;
            for(let i=0; i<n; i++){
                left=left+heights[i]*dx;
                right=right+heights[i+1]*dx;
            }
            let middle=0;
            for(let i=1; i<n; i++) middle=middle+heights[i];
            let bracket=heights[0]+2*middle+heights[n];
            keyValue=roundTo((dx/2)*bracket, 2);
            wrong=[left, right, dx*bracket, (dx/2)*bracket+dx, (dx/2)*bracket-dx];
            latex=`Use the trapezoidal rule with \\( n = ${n} \\) subintervals to approximate \\( \\int_{${a}}^{${b}} x^{2}\\,dx \\).`;
            display=`T_{${n}} = ${fmt(keyValue, 2)}`;
            rungs=[
                "The trapezoidal rule treats each subinterval as a trapezoid: its area is the average of the two endpoint heights times the width.",
                `Here \\( \\Delta x = \\frac{${b} - ${a}}{${n}} = ${dx} \\), and the heights at \\( x = ${xs.join(", ")} \\) are \\( ${heights.join(", ")} \\).`,
                `Add the two endpoint heights once, every interior height twice, multiply by \\( \\frac{\\Delta x}{2} = ${fmt(dx/2, 2)} \\), and round once at the end.`
            ];
            steps=[
                `\\( \\Delta x = ${dx} \\) and the grid points are \\( ${xs.join(", ")} \\).`,
                `The heights are \\( ${heights.join(", ")} \\), so the bracket is \\( ${heights[0]} + 2(${middle}) + ${heights[n]} = ${bracket} \\).`,
                `Multiplying by \\( \\frac{${dx}}{2} \\) gives \\( ${fmt(keyValue, 2)} \\), and that is the answer.`
            ];
            misconception="Using one endpoint height for the whole subinterval gives the left or right Riemann sum, which is not the trapezoidal estimate.";
            break;
        }
        case "error_estimate":{
            let a=randInt(rng, 1, wide?4:3);
            let dx=randInt(rng, 1, wide?3:2);
            let n=randInt(rng, 2, wide?5:4);
            let b=a+n*dx;
            let xs:number[]=[];
            let heights:number[]=[];
            for(let i=0; i<=n; i++){
                xs.push(a+i*dx);
                heights.push(square(a+i*dx));
            }
            let middle=0;
            for(let i=1; i<n; i++) middle=middle+heights[i];
            let trapezoid=(dx/2)*(heights[0]+2*middle+heights[n]);
            let integral=(b*b*b-a*a*a)/3;
            let error=trapezoid-integral;
            keyValue=roundTo(error, 2);
            wrong=[roundTo(-error, 2), roundTo(error+dx, 2), roundTo(error-dx, 2), roundTo(error/2, 2), roundTo(error*2, 2)];
            latex=`For \\( f(x) = x^{2} \\) on \\( [${a}, ${b}] \\) with \\( n = ${n} \\) subintervals, by how much does the trapezoidal estimate exceed \\( \\int_{${a}}^{${b}} x^{2}\\,dx \\)?`;
            display=`T_{${n}} - \\int_{${a}}^{${b}} x^{2}\\,dx = ${fmt(keyValue, 2)}`;
            rungs=[
                "Compute the trapezoidal estimate first, then the exact integral, and subtract the exact value from the estimate.",
                `The trapezoidal estimate is \\( ${fmt(roundTo(trapezoid, 2), 2)} \\) and the exact integral is \\( \\frac{${b}^{3} - ${a}^{3}}{3} = ${fmt(roundTo(integral, 2), 2)} \\).`,
                "Because x squared is concave up, the trapezoid lies above the curve, so the difference is positive; subtract and round once."
            ];
            steps=[
                `\\( \\Delta x = ${dx} \\) and the heights are \\( ${heights.join(", ")} \\), so \\( T_{${n}} = ${fmt(roundTo(trapezoid, 2), 2)} \\).`,
                `The exact integral is \\( \\left[ \\frac{x^{3}}{3} \\right]_{${a}}^{${b}} = ${fmt(roundTo(integral, 2), 2)} \\).`,
                `Subtracting gives \\( ${fmt(keyValue, 2)} \\), and that is the answer.`
            ];
            misconception="The error is not the difference between the left and right sums; it is the trapezoidal estimate minus the exact integral.";
            break;
        }
        default:{
            let x0=randInt(rng, 1, wide?4:3);
            let dx=randInt(rng, 1, wide?2:1);
            let xs:number[]=[x0, x0+dx, x0+2*dx, x0+3*dx];
            let values:number[]=[];
            for(let x of xs) values.push(square(x));
            let bracket=values[0]+2*values[1]+2*values[2]+values[3];
            keyValue=roundTo((dx/2)*bracket, 2);
            let left=dx*(values[0]+values[1]+values[2]);
            let right=dx*(values[1]+values[2]+values[3]);
            wrong=[left, right, dx*bracket, (dx/2)*bracket+dx, (dx/2)*bracket-dx];
            latex=`A function has values \\( f(${xs[0]}) = ${values[0]} \\), \\( f(${xs[1]}) = ${values[1]} \\), \\( f(${xs[2]}) = ${values[2]} \\) and \\( f(${xs[3]}) = ${values[3]} \\), at equally spaced inputs. Use the trapezoidal rule to estimate \\( \\int_{${xs[0]}}^{${xs[3]}} f(x)\\,dx \\).`;
            display=`T_{3} = ${fmt(keyValue, 2)}`;
            rungs=[
                "With four equally spaced values there are three subintervals, and each contributes the average of its two endpoint values times the width.",
                `The spacing is \\( \\Delta x = ${dx} \\), and the values are \\( ${values.join(", ")} \\).`,
                `The bracket is \\( ${values[0]} + 2(${values[1]}) + 2(${values[2]}) + ${values[3]} = ${bracket} \\), and it is multiplied by \\( \\frac{${dx}}{2} \\).`
            ];
            steps=[
                `The three subintervals have width \\( ${dx} \\), so each trapezoid contributes \\( \\frac{${dx}}{2} \\) times the sum of its endpoint values.`,
                `Adding them gives \\( \\frac{${dx}}{2}\\left(${values[0]} + 2(${values[1]}) + 2(${values[2]}) + ${values[3]}\\right) = \\frac{${dx}}{2}(${bracket}) \\).`,
                `That is \\( ${fmt(keyValue, 2)} \\), and that is the answer.`
            ];
            misconception="Averaging all four values and multiplying by the total width is not the trapezoidal rule; the two interior values are counted twice.";
            break;
        }
    }
    let key=fmt(keyValue, 2);
    return{
        latex,
        correct: key,
        alternate: key,
        display,
        choices: numberOptions(keyValue, wrong, 2),
        expectedFormat,
        subskill: type,
        hints: {rungs, concede: "The answer is "+key+"."},
        solution: steps,
        misconception
    };
}

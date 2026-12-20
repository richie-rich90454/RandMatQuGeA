/**
 * @file Distributions.ts
 * @description Pure probability distribution functions used by the AP Statistics
 * generators and the progress dashboard. The module is deterministic, touches no
 * DOM, imports nothing from the app and never returns NaN: a degenerate input is
 * answered with the boundary value documented on each function.
 */

let epsilon=1e-15;
let minFloat=1e-300;
let maxIterations=200;
let invSqrt2Pi=0.3989422804014327;
let lanczosCoefficients: number[]=[
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7
];
/**
 * Natural logarithm of the gamma function for a positive argument, using the
 * Lanczos approximation with g = 7.
 * @param x Positive argument.
 * @returns ln(Gamma(x)); callers guarantee x > 0.
 */
function logGamma(x: number): number{
    if (x<0.5) return Math.log(Math.PI/Math.sin(Math.PI*x))-logGamma(1-x);
    let shifted=x-1;
    let series=lanczosCoefficients[0];
    for (let i=1; i<lanczosCoefficients.length; i++) series+=lanczosCoefficients[i]/(shifted+i);
    let t=shifted+7.5;
    return 0.5*Math.log(2*Math.PI)+(shifted+0.5)*Math.log(t)-t+Math.log(series);
}
/**
 * Keeps a continued-fraction denominator away from zero without a magnitude
 * branch, preserving its sign.
 * @param value Candidate denominator.
 * @returns value when |value| >= 1e-300, otherwise +/-1e-300 with the sign of value.
 */
function clampMagnitude(value: number): number{
    let magnitude=Math.max(Math.abs(value), minFloat);
    let sign=1-2*Number(value<0);
    return magnitude*sign;
}
/**
 * Whether a standard deviation can describe a distribution.
 * @param sd Candidate scale.
 * @returns True when sd is finite and greater than zero.
 */
function validScale(sd: number): boolean{
    return sd>0&&Number.isFinite(sd);
}
/**
 * Whether a degrees-of-freedom value can describe a t or chi-square distribution.
 * @param df Candidate degrees of freedom.
 * @returns True when df is finite and greater than zero.
 */
function validDegreesOfFreedom(df: number): boolean{
    return df>0&&Number.isFinite(df);
}
/**
 * Whether a value is a probability.
 * @param p Candidate probability.
 * @returns True when p lies in [0, 1].
 */
function validProbability(p: number): boolean{
    return p>=0&&p<=1;
}
/**
 * Whether k can count successes out of n trials.
 * @param n Number of trials, already validated.
 * @param k Candidate success count.
 * @returns True when k is an integer in [0, n].
 */
function validSuccessCount(n: number, k: number): boolean{
    return Number.isInteger(k)&&k>=0&&k<=n;
}
/**
 * Lower incomplete gamma series, normalized by the prefactor x^a e^-x / Gamma(a).
 * @param a Positive shape parameter.
 * @param x Positive argument, smaller than a + 1.
 * @param logPrefix a ln(x) - x - ln(Gamma(a)).
 * @returns The regularized lower incomplete gamma P(a, x).
 */
function lowerGammaSeries(a: number, x: number, logPrefix: number): number{
    let sum=1/a;
    let term=sum;
    let ap=a;
    for (let i=0; i<maxIterations; i++){
        ap+=1;
        term*=x/ap;
        sum+=term;
        if (Math.abs(term)<Math.abs(sum)*epsilon) return sum*Math.exp(logPrefix);
    }
    return sum*Math.exp(logPrefix);
}
/**
 * Upper incomplete gamma continued fraction (modified Lentz).
 * @param a Positive shape parameter.
 * @param x Positive argument, at least a + 1.
 * @param logPrefix a ln(x) - x - ln(Gamma(a)).
 * @returns The regularized upper incomplete gamma Q(a, x).
 */
function upperGammaFraction(a: number, x: number, logPrefix: number): number{
    let b=x+1-a;
    let c=1/minFloat;
    let d=1/b;
    let h=d;
    for (let i=1; i<=maxIterations; i++){
        let an=-i*(i-a);
        b+=2;
        d=1/clampMagnitude(an*d+b);
        c=clampMagnitude(b+an/c);
        let delta=d*c;
        h*=delta;
        if (Math.abs(delta-1)<epsilon) return Math.exp(logPrefix)*h;
    }
    return Math.exp(logPrefix)*h;
}
/**
 * Regularized upper incomplete gamma for a positive a and finite positive x.
 * @param a Positive shape parameter.
 * @param x Positive argument.
 * @returns Q(a, x) in [0, 1].
 */
function upperGamma(a: number, x: number): number{
    let logPrefix=a*Math.log(x)-x-logGamma(a);
    if (x<a+1) return 1-lowerGammaSeries(a, x, logPrefix);
    return upperGammaFraction(a, x, logPrefix);
}
/**
 * Incomplete beta continued fraction (modified Lentz), from the Euler
 * transformation of the hypergeometric series for I_x(a, b).
 * @param a Positive first shape parameter.
 * @param b Positive second shape parameter.
 * @param x Argument in (0, 1).
 * @returns The continued fraction factor of I_x(a, b).
 */
function betaContinuedFraction(a: number, b: number, x: number): number{
    let c=1;
    let d=0;
    let h=1;
    for (let m=1; m<=maxIterations; m++){
        let ratio=(a+b+m-1)*x/(a+m);
        d=1/clampMagnitude(1+ratio-ratio*d);
        c=clampMagnitude(1+ratio-ratio/c);
        let delta=c*d;
        h*=delta;
        if (Math.abs(delta-1)<epsilon) return 1/h;
    }
    return 1/h;
}
/**
 * Regularized incomplete beta for shape parameters already validated as finite
 * and positive and an argument already validated to lie strictly inside (0, 1).
 * @param a Positive first shape parameter.
 * @param b Positive second shape parameter.
 * @param x Argument in (0, 1).
 * @returns I_x(a, b) in (0, 1).
 */
function betaValue(a: number, b: number, x: number): number{
    let logPrefix=logGamma(a+b)-logGamma(a)-logGamma(b)+a*Math.log(x)+b*Math.log1p(-x);
    return Math.exp(logPrefix)*betaContinuedFraction(a, b, x)/a;
}
/**
 * Regularized incomplete beta I_x(a, b), the CDF of the beta distribution.
 * @param a First shape parameter; must be finite and positive.
 * @param b Second shape parameter; must be finite and positive.
 * @param x Argument.
 * @returns I_x(a, b) in [0, 1]; 0 for an invalid shape parameter, for NaN, or
 * for x <= 0, and 1 for x >= 1.
 */
export function regularizedIncompleteBeta(a: number, b: number, x: number): number{
    if (!(a>0)||!(b>0)||!Number.isFinite(a)||!Number.isFinite(b)||Number.isNaN(x)) return 0;
    if (x<=0) return 0;
    if (x>=1) return 1;
    if (x>(a+1)/(a+b+2)){
        let complement=1-x;
        if (complement<1) return 1-betaValue(b, a, complement);
    }
    return betaValue(a, b, x);
}
/**
 * Regularized incomplete gamma P(a, x), the CDF of the gamma distribution.
 * @param a Shape parameter; must be finite and positive.
 * @param x Upper limit.
 * @returns P(a, x) in [0, 1]; 0 for an invalid a, for NaN, or for x <= 0, and 1
 * for x = Infinity.
 */
export function regularizedIncompleteGamma(a: number, x: number): number{
    if (!(a>0)||!Number.isFinite(a)||Number.isNaN(x)) return 0;
    if (x<=0) return 0;
    if (x===Infinity) return 1;
    let logPrefix=a*Math.log(x)-x-logGamma(a);
    if (x<a+1) return lowerGammaSeries(a, x, logPrefix);
    return 1-upperGammaFraction(a, x, logPrefix);
}
/**
 * Density of the standard normal distribution.
 * @param x Point to evaluate.
 * @returns phi(x); 0 for NaN and for +/-Infinity.
 */
export function standardNormalPdf(x: number): number{
    if (!Number.isFinite(x)) return 0;
    return invSqrt2Pi*Math.exp(-0.5*x*x);
}
/**
 * Cumulative distribution function of the standard normal distribution.
 * @param x Point to evaluate.
 * @returns Phi(x) in [0, 1]; 0 for NaN, 0 at -Infinity and 1 at Infinity.
 */
export function standardNormalCdf(x: number): number{
    if (Number.isNaN(x)) return 0;
    if (x===-Infinity) return 0;
    if (x===Infinity) return 1;
    if (x===0) return 0.5;
    let z=0.5*x*x;
    if (x<0) return 0.5*upperGamma(0.5, z);
    return 1-0.5*upperGamma(0.5, z);
}
/**
 * Density of the normal distribution with the given mean and standard deviation.
 * @param mean Mean of the distribution.
 * @param sd Standard deviation; must be finite and positive.
 * @param x Point to evaluate.
 * @returns The density, or 0 when sd is not finite and positive.
 */
export function normalPdf(mean: number, sd: number, x: number): number{
    if (!validScale(sd)) return 0;
    return standardNormalPdf((x-mean)/sd)/sd;
}
/**
 * Cumulative distribution function of the normal distribution.
 * @param mean Mean of the distribution.
 * @param sd Standard deviation; must be finite and positive.
 * @param x Point to evaluate.
 * @returns P(X <= x), or 0 when sd is not finite and positive.
 */
export function normalCdf(mean: number, sd: number, x: number): number{
    if (!validScale(sd)) return 0;
    return standardNormalCdf((x-mean)/sd);
}
/**
 * Probability that a normal variable falls between two bounds.
 * @param mean Mean of the distribution.
 * @param sd Standard deviation; must be finite and positive.
 * @param a Lower bound.
 * @param b Upper bound.
 * @returns P(a <= X <= b), or 0 when sd is invalid, when a > b, or when a is NaN.
 */
export function normalBetween(mean: number, sd: number, a: number, b: number): number{
    if (!validScale(sd)||!(a<=b)) return 0;
    return normalCdf(mean, sd, b)-normalCdf(mean, sd, a);
}
/**
 * Inverse CDF (probit) of the standard normal distribution, found by bisection
 * on standardNormalCdf. Accurate to about 1e-13 absolute error.
 * @param p Probability.
 * @returns The z with Phi(z) = p; p is clamped to [1e-12, 1 - 1e-12], and NaN
 * yields 0.
 */
export function inverseStandardNormal(p: number): number{
    if (Number.isNaN(p)) return 0;
    let target=Math.min(Math.max(p, 1e-12), 1-1e-12);
    let low=-40;
    let high=40;
    while (high-low>1e-13){
        let mid=0.5*(low+high);
        if (standardNormalCdf(mid)<target) low=mid;
        else high=mid;
    }
    return 0.5*(low+high);
}
/**
 * Inverse CDF of the normal distribution.
 * @param mean Mean of the distribution.
 * @param sd Standard deviation; must be finite and positive.
 * @param p Probability.
 * @returns mean + sd * inverseStandardNormal(p), or 0 when sd is invalid or mean
 * is NaN.
 */
export function inverseNormal(mean: number, sd: number, p: number): number{
    if (!validScale(sd)||Number.isNaN(mean)) return 0;
    return mean+sd*inverseStandardNormal(p);
}
/**
 * Density of Student's t distribution.
 * @param df Degrees of freedom; must be finite and positive.
 * @param t Point to evaluate.
 * @returns The density; 0 for an invalid df or a NaN t, and in the limits at
 * +/-Infinity.
 */
export function studentTPdf(df: number, t: number): number{
    if (!validDegreesOfFreedom(df)||Number.isNaN(t)) return 0;
    let logDensity=logGamma(0.5*(df+1))-logGamma(0.5*df)-0.5*Math.log(df*Math.PI)-0.5*(df+1)*Math.log1p(t*t/df);
    return Math.exp(logDensity);
}
/**
 * Cumulative distribution function of Student's t distribution.
 * @param df Degrees of freedom; must be finite and positive.
 * @param t Point to evaluate.
 * @returns P(T <= t) in [0, 1]; 0 for an invalid df or a NaN t, and the limits 0
 * and 1 at -Infinity and Infinity.
 */
export function studentTCdf(df: number, t: number): number{
    if (!validDegreesOfFreedom(df)||Number.isNaN(t)) return 0;
    let x=df/(df+t*t);
    if (t<0) return 0.5*regularizedIncompleteBeta(0.5*df, 0.5, x);
    return 1-0.5*regularizedIncompleteBeta(0.5*df, 0.5, x);
}
/**
 * Inverse CDF of Student's t distribution, found by bisection. The search is
 * bounded to [-1e12, 1e12] and stops at 1e-10 absolute width.
 * @param df Degrees of freedom; must be finite and positive.
 * @param p Probability.
 * @returns The t with P(T <= t) = p; p is clamped to [1e-12, 1 - 1e-12], and 0
 * is returned for an invalid df or a NaN p. Quantiles beyond the search bound
 * are returned at the bound.
 */
export function studentTQuantile(df: number, p: number): number{
    if (!validDegreesOfFreedom(df)||Number.isNaN(p)) return 0;
    let target=Math.min(Math.max(p, 1e-12), 1-1e-12);
    let low=-1e12;
    let high=1e12;
    while (high-low>1e-10){
        let mid=0.5*(low+high);
        if (studentTCdf(df, mid)<target) low=mid;
        else high=mid;
    }
    return 0.5*(low+high);
}
/**
 * Density of the chi-square distribution.
 * @param df Degrees of freedom; must be finite and positive.
 * @param x Point to evaluate.
 * @returns The density; 0 for an invalid df, outside the support x > 0, or at
 * Infinity.
 */
export function chiSquarePdf(df: number, x: number): number{
    if (!validDegreesOfFreedom(df)||!(x>0)||x===Infinity) return 0;
    let half=0.5*df;
    return Math.exp((half-1)*Math.log(x)-0.5*x-half*Math.LN2-logGamma(half));
}
/**
 * Cumulative distribution function of the chi-square distribution.
 * @param df Degrees of freedom; must be finite and positive.
 * @param x Point to evaluate.
 * @returns P(X <= x) in [0, 1]; 0 for an invalid df, for NaN, or for x <= 0.
 */
export function chiSquareCdf(df: number, x: number): number{
    if (!validDegreesOfFreedom(df)) return 0;
    return regularizedIncompleteGamma(0.5*df, 0.5*x);
}
/**
 * Inverse CDF of the chi-square distribution, found by bisection on
 * chiSquareCdf. The search is bounded to [0, 1e12] and stops at 1e-10 absolute
 * width.
 * @param df Degrees of freedom; must be finite and positive.
 * @param p Probability.
 * @returns The x with P(X <= x) = p; p is clamped to [1e-12, 1 - 1e-12], and 0
 * is returned for an invalid df or a NaN p. Quantiles beyond 1e12 are returned
 * at the bound.
 */
export function chiSquareQuantile(df: number, p: number): number{
    if (!validDegreesOfFreedom(df)||Number.isNaN(p)) return 0;
    let target=Math.min(Math.max(p, 1e-12), 1-1e-12);
    let low=0;
    let high=1e12;
    while (high-low>1e-10){
        let mid=0.5*(low+high);
        if (chiSquareCdf(df, mid)<target) low=mid;
        else high=mid;
    }
    return 0.5*(low+high);
}
/**
 * Probability mass function of the binomial distribution.
 * @param n Number of trials; must be a non-negative integer.
 * @param p Success probability; must lie in [0, 1].
 * @param k Number of successes; must be an integer in [0, n].
 * @returns P(X = k); 0 outside the support or for an invalid parameter.
 */
export function binomialPmf(n: number, p: number, k: number): number{
    if (!Number.isInteger(n)||n<0||!validProbability(p)||!validSuccessCount(n, k)) return 0;
    if (p===0) return k===0?1:0;
    if (p===1) return k===n?1:0;
    return Math.exp(logGamma(n+1)-logGamma(k+1)-logGamma(n-k+1)+k*Math.log(p)+(n-k)*Math.log1p(-p));
}
/**
 * Cumulative distribution function of the binomial distribution.
 * @param n Number of trials; must be a non-negative integer.
 * @param p Success probability; must lie in [0, 1].
 * @param k Success threshold.
 * @returns P(X <= k) in [0, 1]; 0 for an invalid parameter or k < 0, and 1 for
 * k >= n. A non-integer k counts the trials up to its floor.
 */
export function binomialCdf(n: number, p: number, k: number): number{
    if (!Number.isInteger(n)||n<0||!validProbability(p)) return 0;
    if (k<0) return 0;
    if (k>=n) return 1;
    let successes=Math.floor(k);
    return regularizedIncompleteBeta(n-successes, successes+1, 1-p);
}
/**
 * Probability mass function of the geometric distribution, counting the number
 * of trials up to and including the first success.
 * @param p Success probability; must lie in [0, 1].
 * @param k Trial of the first success; must be a positive integer.
 * @returns P(X = k) = (1 - p)^(k - 1) p; 0 outside the support or for an invalid
 * parameter.
 */
export function geometricPmf(p: number, k: number): number{
    if (!validProbability(p)||!Number.isInteger(k)||k<1) return 0;
    return Math.pow(1-p, k-1)*p;
}
/**
 * Cumulative distribution function of the geometric distribution.
 * @param p Success probability; must lie in [0, 1].
 * @param k Success threshold.
 * @returns P(X <= k) = 1 - (1 - p)^floor(k) for k >= 1; 0 for an invalid
 * parameter, a NaN k, or k < 1.
 */
export function geometricCdf(p: number, k: number): number{
    if (!validProbability(p)||Number.isNaN(k)) return 0;
    if (k<1) return 0;
    return 1-Math.pow(1-p, Math.floor(k));
}

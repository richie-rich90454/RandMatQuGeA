/**
 * @file Where the ten AP Calculus BC units land in the practice topics.
 * @description The unit list follows the AP Central course page; the procedures
 * inside each unit follow the standard course and exam description. Each entry
 * names the topic and sub-skill that covers the procedure, or is a gap with a
 * note. A mapping is never invented: when a generator has a branch the sub-skill
 * table does not name separately, the closest declared sub-skill is used and the
 * note says so.
 */
export interface ApBcEntry{
    /** The procedure a student must be able to do. */
    procedure: string;
    /** The registered topic that covers it, or null for a gap. */
    topicId: string|null;
    /** The declared sub-skill within that topic, or null for a gap. */
    subskill: string|null;
    /** Why the mapping is what it is, when that is not obvious. */
    note?: string;
}
export interface ApBcUnit{
    /** The unit number, 1 through 10. */
    unit: number;
    /** The unit title as AP Central states it. */
    title: string;
    /** The procedures in the unit and their coverage. */
    entries: ApBcEntry[];
}
export interface ApBcUnitSummary{
    /** The unit number. */
    unit: number;
    /** The unit title. */
    title: string;
    /** How many procedures are mapped to a topic. */
    covered: number;
    /** The uncovered procedures, in table order. */
    gaps: string[];
}
export const AP_BC_UNITS: ApBcUnit[]=[
    {
        unit: 1,
        title: "Limits and Continuity",
        entries: [
            {procedure: "Evaluate a limit from a graph", topicId: "lim", subskill: "limit_from_graph"},
            {procedure: "Evaluate a limit from a table", topicId: "lim", subskill: "limit_from_table"},
            {procedure: "Evaluate a limit algebraically", topicId: "lim", subskill: "algebraic"},
            {procedure: "Apply the squeeze theorem", topicId: "lim", subskill: "squeeze"},
            {procedure: "Compare one-sided limits", topicId: "lim", subskill: "one_sided"},
            {procedure: "Classify a discontinuity", topicId: "limits_continuity", subskill: "types_of_discontinuity"},
            {procedure: "Find the interval of continuity", topicId: "limits_continuity", subskill: "interval_of_continuity"},
            {procedure: "Justify a root with the intermediate value theorem", topicId: "limits_continuity", subskill: "select_procedure", note: "The IVT is a branch of this generator; the sub-skill table names only the procedure selection."}
        ]
    },
    {
        unit: 2,
        title: "Differentiation: Definition and Fundamental Properties",
        entries: [
            {procedure: "Use the limit definition of the derivative", topicId: "graphical_calculus", subskill: "instant_change", note: "The derivative-limit branch is measured as an instantaneous rate."},
            {procedure: "Differentiate with the power rule", topicId: "deri", subskill: "power_rule"},
            {procedure: "Apply the product rule", topicId: "deri", subskill: "product_rule"},
            {procedure: "Apply the quotient rule", topicId: "deri", subskill: "quotient_rule"},
            {procedure: "Apply the chain rule", topicId: "deri", subskill: "chain_rule"},
            {procedure: "Compute a higher-order derivative", topicId: "deri", subskill: "higher_order"},
            {procedure: "Decide whether differentiability implies continuity", topicId: "graphical_calculus", subskill: "select_procedure", note: "The differentiability-versus-continuity branch is a procedure-selection question."},
            {procedure: "Write the tangent-line approximation at a point", topicId: "graphical_calculus", subskill: "instant_change", note: "The tangent line is the linearization at the point, built from the instantaneous rate."}
        ]
    },
    {
        unit: 3,
        title: "Differentiation: Composite, Implicit, and Inverse Functions",
        entries: [
            {procedure: "Differentiate implicitly", topicId: "deri", subskill: "implicit"},
            {procedure: "Find a second derivative implicitly", topicId: "deri", subskill: "implicit_advanced"},
            {procedure: "Differentiate inverse trigonometric functions", topicId: "deri", subskill: "inverse_trig"},
            {procedure: "Use logarithmic differentiation", topicId: "deri", subskill: "logarithmic"},
            {procedure: "Differentiate an inverse function", topicId: "graphical_calculus", subskill: "inverse_func_deriv"}
        ]
    },
    {
        unit: 4,
        title: "Contextual Applications of Differentiation",
        entries: [
            {procedure: "Solve a related-rates problem", topicId: "relRates", subskill: "related_rates"},
            {procedure: "Analyze straight-line motion", topicId: "applications_diff", subskill: "acceleration"},
            {procedure: "Approximate with a linearization", topicId: "graphical_calculus", subskill: "instant_change", note: "The linearization branch is the tangent line at the point."},
            {procedure: "Apply L'Hôpital's rule", topicId: "lhopital", subskill: "zero_over_zero"},
            {procedure: "Solve an optimization problem", topicId: "optimization", subskill: "critical_points"}
        ]
    },
    {
        unit: 5,
        title: "Analytical Applications of Differentiation",
        entries: [
            {procedure: "Apply the mean value theorem", topicId: "mean_value", subskill: "mean_value_for_derivatives"},
            {procedure: "Apply Rolle's theorem", topicId: "mean_value", subskill: "rolle_theorem"},
            {procedure: "Apply the mean value theorem for integrals", topicId: "mean_value", subskill: "mean_value_for_integrals"},
            {procedure: "Find an extreme value on a closed interval", topicId: "optimization", subskill: "closed_interval"},
            {procedure: "Use the first derivative test", topicId: "optimization", subskill: "critical_points"},
            {procedure: "Use the second derivative test", topicId: "applications_diff", subskill: "second_derivative_test"},
            {procedure: "Sketch a curve from f, f prime and f double prime", topicId: "deri", subskill: "curve_sketching"},
            {procedure: "Connect the graph of a derivative to the graph of the function", topicId: "graphical_calculus", subskill: "select_procedure", note: "Graph-to-derivative reasoning is asked as a procedure-selection question."}
        ]
    },
    {
        unit: 6,
        title: "Integration and Accumulation of Change",
        entries: [
            {procedure: "Express a definite integral as a Riemann sum", topicId: "graphical_calculus", subskill: "riemann_notation"},
            {procedure: "Approximate an integral with the trapezoidal rule", topicId: "trapezoidal_rule", subskill: "trapezoidal_sum"},
            {procedure: "Define an accumulation function", topicId: "ftc", subskill: "accumulation_function"},
            {procedure: "Evaluate a definite integral with the fundamental theorem", topicId: "ftc", subskill: "evaluate_by_antiderivative"},
            {procedure: "Compute a net change", topicId: "ftc", subskill: "net_change"},
            {procedure: "Find the average value of a function", topicId: "ftc", subskill: "average_value"},
            {procedure: "Integrate by substitution", topicId: "inte", subskill: "substitution"},
            {procedure: "Integrate by parts", topicId: "inte", subskill: "by_parts"},
            {procedure: "Decide convergence of an improper integral", topicId: "improper_integrals", subskill: "decide_convergence"}
        ]
    },
    {
        unit: 7,
        title: "Differential Equations",
        entries: [
            {procedure: "Verify a solution of a differential equation", topicId: "integration_advanced", subskill: "separation", note: "Verification is a branch of the differential-equation generator."},
            {procedure: "Reason from a slope field", topicId: "graphical_calculus", subskill: "sketch_slope_field"},
            {procedure: "Use Euler's method", topicId: "integration_advanced", subskill: "euler"},
            {procedure: "Separate variables", topicId: "integration_advanced", subskill: "separation"},
            {procedure: "Model exponential growth and decay", topicId: "integration_advanced", subskill: "exponential_ode"},
            {procedure: "Model logistic growth", topicId: "integration_advanced", subskill: "logistic_ode"}
        ]
    },
    {
        unit: 8,
        title: "Applications of Integration",
        entries: [
            {procedure: "Find the area between two curves", topicId: "integration_advanced", subskill: "area_between_x"},
            {procedure: "Find a volume by discs", topicId: "integration_advanced", subskill: "volume_disc"},
            {procedure: "Find a volume by washers", topicId: "integration_advanced", subskill: "washer"},
            {procedure: "Find a volume by known cross sections", topicId: "integration_advanced", subskill: "volume_cross_square"},
            {procedure: "Find an arc length", topicId: "integration_advanced", subskill: "arc_length"},
            {procedure: "Find an average value in an application", topicId: "integration_advanced", subskill: "avg_value"}
        ]
    },
    {
        unit: 9,
        title: "Parametric Equations, Polar Coordinates, and Vector-Valued Functions",
        entries: [
            {procedure: "Differentiate a parametric curve", topicId: "param_curves", subskill: "dy_dx"},
            {procedure: "Find a parametric second derivative", topicId: "param_curves", subskill: "dy_dx", note: "The second-derivative branch is recorded under the same slope sub-skill."},
            {procedure: "Find a parametric arc length", topicId: "param_curves", subskill: "arc_length_of_a_curve"},
            {procedure: "Find a polar area", topicId: "parametric_polar", subskill: "polar_area"},
            {procedure: "Find a polar arc length", topicId: "parametric_polar", subskill: "polar_arc_length"},
            {procedure: "Differentiate a vector-valued function", topicId: "parametric_polar", subskill: "vector_derivative"},
            {procedure: "Find velocity and speed of a vector-valued motion", topicId: "parametric_polar", subskill: "motion_param"},
            {procedure: "Find acceleration and position from a vector velocity", topicId: "vector_motion", subskill: "acceleration_vector"}
        ]
    },
    {
        unit: 10,
        title: "Infinite Sequences and Series",
        entries: [
            {procedure: "Apply the nth term test", topicId: "sequences_series", subskill: "convergence", note: "The nth-term test is a convergence branch."},
            {procedure: "Sum a geometric series", topicId: "sequences_series", subskill: "geom_sum"},
            {procedure: "Test a p-series", topicId: "sequences_series", subskill: "p_series"},
            {procedure: "Apply the integral test", topicId: "sequences_series", subskill: "convergence", note: "The integral test is a convergence branch."},
            {procedure: "Apply the direct comparison test", topicId: "sequences_series", subskill: "comparison"},
            {procedure: "Apply the limit comparison test", topicId: "sequences_series", subskill: "comparison", note: "Both comparison tests are recorded under the comparison sub-skill."},
            {procedure: "Apply the alternating series test", topicId: "sequences_series", subskill: "alternating"},
            {procedure: "Bound the error of an alternating series", topicId: "sequences_series", subskill: "alternating", note: "The alternating-series error is a branch of the alternating test."},
            {procedure: "Apply the ratio test", topicId: "sequences_series", subskill: "ratio_test"},
            {procedure: "Apply the root test", topicId: "sequences_series", subskill: "root_test"},
            {procedure: "Find the radius and interval of convergence", topicId: "sequences_series", subskill: "power_series"},
            {procedure: "Distinguish absolute from conditional convergence", topicId: "sequences_series", subskill: "convergence", note: "The absolute-versus-conditional branch is a convergence branch."},
            {procedure: "Differentiate a power series term by term", topicId: "power_series_operations", subskill: "differentiate_term_by_term"},
            {procedure: "Integrate a power series term by term", topicId: "power_series_operations", subskill: "integrate_term_by_term"},
            {procedure: "Build a Taylor polynomial", topicId: "sequences_series", subskill: "taylor_poly"},
            {procedure: "Write a Maclaurin series", topicId: "taylor", subskill: "maclaurin_for_sine"},
            {procedure: "Bound the error of a Taylor polynomial", topicId: "sequences_series", subskill: "taylor_remainder"}
        ]
    }
];
/**
 * Reports whether an entry is an uncovered procedure.
 *
 * @param entry - The coverage entry.
 * @returns True when no topic covers the procedure.
 */
export function isGap(entry: ApBcEntry): boolean{
    return entry.topicId===null;
}
/**
 * Counts the covered procedures and lists the gaps for each unit, so a script or
 * a test can report the state of the curriculum without walking the table.
 *
 * @param units - The units to summarize. Defaults to the AP Calculus BC table.
 * @returns One summary per unit, in table order.
 */
export function summarizeGaps(units: ApBcUnit[]=AP_BC_UNITS): ApBcUnitSummary[]{
    let summaries:ApBcUnitSummary[]=[];
    for(let unit of units){
        let gaps:string[]=[];
        for(let entry of unit.entries){
            if(isGap(entry)) gaps.push(entry.procedure);
        }
        summaries.push({unit: unit.unit, title: unit.title, covered: unit.entries.length-gaps.length, gaps});
    }
    return summaries;
}

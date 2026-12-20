//! Worksheet PDF generation using printpdf.
//!
//! Generates vector-text PDFs with title, header fields, numbered questions,
//! optional answer key, and page numbers. LaTeX math notation is converted to
//! readable Unicode equivalents (e.g. `\pi` -> `\u{03C0}`, `x^2` -> `x\u{00B2}`),
//! and long lines are word-wrapped to fit within page margins.
use printpdf::*;
use ratex_layout::layout as ratex_do_layout;
use ratex_layout::to_display_list as ratex_to_display_list;
use ratex_layout::LayoutOptions as RatexLayoutOptions;
use ratex_parser::parse as ratex_parse;
use ratex_render::render_to_png as ratex_render_to_png;
use ratex_render::RenderOptions as RatexRenderOptions;
use ratex_types::color::Color as RatexColor;
use ratex_types::math_style::MathStyle as RatexMathStyle;
use serde::{Deserialize, Serialize};
use std::fs::File;
use std::io::Write;
// Embed LibertinusMath-Regular.ttf at compile time so the PDF can render Unicode
// math symbols (Greek letters, √, ≤, ≥, →, ∑, ∫, superscripts, subscripts, etc.)
// in the body/answer text that is NOT rendered as a LaTeX image.
// Built-in PDF fonts (Helvetica) only support WinAnsiEncoding (ASCII + Latin-1),
// which drops most math characters. Libertinus Math has full coverage of Latin,
// Greek, and common math symbol blocks.
const MATH_FONT_BYTES: &[u8] = include_bytes!("../../public/LibertinusMath-Regular.ttf");
#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct QuestionDtoRust {
    pub latex: String,
    pub correct: String,
    pub alternate: Option<String>,
    pub display: Option<String>,
    #[serde(default)]
    pub choices: Option<Vec<String>>,
    #[serde(default)]
    pub topic: Option<String>,
    #[serde(default)]
    pub difficulty: Option<String>,
    #[serde(default)]
    pub solution: Option<Vec<String>>,
}
/// Where the answer key goes relative to the questions.
#[derive(Debug, Serialize, Deserialize, Clone, Copy, PartialEq, Eq, Default)]
#[serde(rename_all = "lowercase")]
pub enum AnswerKeyMode {
    #[default]
    Append,
    None,
    Separate,
    Only,
    OddsOnly,
    InContext,
}
#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct WorksheetOptsRust {
    pub title: String,
    pub student_name: String,
    pub date: String,
    pub period: String,
    pub show_metadata: bool,
    pub answer_key_mode: AnswerKeyMode,
    pub page_numbers: bool,
    pub topic: String,
    pub scope: String,
    pub difficulty: String,
    #[serde(default)]
    pub directions: Option<String>,
    #[serde(default)]
    pub paper_size: Option<String>,
    #[serde(default)]
    pub orientation: Option<String>,
    #[serde(default)]
    pub margins_in: Option<f64>,
    #[serde(default)]
    pub work_spacing: Option<f64>,
    #[serde(default)]
    pub columns: Option<u8>,
    #[serde(default)]
    pub multiple_choice: bool,
    #[serde(default = "default_true")]
    pub show_question_numbers: bool,
    #[serde(default)]
    pub form_label: Option<String>,
    #[serde(default)]
    pub include_solutions: bool,
    #[serde(default)]
    pub graph_paper: Option<String>,
}
fn default_true() -> bool {
    true
}
/// Strip LaTeX delimiters from text, leaving readable notation.
/// Removes `\(`, `\)`, `\[`, `\]`, `$$`, and `$` while preserving the inner content.
pub fn strip_latex_delimiters(input: &str) -> String {
    let mut result = input.to_string();
    result = result.replace("$$", "");
    result = result.replace("\\[", "");
    result = result.replace("\\]", "");
    result = result.replace("\\(", "");
    result = result.replace("\\)", "");
    result = result.replace("$", "");
    result
}
/// Find the position of the matching closing `}` for the `{` at `open_pos`.
fn find_matching_brace(chars: &[char], open_pos: usize) -> Option<usize> {
    if open_pos >= chars.len() || chars[open_pos] != '{' {
        return None;
    }
    let mut depth = 1;
    let mut i = open_pos + 1;
    while i < chars.len() {
        match chars[i] {
            '{' => depth += 1,
            '}' => {
                depth -= 1;
                if depth == 0 {
                    return Some(i);
                }
            }
            '\\' => {
                i += 1;
            }
            _ => {}
        }
        i += 1;
    }
    None
}
/// Read a `{...}` group starting at `start`, returning (content, position_after_group).
fn read_brace_group(chars: &[char], start: usize) -> Option<(String, usize)> {
    if start >= chars.len() || chars[start] != '{' {
        return None;
    }
    let end = find_matching_brace(chars, start)?;
    let content: String = chars[start + 1..end].iter().collect();
    Some((content, end + 1))
}
/// Look up a simple LaTeX command (no arguments) and return its Unicode replacement.
fn lookup_command(cmd: &str) -> Option<&'static str> {
    const COMMANDS: &[(&str, &str)] = &[
        ("varepsilon", "\u{03B5}"),
        ("vartheta", "\u{03D1}"),
        ("varpi", "\u{03D6}"),
        ("varrho", "\u{03F1}"),
        ("varsigma", "\u{03C2}"),
        ("varphi", "\u{03C6}"),
        ("varnothing", "\u{2205}"),
        ("Leftrightarrow", "\u{21D4}"),
        ("leftrightarrow", "\u{2194}"),
        ("Rightarrow", "\u{21D2}"),
        ("Leftarrow", "\u{21D0}"),
        ("rightarrow", "\u{2192}"),
        ("leftarrow", "\u{2190}"),
        ("mapsto", "\u{21A6}"),
        ("uparrow", "\u{2191}"),
        ("downarrow", "\u{2193}"),
        ("subseteq", "\u{2286}"),
        ("supseteq", "\u{2287}"),
        ("nexists", "\u{2204}"),
        ("doubleprime", "\u{2033}"),
        ("setminus", "\u{2216}"),
        ("emptyset", "\u{2205}"),
        ("triangle", "\u{25B3}"),
        ("partial", "\u{2202}"),
        ("nabla", "\u{2207}"),
        ("approx", "\u{2248}"),
        ("equiv", "\u{2261}"),
        ("simeq", "\u{2243}"),
        ("cong", "\u{2245}"),
        ("propto", "\u{221D}"),
        ("forall", "\u{2200}"),
        ("exists", "\u{2203}"),
        ("implies", "\u{27F9}"),
        ("iint", "\u{222C}"),
        ("iiint", "\u{222D}"),
        ("infty", "\u{221E}"),
        ("angle", "\u{2220}"),
        ("perp", "\u{22A5}"),
        ("parallel", "\u{2225}"),
        ("square", "\u{25A1}"),
        ("dagger", "\u{2020}"),
        ("ddagger", "\u{2021}"),
        ("bullet", "\u{2022}"),
        ("prime", "\u{2032}"),
        ("aleph", "\u{2135}"),
        ("alpha", "\u{03B1}"),
        ("beta", "\u{03B2}"),
        ("gamma", "\u{03B3}"),
        ("delta", "\u{03B4}"),
        ("epsilon", "\u{03B5}"),
        ("zeta", "\u{03B6}"),
        ("eta", "\u{03B7}"),
        ("theta", "\u{03B8}"),
        ("iota", "\u{03B9}"),
        ("kappa", "\u{03BA}"),
        ("lambda", "\u{03BB}"),
        ("mu", "\u{03BC}"),
        ("nu", "\u{03BD}"),
        ("xi", "\u{03BE}"),
        ("pi", "\u{03C0}"),
        ("rho", "\u{03C1}"),
        ("sigma", "\u{03C3}"),
        ("tau", "\u{03C4}"),
        ("upsilon", "\u{03C5}"),
        ("phi", "\u{03C6}"),
        ("chi", "\u{03C7}"),
        ("psi", "\u{03C8}"),
        ("omega", "\u{03C9}"),
        ("Gamma", "\u{0393}"),
        ("Delta", "\u{0394}"),
        ("Theta", "\u{0398}"),
        ("Lambda", "\u{039B}"),
        ("Xi", "\u{039E}"),
        ("Pi", "\u{03A0}"),
        ("Sigma", "\u{03A3}"),
        ("Upsilon", "\u{03A5}"),
        ("Phi", "\u{03A6}"),
        ("Psi", "\u{03A8}"),
        ("Omega", "\u{03A9}"),
        ("times", "\u{00D7}"),
        ("div", "\u{00F7}"),
        ("cdot", "\u{00B7}"),
        ("cdots", "\u{22EF}"),
        ("ldots", "\u{2026}"),
        ("vdots", "\u{22EE}"),
        ("ddots", "\u{22F1}"),
        ("leq", "\u{2264}"),
        ("geq", "\u{2265}"),
        ("neq", "\u{2260}"),
        ("sim", "\u{223C}"),
        ("cup", "\u{222A}"),
        ("cap", "\u{2229}"),
        ("sum", "\u{03A3}"),
        ("prod", "\u{03A0}"),
        ("int", "\u{222B}"),
        ("oint", "\u{222E}"),
        ("circ", "\u{2218}"),
        ("deg", "\u{00B0}"),
        ("star", "\u{22C6}"),
        ("hbar", "\u{210F}"),
        ("ell", "\u{2113}"),
        ("land", "\u{2227}"),
        ("lor", "\u{2228}"),
        ("neg", "\u{00AC}"),
        ("iff", "\u{27FA}"),
        ("in", "\u{2208}"),
        ("ni", "\u{220B}"),
        ("notin", "\u{2209}"),
        ("subset", "\u{2282}"),
        ("supset", "\u{2283}"),
        ("mp", "\u{2213}"),
        ("pm", "\u{00B1}"),
        ("le", "\u{2264}"),
        ("ge", "\u{2265}"),
        ("ne", "\u{2260}"),
        ("to", "\u{2192}"),
        ("gets", "\u{2190}"),
        ("Re", "\u{211C}"),
        ("Im", "\u{2111}"),
        ("quad", " "),
        ("qquad", "  "),
        ("lim", "lim"),
        ("log", "log"),
        ("ln", "ln"),
        ("lg", "lg"),
        ("sin", "sin"),
        ("cos", "cos"),
        ("tan", "tan"),
        ("cot", "cot"),
        ("sec", "sec"),
        ("csc", "csc"),
        ("sinh", "sinh"),
        ("cosh", "cosh"),
        ("tanh", "tanh"),
        ("arcsin", "arcsin"),
        ("arccos", "arccos"),
        ("arctan", "arctan"),
        ("max", "max"),
        ("min", "min"),
        ("exp", "exp"),
        ("sup", "sup"),
        ("inf", "inf"),
        ("det", "det"),
        ("dim", "dim"),
        ("gcd", "gcd"),
        ("hom", "hom"),
        ("ker", "ker"),
        ("arg", "arg"),
        ("deg", "°"),
        ("left", ""),
        ("right", ""),
        ("displaystyle", ""),
        ("textstyle", ""),
        ("scriptstyle", ""),
        ("scriptscriptstyle", ""),
        ("limits", ""),
        ("nolimits", ""),
        ("text", ""),
        ("mathrm", ""),
        ("mathbf", ""),
        ("mathit", ""),
        ("mathsf", ""),
        ("operatorname", ""),
        ("textbf", ""),
        ("textit", ""),
        ("textrm", ""),
        ("frac", ""),
        ("sqrt", ""),
        ("binom", ""),
    ];
    for &(name, replacement) in COMMANDS {
        if name == cmd {
            return Some(replacement);
        }
    }
    None
}
/// Convert a single character to its Unicode superscript equivalent, if one exists.
fn to_superscript_char(c: char) -> Option<char> {
    match c {
        '0' => Some('\u{2070}'),
        '1' => Some('\u{00B9}'),
        '2' => Some('\u{00B2}'),
        '3' => Some('\u{00B3}'),
        '4' => Some('\u{2074}'),
        '5' => Some('\u{2075}'),
        '6' => Some('\u{2076}'),
        '7' => Some('\u{2077}'),
        '8' => Some('\u{2078}'),
        '9' => Some('\u{2079}'),
        '+' => Some('\u{207A}'),
        '-' => Some('\u{207B}'),
        '=' => Some('\u{207C}'),
        '(' => Some('\u{207D}'),
        ')' => Some('\u{207E}'),
        'n' => Some('\u{207F}'),
        'i' => Some('\u{2071}'),
        _ => None,
    }
}
/// Convert a single character to its Unicode subscript equivalent, if one exists.
fn to_subscript_char(c: char) -> Option<char> {
    match c {
        '0' => Some('\u{2080}'),
        '1' => Some('\u{2081}'),
        '2' => Some('\u{2082}'),
        '3' => Some('\u{2083}'),
        '4' => Some('\u{2084}'),
        '5' => Some('\u{2085}'),
        '6' => Some('\u{2086}'),
        '7' => Some('\u{2087}'),
        '8' => Some('\u{2088}'),
        '9' => Some('\u{2089}'),
        '+' => Some('\u{208A}'),
        '-' => Some('\u{208B}'),
        '=' => Some('\u{208C}'),
        '(' => Some('\u{208D}'),
        ')' => Some('\u{208E}'),
        'a' => Some('\u{2090}'),
        'e' => Some('\u{2091}'),
        'o' => Some('\u{2092}'),
        'x' => Some('\u{2093}'),
        'h' => Some('\u{2095}'),
        'k' => Some('\u{2096}'),
        'l' => Some('\u{2097}'),
        'm' => Some('\u{2098}'),
        'n' => Some('\u{2099}'),
        'p' => Some('\u{209A}'),
        's' => Some('\u{209B}'),
        't' => Some('\u{209C}'),
        _ => None,
    }
}
/// Try to convert an entire string to Unicode superscript. Returns None if any
/// character cannot be converted.
fn try_convert_superscript(content: &str) -> Option<String> {
    let mut result = String::new();
    for c in content.chars() {
        let sc = to_superscript_char(c)?;
        result.push(sc);
    }
    Some(result)
}
/// Try to convert an entire string to Unicode subscript. Returns None if any
/// character cannot be converted.
fn try_convert_subscript(content: &str) -> Option<String> {
    let mut result = String::new();
    for c in content.chars() {
        let sc = to_subscript_char(c)?;
        result.push(sc);
    }
    Some(result)
}
/// Convert `^{...}` and `^c` superscript notation to Unicode where possible.
/// Falls back to `^(content)` for complex expressions.
fn convert_superscripts(s: &str) -> String {
    let chars: Vec<char> = s.chars().collect();
    let mut result = String::new();
    let mut i = 0;
    while i < chars.len() {
        if chars[i] == '^' && i + 1 < chars.len() {
            if chars[i + 1] == '{' {
                if let Some(end) = find_matching_brace(&chars, i + 1) {
                    let content: String = chars[i + 2..end].iter().collect();
                    if content == "\u{2218}" || content == "\\circ" {
                        result.push('\u{00B0}');
                    } else if let Some(converted) = try_convert_superscript(&content) {
                        result.push_str(&converted);
                    } else {
                        result.push_str("^(");
                        result.push_str(&content);
                        result.push(')');
                    }
                    i = end + 1;
                    continue;
                }
            } else if chars[i + 1] == '\u{2218}' {
                result.push('\u{00B0}');
                i += 2;
                continue;
            } else {
                if let Some(sc) = to_superscript_char(chars[i + 1]) {
                    result.push(sc);
                    i += 2;
                    continue;
                }
            }
        }
        result.push(chars[i]);
        i += 1;
    }
    result
}
/// Convert `_{...}` and `_c` subscript notation to Unicode where possible.
/// Falls back to `_(content)` for complex expressions.
fn convert_subscripts(s: &str) -> String {
    let chars: Vec<char> = s.chars().collect();
    let mut result = String::new();
    let mut i = 0;
    while i < chars.len() {
        if chars[i] == '_' && i + 1 < chars.len() {
            if chars[i + 1] == '{' {
                if let Some(end) = find_matching_brace(&chars, i + 1) {
                    let content: String = chars[i + 2..end].iter().collect();
                    if let Some(converted) = try_convert_subscript(&content) {
                        result.push_str(&converted);
                    } else {
                        result.push_str("_(");
                        result.push_str(&content);
                        result.push(')');
                    }
                    i = end + 1;
                    continue;
                }
            } else {
                if let Some(sc) = to_subscript_char(chars[i + 1]) {
                    result.push(sc);
                    i += 2;
                    continue;
                }
            }
        }
        result.push(chars[i]);
        i += 1;
    }
    result
}
/// Process `\begin{env}...\end{env}` matrix environments, converting them to
/// readable bracketed text. Supports bmatrix, pmatrix, vmatrix, Bmatrix, Vmatrix,
/// and matrix (no brackets). Rows separated by `\\` and columns by `&` become
/// `a, b; c, d` wrapped in the appropriate brackets.
fn process_matrix_environments(input: &str) -> String {
    let mut result = input.to_string();
    // Each tuple: (environment_name, open_bracket, close_bracket)
    let envs: &[(&str, &str, &str)] = &[
        ("bmatrix", "[", "]"),
        ("pmatrix", "(", ")"),
        ("vmatrix", "|", "|"),
        ("Bmatrix", "{", "}"),
        ("Vmatrix", "\u{2016}", "\u{2016}"), // ‖ ‖
        ("matrix", "", ""),
    ];
    for &(env, open, close) in envs {
        let begin_marker = format!("\\begin{{{}}}", env);
        let end_marker = format!("\\end{{{}}}", env);
        // Repeatedly find and replace each matrix environment occurrence.
        // A loop is needed because multiple matrices may appear in the same string.
        while let Some(begin_pos) = result.find(&begin_marker) {
            let content_start = begin_pos + begin_marker.len();
            let end_pos = match result[content_start..].find(&end_marker) {
                Some(p) => content_start + p,
                None => {
                    // No matching \end; drop the \begin{env} marker and continue.
                    result.replace_range(begin_pos..content_start, "");
                    break;
                }
            };
            let content = &result[content_start..end_pos];
            // Split into rows on `\\` (literal double backslash).
            let rows: Vec<&str> = content.split("\\\\").collect();
            let mut rows_converted: Vec<String> = Vec::new();
            for row in rows {
                let cols: Vec<&str> = row.split('&').collect();
                let cols_clean: Vec<String> =
                    cols.iter().map(|c| latex_to_readable(c.trim())).collect();
                rows_converted.push(cols_clean.join(", "));
            }
            let body = rows_converted.join("; ");
            let replacement = format!("{}{}{}", open, body, close);
            let replace_end = end_pos + end_marker.len();
            result.replace_range(begin_pos..replace_end, &replacement);
        }
    }
    result
}
/// Process LaTeX commands in a string, converting them to Unicode equivalents.
/// Handles \frac, \dfrac, \sqrt, \text, \binom, and all simple commands (Greek letters, math symbols, etc.).
fn process_text_commands(text: &str) -> String {
    let chars: Vec<char> = text.chars().collect();
    process_latex_commands(&chars)
}
fn process_latex_commands(chars: &[char]) -> String {
    let mut result = String::new();
    let mut i = 0;
    while i < chars.len() {
        if chars[i] == '\\' && i + 1 < chars.len() {
            let next = chars[i + 1];
            // Handle spacing commands: \, \: \; \! and "\ " (backslash-space)
            if next == ',' || next == ':' || next == ';' || next == '!' || next == ' ' {
                i += 2;
                continue;
            }
            // Read command name (letters only)
            if next.is_ascii_alphabetic() {
                let mut j = i + 1;
                while j < chars.len() && chars[j].is_ascii_alphabetic() {
                    j += 1;
                }
                let cmd: String = chars[i + 1..j].iter().collect();
                let cmd_str = cmd.as_str();
                match cmd_str {
                    "frac" | "dfrac" | "tfrac" | "cfrac" => {
                        if j < chars.len() && chars[j] == '{' {
                            if let Some((num, after_num)) = read_brace_group(chars, j) {
                                if after_num < chars.len() && chars[after_num] == '{' {
                                    if let Some((den, after_den)) =
                                        read_brace_group(chars, after_num)
                                    {
                                        result.push_str(&process_text_commands(&num));
                                        result.push('/');
                                        result.push_str(&process_text_commands(&den));
                                        i = after_den;
                                        continue;
                                    }
                                }
                                result.push_str(&process_text_commands(&num));
                                i = after_num;
                                continue;
                            }
                        }
                        i = j;
                        continue;
                    }
                    "sqrt" => {
                        let mut k = j;
                        let mut root_idx = String::new();
                        if k < chars.len() && chars[k] == '[' {
                            let mut m = k + 1;
                            while m < chars.len() && chars[m] != ']' {
                                root_idx.push(chars[m]);
                                m += 1;
                            }
                            if m < chars.len() {
                                k = m + 1;
                            }
                        }
                        if k < chars.len() && chars[k] == '{' {
                            if let Some((content, after)) = read_brace_group(chars, k) {
                                let content_readable = process_text_commands(&content);
                                if !root_idx.is_empty() {
                                    let root_readable = process_text_commands(&root_idx);
                                    if let Some(sup) = try_convert_superscript(&root_readable) {
                                        result.push_str(&sup);
                                    } else {
                                        result.push_str(&root_readable);
                                    }
                                }
                                result.push('\u{221A}'); // √
                                if content_readable
                                    .chars()
                                    .any(|c| c == '+' || c == '-' || c == '=' || c == '/')
                                {
                                    result.push('(');
                                    result.push_str(&content_readable);
                                    result.push(')');
                                } else {
                                    result.push_str(&content_readable);
                                }
                                i = after;
                                continue;
                            }
                        }
                        i = j;
                        continue;
                    }
                    "text" | "mathrm" | "mathbf" | "mathit" | "mathsf" | "operatorname"
                    | "textbf" | "textit" | "textrm" => {
                        if j < chars.len() && chars[j] == '{' {
                            if let Some((content, after)) = read_brace_group(chars, j) {
                                result.push_str(&process_text_commands(&content));
                                i = after;
                                continue;
                            }
                        }
                        i = j;
                        continue;
                    }
                    "binom" => {
                        if j < chars.len() && chars[j] == '{' {
                            if let Some((n, after_n)) = read_brace_group(chars, j) {
                                if after_n < chars.len() && chars[after_n] == '{' {
                                    if let Some((k_val, after_k)) = read_brace_group(chars, after_n)
                                    {
                                        result.push_str("C(");
                                        result.push_str(&process_text_commands(&n));
                                        result.push(',');
                                        result.push_str(&process_text_commands(&k_val));
                                        result.push(')');
                                        i = after_k;
                                        continue;
                                    }
                                }
                            }
                        }
                        i = j;
                        continue;
                    }
                    _ => {
                        if let Some(replacement) = lookup_command(cmd_str) {
                            if !replacement.is_empty() {
                                result.push_str(replacement);
                            }
                            i = j;
                            continue;
                        }
                        // Unknown command: drop the backslash, keep the name
                        result.push_str(&cmd);
                        i = j;
                        continue;
                    }
                }
            } else {
                // Backslash followed by non-letter: output the next char as-is
                result.push(next);
                i += 2;
                continue;
            }
        }
        result.push(chars[i]);
        i += 1;
    }
    result
}
/// Convert LaTeX math notation to readable Unicode text.
/// Strips delimiters, converts matrix environments, \frac, \sqrt, \text, Greek
/// letters, math symbols, and superscript/subscript notation to Unicode equivalents.
pub fn latex_to_readable(input: &str) -> String {
    let stripped = strip_latex_delimiters(input);
    let after_matrix = process_matrix_environments(&stripped);
    let chars: Vec<char> = after_matrix.chars().collect();
    let after_commands = process_latex_commands(&chars);
    let after_super = convert_superscripts(&after_commands);
    convert_subscripts(&after_super)
}
/// A piece of a question/answer string: plain text or a LaTeX math expression.
/// Display math (`$$...$$`, `\[...\]`) is rendered on its own centered line;
/// inline math (`$...$`, `\(...\)`) is rendered inline with the surrounding text.
#[derive(Debug, Clone)]
enum Segment {
    Text(String),
    InlineMath(String),
    DisplayMath(String),
}
/// Parse a raw question/answer string into an ordered list of text and math
/// segments by scanning for `$$...$$`, `\[...\]`, `$...$`, and `\(...\)`.
/// Everything outside math delimiters becomes a `Text` segment; the inner LaTeX
/// becomes `InlineMath` or `DisplayMath`. Backslash-escaped dollars (`\$`) are
/// treated as literal text.
fn parse_segments(input: &str) -> Vec<Segment> {
    let chars: Vec<char> = input.chars().collect();
    let mut segs: Vec<Segment> = Vec::new();
    let mut buf = String::new();
    let mut i = 0;
    let n = chars.len();
    // Flush the text buffer into a Text segment (only if non-empty).
    macro_rules! flush_text {
        () => {
            if !buf.is_empty() {
                segs.push(Segment::Text(std::mem::take(&mut buf)));
            }
        };
    }
    while i < n {
        let c = chars[i];
        // Display math: $$...$$
        if c == '$' && i + 1 < n && chars[i + 1] == '$' {
            if let Some(end) = find_delim_close(&chars, i + 2, "$$") {
                flush_text!();
                let inner: String = chars[i + 2..end].iter().collect();
                segs.push(Segment::DisplayMath(inner));
                i = end + 2;
                continue;
            }
        }
        // Display math: \[...\]
        if c == '\\' && i + 1 < n && chars[i + 1] == '[' {
            if let Some(end) = find_delim_close(&chars, i + 2, "\\]") {
                flush_text!();
                let inner: String = chars[i + 2..end].iter().collect();
                segs.push(Segment::DisplayMath(inner));
                i = end + 2;
                continue;
            }
        }
        // Inline math: \(...\)
        if c == '\\' && i + 1 < n && chars[i + 1] == '(' {
            if let Some(end) = find_delim_close(&chars, i + 2, "\\)") {
                flush_text!();
                let inner: String = chars[i + 2..end].iter().collect();
                segs.push(Segment::InlineMath(inner));
                i = end + 2;
                continue;
            }
        }
        // Inline math: $...$
        if c == '$' {
            if let Some(end) = find_delim_close(&chars, i + 1, "$") {
                flush_text!();
                let inner: String = chars[i + 1..end].iter().collect();
                segs.push(Segment::InlineMath(inner));
                i = end + 1;
                continue;
            }
        }
        // Escaped dollar \$ -> literal $
        if c == '\\' && i + 1 < n && chars[i + 1] == '$' {
            buf.push('$');
            i += 2;
            continue;
        }
        buf.push(c);
        i += 1;
    }
    flush_text!();
    segs
}
/// Find the position of the closing `closer` marker starting from `start`,
/// scanning the char slice. `closer` may be one or more chars. Returns the
/// index of the first char of the closer, or None if not found.
fn find_delim_close(chars: &[char], start: usize, closer: &str) -> Option<usize> {
    let closer_chars: Vec<char> = closer.chars().collect();
    let clen = closer_chars.len();
    if clen == 0 || start > chars.len() {
        return None;
    }
    let mut i = start;
    while i + clen <= chars.len() {
        let matches = chars[i..i + clen]
            .iter()
            .zip(closer_chars.iter())
            .all(|(a, b)| a == b);
        if matches {
            return Some(i);
        }
        i += 1;
    }
    None
}
/// Strip HTML tags from a text segment, converting `<br>`/`<br/>` to newlines
/// and decoding common entities. Math segments are never passed through this
/// function (their LaTeX is passed verbatim to the renderer), so `<`/`>` inside
/// math is preserved.
fn strip_html(input: &str) -> String {
    let chars: Vec<char> = input.chars().collect();
    let mut out = String::new();
    let mut i = 0;
    let n = chars.len();
    while i < n {
        let c = chars[i];
        if c == '&' {
            // Entity decode
            if let Some(semi) = chars[i..].iter().position(|&ch| ch == ';') {
                let ent: String = chars[i + 1..i + semi].iter().collect();
                let decoded = match ent.as_str() {
                    "amp" => Some('&'),
                    "lt" => Some('<'),
                    "gt" => Some('>'),
                    "quot" => Some('"'),
                    "apos" | "#39" => Some('\''),
                    "nbsp" => Some(' '),
                    _ => None,
                };
                if let Some(ch) = decoded {
                    out.push(ch);
                    i += semi + 1;
                    continue;
                }
            }
            out.push(c);
            i += 1;
            continue;
        }
        if c == '<' {
            let is_close = chars.get(i + 1) == Some(&'/');
            let name_start = i + 1 + usize::from(is_close);
            let first = chars.get(name_start).copied();
            if !first.is_some_and(|ch| ch.is_ascii_alphabetic()) {
                out.push('<');
                i += 1;
                continue;
            }
            let mut name_end = name_start + 1;
            while name_end < n
                && (chars[name_end].is_ascii_alphanumeric() || chars[name_end] == '-')
            {
                name_end += 1;
            }
            if name_end >= n
                || !(chars[name_end].is_whitespace()
                    || chars[name_end] == '/'
                    || chars[name_end] == '>')
            {
                out.push('<');
                i += 1;
                continue;
            }
            let mut k = name_end;
            while k < n && chars[k] != '>' {
                k += 1;
            }
            if k >= n {
                out.push('<');
                i += 1;
                continue;
            }
            let tag_name: String = chars[name_start..name_end]
                .iter()
                .collect::<String>()
                .to_lowercase();
            i = k + 1;
            if tag_name == "br" || tag_name == "p" || tag_name == "div" || tag_name == "li" {
                out.push('\n');
            }
            continue;
        }
        out.push(c);
        i += 1;
    }
    out
}
/// Word-wrap text to fit within `max_chars` characters per line.
/// Long words are hard-broken across lines.
#[cfg(test)]
fn wrap_text(text: &str, max_chars: usize) -> Vec<String> {
    if text.is_empty() {
        return vec![String::new()];
    }
    let max_chars = max_chars.max(1);
    let char_count = text.chars().count();
    if char_count <= max_chars {
        return vec![text.to_string()];
    }
    let words: Vec<&str> = text.split_whitespace().collect();
    if words.is_empty() {
        return vec![text.to_string()];
    }
    let mut lines: Vec<String> = Vec::new();
    let mut current = String::new();
    for word in words {
        let word_chars: Vec<char> = word.chars().collect();
        if current.is_empty() {
            if word_chars.len() <= max_chars {
                current = word.to_string();
            } else {
                // Hard-break very long words
                let mut idx = 0;
                while idx < word_chars.len() {
                    let end = (idx + max_chars).min(word_chars.len());
                    let chunk: String = word_chars[idx..end].iter().collect();
                    if end >= word_chars.len() {
                        current = chunk;
                    } else {
                        lines.push(chunk);
                    }
                    idx = end;
                }
            }
        } else if current.chars().count() + 1 + word_chars.len() <= max_chars {
            current.push(' ');
            current.push_str(word);
        } else {
            lines.push(std::mem::take(&mut current));
            if word_chars.len() <= max_chars {
                current = word.to_string();
            } else {
                let mut idx = 0;
                while idx < word_chars.len() {
                    let end = (idx + max_chars).min(word_chars.len());
                    let chunk: String = word_chars[idx..end].iter().collect();
                    if end >= word_chars.len() {
                        current = chunk;
                    } else {
                        lines.push(chunk);
                    }
                    idx = end;
                }
            }
        }
    }
    if !current.is_empty() {
        lines.push(current);
    }
    if lines.is_empty() {
        lines.push(text.to_string());
    }
    lines
}
const PAGE_WIDTH: f32 = 215.9;
const PAGE_HEIGHT: f32 = 279.4;
const MARGIN_X: f32 = 16.0;
const MARGIN_TOP: f32 = 13.0;
const MARGIN_BOTTOM: f32 = 18.0;
const TITLE_SIZE: f32 = 19.0;
const SUBTITLE_SIZE: f32 = 9.8;
const BRAND_SIZE: f32 = 7.4;
const FIELD_LABEL_SIZE: f32 = 6.6;
const FIELD_VALUE_SIZE: f32 = 8.4;
const BODY_SIZE: f32 = 10.5;
const ANSWER_SIZE: f32 = 9.4;
const SECTION_SIZE: f32 = 13.0;
const FOOTER_SIZE: f32 = 8.0;
const RUNNING_SIZE: f32 = 8.0;
const LINE_SPACING: f32 = 1.4;
const ANSWER_LEADING: f32 = 1.32;
const QUESTION_INDENT: f32 = 7.4;
const QUESTION_GAP: f32 = 12.0;
const ANSWER_INDENT: f32 = 6.2;
const ANSWER_GAP: f32 = 2.0;
const SOLUTION_GAP: f32 = 5.0;
const GRID_LINE_THICKNESS: f32 = 0.15;
const GRID_LINE_GRAY: f32 = 0.78;
const GRID_BORDER_THICKNESS: f32 = 0.35;
const GRID_BORDER_GRAY: f32 = 0.4;
const COLUMN_GAP: f32 = 9.0;
const KEY_COLUMN_GAP: f32 = 7.0;
const MM_PER_PX: f32 = 25.4 / 300.0;
const MATH_EM_PX: f32 = 40.0;
const MATH_DPR: f32 = 3.0;
const MATH_PAD_PX: f32 = 2.0;
// Helvetica advance widths in 1/1000 em for ASCII 32..126, from the Adobe AFM.
// printpdf does not expose builtin-font metrics, so measuring is local. Without
// it every centering, column and right-aligned field is off by a guess.
const HELVETICA: [u16; 95] = [
    278, 278, 355, 556, 556, 889, 667, 222, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
    556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667,
    611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
    667, 611, 278, 278, 278, 469, 556, 222, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500,
    222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const HELVETICA_BOLD: [u16; 95] = [
    278, 333, 474, 556, 556, 889, 722, 278, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556,
    556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667,
    611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667,
    667, 611, 333, 278, 333, 584, 556, 278, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556,
    278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];
/// The page box and margins an export is laid out in. The defaults reproduce
/// the original Letter portrait geometry exactly; paper size, orientation and
/// margins override it.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Geometry {
    width: f32,
    height: f32,
    margin_x: f32,
    margin_top: f32,
    margin_bottom: f32,
    running_top: f32,
}
impl Geometry {
    fn resolve(opts: &WorksheetOptsRust) -> Geometry {
        let (mut width, mut height) = match opts.paper_size.as_deref() {
            Some("a4") => (210.0, 297.0),
            _ => (PAGE_WIDTH, PAGE_HEIGHT),
        };
        if opts.orientation.as_deref() == Some("landscape") {
            std::mem::swap(&mut width, &mut height);
        }
        let (margin_x, margin_top, margin_bottom) = match opts.margins_in {
            Some(inches) if inches > 0.0 => {
                let limit = width.min(height) / 2.0 - 10.0;
                let mm = ((inches as f32) * 25.4).clamp(10.0, limit);
                (mm, mm, mm)
            }
            _ => (MARGIN_X, MARGIN_TOP, MARGIN_BOTTOM),
        };
        Geometry {
            width,
            height,
            margin_x,
            margin_top,
            margin_bottom,
            running_top: margin_top * 1.5,
        }
    }
    fn content_width(&self) -> f32 {
        self.width - 2.0 * self.margin_x
    }
    fn body_bottom(&self) -> f32 {
        self.height - self.margin_bottom
    }
}
fn pt_to_mm(pt: f32) -> f32 {
    pt * 0.352778
}
fn line_height(font_size: f32) -> f32 {
    pt_to_mm(font_size) * LINE_SPACING
}
#[derive(Clone, Copy, PartialEq, Eq)]
enum Face {
    Regular,
    Bold,
}
fn latin_base(c: char) -> Option<char> {
    Some(match c {
        '\u{00C0}'..='\u{00C6}' => 'A',
        '\u{00C7}' => 'C',
        '\u{00C8}'..='\u{00CB}' => 'E',
        '\u{00CC}'..='\u{00CF}' => 'I',
        '\u{00D1}' => 'N',
        '\u{00D2}'..='\u{00D6}' | '\u{00D8}' => 'O',
        '\u{00D9}'..='\u{00DC}' => 'U',
        '\u{00DD}' => 'Y',
        '\u{00DF}' => 's',
        '\u{00E0}'..='\u{00E6}' => 'a',
        '\u{00E7}' => 'c',
        '\u{00E8}'..='\u{00EB}' => 'e',
        '\u{00EC}'..='\u{00EF}' => 'i',
        '\u{00F1}' => 'n',
        '\u{00F2}'..='\u{00F6}' | '\u{00F8}' => 'o',
        '\u{00F9}'..='\u{00FC}' => 'u',
        '\u{00FD}' | '\u{00FF}' => 'y',
        _ => return None,
    })
}
fn helvetica_width(c: char, bold: bool) -> f32 {
    let code = c as u32;
    if (32..=126).contains(&code) {
        let table = if bold { &HELVETICA_BOLD } else { &HELVETICA };
        return table[(code - 32) as usize] as f32 / 1000.0;
    }
    match c {
        '\u{00A0}' => 0.278,
        '\u{00B0}' => 0.4,
        '\u{00B1}' => 0.584,
        '\u{00B5}' => 0.556,
        '\u{00D7}' | '\u{00F7}' => 0.584,
        _ => latin_base(c)
            .map(|base| helvetica_width(base, bold))
            .unwrap_or(0.556),
    }
}
/// The three faces a worksheet draws with, plus the metrics of the embedded
/// face so Unicode text can be measured as precisely as Latin-1 text.
struct FontSet {
    regular: PdfFontHandle,
    bold: PdfFontHandle,
    math: PdfFontHandle,
    metrics: ParsedFont,
}
impl FontSet {
    fn new(doc: &mut PdfDocument, parsed: ParsedFont) -> Self {
        let math = PdfFontHandle::External(doc.add_font(&parsed));
        FontSet {
            regular: PdfFontHandle::Builtin(BuiltinFont::Helvetica),
            bold: PdfFontHandle::Builtin(BuiltinFont::HelveticaBold),
            math,
            metrics: parsed,
        }
    }
    fn handle(&self, face: Face, text: &str) -> PdfFontHandle {
        if text.chars().all(|c| (c as u32) <= 0xFF) {
            match face {
                Face::Bold => self.bold.clone(),
                Face::Regular => self.regular.clone(),
            }
        } else {
            self.math.clone()
        }
    }
    fn measure(&self, text: &str, size_pt: f32, face: Face) -> f32 {
        let size_mm = pt_to_mm(size_pt);
        let unicode = text.chars().any(|c| (c as u32) > 0xFF);
        if unicode {
            let per_em = self.metrics.units_per_em.max(1) as f32;
            let total: f32 = text
                .chars()
                .map(|c| {
                    self.metrics
                        .lookup_glyph_index(c as u32)
                        .and_then(|g| self.metrics.get_glyph_width(g))
                        .map(|w| w as f32 / per_em)
                        .unwrap_or(0.5)
                })
                .sum();
            total * size_mm
        } else {
            let bold = face == Face::Bold;
            text.chars().map(|c| helvetica_width(c, bold)).sum::<f32>() * size_mm
        }
    }
}
/// A LaTeX expression rasterized at a fixed em size together with the metrics
/// RaTeX reports for it. The metrics are what let it sit on the text baseline
/// instead of being scaled to an arbitrary line height.
struct RenderedMath {
    image: RawImage,
    height_px: u32,
    width_mm: f32,
    ascent_mm: f32,
    depth_mm: f32,
    pad_mm: f32,
    scale: f32,
}
impl RenderedMath {
    /// Scales the whole expression down when it cannot fit the column. An
    /// expression that overflows the gutter is worse than one set smaller.
    fn shrink_to(&mut self, max_width: f32) {
        if self.width_mm <= 0.0 || self.width_mm <= max_width {
            return;
        }
        let factor = (max_width / self.width_mm).max(0.2);
        self.width_mm *= factor;
        self.ascent_mm *= factor;
        self.depth_mm *= factor;
        self.pad_mm *= factor;
        self.scale *= factor;
    }
}
fn render_math(latex: &str, display: bool, size_pt: f32) -> Result<RenderedMath, String> {
    let trimmed = latex.trim();
    if trimmed.is_empty() {
        return Err("empty latex".to_string());
    }
    let nodes = ratex_parse(trimmed).map_err(|e| format!("ratex parse error: {:?}", e))?;
    let style = if display {
        RatexMathStyle::Display
    } else {
        RatexMathStyle::Text
    };
    let layout_opts = RatexLayoutOptions {
        style,
        ..Default::default()
    };
    let layout_box = ratex_do_layout(&nodes, &layout_opts);
    let display_list = ratex_to_display_list(&layout_box);
    let render_opts = RatexRenderOptions {
        font_size: MATH_EM_PX,
        padding: MATH_PAD_PX,
        background_color: RatexColor::WHITE,
        font_dir: String::new(),
        device_pixel_ratio: MATH_DPR,
    };
    let png = ratex_render_to_png(&display_list, &render_opts)?;
    let image = RawImage::decode_from_bytes(&png, &mut Vec::new())
        .map_err(|e| format!("image build: {}", e))?;
    let em_mm = pt_to_mm(size_pt);
    let scale = em_mm / (MATH_EM_PX * MATH_DPR * MM_PER_PX);
    let pad_mm = MATH_PAD_PX * MATH_DPR * MM_PER_PX * scale;
    // The raster's ink can be wider than the layout box (delimiters, italic
    // correction), so the advance is taken from the pixels that are actually
    // painted; otherwise a wide expression overlaps whatever follows it.
    let width_mm = image.width as f32 * MM_PER_PX * scale - 2.0 * pad_mm;
    Ok(RenderedMath {
        height_px: image.height as u32,
        width_mm,
        ascent_mm: layout_box.height as f32 * em_mm,
        depth_mm: layout_box.depth as f32 * em_mm,
        pad_mm,
        scale,
        image,
    })
}
enum Atom {
    Text {
        text: String,
        face: Face,
        size: f32,
        width_mm: f32,
    },
    Math(RenderedMath),
}
struct Line {
    atoms: Vec<Atom>,
    width: f32,
    ascent: f32,
    descent: f32,
    extra: f32,
    centered: bool,
}
impl Line {
    fn advance(&self) -> f32 {
        self.ascent + self.descent + self.extra
    }
    fn empty(size: f32) -> Line {
        Line {
            atoms: Vec::new(),
            width: 0.0,
            ascent: pt_to_mm(size) * 0.75,
            descent: pt_to_mm(size) * 0.25,
            extra: pt_to_mm(size) * (LINE_SPACING - 1.0),
            centered: false,
        }
    }
}
fn line_metrics(atoms: &[Atom], size: f32) -> (f32, f32) {
    let mut ascent = pt_to_mm(size) * 0.75;
    let mut descent = pt_to_mm(size) * 0.25;
    for atom in atoms {
        if let Atom::Math(math) = atom {
            ascent = ascent.max(math.ascent_mm + math.pad_mm);
            descent = descent.max(math.depth_mm + math.pad_mm);
        }
    }
    (ascent, descent)
}
struct RichBuilder<'a> {
    fonts: &'a FontSet,
    width: f32,
    size: f32,
    leading: f32,
    lines: Vec<Line>,
    atoms: Vec<Atom>,
    x: f32,
    trailing_space: bool,
}
impl<'a> RichBuilder<'a> {
    fn new(fonts: &'a FontSet, width: f32, size: f32, leading: f32) -> Self {
        RichBuilder {
            fonts,
            width,
            size,
            leading,
            lines: Vec::new(),
            atoms: Vec::new(),
            x: 0.0,
            trailing_space: false,
        }
    }
    fn push_atom(&mut self, text: &str, face: Face, size: f32, width_mm: f32) {
        self.atoms.push(Atom::Text {
            text: text.to_string(),
            face,
            size,
            width_mm,
        });
        self.x += width_mm;
        self.trailing_space = false;
    }
    fn space(&mut self) {
        if self.atoms.is_empty() || self.trailing_space {
            return;
        }
        let width_mm = self.fonts.measure(" ", self.size, Face::Regular);
        self.push_atom(" ", Face::Regular, self.size, width_mm);
    }
    fn word(&mut self, word: &str, face: Face, size: f32) {
        let width_mm = self.fonts.measure(word, size, face);
        if self.x + width_mm <= self.width || self.atoms.is_empty() && width_mm <= self.width {
            self.push_atom(word, face, size, width_mm);
            return;
        }
        if !self.atoms.is_empty() {
            self.break_line();
            let again = self.fonts.measure(word, size, face);
            if again <= self.width {
                self.push_atom(word, face, size, again);
                return;
            }
        }
        // A single word wider than the column is broken by characters, because
        // dropping it or letting it run past the margin both lose content.
        let chars: Vec<char> = word.chars().collect();
        let mut start = 0;
        while start < chars.len() {
            let mut end = chars.len();
            while end > start + 1 {
                let candidate: String = chars[start..end].iter().collect();
                if self.fonts.measure(&candidate, size, face) <= self.width {
                    break;
                }
                end -= 1;
            }
            let piece: String = chars[start..end].iter().collect();
            let width_mm = self.fonts.measure(&piece, size, face);
            self.push_atom(&piece, face, size, width_mm);
            start = end;
            if start < chars.len() {
                self.break_line();
            }
        }
    }
    fn inline_math(&mut self, mut math: RenderedMath) {
        math.shrink_to(self.width);
        if self.x > 0.0 && self.x + math.width_mm > self.width {
            self.break_line();
        }
        self.x += math.width_mm;
        self.atoms.push(Atom::Math(math));
        self.trailing_space = false;
    }
    fn display(&mut self, mut math: RenderedMath) {
        math.shrink_to(self.width);
        self.break_line();
        let ascent = (pt_to_mm(self.size) * 0.75).max(math.ascent_mm + math.pad_mm) + 1.6;
        let descent = (pt_to_mm(self.size) * 0.25).max(math.depth_mm + math.pad_mm) + 1.6;
        let width = math.width_mm;
        self.lines.push(Line {
            atoms: vec![Atom::Math(math)],
            width,
            ascent,
            descent,
            extra: 0.0,
            centered: true,
        });
    }
    fn break_line(&mut self) {
        while let Some(Atom::Text { text, width_mm, .. }) = self.atoms.last() {
            if text != " " {
                break;
            }
            let width_mm = *width_mm;
            self.atoms.pop();
            self.x -= width_mm;
        }
        if self.atoms.is_empty() {
            self.x = 0.0;
            return;
        }
        let (ascent, descent) = line_metrics(&self.atoms, self.size);
        let width = self.x;
        let atoms = std::mem::take(&mut self.atoms);
        self.lines.push(Line {
            atoms,
            width,
            ascent,
            descent,
            extra: pt_to_mm(self.size) * (self.leading - 1.0),
            centered: false,
        });
        self.x = 0.0;
        self.trailing_space = false;
    }
    fn finish(mut self) -> Vec<Line> {
        self.break_line();
        self.lines
    }
}
enum Piece {
    Word(String),
    Space,
    Break,
}
fn text_pieces(text: &str) -> Vec<Piece> {
    let clean = strip_html(text);
    let mut pieces = Vec::new();
    let mut word = String::new();
    for ch in clean.chars() {
        if ch == '\n' {
            if !word.is_empty() {
                pieces.push(Piece::Word(std::mem::take(&mut word)));
            }
            pieces.push(Piece::Break);
        } else if ch.is_whitespace() {
            if !word.is_empty() {
                pieces.push(Piece::Word(std::mem::take(&mut word)));
            }
            if !matches!(
                pieces.last(),
                Some(Piece::Space) | Some(Piece::Break) | None
            ) {
                pieces.push(Piece::Space);
            }
        } else {
            word.push(ch);
        }
    }
    if !word.is_empty() {
        pieces.push(Piece::Word(word));
    }
    pieces
}
fn feed_words(builder: &mut RichBuilder, text: &str, size: f32) {
    for piece in text_pieces(text) {
        match piece {
            Piece::Word(word) => builder.word(&word, Face::Regular, size),
            Piece::Space => builder.space(),
            Piece::Break => builder.break_line(),
        }
    }
}
fn layout_segments(
    segments: &[Segment],
    width: f32,
    size: f32,
    fonts: &FontSet,
    leading: f32,
) -> Vec<Line> {
    let mut builder = RichBuilder::new(fonts, width, size, leading);
    for segment in segments {
        match segment {
            Segment::Text(raw) => feed_words(&mut builder, raw, size),
            Segment::InlineMath(latex) => match render_math(latex, false, size) {
                Ok(math) => builder.inline_math(math),
                Err(_) => feed_words(&mut builder, &latex_to_readable(latex), size),
            },
            Segment::DisplayMath(latex) => match render_math(latex, true, size) {
                Ok(math) => builder.display(math),
                Err(_) => {
                    builder.break_line();
                    feed_words(&mut builder, &latex_to_readable(latex), size);
                    builder.break_line();
                }
            },
        }
    }
    builder.finish()
}
/// The answer that is actually graded: the correct value when it is present,
/// otherwise the presentation display.
fn graded_answer(question: &QuestionDtoRust) -> &str {
    if !question.correct.trim().is_empty() {
        return &question.correct;
    }
    question
        .display
        .as_deref()
        .filter(|value| !value.trim().is_empty())
        .unwrap_or(&question.correct)
}
fn text_or_math_segments(raw: &str) -> Vec<Segment> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Vec::new();
    }
    let delimited = trimmed.contains("\\(") || trimmed.contains("\\[") || trimmed.contains('$');
    if delimited {
        return parse_segments(trimmed);
    }
    let latex = trimmed.contains('\\') || trimmed.contains('^') || trimmed.contains('_');
    if latex {
        return parse_segments(&format!("\\({}\\)", trimmed));
    }
    vec![Segment::Text(trimmed.to_string())]
}
fn answer_segments(question: &QuestionDtoRust) -> Vec<Segment> {
    text_or_math_segments(graded_answer(question))
}
/// A choice's display letter: (A) for the first option, (B) for the second.
fn option_letter(index: usize) -> char {
    (b'A' + (index % 26) as u8) as char
}
/// Choices and answers arrive as mixed LaTeX and plain text, so they are
/// compared in the same readable form the worksheet prints.
fn canonical_answer(text: &str) -> String {
    latex_to_readable(text).trim().to_string()
}
/// The letter of the choice that matches the graded answer, if any.
fn choice_letter(question: &QuestionDtoRust) -> Option<char> {
    let choices = question.choices.as_ref()?;
    for candidate in [
        Some(question.correct.as_str()),
        question.alternate.as_deref(),
        question.display.as_deref(),
    ]
    .into_iter()
    .flatten()
    {
        let target = canonical_answer(candidate);
        if target.is_empty() {
            continue;
        }
        if let Some(index) = choices
            .iter()
            .position(|choice| canonical_answer(choice) == target)
        {
            return Some(option_letter(index));
        }
    }
    None
}
/// What the key prints for a question: the choice letter when the answer is
/// one of the options, otherwise the answer itself.
fn graded_segments(question: &QuestionDtoRust) -> Vec<Segment> {
    match choice_letter(question) {
        Some(letter) => vec![Segment::Text(format!("({})", letter))],
        None => answer_segments(question),
    }
}
struct Block {
    number: Option<String>,
    number_size: f32,
    indent: f32,
    content_width: f32,
    lines: Vec<Line>,
    gap_after: f32,
}
impl Block {
    fn remaining_height(&self, from: usize) -> f32 {
        let mut height: f32 = self.lines[from..].iter().map(Line::advance).sum();
        height += self.gap_after;
        height
    }
}
/// How many question columns the worksheet uses: the requested count,
/// clamped to 1..3, or the traditional two when unset.
fn question_columns(opts: &WorksheetOptsRust) -> usize {
    match opts.columns {
        Some(columns) => columns.clamp(1, 3) as usize,
        None => 2,
    }
}
fn question_block(
    index: usize,
    question: &QuestionDtoRust,
    width: f32,
    fonts: &FontSet,
    opts: &WorksheetOptsRust,
) -> Block {
    let show_number = opts.show_question_numbers;
    let indent = if show_number { QUESTION_INDENT } else { 0.0 };
    let mut segments = text_or_math_segments(&question.latex);
    if let Some(choices) = question
        .choices
        .as_ref()
        .filter(|choices| !choices.is_empty())
    {
        for (choice_index, choice) in choices.iter().enumerate() {
            segments.push(Segment::Text("\n".to_string()));
            segments.push(Segment::Text(format!("({}) ", option_letter(choice_index))));
            segments.extend(text_or_math_segments(choice));
        }
    }
    if opts.answer_key_mode == AnswerKeyMode::InContext {
        segments.push(Segment::Text("   \u{2192}   ".to_string()));
        segments.extend(graded_segments(question));
    }
    let mut lines = layout_segments(&segments, width - indent, BODY_SIZE, fonts, LINE_SPACING);
    if lines.is_empty() {
        lines.push(Line::empty(BODY_SIZE));
    }
    let spacing = match opts.work_spacing {
        Some(value) if value > 0.0 => value as f32,
        _ => 1.0,
    };
    Block {
        number: if show_number {
            Some(format!("{})", index + 1))
        } else {
            None
        },
        number_size: BODY_SIZE,
        indent,
        content_width: width - indent,
        lines,
        gap_after: QUESTION_GAP * spacing,
    }
}
fn answer_block(index: usize, question: &QuestionDtoRust, width: f32, fonts: &FontSet) -> Block {
    let indent = ANSWER_INDENT;
    let mut lines = layout_segments(
        &graded_segments(question),
        width - indent,
        ANSWER_SIZE,
        fonts,
        ANSWER_LEADING,
    );
    if lines.is_empty() {
        lines.push(Line::empty(ANSWER_SIZE));
    }
    Block {
        number: Some(format!("{})", index + 1)),
        number_size: ANSWER_SIZE,
        indent,
        content_width: width - indent,
        lines,
        gap_after: ANSWER_GAP,
    }
}
fn plain_line(text: String, size: f32, leading: f32, fonts: &FontSet) -> Line {
    let width = fonts.measure(&text, size, Face::Regular);
    let (ascent, descent) = line_metrics(&[], size);
    Line {
        atoms: vec![Atom::Text {
            text,
            face: Face::Regular,
            size,
            width_mm: width,
        }],
        width,
        ascent,
        descent,
        extra: pt_to_mm(size) * (leading - 1.0),
        centered: false,
    }
}
fn solution_block(index: usize, question: &QuestionDtoRust, width: f32, fonts: &FontSet) -> Block {
    let indent = QUESTION_INDENT;
    let content_width = width - indent;
    let mut lines: Vec<Line> = Vec::new();
    if let Some(topic) = question
        .topic
        .as_deref()
        .map(str::trim)
        .filter(|topic| !topic.is_empty())
    {
        for line in wrap_to_width(
            &format!("Topic: {}", humanize_topic(topic)),
            BODY_SIZE,
            Face::Regular,
            fonts,
            content_width,
        ) {
            lines.push(plain_line(line, BODY_SIZE, LINE_SPACING, fonts));
        }
    }
    let steps: Vec<&str> = question
        .solution
        .as_deref()
        .map(|steps| {
            steps
                .iter()
                .map(|step| step.trim())
                .filter(|step| !step.is_empty())
                .collect()
        })
        .unwrap_or_default();
    if steps.is_empty() {
        for line in wrap_to_width(
            "See the answer key.",
            BODY_SIZE,
            Face::Regular,
            fonts,
            content_width,
        ) {
            lines.push(plain_line(line, BODY_SIZE, LINE_SPACING, fonts));
        }
    } else {
        for (step_index, step) in steps.iter().enumerate() {
            let readable = latex_to_readable(step);
            let text = format!("Step {}: {}", step_index + 1, readable.trim());
            for line in wrap_to_width(&text, BODY_SIZE, Face::Regular, fonts, content_width) {
                lines.push(plain_line(line, BODY_SIZE, LINE_SPACING, fonts));
            }
        }
    }
    if lines.is_empty() {
        lines.push(Line::empty(BODY_SIZE));
    }
    Block {
        number: Some(format!("{})", index + 1)),
        number_size: BODY_SIZE,
        indent,
        content_width,
        lines,
        gap_after: SOLUTION_GAP,
    }
}
struct Placement {
    block: usize,
    from: usize,
    to: usize,
}
impl Placement {
    fn height(&self, blocks: &[Block]) -> f32 {
        let block = &blocks[self.block];
        let mut height: f32 = block.lines[self.from..self.to]
            .iter()
            .map(Line::advance)
            .sum();
        if self.to == block.lines.len() {
            height += block.gap_after;
        }
        height
    }
}
struct Cursor {
    block: usize,
    line: usize,
}
impl Cursor {
    fn new() -> Self {
        Cursor { block: 0, line: 0 }
    }
    fn done(&self, blocks: &[Block]) -> bool {
        self.block >= blocks.len()
    }
    /// Fills one column, stopping at `target` once it holds something so the
    /// last page stays balanced, and never past `cap`. A block that does not
    /// fit an empty column is split by line rather than lost.
    fn column(&mut self, blocks: &[Block], cap: f32, target: f32) -> Vec<Placement> {
        let mut placements = Vec::new();
        let mut used = 0.0;
        while self.block < blocks.len() {
            let block = &blocks[self.block];
            let remaining = block.remaining_height(self.line);
            let soft = if used == 0.0 { cap } else { target.min(cap) };
            if used + remaining <= soft {
                placements.push(Placement {
                    block: self.block,
                    from: self.line,
                    to: block.lines.len(),
                });
                used += remaining;
                self.block += 1;
                self.line = 0;
                continue;
            }
            if used == 0.0 {
                let mut to = self.line;
                let mut height = 0.0;
                while to < block.lines.len() {
                    let mut advance = block.lines[to].advance();
                    if to + 1 == block.lines.len() {
                        advance += block.gap_after;
                    }
                    if height + advance > cap && to > self.line {
                        break;
                    }
                    height += advance;
                    to += 1;
                }
                if to == self.line {
                    to += 1;
                }
                placements.push(Placement {
                    block: self.block,
                    from: self.line,
                    to,
                });
                self.line = to;
                if self.line >= block.lines.len() {
                    self.block += 1;
                    self.line = 0;
                }
            }
            break;
        }
        placements
    }
}
fn rebalance_last_page(pages: &mut [Vec<(Vec<Placement>, f32)>], blocks: &[Block], cap: f32) {
    let Some(last) = pages.last_mut() else {
        return;
    };
    if last.len() < 2 || last[0].0.is_empty() {
        return;
    }
    if last[1].1 >= last[0].1 * 0.6 {
        return;
    }
    if last[0].0[0].from != 0 {
        return;
    }
    let whole = last.iter().all(|(placements, _)| {
        placements.iter().all(|placement| {
            placement.from == 0 && placement.to == blocks[placement.block].lines.len()
        })
    });
    if !whole {
        return;
    }
    let start = last[0].0[0].block;
    let mut heights = Vec::new();
    for block in &blocks[start..] {
        heights.push(block.remaining_height(0));
    }
    let total: f32 = heights.iter().sum();
    if total <= 0.0 || total > 2.0 * cap {
        return;
    }
    let mut best_split = 0usize;
    let mut best_diff = f32::INFINITY;
    let mut prefix = 0.0;
    for (index, height) in heights.iter().enumerate() {
        prefix += *height;
        let suffix = total - prefix;
        if prefix > cap || suffix > cap {
            continue;
        }
        let diff = (prefix - suffix).abs();
        if diff < best_diff {
            best_diff = diff;
            best_split = index + 1;
        }
    }
    if best_split == 0 {
        return;
    }
    let make = |from: usize, to: usize| -> Vec<Placement> {
        (from..to)
            .map(|block| Placement {
                block,
                from: 0,
                to: blocks[block].lines.len(),
            })
            .collect()
    };
    let left = make(start, start + best_split);
    let right = make(start + best_split, blocks.len());
    let left_used: f32 = heights[..best_split].iter().sum();
    let right_used = total - left_used;
    *last = vec![(left, left_used), (right, right_used)];
}
fn pdf_y(geo: &Geometry, top: f32) -> f32 {
    geo.height - top
}
#[derive(Clone, Copy)]
struct TextStyle {
    size: f32,
    face: Face,
    gray: f32,
}
fn style(size: f32, face: Face, gray: f32) -> TextStyle {
    TextStyle { size, face, gray }
}
fn draw_text(
    ops: &mut Vec<Op>,
    fonts: &FontSet,
    text: &str,
    x: f32,
    baseline: f32,
    style: TextStyle,
    geo: &Geometry,
) {
    if text.is_empty() {
        return;
    }
    ops.push(Op::SetFillColor {
        col: Color::Rgb(Rgb::new(style.gray, style.gray, style.gray, None)),
    });
    let font = fonts.handle(style.face, text);
    push_text(ops, x, pdf_y(geo, baseline), style.size, &font, text);
}
fn push_text(
    ops: &mut Vec<Op>,
    x_mm: f32,
    y_mm: f32,
    font_size: f32,
    font: &PdfFontHandle,
    text: &str,
) {
    ops.push(Op::StartTextSection);
    ops.push(Op::SetFont {
        font: font.clone(),
        size: Pt(font_size),
    });
    ops.push(Op::SetTextCursor {
        pos: Point::new(Mm(x_mm), Mm(y_mm)),
    });
    ops.push(Op::ShowText {
        items: vec![TextItem::Text(text.to_string())],
    });
    ops.push(Op::EndTextSection);
}
fn draw_segment(
    ops: &mut Vec<Op>,
    from: (f32, f32),
    to: (f32, f32),
    thickness_mm: f32,
    gray: f32,
    geo: &Geometry,
) {
    let color = Color::Rgb(Rgb::new(gray, gray, gray, None));
    ops.push(Op::SetOutlineColor { col: color });
    ops.push(Op::SetOutlineThickness {
        pt: Pt(thickness_mm / 0.352778),
    });
    ops.push(Op::DrawLine {
        line: printpdf::Line {
            points: vec![
                LinePoint {
                    p: Point::new(Mm(from.0), Mm(pdf_y(geo, from.1))),
                    bezier: false,
                },
                LinePoint {
                    p: Point::new(Mm(to.0), Mm(pdf_y(geo, to.1))),
                    bezier: false,
                },
            ],
            is_closed: false,
        },
    });
}
fn draw_rule(
    ops: &mut Vec<Op>,
    from_x: f32,
    to_x: f32,
    y: f32,
    thickness_mm: f32,
    gray: f32,
    geo: &Geometry,
) {
    draw_segment(ops, (from_x, y), (to_x, y), thickness_mm, gray, geo);
}
fn graph_paper_spacing(mode: Option<&str>) -> Option<f32> {
    match mode {
        Some("quarter") => Some(25.4 * 0.25),
        Some("half") => Some(25.4 * 0.5),
        Some("one") => Some(25.4),
        _ => None,
    }
}
fn grid_line_positions(start: f32, end: f32, step: f32) -> Vec<f32> {
    let mut positions = Vec::new();
    if step <= 0.0 || end <= start {
        return positions;
    }
    let mut index = 1u32;
    loop {
        let position = start + index as f32 * step;
        if position >= end - 0.01 {
            break;
        }
        positions.push(position);
        index += 1;
    }
    positions
}
fn draw_grid(ops: &mut Vec<Op>, geo: &Geometry, top: f32, step: f32) {
    let left = geo.margin_x;
    let right = geo.width - geo.margin_x;
    let bottom = geo.body_bottom();
    if step <= 0.0 || right <= left || bottom <= top {
        return;
    }
    for x in grid_line_positions(left, right, step) {
        draw_segment(
            ops,
            (x, top),
            (x, bottom),
            GRID_LINE_THICKNESS,
            GRID_LINE_GRAY,
            geo,
        );
    }
    for y in grid_line_positions(top, bottom, step) {
        draw_segment(
            ops,
            (left, y),
            (right, y),
            GRID_LINE_THICKNESS,
            GRID_LINE_GRAY,
            geo,
        );
    }
    let border = [
        ((left, top), (right, top)),
        ((left, bottom), (right, bottom)),
        ((left, top), (left, bottom)),
        ((right, top), (right, bottom)),
    ];
    for (from, to) in border {
        draw_segment(ops, from, to, GRID_BORDER_THICKNESS, GRID_BORDER_GRAY, geo);
    }
}
fn place_math(
    ops: &mut Vec<Op>,
    doc: &mut PdfDocument,
    math: &RenderedMath,
    left_mm: f32,
    bottom_mm: f32,
) {
    if math.height_px == 0 {
        return;
    }
    let id = doc.add_image(&math.image);
    let transform = XObjectTransform {
        translate_x: Some(Mm(left_mm).into()),
        translate_y: Some(Mm(bottom_mm).into()),
        scale_x: Some(math.scale),
        scale_y: Some(math.scale),
        dpi: Some(300.0),
        ..Default::default()
    };
    ops.push(Op::UseXobject { id, transform });
}
/// The mutable drawing state shared by the block renderers: the page's
/// operation list, the document (for math images), the fonts and the page
/// geometry. Bundling them keeps the renderers under the argument budget.
struct Canvas<'a> {
    ops: &'a mut Vec<Op>,
    doc: &'a mut PdfDocument,
    fonts: &'a FontSet,
    geo: &'a Geometry,
}
fn draw_line(canvas: &mut Canvas, line: &Line, x: f32, width: f32, baseline: f32) {
    let start = if line.centered {
        x + (width - line.width) / 2.0
    } else {
        x
    };
    // One cursor advances over every atom so images land where the text left
    // room for them. Images are painted first, at their recorded positions, so
    // their white padding cannot cover a glyph.
    let mut cursor = start;
    let mut positions: Vec<(usize, f32)> = Vec::with_capacity(line.atoms.len());
    for (index, atom) in line.atoms.iter().enumerate() {
        positions.push((index, cursor));
        cursor += match atom {
            Atom::Text { width_mm, .. } => *width_mm,
            Atom::Math(math) => math.width_mm,
        };
    }
    for (index, x) in &positions {
        if let Atom::Math(math) = &line.atoms[*index] {
            place_math(
                canvas.ops,
                canvas.doc,
                math,
                *x - math.pad_mm,
                pdf_y(canvas.geo, baseline + math.depth_mm + math.pad_mm),
            );
        }
    }
    for (index, x) in &positions {
        if let Atom::Text {
            text, face, size, ..
        } = &line.atoms[*index]
        {
            if !text.trim().is_empty() {
                draw_text(
                    canvas.ops,
                    canvas.fonts,
                    text,
                    *x,
                    baseline,
                    style(*size, *face, 0.1),
                    canvas.geo,
                );
            }
        }
    }
}
fn split_three(heights: &[f32], cap: f32) -> Option<(usize, usize)> {
    if heights.len() < 3 {
        return None;
    }
    let mut prefix = Vec::with_capacity(heights.len() + 1);
    prefix.push(0.0);
    for height in heights {
        prefix.push(prefix.last().unwrap() + height);
    }
    let total = *prefix.last().unwrap();
    if total > 3.0 * cap {
        return None;
    }
    let mut best: Option<(usize, usize)> = None;
    let mut best_score = f32::INFINITY;
    for left in 1..heights.len() - 1 {
        for middle in left + 1..heights.len() {
            let a = prefix[left];
            let b = prefix[middle] - prefix[left];
            let c = total - prefix[middle];
            if a > cap || b > cap || c > cap {
                continue;
            }
            let score = (a.max(b).max(c) - a.min(b).min(c)).abs();
            if score < best_score {
                best_score = score;
                best = Some((left, middle));
            }
        }
    }
    best
}
fn placements_for(blocks: &[Block], from: usize, to: usize) -> Vec<Placement> {
    (from..to)
        .map(|block| Placement {
            block,
            from: 0,
            to: blocks[block].lines.len(),
        })
        .collect()
}
fn draw_placements(
    canvas: &mut Canvas,
    blocks: &[Block],
    placements: &[Placement],
    x: f32,
    top: f32,
) {
    let mut y = top;
    for placement in placements {
        let block = &blocks[placement.block];
        let content_x = x + block.indent;
        for (index, line) in block.lines[placement.from..placement.to].iter().enumerate() {
            let baseline = y + line.ascent;
            if index == 0 && placement.from == 0 {
                if let Some(number) = &block.number {
                    draw_text(
                        canvas.ops,
                        canvas.fonts,
                        number,
                        x,
                        baseline,
                        style(block.number_size, Face::Bold, 0.1),
                        canvas.geo,
                    );
                }
            }
            draw_line(canvas, line, content_x, block.content_width, baseline);
            y += line.advance();
        }
        if placement.to == block.lines.len() {
            y += block.gap_after;
        }
    }
}
fn ensure_page(pages: &mut Vec<Vec<Op>>, index: usize) {
    while pages.len() <= index {
        pages.push(Vec::new());
    }
}
fn wrap_to_width(text: &str, size: f32, face: Face, fonts: &FontSet, width: f32) -> Vec<String> {
    let mut lines = Vec::new();
    let mut current = String::new();
    for word in text.split_whitespace() {
        let candidate = if current.is_empty() {
            word.to_string()
        } else {
            format!("{} {}", current, word)
        };
        if !current.is_empty() && fonts.measure(&candidate, size, face) > width {
            lines.push(std::mem::take(&mut current));
            current = word.to_string();
        } else {
            current = candidate;
        }
        while !current.is_empty() && fonts.measure(&current, size, face) > width {
            let chars: Vec<char> = current.chars().collect();
            let mut end = chars.len();
            while end > 1
                && fonts.measure(&chars[..end].iter().collect::<String>(), size, face) > width
            {
                end -= 1;
            }
            lines.push(chars[..end].iter().collect());
            current = chars[end..].iter().collect();
        }
    }
    if !current.is_empty() {
        lines.push(current);
    }
    lines
}
fn ellipsize(text: &str, width: f32, size: f32, face: Face, fonts: &FontSet) -> String {
    if fonts.measure(text, size, face) <= width {
        return text.to_string();
    }
    let mut chars: Vec<char> = text.chars().collect();
    while !chars.is_empty() {
        chars.pop();
        let mut candidate: String = chars.iter().collect();
        candidate.push('\u{2026}');
        if fonts.measure(&candidate, size, face) <= width {
            return candidate;
        }
    }
    "\u{2026}".to_string()
}
fn fit_field_value(value: &str, width: f32, fonts: &FontSet) -> (String, f32) {
    let mut size = FIELD_VALUE_SIZE;
    while size > 6.0 && fonts.measure(value, size, Face::Regular) > width {
        size -= 0.2;
    }
    let fitted = ellipsize(value, width, size, Face::Regular, fonts);
    (fitted, size)
}
fn capitalize(text: &str) -> String {
    let mut chars = text.chars();
    match chars.next() {
        Some(first) => first.to_uppercase().collect::<String>() + chars.as_str(),
        None => String::new(),
    }
}
fn humanize_topic(raw: &str) -> String {
    raw.split('_')
        .filter(|part| !part.is_empty())
        .map(capitalize)
        .collect::<Vec<String>>()
        .join(" ")
}
fn topic_label(opts: &WorksheetOptsRust) -> String {
    let raw = if opts.topic.trim().is_empty() || opts.topic == "all" {
        opts.scope.as_str()
    } else {
        opts.topic.as_str()
    };
    humanize_topic(raw)
}
fn draw_worksheet_header(
    ops: &mut Vec<Op>,
    fonts: &FontSet,
    opts: &WorksheetOptsRust,
    count: usize,
    geo: &Geometry,
) -> f32 {
    let content_width = geo.content_width();
    let brand_baseline = geo.margin_top + 2.9;
    draw_text(
        ops,
        fonts,
        "RANDMATQUGEA",
        geo.margin_x,
        brand_baseline,
        style(BRAND_SIZE, Face::Bold, 0.45),
        geo,
    );
    let fields = [
        ("NAME", opts.student_name.trim(), 55.0_f32),
        ("DATE", opts.date.trim(), 24.0),
        ("PERIOD", opts.period.trim(), 14.0),
    ];
    let gap = 7.0;
    let total = fields.iter().map(|field| field.2).sum::<f32>() + gap * (fields.len() - 1) as f32;
    let mut x = geo.width - geo.margin_x - total;
    for (label, value, width) in fields {
        draw_text(
            ops,
            fonts,
            label,
            x,
            brand_baseline,
            style(FIELD_LABEL_SIZE, Face::Bold, 0.45),
            geo,
        );
        let label_width = fonts.measure(label, FIELD_LABEL_SIZE, Face::Bold);
        if !value.is_empty() {
            let (value, value_size) = fit_field_value(value, width - label_width - 1.8, fonts);
            draw_text(
                ops,
                fonts,
                &value,
                x + label_width + 1.8,
                brand_baseline,
                style(value_size, Face::Regular, 0.18),
                geo,
            );
        }
        draw_rule(ops, x, x + width, brand_baseline + 1.4, 0.18, 0.6, geo);
        x += width + gap;
    }
    let title = if opts.title.trim().is_empty() {
        "Mathematics Worksheet"
    } else {
        opts.title.trim()
    };
    let mut title_size = TITLE_SIZE;
    let mut title_lines = vec![title.to_string()];
    loop {
        title_lines = wrap_to_width(title, title_size, Face::Bold, fonts, content_width);
        if title_lines.len() <= 1 || title_size <= 12.0 {
            break;
        }
        title_size -= 0.5;
    }
    let title_baseline = geo.margin_top + 15.2;
    let title_leading = line_height(title_size);
    for (index, line) in title_lines.iter().enumerate() {
        let width = fonts.measure(line, title_size, Face::Bold);
        draw_text(
            ops,
            fonts,
            line,
            geo.margin_x + (content_width - width) / 2.0,
            title_baseline + index as f32 * title_leading,
            style(title_size, Face::Bold, 0.12),
            geo,
        );
    }
    let mut bottom = title_baseline + (title_lines.len() - 1) as f32 * title_leading;
    if let Some(label) = opts
        .form_label
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        bottom += 5.0;
        let width = fonts.measure(label, SUBTITLE_SIZE, Face::Bold);
        draw_text(
            ops,
            fonts,
            label,
            geo.margin_x + (content_width - width) / 2.0,
            bottom,
            style(SUBTITLE_SIZE, Face::Bold, 0.3),
            geo,
        );
    }
    if let Some(directions) = directions_text(opts) {
        for line in wrap_to_width(&directions, 9.0, Face::Regular, fonts, content_width) {
            bottom += 4.4;
            let width = fonts.measure(&line, 9.0, Face::Regular);
            draw_text(
                ops,
                fonts,
                &line,
                geo.margin_x + (content_width - width) / 2.0,
                bottom,
                style(9.0, Face::Regular, 0.42),
                geo,
            );
        }
    }
    if opts.show_metadata {
        let mut parts: Vec<String> = Vec::new();
        let topic = topic_label(opts);
        if !topic.is_empty() {
            parts.push(topic);
        }
        let difficulty = capitalize(opts.difficulty.trim());
        if !difficulty.is_empty() {
            parts.push(difficulty);
        }
        parts.push(format!("{} questions", count));
        let subtitle = parts.join("   \u{00B7}   ");
        let width = fonts.measure(&subtitle, SUBTITLE_SIZE, Face::Regular);
        bottom += 5.2;
        draw_text(
            ops,
            fonts,
            &subtitle,
            geo.margin_x + (content_width - width) / 2.0,
            bottom,
            style(SUBTITLE_SIZE, Face::Regular, 0.42),
            geo,
        );
    }
    let rule_y = bottom + 4.6;
    draw_rule(
        ops,
        geo.margin_x,
        geo.width - geo.margin_x,
        rule_y,
        0.45,
        0.18,
        geo,
    );
    rule_y + 8.0
}
/// The directions printed under the title: the caller's text wins, otherwise a
/// multiple-choice worksheet gets the standard instruction.
fn directions_text(opts: &WorksheetOptsRust) -> Option<String> {
    if let Some(custom) = opts
        .directions
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        return Some(custom.to_string());
    }
    if opts.multiple_choice {
        return Some("Choose the best answer for each question.".to_string());
    }
    None
}
fn draw_running_header(ops: &mut Vec<Op>, fonts: &FontSet, title: &str, geo: &Geometry) {
    let text = if title.trim().is_empty() {
        "Mathematics Worksheet"
    } else {
        title.trim()
    };
    let content_width = geo.content_width();
    let fitted = ellipsize(text, content_width, RUNNING_SIZE, Face::Regular, fonts);
    draw_text(
        ops,
        fonts,
        &fitted,
        geo.margin_x,
        geo.margin_top - 1.8,
        style(RUNNING_SIZE, Face::Regular, 0.45),
        geo,
    );
    draw_rule(
        ops,
        geo.margin_x,
        geo.width - geo.margin_x,
        geo.margin_top + 0.6,
        0.2,
        0.72,
        geo,
    );
}
fn draw_footer(ops: &mut Vec<Op>, fonts: &FontSet, page: usize, total: usize, geo: &Geometry) {
    let text = format!("Page {} of {}", page, total);
    let width = fonts.measure(&text, FOOTER_SIZE, Face::Regular);
    draw_text(
        ops,
        fonts,
        &text,
        geo.margin_x + (geo.content_width() - width) / 2.0,
        geo.height - 8.4,
        style(FOOTER_SIZE, Face::Regular, 0.5),
        geo,
    );
}
fn draw_section_heading(
    ops: &mut Vec<Op>,
    fonts: &FontSet,
    title: &str,
    y: f32,
    answer_count: usize,
    geo: &Geometry,
) -> f32 {
    draw_text(
        ops,
        fonts,
        title,
        geo.margin_x,
        y + 5.0,
        style(SECTION_SIZE, Face::Bold, 0.1),
        geo,
    );
    if answer_count > 0 {
        let text = format!("{} answers", answer_count);
        let width = fonts.measure(&text, 8.0, Face::Regular);
        draw_text(
            ops,
            fonts,
            &text,
            geo.width - geo.margin_x - width,
            y + 5.0,
            style(8.0, Face::Regular, 0.45),
            geo,
        );
    }
    draw_rule(
        ops,
        geo.margin_x,
        geo.width - geo.margin_x,
        y + 7.6,
        0.3,
        0.35,
        geo,
    );
    y + 11.5
}
pub fn export_worksheet_pdf_impl(
    questions: Vec<QuestionDtoRust>,
    opts: WorksheetOptsRust,
    filepath: &str,
) -> Result<(), String> {
    let display_title = if opts.title.trim().is_empty() {
        "Mathematics Worksheet"
    } else {
        opts.title.trim()
    };
    let geo = Geometry::resolve(&opts);
    let mut doc = PdfDocument::new(display_title);
    let parsed = ParsedFont::from_bytes(MATH_FONT_BYTES, 0, &mut Vec::new()).ok_or_else(|| {
        "Failed to load embedded math font: could not parse font bytes".to_string()
    })?;
    let fonts = FontSet::new(&mut doc, parsed);
    let mut pages: Vec<Vec<Op>> = vec![Vec::new()];
    let body_top = draw_worksheet_header(&mut pages[0], &fonts, &opts, questions.len(), &geo);
    let question_columns = question_columns(&opts);
    let column_width = (geo.content_width() - COLUMN_GAP * (question_columns as f32 - 1.0))
        / question_columns as f32;
    let show_questions = opts.answer_key_mode != AnswerKeyMode::Only;
    let mut last_page = 0usize;
    let mut last_bottom = body_top;
    if show_questions && !questions.is_empty() {
        let blocks: Vec<Block> = questions
            .iter()
            .enumerate()
            .map(|(index, question)| question_block(index, question, column_width, &fonts, &opts))
            .collect();
        let first_cap = geo.body_bottom() - body_top;
        let rest_cap = geo.body_bottom() - geo.running_top;
        let mut cursor = Cursor::new();
        let mut page_columns: Vec<Vec<(Vec<Placement>, f32)>> = Vec::new();
        loop {
            let page_index = page_columns.len();
            let cap = if page_index == 0 { first_cap } else { rest_cap };
            let mut columns = Vec::new();
            for _ in 0..question_columns {
                let placements = cursor.column(&blocks, cap, f32::INFINITY);
                let used: f32 = placements.iter().map(|p| p.height(&blocks)).sum();
                columns.push((placements, used));
            }
            page_columns.push(columns);
            if cursor.done(&blocks) {
                break;
            }
        }
        let last_cap = if page_columns.len() == 1 {
            first_cap
        } else {
            rest_cap
        };
        rebalance_last_page(&mut page_columns, &blocks, last_cap);
        for (page_index, columns) in page_columns.iter().enumerate() {
            ensure_page(&mut pages, page_index);
            let top = if page_index == 0 {
                body_top
            } else {
                geo.running_top
            };
            for (column_index, (placements, used)) in columns.iter().enumerate() {
                let x = geo.margin_x + column_index as f32 * (column_width + COLUMN_GAP);
                let mut canvas = Canvas {
                    ops: &mut pages[page_index],
                    doc: &mut doc,
                    fonts: &fonts,
                    geo: &geo,
                };
                draw_placements(&mut canvas, &blocks, placements, x, top);
                if page_index + 1 == page_columns.len() {
                    last_bottom = last_bottom.max(top + used);
                }
            }
            last_page = page_index;
        }
    }
    let show_answers = !matches!(
        opts.answer_key_mode,
        AnswerKeyMode::None | AnswerKeyMode::InContext
    );
    if show_answers && !questions.is_empty() {
        let key_indices: Vec<usize> = match opts.answer_key_mode {
            AnswerKeyMode::OddsOnly => (0..questions.len())
                .filter(|index| index % 2 == 0)
                .collect(),
            _ => (0..questions.len()).collect(),
        };
        let key_columns = 3usize;
        let key_width = (geo.content_width() - KEY_COLUMN_GAP * (key_columns as f32 - 1.0))
            / key_columns as f32;
        let blocks: Vec<Block> = key_indices
            .iter()
            .map(|&index| answer_block(index, &questions[index], key_width, &fonts))
            .collect();
        let total: f32 = blocks.iter().map(|block| block.remaining_height(0)).sum();
        let same_page_top = last_bottom + 8.0 + 11.5;
        let same_page_cap = geo.body_bottom() - same_page_top;
        let same_page = matches!(
            opts.answer_key_mode,
            AnswerKeyMode::Append | AnswerKeyMode::OddsOnly
        ) && show_questions
            && same_page_cap >= 35.0
            && total / key_columns as f32 <= same_page_cap;
        let key_page = if !show_questions {
            0
        } else if same_page {
            last_page
        } else {
            pages.len()
        };
        ensure_page(&mut pages, key_page);
        let mut top = if same_page {
            last_bottom + 8.0
        } else if key_page == 0 {
            body_top
        } else {
            geo.running_top
        };
        top = draw_section_heading(
            &mut pages[key_page],
            &fonts,
            "Answer Key",
            top,
            blocks.len(),
            &geo,
        );
        let first_cap = geo.body_bottom() - top;
        let rest_cap = geo.body_bottom() - geo.running_top;
        let tallest = blocks
            .iter()
            .map(|block| block.remaining_height(0))
            .fold(0.0_f32, f32::max);
        // One entry of slack keeps the last row from opening a new page.
        let heights: Vec<f32> = blocks
            .iter()
            .map(|block| block.remaining_height(0))
            .collect();
        let fit = split_three(&heights, first_cap);
        if let Some((left, middle)) = fit {
            let groups = [
                placements_for(&blocks, 0, left),
                placements_for(&blocks, left, middle),
                placements_for(&blocks, middle, blocks.len()),
            ];
            for (column_index, placements) in groups.iter().enumerate() {
                let x = geo.margin_x + column_index as f32 * (key_width + KEY_COLUMN_GAP);
                let mut canvas = Canvas {
                    ops: &mut pages[key_page],
                    doc: &mut doc,
                    fonts: &fonts,
                    geo: &geo,
                };
                draw_placements(&mut canvas, &blocks, placements, x, top);
            }
        } else {
            let target = (total / key_columns as f32 + tallest).min(first_cap);
            let mut cursor = Cursor::new();
            let mut key_page_index = key_page;
            let mut cap = first_cap;
            loop {
                ensure_page(&mut pages, key_page_index);
                for column_index in 0..key_columns {
                    let placements = cursor.column(&blocks, cap, target);
                    if !placements.is_empty() {
                        let x = geo.margin_x + column_index as f32 * (key_width + KEY_COLUMN_GAP);
                        let mut canvas = Canvas {
                            ops: &mut pages[key_page_index],
                            doc: &mut doc,
                            fonts: &fonts,
                            geo: &geo,
                        };
                        draw_placements(&mut canvas, &blocks, &placements, x, top);
                    }
                    if cursor.done(&blocks) {
                        break;
                    }
                }
                if cursor.done(&blocks) {
                    break;
                }
                key_page_index += 1;
                cap = rest_cap;
                top = geo.running_top;
            }
        }
    }
    if opts.include_solutions {
        let solution_page = pages.len();
        ensure_page(&mut pages, solution_page);
        let mut top = draw_section_heading(
            &mut pages[solution_page],
            &fonts,
            "Worked Solutions",
            geo.running_top,
            0,
            &geo,
        );
        let blocks: Vec<Block> = questions
            .iter()
            .enumerate()
            .map(|(index, question)| solution_block(index, question, geo.content_width(), &fonts))
            .collect();
        let first_cap = geo.body_bottom() - top;
        let rest_cap = geo.body_bottom() - geo.running_top;
        let mut cursor = Cursor::new();
        let mut page_index = solution_page;
        let mut cap = first_cap;
        while !cursor.done(&blocks) {
            ensure_page(&mut pages, page_index);
            let placements = cursor.column(&blocks, cap, f32::INFINITY);
            if !placements.is_empty() {
                let mut canvas = Canvas {
                    ops: &mut pages[page_index],
                    doc: &mut doc,
                    fonts: &fonts,
                    geo: &geo,
                };
                draw_placements(&mut canvas, &blocks, &placements, geo.margin_x, top);
            }
            if cursor.done(&blocks) {
                break;
            }
            page_index += 1;
            cap = rest_cap;
            top = geo.running_top;
        }
    }
    if let Some(step) = graph_paper_spacing(opts.graph_paper.as_deref()) {
        let graph_page = pages.len();
        ensure_page(&mut pages, graph_page);
        let grid_top = draw_section_heading(
            &mut pages[graph_page],
            &fonts,
            "Graph Paper",
            geo.running_top,
            0,
            &geo,
        );
        draw_grid(&mut pages[graph_page], &geo, grid_top, step);
    }
    for ops in pages.iter_mut().skip(1) {
        draw_running_header(ops, &fonts, display_title, &geo);
    }
    if opts.page_numbers {
        let total = pages.len();
        for (index, ops) in pages.iter_mut().enumerate() {
            draw_footer(ops, &fonts, index + 1, total, &geo);
        }
    }
    let pages = pages
        .into_iter()
        .map(|ops| PdfPage::new(Mm(geo.width), Mm(geo.height), ops))
        .collect();
    let bytes = doc
        .with_pages(pages)
        .save(&PdfSaveOptions::default(), &mut Vec::new());
    let mut file = File::create(filepath).map_err(|e| format!("Failed to create file: {}", e))?;
    file.write_all(&bytes)
        .map_err(|e| format!("Failed to save PDF: {}", e))?;
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    use std::env;
    fn sample_question(latex: &str, correct: &str, display: Option<&str>) -> QuestionDtoRust {
        QuestionDtoRust {
            latex: latex.to_string(),
            correct: correct.to_string(),
            alternate: None,
            display: display.map(|s| s.to_string()),
            choices: None,
            topic: None,
            difficulty: None,
            solution: None,
        }
    }
    fn choice_question(latex: &str, correct: &str, choices: &[&str]) -> QuestionDtoRust {
        let mut question = sample_question(latex, correct, Some(correct));
        question.choices = Some(choices.iter().map(|choice| choice.to_string()).collect());
        question
    }
    fn sample_opts(title: &str, mode: &str, page_numbers: bool) -> WorksheetOptsRust {
        WorksheetOptsRust {
            title: title.to_string(),
            student_name: "Jane Doe".to_string(),
            date: "2026-06-28".to_string(),
            period: "3".to_string(),
            show_metadata: true,
            answer_key_mode: match mode {
                "none" => AnswerKeyMode::None,
                "separate" => AnswerKeyMode::Separate,
                "only" => AnswerKeyMode::Only,
                "oddsonly" => AnswerKeyMode::OddsOnly,
                "incontext" => AnswerKeyMode::InContext,
                _ => AnswerKeyMode::Append,
            },
            page_numbers,
            topic: "all".to_string(),
            scope: "algebra".to_string(),
            difficulty: "medium".to_string(),
            directions: None,
            paper_size: None,
            orientation: None,
            margins_in: None,
            work_spacing: None,
            columns: None,
            multiple_choice: false,
            show_question_numbers: true,
            form_label: None,
            include_solutions: false,
            graph_paper: None,
        }
    }
    fn temp_path(name: &str) -> String {
        let mut p = env::temp_dir();
        p.push(name);
        p.to_string_lossy().into_owned()
    }
    #[test]
    fn should_read_the_answer_key_modes_the_frontend_sends() {
        assert_eq!(
            serde_json::from_str::<AnswerKeyMode>("\"append\"").unwrap(),
            AnswerKeyMode::Append
        );
        assert_eq!(
            serde_json::from_str::<AnswerKeyMode>("\"none\"").unwrap(),
            AnswerKeyMode::None
        );
        assert_eq!(
            serde_json::from_str::<AnswerKeyMode>("\"separate\"").unwrap(),
            AnswerKeyMode::Separate
        );
        assert_eq!(
            serde_json::from_str::<AnswerKeyMode>("\"only\"").unwrap(),
            AnswerKeyMode::Only
        );
        assert!(serde_json::from_str::<AnswerKeyMode>("\"after\"").is_err());
    }
    #[test]
    fn should_strip_inline_latex_delimiters() {
        let stripped = strip_latex_delimiters("\\(x^2 + 1\\)");
        assert_eq!(stripped, "x^2 + 1");
    }
    #[test]
    fn should_strip_display_latex_delimiters() {
        let stripped = strip_latex_delimiters("$$x^2 + 1$$");
        assert_eq!(stripped, "x^2 + 1");
    }
    #[test]
    fn should_strip_dollar_latex_delimiters() {
        let stripped = strip_latex_delimiters("$x^2 + 1$");
        assert_eq!(stripped, "x^2 + 1");
    }
    #[test]
    fn should_strip_mixed_latex_delimiters() {
        let stripped = strip_latex_delimiters("\\(x\\) and $$y$$ and $z$");
        assert_eq!(stripped, "x and y and z");
    }
    #[test]
    fn should_leave_plain_text_untouched() {
        let stripped = strip_latex_delimiters("Solve for x");
        assert_eq!(stripped, "Solve for x");
    }
    #[test]
    fn should_export_single_page_pdf() {
        let questions = vec![
            sample_question("\\(x + 5 = 10\\)", "x=5", Some("x=5")),
            sample_question("\\(2x = 8\\)", "x=4", Some("x=4")),
        ];
        let opts = sample_opts("Single Page Test", "append", false);
        let path = temp_path("test_single_page.pdf");
        let result = export_worksheet_pdf_impl(questions, opts, &path);
        assert!(result.is_ok(), "export failed: {:?}", result.err());
        let metadata = std::fs::metadata(&path);
        assert!(metadata.is_ok(), "PDF file was not created");
        let size = metadata.unwrap().len();
        assert!(size > 0, "PDF file is empty");
        // Cleanup
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn should_export_multi_page_pdf() {
        // 50 questions should span multiple pages
        let questions: Vec<QuestionDtoRust> = (1..=50)
            .map(|i| sample_question(&format!("\\(x + {} = {}\\)", i, i * 2), "x=i", Some("x=i")))
            .collect();
        let opts = sample_opts("Multi Page Test", "append", true);
        let path = temp_path("test_multi_page.pdf");
        let result = export_worksheet_pdf_impl(questions, opts, &path);
        assert!(result.is_ok(), "export failed: {:?}", result.err());
        let metadata = std::fs::metadata(&path);
        assert!(metadata.is_ok(), "PDF file was not created");
        let size = metadata.unwrap().len();
        assert!(
            size > 1000,
            "PDF file is suspiciously small: {} bytes",
            size
        );
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn should_export_answer_key_only_pdf() {
        let questions = vec![
            sample_question("\\(x + 5 = 10\\)", "x=5", Some("x=5")),
            sample_question("\\(2x = 8\\)", "x=4", Some("x=4")),
        ];
        let opts = sample_opts("Answer Key Only", "only", false);
        let path = temp_path("test_answer_key_only.pdf");
        let result = export_worksheet_pdf_impl(questions, opts, &path);
        assert!(result.is_ok(), "export failed: {:?}", result.err());
        let metadata = std::fs::metadata(&path);
        assert!(metadata.is_ok(), "PDF file was not created");
        let size = metadata.unwrap().len();
        assert!(size > 0, "PDF file is empty");
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn should_export_separate_answer_key_pdf() {
        let questions = vec![sample_question("\\(x + 5 = 10\\)", "x=5", Some("x=5"))];
        let opts = sample_opts("Separate Answer Key", "separate", true);
        let path = temp_path("test_separate_answer_key.pdf");
        let result = export_worksheet_pdf_impl(questions, opts, &path);
        assert!(result.is_ok(), "export failed: {:?}", result.err());
        let metadata = std::fs::metadata(&path);
        assert!(metadata.is_ok(), "PDF file was not created");
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn should_prefer_correct_over_display_for_answer_key() {
        let q = sample_question("\\(x + 5 = 10\\)", "5", Some("x = 5"));
        assert_eq!(graded_answer(&q), "5");
    }
    #[test]
    fn should_fallback_to_display_when_correct_is_absent() {
        let q = sample_question("\\(x + 5 = 10\\)", "", Some("x = 5"));
        assert_eq!(graded_answer(&q), "x = 5");
    }
    #[test]
    fn should_convert_greek_letters() {
        let readable = latex_to_readable("\\(\\alpha + \\beta = \\gamma\\)");
        assert_eq!(readable, "\u{03B1} + \u{03B2} = \u{03B3}");
    }
    #[test]
    fn should_convert_pi_and_sqrt() {
        let readable = latex_to_readable("\\(\\pi r^2\\)");
        assert_eq!(readable, "\u{03C0} r\u{00B2}");
    }
    #[test]
    fn should_convert_superscript_brace() {
        let readable = latex_to_readable("\\(x^{2} + y^{3}\\)");
        assert_eq!(readable, "x\u{00B2} + y\u{00B3}");
    }
    #[test]
    fn should_convert_superscript_single_char() {
        let readable = latex_to_readable("x^2 + y^3");
        assert_eq!(readable, "x\u{00B2} + y\u{00B3}");
    }
    #[test]
    fn should_fallback_superscript_for_complex() {
        // "ab" cannot be converted to Unicode superscripts (no superscript
        // equivalents for 'a' or 'b'), so the fallback ^(content) is used.
        let readable = latex_to_readable("x^{ab}");
        assert_eq!(readable, "x^(ab)");
    }
    #[test]
    fn should_convert_subscript_brace() {
        let readable = latex_to_readable("\\(x_{1} + y_{2}\\)");
        assert_eq!(readable, "x\u{2081} + y\u{2082}");
    }
    #[test]
    fn should_convert_subscript_single_char() {
        let readable = latex_to_readable("x_1 + y_2");
        assert_eq!(readable, "x\u{2081} + y\u{2082}");
    }
    #[test]
    fn should_convert_frac() {
        let readable = latex_to_readable("\\(\\frac{a}{b}\\)");
        assert_eq!(readable, "a/b");
    }
    #[test]
    fn should_convert_sqrt() {
        let readable = latex_to_readable("\\(\\sqrt{x}\\)");
        assert_eq!(readable, "\u{221A}x");
    }
    #[test]
    fn should_convert_sqrt_of_complex() {
        let readable = latex_to_readable("\\(\\sqrt{x+1}\\)");
        assert_eq!(readable, "\u{221A}(x+1)");
    }
    #[test]
    fn should_convert_text_command() {
        let readable = latex_to_readable("\\(\\text{Solve for } x\\)");
        assert_eq!(readable, "Solve for  x");
    }
    #[test]
    fn should_convert_math_symbols() {
        let readable = latex_to_readable("\\(a \\times b \\div c \\pm d\\)");
        assert_eq!(readable, "a \u{00D7} b \u{00F7} c \u{00B1} d");
    }
    #[test]
    fn should_convert_inequalities() {
        let readable = latex_to_readable("\\(x \\leq 5, y \\geq 3, z \\neq 0\\)");
        assert_eq!(readable, "x \u{2264} 5, y \u{2265} 3, z \u{2260} 0");
    }
    #[test]
    fn should_convert_combined_expression() {
        let readable = latex_to_readable("\\(\\frac{1}{2} + \\sqrt{x^2} = \\pi\\)");
        assert_eq!(readable, "1/2 + \u{221A}x\u{00B2} = \u{03C0}");
    }
    #[test]
    fn should_convert_arrows() {
        let readable = latex_to_readable("\\(x \\to y \\Rightarrow z\\)");
        assert_eq!(readable, "x \u{2192} y \u{21D2} z");
    }
    #[test]
    fn should_handle_left_right() {
        let readable = latex_to_readable("\\(\\left( a + b \\right)^2\\)");
        assert_eq!(readable, "( a + b )\u{00B2}");
    }
    #[test]
    fn should_handle_unknown_command() {
        let readable = latex_to_readable("\\(\\unknowncmd{x}\\)");
        assert_eq!(readable, "unknowncmd{x}");
    }
    #[test]
    fn should_wrap_short_text_as_single_line() {
        let lines = wrap_text("short text", 80);
        assert_eq!(lines.len(), 1);
        assert_eq!(lines[0], "short text");
    }
    #[test]
    fn should_wrap_long_text_into_multiple_lines() {
        let text = "word ".repeat(30).trim().to_string();
        let lines = wrap_text(&text, 20);
        assert!(
            lines.len() > 1,
            "expected multiple lines, got {}",
            lines.len()
        );
        for line in &lines {
            assert!(line.chars().count() <= 20, "line too long: {}", line);
        }
    }
    #[test]
    fn should_hard_break_very_long_words() {
        let lines = wrap_text("abcdefghijklmnopqrstuvwxyz", 5);
        assert!(
            lines.len() >= 5,
            "expected at least 5 lines, got {}",
            lines.len()
        );
    }
    #[test]
    fn should_handle_empty_text_in_wrap() {
        let lines = wrap_text("", 80);
        assert_eq!(lines.len(), 1);
        assert_eq!(lines[0], "");
    }
    #[test]
    fn should_export_pdf_with_long_question_text() {
        let long_latex="\\(\\text{This is a very long question that should wrap across multiple lines to test the word wrapping functionality of the PDF writer} \\frac{a^2+b^2}{c^2} = \\pi r^2\\)";
        let questions = vec![sample_question(long_latex, "x=5", Some("x=5"))];
        let opts = sample_opts("Long Text Test", "append", false);
        let path = temp_path("test_long_text.pdf");
        let result = export_worksheet_pdf_impl(questions, opts, &path);
        assert!(result.is_ok(), "export failed: {:?}", result.err());
        let metadata = std::fs::metadata(&path);
        assert!(metadata.is_ok(), "PDF file was not created");
        let size = metadata.unwrap().len();
        assert!(size > 0, "PDF file is empty");
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn should_export_pdf_with_unicode_math() {
        let questions = vec![sample_question(
            "\\(\\alpha + \\beta = \\gamma, \\sqrt{x^2 + y^2}, \\frac{\\pi}{4}\\)",
            "x=5",
            Some("\\alpha=1"),
        )];
        let opts = sample_opts("Unicode Math Test", "append", true);
        let path = temp_path("test_unicode_math.pdf");
        let result = export_worksheet_pdf_impl(questions, opts, &path);
        assert!(result.is_ok(), "export failed: {:?}", result.err());
        let metadata = std::fs::metadata(&path);
        assert!(metadata.is_ok(), "PDF file was not created");
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn should_strip_display_bracket_delimiters() {
        let stripped = strip_latex_delimiters("\\[x^2 + 1\\]");
        assert_eq!(stripped, "x^2 + 1");
    }
    #[test]
    fn should_strip_mixed_bracket_and_paren_delimiters() {
        let stripped = strip_latex_delimiters("\\[x\\] and \\(y\\)");
        assert_eq!(stripped, "x and y");
    }
    #[test]
    fn should_convert_bmatrix_environment() {
        let readable = latex_to_readable("\\(\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}\\)");
        assert_eq!(readable, "[1, 2; 3, 4]");
    }
    #[test]
    fn should_convert_pmatrix_environment() {
        let readable = latex_to_readable("\\(\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}\\)");
        assert_eq!(readable, "(a, b; c, d)");
    }
    #[test]
    fn should_convert_vmatrix_environment() {
        let readable = latex_to_readable("\\(\\begin{vmatrix} 1 & 0 \\\\ 0 & 1 \\end{vmatrix}\\)");
        assert_eq!(readable, "|1, 0; 0, 1|");
    }
    #[test]
    fn should_convert_3x3_bmatrix() {
        let readable = latex_to_readable(
            "\\(\\begin{bmatrix} 1 & 2 & 3 \\\\ 4 & 5 & 6 \\\\ 7 & 8 & 9 \\end{bmatrix}\\)",
        );
        assert_eq!(readable, "[1, 2, 3; 4, 5, 6; 7, 8, 9]");
    }
    #[test]
    fn should_convert_matrix_with_decimal_values() {
        let readable=latex_to_readable("\\(\\begin{bmatrix} 3.14 & -5.76 \\\\ -6.83 & 4.28 \\end{bmatrix} \\times \\begin{bmatrix} -4.05 & 9.04 \\\\ -4.97 & -2.19 \\end{bmatrix}\\)");
        assert_eq!(
            readable,
            "[3.14, -5.76; -6.83, 4.28] \u{00D7} [-4.05, 9.04; -4.97, -2.19]"
        );
    }
    #[test]
    fn should_convert_multiple_matrices_in_one_string() {
        let readable=latex_to_readable("\\(A=\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}, B=\\begin{bmatrix} 5 & 6 \\\\ 7 & 8 \\end{bmatrix}\\)");
        assert_eq!(readable, "A=[1, 2; 3, 4], B=[5, 6; 7, 8]");
    }
    #[test]
    fn should_convert_lim_command() {
        let readable = latex_to_readable("\\(\\lim_{x \\to 0} \\frac{e^x-1}{x}\\)");
        assert_eq!(readable, "lim_(x \u{2192} 0) e^x-1/x");
    }
    #[test]
    fn should_convert_trig_commands() {
        let readable = latex_to_readable("\\(\\sin x + \\cos y = \\tan z\\)");
        assert_eq!(readable, "sin x + cos y = tan z");
    }
    #[test]
    fn should_convert_log_ln_commands() {
        let readable = latex_to_readable("\\(\\log_{10} 100 = 2, \\ln e = 1\\)");
        assert_eq!(readable, "log\u{2081}\u{2080} 100 = 2, ln e = 1");
    }
    #[test]
    fn should_convert_display_math_with_text() {
        let readable = latex_to_readable("\\[ \\text{Volume increasing at } 6 \\text{ cm}^3/s \\]");
        assert_eq!(readable, " Volume increasing at  6  cm\u{00B3}/s ");
    }
    #[test]
    fn should_export_pdf_with_matrix_question() {
        let questions=vec![
			sample_question(
				"\\(\\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix} \\times \\begin{bmatrix} 5 & 6 \\\\ 7 & 8 \\end{bmatrix}\\)",
				"19 22; 43 50",
				Some("\\begin{bmatrix} 19 & 22 \\\\ 43 & 50 \\end{bmatrix}")
			),
		];
        let opts = sample_opts("Matrix Test", "append", false);
        let path = temp_path("test_matrix.pdf");
        let result = export_worksheet_pdf_impl(questions, opts, &path);
        assert!(result.is_ok(), "export failed: {:?}", result.err());
        let metadata = std::fs::metadata(&path);
        assert!(metadata.is_ok(), "PDF file was not created");
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn should_export_pdf_with_display_math() {
        let questions = vec![sample_question(
            "\\[ \\text{Find } \\lim_{x \\to 2} (3x^2 - 4) \\]",
            "8",
            Some("8"),
        )];
        let opts = sample_opts("Display Math Test", "append", false);
        let path = temp_path("test_display_math.pdf");
        let result = export_worksheet_pdf_impl(questions, opts, &path);
        assert!(result.is_ok(), "export failed: {:?}", result.err());
        let metadata = std::fs::metadata(&path);
        assert!(metadata.is_ok(), "PDF file was not created");
        let _ = std::fs::remove_file(&path);
    }
    fn test_fonts() -> FontSet {
        let mut doc = PdfDocument::new("test");
        let parsed = ParsedFont::from_bytes(MATH_FONT_BYTES, 0, &mut Vec::new()).unwrap();
        FontSet::new(&mut doc, parsed)
    }
    #[test]
    fn helvetica_metrics_match_the_afm() {
        assert!((helvetica_width('A', false) - 0.667).abs() < 1e-6);
        assert!((helvetica_width('i', false) - 0.222).abs() < 1e-6);
        assert!((helvetica_width(' ', false) - 0.278).abs() < 1e-6);
        assert!((helvetica_width('A', true) - 0.722).abs() < 1e-6);
        assert!((helvetica_width('\u{00D7}', false) - 0.584).abs() < 1e-6);
        assert!(
            (helvetica_width('\u{00E9}', false) - helvetica_width('e', false)).abs() < 1e-6,
            "an accented letter inherits its base letter's advance"
        );
    }
    #[test]
    fn answer_segments_render_bare_latex() {
        let fraction = sample_question("q", "\\frac{2}{3}", Some("\\frac{2}{3}"));
        assert!(
            matches!(&answer_segments(&fraction)[0], Segment::InlineMath(latex) if latex == "\\frac{2}{3}")
        );
        let plain = sample_question("q", "no solution", Some("no solution"));
        assert!(
            matches!(&answer_segments(&plain)[0], Segment::Text(text) if text == "no solution")
        );
        let delimited = sample_question("q", "\\(x^2\\)", Some("x"));
        assert!(
            matches!(&answer_segments(&delimited)[0], Segment::InlineMath(latex) if latex == "x^2")
        );
        let missing_display = sample_question("q", "x = 2", None);
        assert!(
            matches!(&answer_segments(&missing_display)[0], Segment::Text(text) if text == "x = 2")
        );
    }
    #[test]
    fn math_metrics_keep_the_baseline_and_the_advance() {
        let x = render_math("x", true, BODY_SIZE).unwrap();
        assert!(x.width_mm > 1.0 && x.width_mm < 4.0);
        assert!(x.ascent_mm > 0.8 && x.ascent_mm < 2.5);
        assert!(x.depth_mm < 0.2);
        let fraction = render_math("\\frac{1}{2}", true, BODY_SIZE).unwrap();
        assert!(fraction.ascent_mm > x.ascent_mm);
        assert!(fraction.depth_mm > 0.5);
        let painted =
            fraction.image.width as f32 * MM_PER_PX * fraction.scale - 2.0 * fraction.pad_mm;
        assert!(
            (painted - fraction.width_mm).abs() < 0.01,
            "the advance must cover the painted width"
        );
    }
    #[test]
    fn wide_math_shrinks_to_the_column() {
        let mut wide = render_math(
            "\\begin{matrix} 1 & 2 & 3 & 4 & 5 & 6 & 7 & 8 \\\\ 9 & 10 & 11 & 12 & 13 & 14 & 15 & 16 \\end{matrix}",
            true,
            BODY_SIZE,
        )
        .unwrap();
        let before = wide.width_mm;
        wide.shrink_to(30.0);
        assert!(wide.width_mm <= 30.0 + 0.01);
        assert!(wide.width_mm < before);
        assert!(wide.scale < 1.0);
    }
    #[test]
    fn long_header_values_shrink_or_ellipsize() {
        let fonts = test_fonts();
        let (text, size) = fit_field_value(
            "A very long student name that cannot fit the rule at all",
            30.0,
            &fonts,
        );
        assert!(fonts.measure(&text, size, Face::Regular) <= 30.0 + 0.01);
        assert!(text.ends_with('\u{2026}'), "expected an ellipsis: {}", text);
        let (short, _) = fit_field_value("Jane", 30.0, &fonts);
        assert_eq!(short, "Jane");
    }
    #[test]
    fn topic_labels_keep_hyphens_and_split_ids() {
        let mut opts = sample_opts("t", "none", false);
        opts.topic = "Non-Linear Graphs".to_string();
        assert_eq!(topic_label(&opts), "Non-Linear Graphs");
        opts.topic = "linear_eq".to_string();
        assert_eq!(topic_label(&opts), "Linear Eq");
        opts.topic = "all".to_string();
        opts.scope = "linear_algebra".to_string();
        assert_eq!(topic_label(&opts), "Linear Algebra");
    }
    #[test]
    fn long_words_and_spaces_wrap_inside_the_column() {
        let fonts = test_fonts();
        let segments = parse_segments(
            "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi",
        );
        let lines = layout_segments(&segments, 40.0, BODY_SIZE, &fonts, LINE_SPACING);
        assert!(lines.len() > 2);
        for line in &lines {
            assert!(
                line.width <= 40.0 + 0.01,
                "a line ran past the column: {}",
                line.width
            );
        }
        let joined: Vec<String> = lines
            .iter()
            .map(|line| {
                line.atoms
                    .iter()
                    .filter_map(|atom| match atom {
                        Atom::Text { text, .. } => Some(text.as_str()),
                        Atom::Math(_) => None,
                    })
                    .collect()
            })
            .collect();
        assert!(joined.iter().any(|line| line.contains("alpha beta")));
    }
    #[test]
    fn last_page_columns_balance_evenly() {
        let fonts = test_fonts();
        let opts = sample_opts("Layout", "append", false);
        let blocks: Vec<Block> = (0..6)
            .map(|index| {
                question_block(
                    index,
                    &sample_question("\\(x + 1 = 2\\)", "1", Some("1")),
                    80.0,
                    &fonts,
                    &opts,
                )
            })
            .collect();
        let everything: Vec<Placement> = blocks
            .iter()
            .enumerate()
            .map(|(index, block)| Placement {
                block: index,
                from: 0,
                to: block.lines.len(),
            })
            .collect();
        let used: f32 = blocks.iter().map(|block| block.remaining_height(0)).sum();
        let mut pages = vec![vec![(everything, used), (Vec::new(), 0.0)]];
        rebalance_last_page(&mut pages, &blocks, 250.0);
        assert_eq!(pages[0][0].0.len(), 3);
        assert_eq!(pages[0][1].0.len(), 3);
    }
    #[test]
    fn exported_pdf_uses_two_columns_and_a_separate_key() {
        let questions: Vec<QuestionDtoRust> = (1..=12)
            .map(|i| {
                sample_question(
                    &format!("\\(x + {} = {}\\)", i, i + 1),
                    "x = 1",
                    Some("x = 1"),
                )
            })
            .collect();
        let opts = sample_opts("Layout Test", "separate", false);
        let path = temp_path("test_layout.pdf");
        export_worksheet_pdf_impl(questions, opts, &path).unwrap();
        let doc = lopdf::Document::load(&path).unwrap();
        assert_eq!(doc.get_pages().len(), 2);
        let first = doc.extract_text(&[1]).unwrap();
        assert!(first.contains("1)"));
        assert!(
            first.contains("7)"),
            "the right column should hold the later questions"
        );
        let second = doc.extract_text(&[2]).unwrap();
        assert!(second.contains("Answer Key"));
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn exported_key_never_prints_raw_latex() {
        let questions = vec![sample_question("q", "\\frac{2}{3}", Some("\\frac{2}{3}"))];
        let opts = sample_opts("Raw Latex", "only", false);
        let path = temp_path("test_raw_latex.pdf");
        export_worksheet_pdf_impl(questions, opts, &path).unwrap();
        let doc = lopdf::Document::load(&path).unwrap();
        let text = doc.extract_text(&[1]).unwrap();
        assert!(
            !text.contains("\\frac"),
            "the answer key printed raw LaTeX: {}",
            text
        );
        assert!(text.contains("Answer Key"));
        let _ = std::fs::remove_file(&path);
    }
    fn line_text(line: &Line) -> String {
        line.atoms
            .iter()
            .filter_map(|atom| match atom {
                Atom::Text { text, .. } => Some(text.as_str()),
                Atom::Math(_) => None,
            })
            .collect()
    }
    #[test]
    fn question_dto_defaults_its_optional_fields() {
        let dto: QuestionDtoRust =
            serde_json::from_str("{\"latex\":\"x\",\"correct\":\"1\"}").unwrap();
        assert!(dto.choices.is_none());
        assert!(dto.topic.is_none());
        assert!(dto.difficulty.is_none());
        assert!(dto.solution.is_none());
    }
    #[test]
    fn question_dto_reads_solution_steps() {
        let dto: QuestionDtoRust = serde_json::from_str(
            "{\"latex\":\"x\",\"correct\":\"1\",\"solution\":[\"First step\",\"Second step\"]}",
        )
        .unwrap();
        assert_eq!(
            dto.solution,
            Some(vec!["First step".to_string(), "Second step".to_string()])
        );
    }
    #[test]
    fn question_dto_reads_choices_and_metadata() {
        let dto: QuestionDtoRust = serde_json::from_str(
            "{\"latex\":\"x\",\"correct\":\"1\",\"choices\":[\"1\",\"2\"],\"topic\":\"algebra\",\"difficulty\":\"easy\"}",
        )
        .unwrap();
        assert_eq!(dto.choices.unwrap(), vec!["1".to_string(), "2".to_string()]);
        assert_eq!(dto.topic.as_deref(), Some("algebra"));
        assert_eq!(dto.difficulty.as_deref(), Some("easy"));
    }
    #[test]
    fn worksheet_opts_default_their_new_fields() {
        let json = "{\"title\":\"t\",\"studentName\":\"s\",\"date\":\"d\",\"period\":\"p\",\"showMetadata\":false,\"answerKeyMode\":\"append\",\"pageNumbers\":false,\"topic\":\"all\",\"scope\":\"algebra\",\"difficulty\":\"medium\"}";
        let opts: WorksheetOptsRust = serde_json::from_str(json).unwrap();
        assert!(opts.directions.is_none());
        assert!(opts.paper_size.is_none());
        assert!(opts.orientation.is_none());
        assert!(opts.margins_in.is_none());
        assert!(opts.work_spacing.is_none());
        assert!(opts.columns.is_none());
        assert!(!opts.multiple_choice);
        assert!(opts.show_question_numbers, "numbers are shown by default");
        assert!(opts.form_label.is_none());
        assert!(!opts.include_solutions);
        assert!(opts.graph_paper.is_none());
    }
    fn include_solutions_and_graph_paper_json() -> String {
        "{\"title\":\"t\",\"studentName\":\"s\",\"date\":\"d\",\"period\":\"p\",\"showMetadata\":false,\"answerKeyMode\":\"append\",\"pageNumbers\":false,\"topic\":\"all\",\"scope\":\"algebra\",\"difficulty\":\"medium\",\"includeSolutions\":true,\"graphPaper\":\"half\"}".to_string()
    }
    #[test]
    fn worksheet_opts_read_solutions_and_graph_paper() {
        let opts: WorksheetOptsRust =
            serde_json::from_str(&include_solutions_and_graph_paper_json()).unwrap();
        assert!(opts.include_solutions);
        assert_eq!(opts.graph_paper.as_deref(), Some("half"));
    }
    #[test]
    fn should_read_the_new_answer_key_modes() {
        assert_eq!(
            serde_json::from_str::<AnswerKeyMode>("\"oddsonly\"").unwrap(),
            AnswerKeyMode::OddsOnly
        );
        assert_eq!(
            serde_json::from_str::<AnswerKeyMode>("\"incontext\"").unwrap(),
            AnswerKeyMode::InContext
        );
    }
    #[test]
    fn geometry_defaults_to_letter_portrait() {
        let geo = Geometry::resolve(&sample_opts("t", "none", false));
        assert_eq!(geo.width, PAGE_WIDTH);
        assert_eq!(geo.height, PAGE_HEIGHT);
        assert!((geo.content_width() - (PAGE_WIDTH - 2.0 * MARGIN_X)).abs() < 1e-4);
        assert!((geo.body_bottom() - (PAGE_HEIGHT - MARGIN_BOTTOM)).abs() < 1e-4);
        assert!((geo.running_top - 19.5).abs() < 1e-4);
    }
    #[test]
    fn geometry_uses_a4_paper() {
        let mut opts = sample_opts("t", "none", false);
        opts.paper_size = Some("a4".to_string());
        let geo = Geometry::resolve(&opts);
        assert_eq!(geo.width, 210.0);
        assert_eq!(geo.height, 297.0);
    }
    #[test]
    fn geometry_uses_landscape_orientation() {
        let mut opts = sample_opts("t", "none", false);
        opts.orientation = Some("landscape".to_string());
        let geo = Geometry::resolve(&opts);
        assert_eq!(geo.width, PAGE_HEIGHT);
        assert_eq!(geo.height, PAGE_WIDTH);
    }
    #[test]
    fn geometry_combines_a4_and_landscape() {
        let mut opts = sample_opts("t", "none", false);
        opts.paper_size = Some("a4".to_string());
        opts.orientation = Some("landscape".to_string());
        let geo = Geometry::resolve(&opts);
        assert_eq!(geo.width, 297.0);
        assert_eq!(geo.height, 210.0);
    }
    #[test]
    fn geometry_ignores_unknown_paper_and_orientation() {
        let mut opts = sample_opts("t", "none", false);
        opts.paper_size = Some("legal".to_string());
        opts.orientation = Some("sideways".to_string());
        let geo = Geometry::resolve(&opts);
        assert_eq!(geo.width, PAGE_WIDTH);
        assert_eq!(geo.height, PAGE_HEIGHT);
    }
    #[test]
    fn geometry_margins_in_inches_narrow_the_content() {
        let mut opts = sample_opts("t", "none", false);
        opts.margins_in = Some(1.0);
        let geo = Geometry::resolve(&opts);
        assert!((geo.margin_x - 25.4).abs() < 1e-4);
        assert!((geo.margin_top - 25.4).abs() < 1e-4);
        assert!(geo.content_width() < PAGE_WIDTH - 2.0 * MARGIN_X);
    }
    #[test]
    fn geometry_ignores_non_positive_margins() {
        let mut opts = sample_opts("t", "none", false);
        opts.margins_in = Some(0.0);
        let geo = Geometry::resolve(&opts);
        assert_eq!(geo.margin_x, MARGIN_X);
        assert_eq!(geo.margin_top, MARGIN_TOP);
    }
    #[test]
    fn geometry_clamps_absurd_margins() {
        let mut opts = sample_opts("t", "none", false);
        opts.margins_in = Some(100.0);
        let geo = Geometry::resolve(&opts);
        assert!(geo.content_width() > 0.0);
        assert!(geo.margin_x < PAGE_WIDTH / 2.0);
    }
    #[test]
    fn columns_option_clamps_between_one_and_three() {
        let mut opts = sample_opts("t", "none", false);
        assert_eq!(question_columns(&opts), 2, "unset keeps the old layout");
        opts.columns = Some(1);
        assert_eq!(question_columns(&opts), 1);
        opts.columns = Some(3);
        assert_eq!(question_columns(&opts), 3);
        opts.columns = Some(0);
        assert_eq!(question_columns(&opts), 1);
        opts.columns = Some(9);
        assert_eq!(question_columns(&opts), 3);
    }
    #[test]
    fn work_spacing_scales_the_gap_after_each_question() {
        let fonts = test_fonts();
        let question = sample_question("q", "1", Some("1"));
        let mut opts = sample_opts("t", "none", false);
        let tight = question_block(0, &question, 80.0, &fonts, &opts);
        assert!((tight.gap_after - QUESTION_GAP).abs() < 1e-4);
        opts.work_spacing = Some(2.5);
        let roomy = question_block(0, &question, 80.0, &fonts, &opts);
        assert!((roomy.gap_after - QUESTION_GAP * 2.5).abs() < 1e-4);
        assert!(roomy.remaining_height(0) > tight.remaining_height(0));
        opts.work_spacing = Some(0.0);
        let fallback = question_block(0, &question, 80.0, &fonts, &opts);
        assert!((fallback.gap_after - QUESTION_GAP).abs() < 1e-4);
    }
    #[test]
    fn hidden_question_numbers_remove_the_number_and_indent() {
        let fonts = test_fonts();
        let question = sample_question("q", "1", Some("1"));
        let mut opts = sample_opts("t", "none", false);
        let shown = question_block(0, &question, 80.0, &fonts, &opts);
        assert_eq!(shown.number.as_deref(), Some("1)"));
        assert!(shown.indent > 0.0);
        opts.show_question_numbers = false;
        let hidden = question_block(0, &question, 80.0, &fonts, &opts);
        assert!(hidden.number.is_none());
        assert_eq!(hidden.indent, 0.0);
    }
    #[test]
    fn multiple_choice_options_render_as_a_lettered_list() {
        let fonts = test_fonts();
        let question = choice_question("What is 2+2?", "4", &["3", "4", "5", "6"]);
        let opts = sample_opts("t", "none", false);
        let block = question_block(0, &question, 120.0, &fonts, &opts);
        let joined = block
            .lines
            .iter()
            .map(line_text)
            .collect::<Vec<String>>()
            .join("\n");
        for marker in ["(A)", "(B)", "(C)", "(D)"] {
            assert!(joined.contains(marker), "missing {}: {}", marker, joined);
        }
    }
    #[test]
    fn answer_key_prints_the_matching_choice_letter() {
        let question = choice_question("q", "4", &["3", "4", "5"]);
        assert_eq!(choice_letter(&question), Some('B'));
        assert!(matches!(&graded_segments(&question)[0], Segment::Text(text) if text == "(B)"));
    }
    #[test]
    fn answer_key_matches_a_choice_through_latex() {
        let question = choice_question("q", "\\frac{1}{2}", &["$\\frac{1}{2}$", "2"]);
        assert_eq!(choice_letter(&question), Some('A'));
    }
    #[test]
    fn answer_key_falls_back_when_no_choice_matches() {
        let question = choice_question("q", "42", &["3", "4", "5"]);
        assert_eq!(choice_letter(&question), None);
        assert!(matches!(&graded_segments(&question)[0], Segment::Text(text) if text == "42"));
    }
    #[test]
    fn directions_prefer_the_custom_text() {
        let mut opts = sample_opts("t", "none", false);
        assert_eq!(directions_text(&opts), None);
        opts.multiple_choice = true;
        assert_eq!(
            directions_text(&opts).as_deref(),
            Some("Choose the best answer for each question.")
        );
        opts.directions = Some("Solve each question.".to_string());
        assert_eq!(
            directions_text(&opts).as_deref(),
            Some("Solve each question.")
        );
        opts.directions = Some("   ".to_string());
        assert_eq!(
            directions_text(&opts).as_deref(),
            Some("Choose the best answer for each question.")
        );
    }
    #[test]
    fn in_context_prints_answers_without_a_key() {
        let questions = vec![
            sample_question("\\(x + 5 = 10\\)", "x=5", Some("x=5")),
            sample_question("\\(2x = 8\\)", "x=4", Some("x=4")),
        ];
        let opts = sample_opts("In Context", "incontext", false);
        let path = temp_path("test_in_context.pdf");
        export_worksheet_pdf_impl(questions, opts, &path).unwrap();
        let doc = lopdf::Document::load(&path).unwrap();
        assert_eq!(doc.get_pages().len(), 1);
        let text = doc.extract_text(&[1]).unwrap();
        assert!(text.contains("x=5"), "missing inline answer: {}", text);
        assert!(text.contains("x=4"), "missing inline answer: {}", text);
        assert!(!text.contains("Answer Key"));
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn odds_only_key_lists_odd_numbered_answers() {
        let questions: Vec<QuestionDtoRust> = (1..=4)
            .map(|i| {
                sample_question(
                    &format!("\\(x = {}\\)", i),
                    &format!("answer-{}", i),
                    Some(&format!("answer-{}", i)),
                )
            })
            .collect();
        let opts = sample_opts("Odds", "oddsonly", false);
        let path = temp_path("test_odds_only.pdf");
        export_worksheet_pdf_impl(questions, opts, &path).unwrap();
        let doc = lopdf::Document::load(&path).unwrap();
        let text = doc.extract_text(&[1]).unwrap();
        assert!(text.contains("answer-1"), "{}", text);
        assert!(text.contains("answer-3"), "{}", text);
        assert!(!text.contains("answer-2"), "{}", text);
        assert!(!text.contains("answer-4"), "{}", text);
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn exports_multiple_choice_questions() {
        let questions = vec![choice_question("What is 2+2?", "4", &["3", "4", "5", "6"])];
        let opts = sample_opts("MCQ", "append", false);
        let path = temp_path("test_mcq.pdf");
        export_worksheet_pdf_impl(questions, opts, &path).unwrap();
        let doc = lopdf::Document::load(&path).unwrap();
        let text = doc.extract_text(&[1]).unwrap();
        assert!(text.contains("(A)"), "{}", text);
        assert!(text.contains("(D)"), "{}", text);
        assert!(
            text.contains("(B)"),
            "the key should print the letter: {}",
            text
        );
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn exports_with_custom_geometry_directions_and_form_label() {
        let questions = vec![sample_question("\\(x\\)", "1", Some("1"))];
        let mut opts = sample_opts("Custom", "append", true);
        opts.paper_size = Some("a4".to_string());
        opts.orientation = Some("landscape".to_string());
        opts.margins_in = Some(0.5);
        opts.work_spacing = Some(1.5);
        opts.columns = Some(3);
        opts.directions = Some("Show all work.".to_string());
        opts.form_label = Some("Form A".to_string());
        opts.multiple_choice = true;
        let path = temp_path("test_custom_geometry.pdf");
        export_worksheet_pdf_impl(questions, opts, &path).unwrap();
        let doc = lopdf::Document::load(&path).unwrap();
        let text = doc.extract_text(&[1]).unwrap();
        assert!(text.contains("Form A"), "{}", text);
        assert!(text.contains("Show all work."), "{}", text);
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn worked_solutions_page_prints_steps_and_the_fallback() {
        let mut first = sample_question("\\(2x = 8\\)", "x=4", Some("x=4"));
        first.topic = Some("Algebra".to_string());
        first.solution = Some(vec![
            "Divide both sides by 2: \\(\\frac{8}{2} = 4\\)".to_string(),
            "So \\(x = 4\\)".to_string(),
        ]);
        let mut second = sample_question("\\(x + 5 = 10\\)", "x=5", Some("x=5"));
        second.solution = Some(Vec::new());
        let mut third = sample_question("\\(x - 1 = 0\\)", "x=1", Some("x=1"));
        third.solution = None;
        let opts = WorksheetOptsRust {
            include_solutions: true,
            ..sample_opts("Solutions", "none", true)
        };
        let path = temp_path("test_solutions.pdf");
        export_worksheet_pdf_impl(vec![first, second, third], opts, &path).unwrap();
        let doc = lopdf::Document::load(&path).unwrap();
        assert_eq!(doc.get_pages().len(), 2);
        let text = doc.extract_text(&[2]).unwrap();
        assert!(text.contains("Worked Solutions"), "{}", text);
        assert!(text.contains("Algebra"), "{}", text);
        assert!(text.contains("1)"), "{}", text);
        assert!(text.contains("2)"), "{}", text);
        assert!(text.contains("3)"), "{}", text);
        assert!(text.contains("Step 1:"), "{}", text);
        assert!(text.contains("Step 2:"), "{}", text);
        assert!(text.contains("8/2 = 4"), "{}", text);
        assert!(text.contains("So"), "{}", text);
        assert!(!text.contains("\\frac"), "{}", text);
        assert!(text.contains("See the answer key."), "{}", text);
        assert!(text.contains("Page 2 of 2"), "{}", text);
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn worked_solutions_paginate_with_many_questions() {
        let questions: Vec<QuestionDtoRust> = (1..=50)
            .map(|i| {
                let mut question =
                    sample_question(&format!("\\(x + {} = {}\\)", i, i * 2), "x=i", Some("x=i"));
                question.solution = Some(
                    (1..=4)
                        .map(|step| {
                            format!(
                                "Step {} for question {}: subtract and divide both sides of the equation",
                                step, i
                            )
                        })
                        .collect(),
                );
                question
            })
            .collect();
        let opts = WorksheetOptsRust {
            include_solutions: true,
            ..sample_opts("Many Solutions", "none", true)
        };
        let path = temp_path("test_solutions_many.pdf");
        export_worksheet_pdf_impl(questions, opts, &path).unwrap();
        let doc = lopdf::Document::load(&path).unwrap();
        let pages = doc.get_pages();
        assert!(
            pages.len() >= 5,
            "expected several pages, got {}",
            pages.len()
        );
        let mut found_heading = false;
        for page in 1..=pages.len() as u32 {
            let text = doc.extract_text(&[page]).unwrap();
            if text.contains("Worked Solutions") {
                found_heading = true;
            }
            assert!(text.contains("Page "), "missing footer on page {}", page);
        }
        assert!(found_heading);
        let _ = std::fs::remove_file(&path);
    }
    #[test]
    fn graph_paper_spacings_cover_quarter_half_and_one_inch() {
        assert!((graph_paper_spacing(Some("quarter")).unwrap() - 6.35).abs() < 1e-4);
        assert!((graph_paper_spacing(Some("half")).unwrap() - 12.7).abs() < 1e-4);
        assert!((graph_paper_spacing(Some("one")).unwrap() - 25.4).abs() < 1e-4);
        assert_eq!(graph_paper_spacing(Some("none")), None);
        assert_eq!(graph_paper_spacing(Some("eighth")), None);
        assert_eq!(graph_paper_spacing(None), None);
    }
    #[test]
    fn grid_line_positions_step_by_the_configured_spacing() {
        assert!(grid_line_positions(0.0, 25.4, 12.7).len() == 1);
        assert!(grid_line_positions(0.0, 25.4, 6.35).len() == 3);
        assert!(grid_line_positions(0.0, 30.0, 25.4).len() == 1);
        assert!(grid_line_positions(10.0, 10.0, 6.35).is_empty());
    }
    #[test]
    fn graph_paper_appends_a_grid_page_for_each_spacing() {
        for mode in ["quarter", "half", "one"] {
            let questions = vec![sample_question("\\(x = 1\\)", "1", Some("1"))];
            let opts = WorksheetOptsRust {
                graph_paper: Some(mode.to_string()),
                ..sample_opts("Graph", "none", false)
            };
            let path = temp_path(&format!("test_graph_{}.pdf", mode));
            export_worksheet_pdf_impl(questions, opts, &path).unwrap();
            let doc = lopdf::Document::load(&path).unwrap();
            assert_eq!(doc.get_pages().len(), 2, "mode {}", mode);
            let text = doc.extract_text(&[2]).unwrap();
            assert!(text.contains("Graph Paper"), "mode {}: {}", mode, text);
            let _ = std::fs::remove_file(&path);
        }
    }
    #[test]
    fn unknown_graph_paper_value_adds_no_page() {
        let questions = vec![sample_question("\\(x = 1\\)", "1", Some("1"))];
        for mode in ["eighth", "none", "grid"] {
            let opts = WorksheetOptsRust {
                graph_paper: Some(mode.to_string()),
                ..sample_opts("Graph", "none", false)
            };
            let path = temp_path(&format!("test_graph_ignored_{}.pdf", mode));
            export_worksheet_pdf_impl(questions.clone(), opts, &path).unwrap();
            let doc = lopdf::Document::load(&path).unwrap();
            assert_eq!(doc.get_pages().len(), 1, "mode {}", mode);
            let text = doc.extract_text(&[1]).unwrap();
            assert!(!text.contains("Graph Paper"), "mode {}: {}", mode, text);
            let _ = std::fs::remove_file(&path);
        }
    }
    #[test]
    fn graph_paper_follows_the_page_geometry() {
        let cases = [
            (None, None),
            (Some("a4"), None),
            (None, Some("landscape")),
            (Some("a4"), Some("landscape")),
        ];
        for (paper, orientation) in cases {
            let opts = WorksheetOptsRust {
                paper_size: paper.map(|value| value.to_string()),
                orientation: orientation.map(|value| value.to_string()),
                graph_paper: Some("half".to_string()),
                ..sample_opts("Geometry Graph", "none", false)
            };
            let geo = Geometry::resolve(&opts);
            let mut ops = Vec::new();
            draw_grid(&mut ops, &geo, geo.running_top, 12.7);
            let lines = ops
                .iter()
                .filter(|op| matches!(op, Op::DrawLine { .. }))
                .count();
            assert!(lines > 10, "expected a grid, got {} lines", lines);
        }
    }
}
#[cfg(test)]
mod helper_tests {

    use super::*;

    #[test]
    fn superscript_digit_two_is_squared() {
        assert_eq!(to_superscript_char('2'), Some('\u{00B2}'));
    }
    #[test]
    fn superscript_n_is_superscript_n() {
        assert_eq!(to_superscript_char('n'), Some('\u{207F}'));
    }
    #[test]
    fn superscript_unknown_char_is_none() {
        assert_eq!(to_superscript_char('x'), None);
    }
    #[test]
    fn superscript_letter_a_is_none() {
        assert_eq!(to_superscript_char('a'), None);
    }
    #[test]
    fn subscript_digit_two_is_subscript_two() {
        assert_eq!(to_subscript_char('2'), Some('\u{2082}'));
    }
    #[test]
    fn subscript_x_is_subscript_x() {
        assert_eq!(to_subscript_char('x'), Some('\u{2093}'));
    }
    #[test]
    fn subscript_unknown_char_is_none() {
        assert_eq!(to_subscript_char('b'), None);
    }
    #[test]
    fn try_convert_superscript_two_three() {
        assert_eq!(
            try_convert_superscript("23"),
            Some("\u{00B2}\u{00B3}".to_string())
        );
    }
    #[test]
    fn try_convert_superscript_with_unsupported_returns_none() {
        assert_eq!(try_convert_superscript("2x"), None);
    }
    #[test]
    fn try_convert_subscript_works() {
        assert_eq!(
            try_convert_subscript("12"),
            Some("\u{2081}\u{2082}".to_string())
        );
    }
    #[test]
    fn try_convert_subscript_with_unsupported_returns_none() {
        assert_eq!(try_convert_subscript("2y"), None);
    }
    #[test]
    fn convert_superscripts_single_caret() {
        assert_eq!(convert_superscripts("x^2"), "x\u{00B2}");
    }
    #[test]
    fn convert_superscripts_braced() {
        assert_eq!(convert_superscripts("x^{2}"), "x\u{00B2}");
    }
    #[test]
    fn convert_superscripts_falls_back_to_parens() {
        assert_eq!(convert_superscripts("x^{2y}"), "x^(2y)");
    }
    #[test]
    fn convert_superscripts_superscript_n() {
        assert_eq!(convert_superscripts("a^{n}"), "a\u{207F}");
    }
    #[test]
    fn convert_superscripts_multiple() {
        assert_eq!(convert_superscripts("x^2+1"), "x\u{00B2}+1");
    }
    #[test]
    fn convert_superscripts_trailing_caret_untouched() {
        assert_eq!(convert_superscripts("x^"), "x^");
    }
    #[test]
    fn convert_subscripts_single_underscore() {
        assert_eq!(convert_subscripts("x_1"), "x\u{2081}");
    }
    #[test]
    fn convert_subscripts_braced() {
        assert_eq!(convert_subscripts("x_{1}"), "x\u{2081}");
    }
    #[test]
    fn convert_subscripts_letter() {
        assert_eq!(convert_subscripts("a_n"), "a\u{2099}");
    }
    #[test]
    fn convert_subscripts_falls_back_to_parens() {
        assert_eq!(convert_subscripts("x_{2y}"), "x_(2y)");
    }
    #[test]
    fn strip_html_removes_tags() {
        assert_eq!(strip_html("<b>bold</b>"), "bold");
    }
    #[test]
    fn strip_html_decodes_amp() {
        assert_eq!(strip_html("a &amp; b"), "a & b");
    }
    #[test]
    fn strip_html_decodes_lt() {
        assert_eq!(strip_html("5 &lt; 7"), "5 < 7");
    }
    #[test]
    fn strip_html_turns_br_into_newline() {
        assert_eq!(strip_html("a<br>b"), "a\nb");
    }
    #[test]
    fn strip_html_leaves_plain_text() {
        assert_eq!(strip_html("no tags here"), "no tags here");
    }
    #[test]
    fn wrap_text_splits_at_max_chars() {
        assert_eq!(
            wrap_text("hello world", 5),
            vec!["hello".to_string(), "world".to_string()]
        );
    }
    #[test]
    fn wrap_text_short_string_one_line() {
        assert_eq!(wrap_text("short", 20), vec!["short".to_string()]);
    }
    #[test]
    fn wrap_text_empty_string() {
        assert_eq!(wrap_text("", 5), vec![String::new()]);
    }
    #[test]
    fn wrap_text_zero_max_chars() {
        assert_eq!(wrap_text("", 0), vec![String::new()]);
    }
    #[test]
    fn wrap_text_hard_breaks_long_word() {
        assert_eq!(
            wrap_text("abcdef", 3),
            vec!["abc".to_string(), "def".to_string()]
        );
    }
    #[test]
    fn wrap_text_multi_word_fits() {
        assert_eq!(wrap_text("a b c", 5), vec!["a b c".to_string()]);
    }
    #[test]
    fn wrap_text_three_words() {
        assert_eq!(
            wrap_text("hello world foo", 7),
            vec!["hello".to_string(), "world".to_string(), "foo".to_string()]
        );
    }
    #[test]
    fn latex_superscript_readable() {
        assert_eq!(latex_to_readable("x^2"), "x\u{00B2}");
    }
    #[test]
    fn latex_pi_readable() {
        assert_eq!(latex_to_readable("\\pi"), "\u{03C0}");
    }
    #[test]
    fn latex_frac_readable() {
        assert_eq!(latex_to_readable("\\frac{1}{2}"), "1/2");
    }
    #[test]
    fn latex_sqrt_readable() {
        assert_eq!(latex_to_readable("\\sqrt{9}"), "\u{221A}9");
    }
    #[test]
    fn latex_times_readable() {
        assert_eq!(latex_to_readable("a\\times b"), "a\u{00D7} b");
    }
    #[test]
    fn latex_leq_readable() {
        assert_eq!(latex_to_readable("x\\leq 5"), "x\u{2264} 5");
    }
    #[test]
    fn latex_sin_readable() {
        assert_eq!(latex_to_readable("\\sin x"), "sin x");
    }
    #[test]
    fn latex_cdot_readable() {
        assert_eq!(latex_to_readable("a\\cdot b"), "a\u{00B7} b");
    }
    #[test]
    fn latex_int_readable() {
        assert_eq!(latex_to_readable("\\int"), "\u{222B}");
    }
    #[test]
    fn latex_inline_delimiters_stripped() {
        assert_eq!(latex_to_readable("\\(x+1\\)"), "x+1");
    }
    #[test]
    fn latex_display_delimiters_stripped() {
        assert_eq!(latex_to_readable("$$x$$"), "x");
    }
    #[test]
    fn latex_infty_readable() {
        assert_eq!(latex_to_readable("\\infty"), "\u{221E}");
    }
    #[test]
    fn pt_to_mm_converts_about_10mm() {
        let mm = pt_to_mm(28.3465);
        assert!((mm - 10.0).abs() < 0.01, "expected ~10mm, got {}", mm);
    }
    #[test]
    fn pt_to_mm_zero_is_zero() {
        assert_eq!(pt_to_mm(0.0), 0.0);
    }
    #[test]
    fn line_height_scales_with_font() {
        assert!(line_height(20.0) > line_height(10.0));
    }
    #[test]
    fn line_height_positive() {
        assert!(line_height(12.0) > 0.0);
    }
    #[test]
    fn lookup_command_pi() {
        assert_eq!(lookup_command("pi"), Some("\u{03C0}"));
    }
    #[test]
    fn lookup_command_times() {
        assert_eq!(lookup_command("times"), Some("\u{00D7}"));
    }
    #[test]
    fn lookup_command_frac_is_empty_string() {
        assert_eq!(lookup_command("frac"), Some(""));
    }
    #[test]
    fn lookup_command_unknown_is_none() {
        assert_eq!(lookup_command("nonexistent"), None);
    }
    #[test]
    fn read_brace_group_extracts_content() {
        let chars: Vec<char> = "abc{12}x".chars().collect();
        let result = read_brace_group(&chars, 3);
        assert!(result.is_some());
        let (content, end) = result.unwrap();
        assert_eq!(content, "12");
        assert_eq!(&chars[end], &'x');
    }
    #[test]
    fn read_brace_group_unclosed_returns_none() {
        let chars: Vec<char> = "a{12".chars().collect();
        assert!(read_brace_group(&chars, 1).is_none());
    }
    #[test]
    fn parse_segments_plain_text() {
        let segs = parse_segments("plain text");
        assert_eq!(segs.len(), 1);
        assert!(matches!(&segs[0], Segment::Text(_)));
    }
    #[test]
    fn parse_segments_inline_math() {
        let segs = parse_segments("a $x$ b");
        assert_eq!(segs.len(), 3);
        assert!(matches!(&segs[0], Segment::Text(_)));
        assert!(matches!(&segs[1], Segment::InlineMath(_)));
        assert!(matches!(&segs[2], Segment::Text(_)));
    }
    #[test]
    fn parse_segments_display_math_dollars() {
        let segs = parse_segments("$$x$$");
        assert_eq!(segs.len(), 1);
        assert!(matches!(&segs[0], Segment::DisplayMath(_)));
    }
    #[test]
    fn parse_segments_inline_parens() {
        let segs = parse_segments("\\(x\\)");
        assert_eq!(segs.len(), 1);
        assert!(matches!(&segs[0], Segment::InlineMath(_)));
    }
    #[test]
    fn parse_segments_display_brackets() {
        let segs = parse_segments("\\[x\\]");
        assert_eq!(segs.len(), 1);
        assert!(matches!(&segs[0], Segment::DisplayMath(_)));
    }
    #[test]
    fn parse_segments_empty_returns_nothing() {
        let segs = parse_segments("");
        assert_eq!(segs.len(), 0);
    }
}

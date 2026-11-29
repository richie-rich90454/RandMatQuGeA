#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use serde::{Deserialize, Serialize};
use sqlx::SqlitePool;
use std::path::Path;
#[cfg(desktop)]
use std::sync::atomic::{AtomicBool, Ordering};
#[cfg(target_os = "windows")]
use tauri::window::Effect;
#[cfg(desktop)]
use tauri::Emitter;
use tauri::Manager;
#[cfg(desktop)]
use tauri::{
    async_runtime,
    menu::{Menu, MenuItem},
    tray::{MouseButton, TrayIconBuilder, TrayIconEvent},
    Runtime,
};
#[cfg(target_os = "windows")]
use tauri_utils::config::WindowEffectsConfig;
mod adaptive;
mod models;
mod pdf;
mod record;
use models::{Difficulty, TopicId};
#[derive(Serialize, Deserialize, Clone, sqlx::FromRow)]
struct ScoreEntry {
    id: i32,
    topic: String,
    score: i32,
    total: i32,
    difficulty: String,
    date: String,
}
#[derive(Serialize, Deserialize)]
struct NewScoreEntry {
    topic: String,
    score: i32,
    total: i32,
    difficulty: String,
    date: String,
}
struct DbState {
    pool: SqlitePool,
}
#[cfg(desktop)]
static ALLOW_CLOSE: AtomicBool = AtomicBool::new(false);
/// Parses a plain number into its mantissa and the denominator it is scaled by,
/// so `2.5` becomes (25, 10) and the digits stay exact all the way through.
/// Returns None for anything that is not a plain number, which is how a
/// symbolic answer such as `x^2+1` is left to the spelling comparison.
fn parse_scaled(text: &str) -> Option<(i64, i64)> {
    let trimmed = text.trim();
    let (negative, unsigned) = match trimmed.strip_prefix('-') {
        Some(rest) => (true, rest.trim()),
        None => (
            false,
            trimmed.strip_prefix('+').map(str::trim).unwrap_or(trimmed),
        ),
    };
    let (whole, decimals) = match unsigned.split_once('.') {
        Some(split) => split,
        None => (unsigned, ""),
    };
    if whole.is_empty() && decimals.is_empty() {
        return None;
    }
    let digits = format!("{}{}", if whole.is_empty() { "0" } else { whole }, decimals);
    if !digits.bytes().all(|b| b.is_ascii_digit()) {
        return None;
    }
    let mut denominator: i64 = 1;
    for _ in 0..decimals.len() {
        denominator = denominator.checked_mul(10)?;
    }
    let magnitude: i64 = digits.parse().ok()?;
    Some((if negative { -magnitude } else { magnitude }, denominator))
}

/// Removes the LaTeX grouping braces from a fraction numerator or denominator,
/// so that both sides of `frac{3}{4}` reach the number parser as digits.
fn strip_braces(text: &str) -> &str {
    text.trim_matches(|c| c == '{' || c == '}').trim()
}

/// Reduces an answer to an exact fraction, accepting the three spellings an
/// answer is actually written in: a plain number, `3/4`, and the LaTeX
/// `-frac{3}{4}`. The comparison has to be between values rather than between
/// strings, because a question keyed on one spelling is answered correctly by
/// another and marking it wrong tells the learner something false.
fn exact_value(text: &str) -> Option<(i64, i64)> {
    let trimmed = text.trim();
    let (negative, body) = match trimmed.strip_prefix('-') {
        Some(rest) => (true, rest.trim()),
        None => (
            false,
            trimmed.strip_prefix('+').map(str::trim).unwrap_or(trimmed),
        ),
    };
    let (numerator, denominator) = match body.strip_prefix("\\frac") {
        Some(rest) => {
            let inner = strip_braces(rest);
            let split = inner.find('}')?;
            (
                strip_braces(&inner[..split]),
                strip_braces(&inner[split + 1..]),
            )
        }
        None => match body.split_once('/') {
            Some((n, d)) => (n, d),
            None => (body, "1"),
        },
    };
    let (mantissa, mantissa_scale) = parse_scaled(numerator)?;
    let (divisor, divisor_scale) = parse_scaled(denominator)?;
    let top = mantissa.checked_mul(divisor_scale)?;
    let bottom = divisor.checked_mul(mantissa_scale)?;
    if bottom == 0 {
        return None;
    }
    let divisor = greatest_common_divisor(top.abs(), bottom);
    let sign = if negative { -1 } else { 1 };
    Some((sign * (top / divisor), bottom / divisor))
}

fn greatest_common_divisor(a: i64, b: i64) -> i64 {
    if b == 0 {
        a.max(1)
    } else {
        greatest_common_divisor(b, a % b)
    }
}

/// Compares one answer with one key. The exact comparison is what makes `3/4`,
/// `\frac{3}{4}` and `0.75` one answer; the float tolerance that follows keeps
/// the rounding a learner sees at two decimal places from being read as a
/// difference; and the spelling comparison is what still accepts `X^2` for
/// `x^2`, which has no value to compare.
fn matches_answer(user: &str, key: &str) -> bool {
    if let (Some(u), Some(k)) = (exact_value(user), exact_value(key)) {
        if u == k {
            return true;
        }
    }
    if let (Ok(u), Ok(k)) = (user.trim().parse::<f64>(), key.trim().parse::<f64>()) {
        if (u - k).abs() < 1e-6 {
            return true;
        }
    }
    let spelling = |s: &str| s.replace(' ', "").to_lowercase();
    spelling(user) == spelling(key)
}

#[tauri::command]
fn check_math(user_expr: String, correct_expr: String, alternate: Option<String>) -> bool {
    if matches_answer(&user_expr, &correct_expr) {
        return true;
    }
    match &alternate {
        Some(alt) => matches_answer(&user_expr, alt),
        None => false,
    }
}
#[tauri::command]
async fn save_score(
    entry: NewScoreEntry,
    db_state: tauri::State<'_, DbState>,
) -> Result<(), String> {
    sqlx::query(
        "INSERT INTO scores (topic, score, total, difficulty, date) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(&entry.topic)
    .bind(entry.score)
    .bind(entry.total)
    .bind(&entry.difficulty)
    .bind(&entry.date)
    .execute(&db_state.pool)
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}
#[tauri::command]
async fn load_scores(db_state: tauri::State<'_, DbState>) -> Result<Vec<ScoreEntry>, String> {
    sqlx::query_as::<_, ScoreEntry>(
        "SELECT id, topic, score, total, difficulty, date FROM scores ORDER BY date DESC",
    )
    .fetch_all(&db_state.pool)
    .await
    .map_err(|e| e.to_string())
}
#[cfg(desktop)]
fn spawn_show_window<R: Runtime>(handle: tauri::AppHandle<R>) {
    async_runtime::spawn(async move {
        if let Some(window) = handle.get_webview_window("main") {
            let _ = window.show();
            let _ = window.set_focus();
        }
    });
}
/// The desktop actions the application binds to a system-wide key combination.
#[cfg(desktop)]
#[derive(Clone, Copy, PartialEq, Eq)]
enum GlobalShortcutAction {
    ToggleWindow,
    Generate,
}
/// The accelerator each action uses. Kept as data so the string and the handler
/// cannot drift apart, and so the binding can be checked without a WebView.
#[cfg(desktop)]
fn accelerator_for(action: GlobalShortcutAction) -> &'static str {
    match action {
        GlobalShortcutAction::ToggleWindow => "Ctrl+Shift+M",
        GlobalShortcutAction::Generate => "Ctrl+Shift+G",
    }
}
/// Parses one accelerator with the same parser the plugin registers, so an
/// invalid binding is reported instead of being silently skipped.
#[cfg(desktop)]
fn parse_shortcut(accelerator: &str) -> Result<tauri_plugin_global_shortcut::Shortcut, String> {
    use std::str::FromStr;
    tauri_plugin_global_shortcut::Shortcut::from_str(accelerator)
        .map_err(|error| format!("Invalid global shortcut {}: {}", accelerator, error))
}
/// Toggles the main window: a visible window is hidden to the tray, and a
/// hidden or minimized one is restored and focused.
#[cfg(desktop)]
fn toggle_main_window<R: Runtime>(handle: &tauri::AppHandle<R>) {
    if let Some(window) = handle.get_webview_window("main") {
        let visible = window.is_visible().unwrap_or(false);
        let minimized = window.is_minimized().unwrap_or(false);
        if visible && !minimized {
            let _ = window.hide();
        } else {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }
}
/// Registers the two global shortcuts. A failure is returned so the caller can
/// log it and keep the application running, because a machine where the desktop
/// reserves a combination must not fail to start.
#[cfg(desktop)]
fn register_global_shortcuts<R: Runtime>(handle: &tauri::AppHandle<R>) -> Result<(), String> {
    use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};
    let toggle = parse_shortcut(accelerator_for(GlobalShortcutAction::ToggleWindow))?;
    let generate = parse_shortcut(accelerator_for(GlobalShortcutAction::Generate))?;
    let toggle_shortcut = toggle;
    handle
        .global_shortcut()
        .on_shortcuts([toggle, generate], move |app, shortcut, event| {
            if event.state != ShortcutState::Pressed {
                return;
            }
            if *shortcut == toggle_shortcut {
                toggle_main_window(app);
            } else {
                spawn_show_window(app.clone());
                if let Err(error) = app.emit("global-generate", ()) {
                    eprintln!("Could not emit global-generate: {}", error);
                }
            }
        })
        .map_err(|error| format!("Could not register the global shortcuts: {}", error))
}
#[tauri::command]
async fn save_performance(
    state: tauri::State<'_, DbState>,
    topic_id: String,
    difficulty: String,
    correct: bool,
    response_time_ms: u64,
    error_type: Option<String>,
) -> Result<(), String> {
    save_performance_impl(
        &state.pool,
        &topic_id,
        &difficulty,
        correct,
        response_time_ms,
        error_type.as_deref(),
    )
    .await
}

/// Adds one answer to the aggregate the recommendations read.
async fn save_performance_impl(
    pool: &SqlitePool,
    topic_id: &str,
    difficulty: &str,
    correct: bool,
    response_time_ms: u64,
    error_type: Option<&str>,
) -> Result<(), String> {
    sqlx::query(
        "INSERT INTO user_topic_stats (topic_id, difficulty, attempts, correct, total_response_time_ms, last_error_type)
         VALUES (?, ?, 1, ?, ?, ?)
         ON CONFLICT(topic_id, difficulty) DO UPDATE SET
             attempts = user_topic_stats.attempts + 1,
             correct = user_topic_stats.correct + excluded.correct,
             total_response_time_ms = user_topic_stats.total_response_time_ms + excluded.total_response_time_ms,
             last_error_type = excluded.last_error_type,
             last_updated = CURRENT_TIMESTAMP",
    )
    .bind(topic_id)
    .bind(difficulty)
    .bind(if correct { 1 } else { 0 })
    .bind(response_time_ms as i64)
    .bind(error_type)
    .execute(pool)
    .await
    .map_err(|e| e.to_string())?;
    Ok(())
}
#[tauri::command]
async fn get_next_question_recommendation(
    state: tauri::State<'_, DbState>,
    current_topic: Option<String>,
    current_difficulty: String,
) -> Result<adaptive::Recommendation, String> {
    let pool = &state.pool;
    let topic_id = TopicId::from(current_topic.as_deref().unwrap_or(""));
    let diff = Difficulty::from(current_difficulty.as_str());
    // No topic on screen is a legitimate state, not an error, so there is no
    // per-topic history to consult and the difficulty stays where it was.
    let stats = if topic_id.as_str().is_empty() {
        None
    } else {
        adaptive::fetch_stats_for_topic(pool, &topic_id, diff)
            .await
            .map_err(|e| e.to_string())?
    };
    let new_difficulty = if let Some(s) = stats {
        if s.attempts < 3 {
            diff
        } else {
            let accuracy = s.correct as f64 / s.attempts as f64;
            adaptive::recommend_next_difficulty(accuracy)
        }
    } else {
        diff
    };
    let weak_topic = adaptive::find_weakest_topic(pool)
        .await
        .map_err(|e| e.to_string())?;
    Ok(adaptive::Recommendation {
        difficulty: new_difficulty,
        weak_topic: weak_topic.as_deref().map(TopicId::from),
    })
}
#[tauri::command]
async fn get_weak_topics(
    state: tauri::State<'_, DbState>,
    limit: Option<usize>,
) -> Result<Vec<serde_json::Value>, String> {
    let pool = &state.pool;
    let limit_val = limit.unwrap_or(5);
    let rows: Vec<(String, Option<f64>, Option<i32>)> = sqlx::query_as(
        "SELECT topic_id,
            COALESCE(CAST(SUM(correct) AS REAL) / NULLIF(SUM(attempts), 0), 0.0) as accuracy,
            SUM(attempts) as total_attempts
         FROM user_topic_stats
         GROUP BY topic_id
         HAVING SUM(attempts) >= 3 AND COALESCE(CAST(SUM(correct) AS REAL) / NULLIF(SUM(attempts), 0), 0.0) < 0.7
         ORDER BY accuracy ASC
         LIMIT ?",
    )
    .bind(limit_val as i32)
    .fetch_all(pool)
    .await
    .map_err(|e| e.to_string())?;
    let mut result = Vec::new();
    for (topic_id, accuracy_opt, attempts_opt) in rows {
        result.push(serde_json::json!({
            "topic_id": topic_id,
            "accuracy": accuracy_opt.unwrap_or(0.0),
            "attempts": attempts_opt.unwrap_or(0)
        }));
    }
    Ok(result)
}
#[tauri::command]
async fn get_performance_stats(
    state: tauri::State<'_, DbState>,
    difficulty: Option<String>,
    days: Option<i32>,
) -> Result<Vec<serde_json::Value>, String> {
    let pool = &state.pool;
    let mut builder = sqlx::QueryBuilder::new(
        "SELECT topic_id, difficulty,
            SUM(attempts) as total_attempts,
            SUM(correct) as total_correct,
            COALESCE(CAST(SUM(correct) AS REAL) / NULLIF(SUM(attempts), 0), 0.0) as accuracy,
            COALESCE(CAST(SUM(total_response_time_ms) AS REAL) / NULLIF(SUM(attempts), 0), 0.0) as avg_response_time
         FROM user_topic_stats
         WHERE 1=1",
    );
    if let Some(diff) = difficulty {
        builder.push(" AND difficulty = ");
        builder.push_bind(diff);
    }
    if let Some(d) = days.filter(|d| *d > 0) {
        builder.push(" AND last_updated >= datetime('now', ");
        builder.push_bind(format!("-{} days", d));
        builder.push(")");
    }
    builder.push(" GROUP BY topic_id, difficulty HAVING SUM(attempts) > 0 ORDER BY accuracy ASC");
    let results = builder
        .build_query_as::<(String, String, i64, i64, f64, f64)>()
        .fetch_all(pool)
        .await
        .map_err(|e| e.to_string())?;
    let mut out = Vec::new();
    for (topic_id, difficulty, attempts, correct, accuracy, avg_time) in results {
        out.push(serde_json::json!({
            "topic_id": topic_id,
            "difficulty": difficulty,
            "attempts": attempts,
            "correct": correct,
            "accuracy": accuracy,
            "avg_time_ms": avg_time
        }));
    }
    Ok(out)
}
#[tauri::command]
async fn delete_performance_record(
    state: tauri::State<'_, DbState>,
    topic_id: String,
    difficulty: String,
) -> Result<(), String> {
    delete_performance_record_impl(&state.pool, &topic_id, &difficulty).await
}

/// Deletes one row of the aggregate together with the skill records and the
/// recorded answers for the same topic, in one transaction. Erasing the row a
/// learner clicked and leaving the history behind it is not an erase.
async fn delete_performance_record_impl(
    pool: &SqlitePool,
    topic_id: &str,
    difficulty: &str,
) -> Result<(), String> {
    let mut tx = pool.begin().await.map_err(|e| e.to_string())?;
    sqlx::query("DELETE FROM user_topic_stats WHERE topic_id = ? AND difficulty = ?")
        .bind(topic_id)
        .bind(difficulty)
        .execute(&mut *tx)
        .await
        .map_err(|e| e.to_string())?;
    sqlx::query("DELETE FROM review_skills WHERE topic_id = ?")
        .bind(topic_id)
        .execute(&mut *tx)
        .await
        .map_err(|e| e.to_string())?;
    sqlx::query("DELETE FROM attempts WHERE topic_id = ?")
        .bind(topic_id)
        .execute(&mut *tx)
        .await
        .map_err(|e| e.to_string())?;
    tx.commit().await.map_err(|e| e.to_string())
}
#[tauri::command]
async fn delete_all_performance_records(state: tauri::State<'_, DbState>) -> Result<(), String> {
    let pool = &state.pool;
    sqlx::query("DELETE FROM user_topic_stats")
        .execute(pool)
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}

/// One recorded answer, as a typed row. A struct rather than a JSON value
/// because the row has several columns, and a typed row also means the column
/// names are checked at compile time instead of at the call site.
#[derive(sqlx::FromRow, serde::Serialize)]
struct AttemptRow {
    id: i64,
    topic_id: String,
    sub_skill: String,
    difficulty: String,
    correct: i64,
    response_ms: i64,
    confidence: Option<String>,
    error_type: Option<String>,
    answered_at: i64,
}

/// One remembered skill, as a typed row.
#[derive(sqlx::FromRow, serde::Serialize)]
struct SkillRow {
    topic_id: String,
    sub_skill: String,
    stability: f64,
    difficulty: f64,
    last_review: Option<i64>,
    due: Option<i64>,
    reviews: i64,
    correct_reviews: i64,
    aoa: f64,
}

/// Records one answer in full, as well as in the aggregate. The aggregate is what
/// the recommendations read; the row is what makes the learner's history theirs,
/// exportable and rebuildable rather than only what the schema happens to
/// summarize.
// Tauri commands take one argument per IPC field, so grouping these would
// change the frontend call shape rather than simplify it.
#[allow(clippy::too_many_arguments)]
#[tauri::command]
async fn save_attempt(
    state: tauri::State<'_, DbState>,
    topic_id: String,
    sub_skill: String,
    difficulty: String,
    correct: bool,
    response_ms: i64,
    confidence: Option<String>,
    error_type: Option<String>,
    answered_at: i64,
) -> Result<i64, String> {
    save_attempt_impl(
        &state.pool,
        &topic_id,
        &sub_skill,
        &difficulty,
        correct,
        response_ms,
        confidence.as_deref(),
        error_type.as_deref(),
        answered_at,
    )
    .await
}

/// Records one answer and returns its row id. Extracted so the write path can be
/// tested against a real schema without constructing a Tauri state.
#[allow(clippy::too_many_arguments)]
async fn save_attempt_impl(
    pool: &SqlitePool,
    topic_id: &str,
    sub_skill: &str,
    difficulty: &str,
    correct: bool,
    response_ms: i64,
    confidence: Option<&str>,
    error_type: Option<&str>,
    answered_at: i64,
) -> Result<i64, String> {
    let result = sqlx::query(
        "INSERT INTO attempts (topic_id, sub_skill, difficulty, correct, response_ms, confidence, error_type, answered_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(topic_id)
    .bind(sub_skill)
    .bind(difficulty)
    .bind(if correct { 1 } else { 0 })
    .bind(response_ms)
    .bind(confidence)
    .bind(error_type)
    .bind(answered_at)
    .execute(pool)
    .await
    .map_err(|e| e.to_string())?;
    Ok(result.last_insert_rowid())
}

/// Returns every recorded answer, newest first, with an optional topic filter.
#[tauri::command]
async fn load_attempts(
    state: tauri::State<'_, DbState>,
    topic_id: Option<String>,
    limit: Option<i64>,
) -> Result<Vec<AttemptRow>, String> {
    let pool = &state.pool;
    let take = limit.unwrap_or(500).clamp(1, 10_000);
    let rows: Vec<AttemptRow> = match topic_id {
        Some(topic) => {
            sqlx::query_as::<_, AttemptRow>(
                "SELECT id, topic_id, sub_skill, difficulty, correct, response_ms, confidence, error_type, answered_at
				 FROM attempts WHERE topic_id = ? ORDER BY answered_at DESC, id DESC LIMIT ?",
            )
            .bind(topic)
            .bind(take)
            .fetch_all(pool)
            .await
            .map_err(|e| e.to_string())?
        }
        None => {
            sqlx::query_as::<_, AttemptRow>(
                "SELECT id, topic_id, sub_skill, difficulty, correct, response_ms, confidence, error_type, answered_at
				 FROM attempts ORDER BY answered_at DESC, id DESC LIMIT ?",
            )
            .bind(take)
            .fetch_all(pool)
            .await
            .map_err(|e| e.to_string())?
        }
    };
    Ok(rows)
}

/// One remembered skill as the frontend sends it back. A typed struct rather
/// than a JSON value, so a misspelled field is refused at the boundary instead
/// of silently becoming a zero.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SkillScheduleInput {
    topic_id: String,
    #[serde(default)]
    sub_skill: String,
    stability: f64,
    difficulty: f64,
    #[serde(default)]
    last_review: Option<i64>,
    #[serde(default)]
    due: Option<i64>,
    #[serde(default)]
    reviews: i64,
    #[serde(default)]
    correct_reviews: i64,
    #[serde(default)]
    aoa: f64,
}

/// Writes the computed schedule back, so the calendar survives a restart without
/// the schedule being recomputed from an aggregate that lost the sub-skill detail.
#[tauri::command]
async fn save_skill_schedule(
    state: tauri::State<'_, DbState>,
    skills: Vec<SkillScheduleInput>,
) -> Result<(), String> {
    save_skill_schedule_impl(&state.pool, &skills).await
}

/// Applies every schedule row in one transaction, so a day's answers are either
/// all remembered or none of them are.
async fn save_skill_schedule_impl(
    pool: &SqlitePool,
    skills: &[SkillScheduleInput],
) -> Result<(), String> {
    let mut tx = pool.begin().await.map_err(|e| e.to_string())?;
    for skill in skills {
        if skill.topic_id.is_empty() {
            continue;
        }
        sqlx::query(
            "INSERT INTO review_skills
				(topic_id, sub_skill, stability, difficulty, last_review, due, reviews, correct_reviews, aoa)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
			 ON CONFLICT (topic_id, sub_skill) DO UPDATE SET
				stability = excluded.stability,
				difficulty = excluded.difficulty,
				last_review = excluded.last_review,
				due = excluded.due,
				reviews = excluded.reviews,
				correct_reviews = excluded.correct_reviews,
				aoa = excluded.aoa",
        )
        .bind(&skill.topic_id)
        .bind(&skill.sub_skill)
        .bind(skill.stability)
        .bind(skill.difficulty)
        .bind(skill.last_review)
        .bind(skill.due)
        .bind(skill.reviews)
        .bind(skill.correct_reviews)
        .bind(skill.aoa)
        .execute(&mut *tx)
        .await
        .map_err(|e| e.to_string())?;
    }
    tx.commit().await.map_err(|e| e.to_string())
}

/// Returns every remembered skill, which is what the schedule is rebuilt from.
#[tauri::command]
async fn load_skill_schedule(state: tauri::State<'_, DbState>) -> Result<Vec<SkillRow>, String> {
    load_skill_schedule_impl(&state.pool).await
}

/// Returns every remembered skill, which is what the schedule is rebuilt from.
async fn load_skill_schedule_impl(pool: &SqlitePool) -> Result<Vec<SkillRow>, String> {
    let rows: Vec<SkillRow> = sqlx::query_as::<_, SkillRow>(
        "SELECT topic_id, sub_skill, stability, difficulty, last_review, due, reviews, correct_reviews, aoa
		 FROM review_skills",
    )
    .fetch_all(pool)
    .await
    .map_err(|e| e.to_string())?;
    Ok(rows)
}

/// Removes the learning record in full: the schedule, every recorded answer and
/// the aggregates. This is what the erase control calls, and it leaves nothing
/// behind in any of the three.
#[tauri::command]
async fn clear_performance(state: tauri::State<'_, DbState>) -> Result<(), String> {
    clear_performance_impl(&state.pool).await
}

/// Deletes the schedule, every recorded answer and the aggregate in one
/// transaction, so an erase cannot leave a third of the record behind.
async fn clear_performance_impl(pool: &SqlitePool) -> Result<(), String> {
    let mut tx = pool.begin().await.map_err(|e| e.to_string())?;
    for statement in [
        "DELETE FROM review_skills",
        "DELETE FROM attempts",
        "DELETE FROM user_topic_stats",
    ] {
        sqlx::query(statement)
            .execute(&mut *tx)
            .await
            .map_err(|e| e.to_string())?;
    }
    tx.commit().await.map_err(|e| e.to_string())
}
/// The tables the whole learning record lives in, created on every launch. This
/// is a function rather than a block inside setup so the round-trip test can
/// build the real schema on a real file, and so a table added later is added in
/// one place.
pub(crate) async fn create_schema(pool: &SqlitePool) -> Result<(), String> {
    sqlx::query(
        "CREATE TABLE IF NOT EXISTS scores (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            topic TEXT,
            score INTEGER,
            total INTEGER,
            difficulty TEXT,
            date TEXT
        );",
    )
    .execute(pool)
    .await
    .map_err(|e| format!("DB init error for scores: {}", e))?;
    sqlx::query(
        "CREATE TABLE IF NOT EXISTS user_topic_stats (
            topic_id TEXT NOT NULL,
            difficulty TEXT NOT NULL,
            attempts INTEGER DEFAULT 0,
            correct INTEGER DEFAULT 0,
            total_response_time_ms INTEGER DEFAULT 0,
            last_error_type TEXT,
            last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (topic_id, difficulty)
        );",
    )
    .execute(pool)
    .await
    .map_err(|e| format!("DB init error for user_topic_stats: {}", e))?;
    // The review schedule needs a place to keep memory strength and
    // difficulty per skill, which the topic-level table cannot hold,
    // and a place for the confidence the learner reported, which
    // nothing stored before this.
    sqlx::query(
        "CREATE TABLE IF NOT EXISTS review_skills (
            topic_id TEXT NOT NULL,
            sub_skill TEXT NOT NULL DEFAULT '',
            stability REAL NOT NULL DEFAULT 1.0,
            difficulty REAL NOT NULL DEFAULT 5.0,
            last_review INTEGER,
            due INTEGER,
            reviews INTEGER NOT NULL DEFAULT 0,
            correct_reviews INTEGER NOT NULL DEFAULT 0,
            aoa REAL NOT NULL DEFAULT 0.0,
            PRIMARY KEY (topic_id, sub_skill)
        );",
    )
    .execute(pool)
    .await
    .map_err(|e| format!("DB init error for review_skills: {}", e))?;
    // Every answer is kept, not just the aggregate, so a learner's
    // history can be exported, audited and rebuilt rather than being
    // only what the current schema happens to summarize.
    sqlx::query(
        "CREATE TABLE IF NOT EXISTS attempts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            topic_id TEXT NOT NULL,
            sub_skill TEXT NOT NULL DEFAULT '',
            difficulty TEXT NOT NULL DEFAULT '',
            correct INTEGER NOT NULL DEFAULT 0,
            response_ms INTEGER NOT NULL DEFAULT 0,
            confidence TEXT,
            error_type TEXT,
            answered_at INTEGER NOT NULL
        );",
    )
    .execute(pool)
    .await
    .map_err(|e| format!("DB init error for attempts: {}", e))?;
    sqlx::query(
        "CREATE INDEX IF NOT EXISTS attempts_topic_idx ON attempts (topic_id, answered_at);",
    )
    .execute(pool)
    .await
    .ok();
    sqlx::query("CREATE INDEX IF NOT EXISTS review_due_idx ON review_skills (due);")
        .execute(pool)
        .await
        .ok();
    Ok(())
}

/// Checks a path before a file is written or read. The extension is checked
/// because the dialogs filter by it and a renamed file is not the document the
/// command claims to handle; a directory is refused because writing to one
/// replaces nothing and reading one yields bytes, not a record.
fn validate_file_target(
    path: &str,
    extension: &str,
    must_exist: bool,
) -> Result<std::path::PathBuf, String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("A file path is required".to_string());
    }
    let candidate = Path::new(trimmed);
    let expected = extension.trim_start_matches('.');
    let actual = candidate
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or("");
    if !actual.eq_ignore_ascii_case(expected) {
        return Err(format!("The path must end in .{}", expected));
    }
    match std::fs::metadata(candidate) {
        Ok(metadata) => {
            if metadata.is_dir() {
                return Err(format!("{} is a directory, not a file", trimmed));
            }
            if must_exist && !metadata.is_file() {
                return Err(format!("Could not find {}", trimmed));
            }
        }
        Err(_) => {
            if must_exist {
                return Err(format!("Could not find {}", trimmed));
            }
        }
    }
    let parent = candidate
        .parent()
        .filter(|value| !value.as_os_str().is_empty())
        .unwrap_or_else(|| Path::new("."));
    if !parent.is_dir() {
        return Err(format!("The folder {} does not exist", parent.display()));
    }
    Ok(candidate.to_path_buf())
}

/// Writes the whole learning record to a file the learner chooses. The path is
/// optional, so a caller that only wants to read the record does not have to
/// invent a place to put it, and the document that was written is returned
/// either way so the interface can report what the file actually contains.
#[tauri::command]
async fn export_learning_record(
    state: tauri::State<'_, DbState>,
    path: Option<String>,
) -> Result<record::ExportDocument, String> {
    let document = record::read_learning_record(&state.pool).await?;
    if let Some(target) = path {
        let target = validate_file_target(&target, "json", false)?;
        let text = serde_json::to_string_pretty(&document).map_err(|e| e.to_string())?;
        std::fs::write(&target, text)
            .map_err(|e| format!("Could not write {}: {}", target.display(), e))?;
    }
    Ok(document)
}

/// Applies a learning record the learner chose, either merging it into what is
/// here or making it the whole record. The document is read, checked and
/// applied in one call so a payload this build cannot read is refused before a
/// single row changes.
#[tauri::command]
async fn import_learning_record(
    state: tauri::State<'_, DbState>,
    path: String,
    mode: record::ImportMode,
) -> Result<record::ImportSummary, String> {
    let source = validate_file_target(&path, "json", true)?;
    let text = std::fs::read_to_string(&source)
        .map_err(|e| format!("Could not read {}: {}", source.display(), e))?;
    let document = record::decode(&text)?;
    record::apply_learning_record(&state.pool, &document, mode).await
}

#[tauri::command]
fn generate_worksheet_seed() -> u64 {
    rand::random()
}
#[tauri::command]
async fn export_worksheet_pdf(
    questions: Vec<pdf::QuestionDtoRust>,
    opts: pdf::WorksheetOptsRust,
    filepath: String,
) -> Result<(), String> {
    validate_file_target(&filepath, "pdf", false)?;
    tauri::async_runtime::spawn_blocking(move || {
        pdf::export_worksheet_pdf_impl(questions, opts, &filepath)
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn delete_score(state: tauri::State<'_, DbState>, id: i32) -> Result<(), String> {
    let pool = &state.pool;
    sqlx::query("DELETE FROM scores WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await
        .map_err(|e| e.to_string())?;
    Ok(())
}
#[tauri::command]
async fn reset_all_data(state: tauri::State<'_, DbState>) -> Result<(), String> {
    reset_all_data_impl(&state.pool).await
}

/// Deletes every table the learning record lives in: scores, the aggregate, the
/// schedule and every recorded answer. One transaction, so a hard reset cannot
/// leave a table behind.
async fn reset_all_data_impl(pool: &SqlitePool) -> Result<(), String> {
    let mut tx = pool.begin().await.map_err(|e| e.to_string())?;
    for statement in [
        "DELETE FROM attempts",
        "DELETE FROM review_skills",
        "DELETE FROM user_topic_stats",
        "DELETE FROM scores",
    ] {
        sqlx::query(statement)
            .execute(&mut *tx)
            .await
            .map_err(|e| e.to_string())?;
    }
    tx.commit().await.map_err(|e| e.to_string())
}
/// Builds the application with every plugin and command, so the context can be
/// chosen by `run` without duplicating the setup. Tests compile this too, which
/// is why the context is not generated here.
fn app_builder() -> tauri::Builder<tauri::Wry> {
    #[allow(unused_mut)]
    let mut builder = tauri::Builder::default();
    #[cfg(desktop)]
    {
        builder = builder.plugin(tauri_plugin_global_shortcut::Builder::new().build());
    }
    builder
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            check_math,
            save_score,
            load_scores,
            save_performance,
            get_next_question_recommendation,
            get_weak_topics,
            get_performance_stats,
            delete_performance_record,
            delete_all_performance_records,
            save_attempt,
            load_attempts,
            save_skill_schedule,
            load_skill_schedule,
            clear_performance,
            export_learning_record,
            import_learning_record,
            generate_worksheet_seed,
            export_worksheet_pdf,
            delete_score,
            reset_all_data,
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let pool = tauri::async_runtime::block_on(async move {
                // Falling back to the system temporary directory kept the app
                // running with a record that the operating system is free to
                // delete, which is worse than reporting that the database has no
                // home.
                let data_dir = handle.path().app_data_dir().map_err(|e| {
                    format!("Could not locate the application data directory: {}", e)
                })?;
                std::fs::create_dir_all(&data_dir).map_err(|e| e.to_string())?;
                let db_path = data_dir.join("scores.db");
                let db_url = format!("sqlite:{}?mode=rwc", db_path.to_string_lossy());
                let pool = SqlitePool::connect(&db_url)
                    .await
                    .map_err(|e| format!("DB connect error: {}", e))?;
                create_schema(&pool).await?;
                Ok::<SqlitePool, String>(pool)
            })
            .map_err(|e| {
                eprintln!("DB init failed: {}", e);
                e
            })?;
            app.manage(DbState { pool });
            #[cfg(desktop)]
            if let Err(error) = register_global_shortcuts(app.handle()) {
                eprintln!("{}", error);
            }
            #[cfg(desktop)]
            if let Some(window) = app.get_webview_window("main") {
                let w_clone = window.clone();
                window.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        if !ALLOW_CLOSE.load(Ordering::SeqCst) {
                            api.prevent_close();
                            let _ = w_clone.hide();
                        }
                    }
                });
                #[cfg(target_os = "windows")]
                {
                    let _ = window.set_effects(WindowEffectsConfig {
                        effects: vec![Effect::Mica],
                        ..Default::default()
                    });
                }
            }
            #[cfg(desktop)]
            {
                let show_item = MenuItem::with_id(app, "show", "Show", true, None::<&str>)?;
                let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
                let menu = Menu::with_items(app, &[&show_item, &quit_item])?;
                let _tray = TrayIconBuilder::with_id("main")
                    .icon(
                        app.default_window_icon()
                            .expect("default window icon must be configured")
                            .clone(),
                    )
                    .menu(&menu)
                    .on_menu_event(move |app, event| match event.id.as_ref() {
                        "quit" => {
                            ALLOW_CLOSE.store(true, Ordering::SeqCst);
                            if let Some(window) = app.get_webview_window("main") {
                                let _ = window.close();
                            }
                            let app_handle = app.clone();
                            async_runtime::spawn(async move {
                                tokio::time::sleep(std::time::Duration::from_millis(150)).await;
                                app_handle.exit(0);
                            });
                        }
                        "show" => spawn_show_window(app.clone()),
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            ..
                        } = event
                        {
                            spawn_show_window(tray.app_handle().clone());
                        }
                    })
                    .build(app)?;
            }
            Ok(())
        })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = app_builder();
    #[cfg(test)]
    app.run(tauri::generate_context!("test-context/tauri.conf.json"))
        .expect("error while running tauri application");
    #[cfg(not(test))]
    app.run(tauri::generate_context!())
        .expect("error while running tauri application");
}
#[cfg(test)]
mod tests {
    use super::*;
    use sqlx::SqlitePool;
    #[tokio::test]
    async fn test_save_performance_logic() {
        let pool = SqlitePool::connect("sqlite::memory:").await.unwrap();
        sqlx::query(
            "CREATE TABLE user_topic_stats (
                topic_id TEXT NOT NULL,
                difficulty TEXT NOT NULL,
                attempts INTEGER DEFAULT 0,
                correct INTEGER DEFAULT 0,
                total_response_time_ms INTEGER DEFAULT 0,
                last_error_type TEXT,
                last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (topic_id, difficulty)
            )",
        )
        .execute(&pool)
        .await
        .unwrap();
        let update_result = sqlx::query(
            "UPDATE user_topic_stats SET attempts = attempts + 1, correct = correct + ?,
             total_response_time_ms = total_response_time_ms + ? WHERE topic_id = ? AND difficulty = ?",
        )
        .bind(1)
        .bind(100i64)
        .bind("algebra")
        .bind("easy")
        .execute(&pool)
        .await
        .unwrap();
        assert_eq!(update_result.rows_affected(), 0);
        sqlx::query(
            "INSERT INTO user_topic_stats (topic_id, difficulty, attempts, correct, total_response_time_ms)
             VALUES (?, ?, 1, 1, 100)",
        )
        .bind("algebra")
        .bind("easy")
        .execute(&pool)
        .await
        .unwrap();
        let row: (String, String, i32, i32) = sqlx::query_as(
            "SELECT topic_id, difficulty, attempts, correct FROM user_topic_stats WHERE topic_id = ? AND difficulty = ?",
        )
        .bind("algebra")
        .bind("easy")
        .fetch_one(&pool)
        .await
        .unwrap();
        assert_eq!(row.0, "algebra");
        assert_eq!(row.1, "easy");
        assert_eq!(row.2, 1);
        assert_eq!(row.3, 1);
    }
    #[tokio::test]
    async fn test_reset_all_data_logic() {
        let pool = SqlitePool::connect("sqlite::memory:").await.unwrap();
        sqlx::query(
            "CREATE TABLE user_topic_stats (
                topic_id TEXT NOT NULL,
                difficulty TEXT NOT NULL,
                PRIMARY KEY (topic_id, difficulty)
            )",
        )
        .execute(&pool)
        .await
        .unwrap();
        sqlx::query("INSERT INTO user_topic_stats (topic_id, difficulty) VALUES (?, ?)")
            .bind("algebra")
            .bind("easy")
            .execute(&pool)
            .await
            .unwrap();
        let count_before: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM user_topic_stats")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(count_before.0, 1);
        sqlx::query("DELETE FROM user_topic_stats")
            .execute(&pool)
            .await
            .unwrap();
        let count_after: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM user_topic_stats")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(count_after.0, 0);
    }
    #[test]
    fn test_model_round_trips() {
        let topic = TopicId::from("geometry");
        assert_eq!(topic.as_str(), "geometry");
        let topic2 = TopicId("trigonometry".to_string());
        assert_eq!(topic2.as_str(), "trigonometry");
        assert_eq!(Difficulty::from("easy"), Difficulty::Easy);
        assert_eq!(Difficulty::from("medium"), Difficulty::Medium);
        assert_eq!(Difficulty::from("hard"), Difficulty::Hard);
        assert_eq!(Difficulty::from("unknown"), Difficulty::Medium);
        assert_eq!(Difficulty::Easy.as_str(), "easy");
        assert_eq!(Difficulty::Medium.as_str(), "medium");
        assert_eq!(Difficulty::Hard.as_str(), "hard");
    }
    #[test]
    fn should_create_score_entry_with_correct_fields() {
        let entry = ScoreEntry {
            id: 1,
            topic: "algebra".to_string(),
            score: 8,
            total: 10,
            difficulty: "easy".to_string(),
            date: "2025-01-01".to_string(),
        };
        assert_eq!(entry.id, 1);
        assert_eq!(entry.topic, "algebra");
        assert_eq!(entry.score, 8);
        assert_eq!(entry.total, 10);
        assert_eq!(entry.difficulty, "easy");
        assert_eq!(entry.date, "2025-01-01");
    }
    #[test]
    fn should_create_new_score_entry_with_correct_fields() {
        let entry = NewScoreEntry {
            topic: "calculus".to_string(),
            score: 5,
            total: 7,
            difficulty: "hard".to_string(),
            date: "2025-06-15".to_string(),
        };
        assert_eq!(entry.topic, "calculus");
        assert_eq!(entry.score, 5);
        assert_eq!(entry.total, 7);
        assert_eq!(entry.difficulty, "hard");
        assert_eq!(entry.date, "2025-06-15");
    }
    #[test]
    fn should_serialize_score_entry_to_json() {
        let entry = ScoreEntry {
            id: 42,
            topic: "geometry".to_string(),
            score: 3,
            total: 5,
            difficulty: "medium".to_string(),
            date: "2025-03-20".to_string(),
        };
        let json = serde_json::to_string(&entry).unwrap();
        assert!(json.contains("\"id\":42"));
        assert!(json.contains("\"topic\":\"geometry\""));
        assert!(json.contains("\"score\":3"));
        assert!(json.contains("\"total\":5"));
        assert!(json.contains("\"difficulty\":\"medium\""));
        assert!(json.contains("\"date\":\"2025-03-20\""));
    }
    #[test]
    fn should_deserialize_score_entry_from_json() {
        let json = r#"{"id":7,"topic":"trigonometry","score":9,"total":10,"difficulty":"easy","date":"2025-07-04"}"#;
        let entry: ScoreEntry = serde_json::from_str(json).unwrap();
        assert_eq!(entry.id, 7);
        assert_eq!(entry.topic, "trigonometry");
        assert_eq!(entry.score, 9);
        assert_eq!(entry.total, 10);
        assert_eq!(entry.difficulty, "easy");
        assert_eq!(entry.date, "2025-07-04");
    }
    #[tokio::test]
    async fn should_create_db_state_with_default_pool() {
        let pool = SqlitePool::connect("sqlite::memory:").await.unwrap();
        let _state = DbState { pool: pool.clone() };
        let row: (i64,) = sqlx::query_as("SELECT 1").fetch_one(&pool).await.unwrap();
        assert_eq!(row.0, 1);
    }
    #[test]
    fn should_handle_check_math_with_identical_expressions() {
        assert!(check_math("x^2+1".to_string(), "x^2+1".to_string(), None));
    }
    #[test]
    fn should_handle_check_math_with_different_expressions() {
        assert!(!check_math("x^2+1".to_string(), "x^2+2".to_string(), None));
    }
    #[test]
    fn should_handle_check_math_with_empty_strings() {
        assert!(check_math("".to_string(), "".to_string(), None));
    }
    #[test]
    fn should_handle_check_math_with_whitespace() {
        assert!(check_math(" x + 1 ".to_string(), "x+1".to_string(), None));
    }
    #[test]
    fn should_handle_check_math_with_numeric_strings() {
        assert!(check_math("3.14".to_string(), "3.14".to_string(), None));
        assert!(!check_math("3.14".to_string(), "2.71".to_string(), None));
    }
    #[test]
    fn should_handle_check_math_with_matching_alternate() {
        assert!(check_math(
            "1/2".to_string(),
            "0.5".to_string(),
            Some("1/2".to_string())
        ));
    }
    #[test]
    fn should_handle_check_math_with_alternate_decimal_match() {
        assert!(check_math(
            "0.5".to_string(),
            "1/2".to_string(),
            Some("0.50".to_string())
        ));
    }
    #[test]
    fn should_handle_check_math_with_non_matching_alternate() {
        assert!(!check_math(
            "x+1".to_string(),
            "x+2".to_string(),
            Some("y+1".to_string())
        ));
    }
    #[test]
    fn should_accept_a_fraction_written_as_a_decimal() {
        // The desktop and the browser used to disagree here: the browser reduced
        // the answer to an exact rational and the desktop could not parse a
        // fraction at all, so the same learner typing 3/4 was graded twice.
        assert!(check_math("0.75".to_string(), "3/4".to_string(), None));
        assert!(check_math("1/2".to_string(), "0.5".to_string(), None));
        assert!(check_math("28/6".to_string(), "14/3".to_string(), None));
    }
    #[test]
    fn should_accept_the_latex_form_of_a_fraction() {
        assert!(check_math(
            "0.75".to_string(),
            "\\frac{3}{4}".to_string(),
            None
        ));
        assert!(check_math(
            "-0.75".to_string(),
            "-\\frac{3}{4}".to_string(),
            None
        ));
        assert!(check_math(
            "\\frac{3}{4}".to_string(),
            "\\frac{6}{8}".to_string(),
            None
        ));
    }
    #[test]
    fn should_reject_a_fraction_that_denotes_a_different_value() {
        assert!(!check_math("0.75".to_string(), "3/5".to_string(), None));
        assert!(!check_math("2/3".to_string(), "0.66".to_string(), None));
    }
    #[test]
    fn should_reject_a_zero_denominator_rather_than_dividing_by_it() {
        assert!(!check_math("0.75".to_string(), "3/0".to_string(), None));
        assert!(!check_math("0".to_string(), "0/0".to_string(), None));
    }
    #[test]
    fn should_accept_the_alternate_spelling_of_a_fraction() {
        assert!(check_math(
            "0.25".to_string(),
            "\\frac{1}{2}".to_string(),
            Some("1/4".to_string())
        ));
    }
    #[test]
    fn should_leave_a_symbolic_answer_to_the_spelling_comparison() {
        assert!(check_math("x^2+1".to_string(), "x^2+1".to_string(), None));
        assert!(!check_math("x^2+1".to_string(), "x^2-1".to_string(), None));
    }
    #[tokio::test]
    async fn should_handle_save_score_entry_creation() {
        let pool = SqlitePool::connect("sqlite::memory:").await.unwrap();
        sqlx::query(
            "CREATE TABLE scores (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                topic TEXT,
                score INTEGER,
                total INTEGER,
                difficulty TEXT,
                date TEXT
            )",
        )
        .execute(&pool)
        .await
        .unwrap();
        let entry = NewScoreEntry {
            topic: "algebra".to_string(),
            score: 7,
            total: 10,
            difficulty: "easy".to_string(),
            date: "2025-01-01".to_string(),
        };
        sqlx::query(
            "INSERT INTO scores (topic, score, total, difficulty, date) VALUES (?, ?, ?, ?, ?)",
        )
        .bind(&entry.topic)
        .bind(entry.score)
        .bind(entry.total)
        .bind(&entry.difficulty)
        .bind(&entry.date)
        .execute(&pool)
        .await
        .unwrap();
        let row: (String, i32, i32, String, String) = sqlx::query_as(
            "SELECT topic, score, total, difficulty, date FROM scores WHERE topic = ?",
        )
        .bind("algebra")
        .fetch_one(&pool)
        .await
        .unwrap();
        assert_eq!(row.0, "algebra");
        assert_eq!(row.1, 7);
        assert_eq!(row.2, 10);
        assert_eq!(row.3, "easy");
        assert_eq!(row.4, "2025-01-01");
    }
    #[tokio::test]
    async fn should_handle_load_scores_returning_empty() {
        let pool = SqlitePool::connect("sqlite::memory:").await.unwrap();
        sqlx::query(
            "CREATE TABLE scores (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                topic TEXT,
                score INTEGER,
                total INTEGER,
                difficulty TEXT,
                date TEXT
            )",
        )
        .execute(&pool)
        .await
        .unwrap();
        let rows: Vec<ScoreEntry> = sqlx::query_as::<_, ScoreEntry>(
            "SELECT id, topic, score, total, difficulty, date FROM scores ORDER BY date DESC",
        )
        .fetch_all(&pool)
        .await
        .unwrap();
        assert!(rows.is_empty());
    }
    #[tokio::test]
    async fn should_handle_delete_score_with_valid_id() {
        let pool = SqlitePool::connect("sqlite::memory:").await.unwrap();
        sqlx::query(
            "CREATE TABLE scores (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                topic TEXT,
                score INTEGER,
                total INTEGER,
                difficulty TEXT,
                date TEXT
            )",
        )
        .execute(&pool)
        .await
        .unwrap();
        sqlx::query(
            "INSERT INTO scores (topic, score, total, difficulty, date) VALUES (?, ?, ?, ?, ?)",
        )
        .bind("geometry")
        .bind(5)
        .bind(10)
        .bind("medium")
        .bind("2025-02-01")
        .execute(&pool)
        .await
        .unwrap();
        let count_before: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM scores")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(count_before.0, 1);
        sqlx::query("DELETE FROM scores WHERE id = ?")
            .bind(1)
            .execute(&pool)
            .await
            .unwrap();
        let count_after: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM scores")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(count_after.0, 0);
    }
    #[tokio::test]
    async fn should_handle_reset_all_data_clearing_tables() {
        let pool = SqlitePool::connect("sqlite::memory:").await.unwrap();
        sqlx::query(
            "CREATE TABLE user_topic_stats (
                topic_id TEXT NOT NULL,
                difficulty TEXT NOT NULL,
                PRIMARY KEY (topic_id, difficulty)
            )",
        )
        .execute(&pool)
        .await
        .unwrap();
        sqlx::query(
            "CREATE TABLE scores (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                topic TEXT,
                score INTEGER,
                total INTEGER,
                difficulty TEXT,
                date TEXT
            )",
        )
        .execute(&pool)
        .await
        .unwrap();
        sqlx::query("INSERT INTO user_topic_stats (topic_id, difficulty) VALUES (?, ?)")
            .bind("algebra")
            .bind("easy")
            .execute(&pool)
            .await
            .unwrap();
        sqlx::query(
            "INSERT INTO scores (topic, score, total, difficulty, date) VALUES (?, ?, ?, ?, ?)",
        )
        .bind("calculus")
        .bind(3)
        .bind(5)
        .bind("hard")
        .bind("2025-01-01")
        .execute(&pool)
        .await
        .unwrap();
        sqlx::query("DELETE FROM user_topic_stats")
            .execute(&pool)
            .await
            .unwrap();
        sqlx::query("DELETE FROM scores")
            .execute(&pool)
            .await
            .unwrap();
        let stats_count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM user_topic_stats")
            .fetch_one(&pool)
            .await
            .unwrap();
        let scores_count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM scores")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(stats_count.0, 0);
        assert_eq!(scores_count.0, 0);
    }
    #[tokio::test]
    async fn should_handle_get_performance_stats_with_null_params() {
        let pool = SqlitePool::connect("sqlite::memory:").await.unwrap();
        sqlx::query(
            "CREATE TABLE user_topic_stats (
                topic_id TEXT NOT NULL,
                difficulty TEXT NOT NULL,
                attempts INTEGER DEFAULT 0,
                correct INTEGER DEFAULT 0,
                total_response_time_ms INTEGER DEFAULT 0,
                last_error_type TEXT,
                last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (topic_id, difficulty)
            )",
        )
        .execute(&pool)
        .await
        .unwrap();
        sqlx::query("INSERT INTO user_topic_stats (topic_id, difficulty, attempts, correct, total_response_time_ms) VALUES (?, ?, ?, ?, ?)")
            .bind("algebra")
            .bind("easy")
            .bind(10)
            .bind(8)
            .bind(500i64)
            .execute(&pool)
            .await
            .unwrap();
        let mut builder = sqlx::QueryBuilder::new(
            "SELECT topic_id, difficulty,
                SUM(attempts) as total_attempts,
                SUM(correct) as total_correct,
                CAST(SUM(correct) AS REAL) / SUM(attempts) as accuracy,
                AVG(total_response_time_ms) as avg_response_time
             FROM user_topic_stats
             WHERE 1=1",
        );
        builder.push(" GROUP BY topic_id, difficulty ORDER BY accuracy ASC");
        let results = builder
            .build_query_as::<(String, String, i64, i64, f64, f64)>()
            .fetch_all(&pool)
            .await
            .unwrap();
        assert_eq!(results.len(), 1);
        assert_eq!(results[0].0, "algebra");
        assert_eq!(results[0].1, "easy");
        assert_eq!(results[0].2, 10);
        assert_eq!(results[0].3, 8);
    }
    #[tokio::test]
    async fn should_apply_weak_topics_filter_server_side() {
        let pool = SqlitePool::connect("sqlite::memory:").await.unwrap();
        sqlx::query(
            "CREATE TABLE user_topic_stats (
                topic_id TEXT NOT NULL,
                difficulty TEXT NOT NULL,
                attempts INTEGER DEFAULT 0,
                correct INTEGER DEFAULT 0,
                total_response_time_ms INTEGER DEFAULT 0,
                last_error_type TEXT,
                last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (topic_id, difficulty)
            )",
        )
        .execute(&pool)
        .await
        .unwrap();
        // Weak topic: 5 attempts, 2 correct -> accuracy 0.4 (< 0.7)
        sqlx::query("INSERT INTO user_topic_stats (topic_id, difficulty, attempts, correct, total_response_time_ms) VALUES (?, ?, ?, ?, ?)")
            .bind("algebra")
            .bind("easy")
            .bind(5)
            .bind(2)
            .bind(500i64)
            .execute(&pool)
            .await
            .unwrap();
        // Strong topic: 4 attempts, 4 correct -> accuracy 1.0 (>= 0.7), should be filtered out
        sqlx::query("INSERT INTO user_topic_stats (topic_id, difficulty, attempts, correct, total_response_time_ms) VALUES (?, ?, ?, ?, ?)")
            .bind("calculus")
            .bind("easy")
            .bind(4)
            .bind(4)
            .bind(400i64)
            .execute(&pool)
            .await
            .unwrap();
        // Too few attempts: 2 attempts, 0 correct -> accuracy 0.0 but attempts < 3, filtered out
        sqlx::query("INSERT INTO user_topic_stats (topic_id, difficulty, attempts, correct, total_response_time_ms) VALUES (?, ?, ?, ?, ?)")
            .bind("geometry")
            .bind("easy")
            .bind(2)
            .bind(0)
            .bind(300i64)
            .execute(&pool)
            .await
            .unwrap();
        let rows: Vec<(String, Option<f64>, Option<i32>)> = sqlx::query_as(
            "SELECT topic_id,
                COALESCE(CAST(SUM(correct) AS REAL) / NULLIF(SUM(attempts), 0), 0.0) as accuracy,
                SUM(attempts) as total_attempts
             FROM user_topic_stats
             GROUP BY topic_id
             HAVING SUM(attempts) >= 3 AND COALESCE(CAST(SUM(correct) AS REAL) / NULLIF(SUM(attempts), 0), 0.0) < 0.7
             ORDER BY accuracy ASC
             LIMIT ?",
        )
        .bind(5i32)
        .fetch_all(&pool)
        .await
        .unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].0, "algebra");
        assert_eq!(rows[0].2.unwrap_or(0), 5);
    }
    #[tokio::test]
    async fn should_handle_delete_all_performance_records_clearing_table() {
        let pool = SqlitePool::connect("sqlite::memory:").await.unwrap();
        sqlx::query(
            "CREATE TABLE user_topic_stats (
                topic_id TEXT NOT NULL,
                difficulty TEXT NOT NULL,
                attempts INTEGER DEFAULT 0,
                correct INTEGER DEFAULT 0,
                total_response_time_ms INTEGER DEFAULT 0,
                last_error_type TEXT,
                last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (topic_id, difficulty)
            )",
        )
        .execute(&pool)
        .await
        .unwrap();
        sqlx::query("INSERT INTO user_topic_stats (topic_id, difficulty, attempts, correct, total_response_time_ms) VALUES (?, ?, ?, ?, ?)")
            .bind("algebra")
            .bind("easy")
            .bind(5)
            .bind(2)
            .bind(500i64)
            .execute(&pool)
            .await
            .unwrap();
        sqlx::query("INSERT INTO user_topic_stats (topic_id, difficulty, attempts, correct, total_response_time_ms) VALUES (?, ?, ?, ?, ?)")
            .bind("calculus")
            .bind("hard")
            .bind(3)
            .bind(1)
            .bind(900i64)
            .execute(&pool)
            .await
            .unwrap();
        let count_before: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM user_topic_stats")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(count_before.0, 2);
        sqlx::query("DELETE FROM user_topic_stats")
            .execute(&pool)
            .await
            .unwrap();
        let count_after: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM user_topic_stats")
            .fetch_one(&pool)
            .await
            .unwrap();
        assert_eq!(count_after.0, 0);
    }
    #[test]
    fn should_generate_worksheet_seed_returns_u64() {
        let seed1 = generate_worksheet_seed();
        let seed2 = generate_worksheet_seed();
        // Two consecutive calls should (with overwhelming probability) differ
        assert_ne!(seed1, seed2);
    }
    /// A path in the temporary directory that belongs to this test process, so
    /// parallel test binaries do not collide on one file.
    fn temp_file(name: &str, extension: &str) -> std::path::PathBuf {
        std::env::temp_dir().join(format!(
            "randmatqugea-{}-{}.{}",
            name,
            std::process::id(),
            extension
        ))
    }
    #[test]
    fn should_accept_a_json_target_in_an_existing_folder() {
        let target = temp_file("accepted", "json");
        let _ = std::fs::remove_file(&target);
        assert!(validate_file_target(target.to_str().unwrap(), "json", false).is_ok());
    }
    #[test]
    fn should_reject_an_empty_file_path() {
        assert!(validate_file_target("   ", "json", false).is_err());
    }
    #[test]
    fn should_reject_a_record_target_that_is_not_json() {
        let target = temp_file("wrong-extension", "txt");
        let error = validate_file_target(target.to_str().unwrap(), "json", false).unwrap_err();
        assert!(error.contains(".json"));
    }
    #[test]
    fn should_reject_a_worksheet_target_that_is_not_pdf() {
        let target = temp_file("worksheet", "json");
        let error = validate_file_target(target.to_str().unwrap(), "pdf", false).unwrap_err();
        assert!(error.contains(".pdf"));
    }
    #[test]
    fn should_reject_a_directory_named_like_a_record() {
        let target = temp_file("directory", "json");
        let _ = std::fs::remove_dir_all(&target);
        std::fs::create_dir_all(&target).unwrap();
        let error = validate_file_target(target.to_str().unwrap(), "json", false).unwrap_err();
        assert!(error.contains("directory"));
        std::fs::remove_dir_all(&target).unwrap();
    }
    #[test]
    fn should_reject_a_target_whose_parent_folder_does_not_exist() {
        let parent = std::env::temp_dir().join(format!(
            "randmatqugea-missing-parent-{}",
            std::process::id()
        ));
        let _ = std::fs::remove_dir_all(&parent);
        let target = parent.join("record.json");
        let error = validate_file_target(target.to_str().unwrap(), "json", false).unwrap_err();
        assert!(error.contains("does not exist"));
    }
    #[test]
    fn should_reject_an_import_that_does_not_exist() {
        let target = temp_file("missing-import", "json");
        let _ = std::fs::remove_file(&target);
        assert!(validate_file_target(target.to_str().unwrap(), "json", true).is_err());
    }
    #[cfg(desktop)]
    #[test]
    fn should_map_each_global_shortcut_action_to_its_accelerator() {
        assert_eq!(
            accelerator_for(GlobalShortcutAction::ToggleWindow),
            "Ctrl+Shift+M"
        );
        assert_eq!(
            accelerator_for(GlobalShortcutAction::Generate),
            "Ctrl+Shift+G"
        );
    }
    #[cfg(desktop)]
    #[test]
    fn should_parse_the_configured_accelerators_into_the_expected_hotkeys() {
        use tauri_plugin_global_shortcut::{Code, Modifiers, Shortcut};
        let toggle = parse_shortcut(accelerator_for(GlobalShortcutAction::ToggleWindow)).unwrap();
        let generate = parse_shortcut(accelerator_for(GlobalShortcutAction::Generate)).unwrap();
        assert_eq!(
            toggle,
            Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyM)
        );
        assert_eq!(
            generate,
            Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyG)
        );
    }
    #[cfg(desktop)]
    #[test]
    fn should_report_an_invalid_accelerator_instead_of_guessing_at_it() {
        assert!(parse_shortcut("Ctrl+").is_err());
        assert!(parse_shortcut("M+Shift+Ctrl").is_err());
    }
}

#[cfg(test)]
mod check_math_extended_tests {
    use super::check_math;
    #[test]
    fn numeric_equal() {
        assert!(check_math("2".into(), "2".into(), None));
    }
    #[test]
    fn numeric_tolerance() {
        assert!(check_math("2".into(), "2.0000001".into(), None));
    }
    #[test]
    fn numeric_outside_tolerance() {
        assert!(!check_math("3.141".into(), "3.14".into(), None));
    }
    #[test]
    fn whitespace_trimmed_numeric() {
        assert!(check_math(" 5 ".into(), "5".into(), None));
    }
    #[test]
    fn string_equality_case_insensitive() {
        assert!(check_math("X^2".into(), "x^2".into(), None));
    }
    #[test]
    fn string_equality_ignores_spaces() {
        assert!(check_math("x + 1".into(), "x+1".into(), None));
    }
    #[test]
    fn string_equality_distinct() {
        assert!(!check_math("x+1".into(), "x+2".into(), None));
    }
    #[test]
    fn alternate_exact_match() {
        assert!(check_math("1/2".into(), "0.5".into(), Some("1/2".into())));
    }
    #[test]
    fn alternate_numeric_match() {
        assert!(check_math("0.5".into(), "1/2".into(), Some("0.50".into())));
    }
    #[test]
    fn alternate_no_match() {
        assert!(!check_math("x+1".into(), "x+2".into(), Some("y+1".into())));
    }
    #[test]
    fn empty_both_match() {
        assert!(check_math("".into(), "".into(), None));
    }
    #[test]
    fn unicode_minus_is_not_ascii_minus() {
        assert!(!check_math("\u{2212}2".into(), "-2".into(), None));
    }
    #[test]
    fn scientific_notation_matches() {
        assert!(check_math("1e3".into(), "1000".into(), None));
    }
    #[test]
    fn integer_vs_decimal_match() {
        assert!(check_math("5".into(), "5.0".into(), None));
    }
    #[test]
    fn different_powers_no_match() {
        assert!(!check_math("x^2".into(), "x^3".into(), None));
    }
    #[test]
    fn alternate_numeric_match_with_whitespace() {
        assert!(check_math(
            "0.5".into(),
            "1/2".into(),
            Some(" 0.50 ".into())
        ));
    }
}

#[cfg(test)]
mod difficulty_serde_tests {
    use crate::models::Difficulty;
    #[test]
    fn serializes_easy_lowercase() {
        assert_eq!(
            serde_json::to_string(&Difficulty::Easy).unwrap(),
            "\"easy\""
        );
    }
    #[test]
    fn serializes_medium_lowercase() {
        assert_eq!(
            serde_json::to_string(&Difficulty::Medium).unwrap(),
            "\"medium\""
        );
    }
    #[test]
    fn serializes_hard_lowercase() {
        assert_eq!(
            serde_json::to_string(&Difficulty::Hard).unwrap(),
            "\"hard\""
        );
    }
    #[test]
    fn deserializes_easy() {
        assert_eq!(
            serde_json::from_str::<Difficulty>("\"easy\"").unwrap(),
            Difficulty::Easy
        );
    }
    #[test]
    fn deserializes_medium() {
        assert_eq!(
            serde_json::from_str::<Difficulty>("\"medium\"").unwrap(),
            Difficulty::Medium
        );
    }
    #[test]
    fn deserializes_hard() {
        assert_eq!(
            serde_json::from_str::<Difficulty>("\"hard\"").unwrap(),
            Difficulty::Hard
        );
    }
    #[test]
    fn deserializes_pascal_case_fails() {
        assert!(serde_json::from_str::<Difficulty>("\"Easy\"").is_err());
    }
}

#[cfg(test)]
mod record_path_tests {
    use super::*;
    use sqlx::sqlite::SqlitePoolOptions;

    /// One connection for the whole test, so the schema and the writes resolve
    /// to the same in-memory database.
    async fn pool() -> SqlitePool {
        let pool = SqlitePoolOptions::new()
            .max_connections(1)
            .connect("sqlite::memory:")
            .await
            .unwrap();
        create_schema(&pool).await.unwrap();
        pool
    }

    async fn count(pool: &SqlitePool, table: &str) -> i64 {
        let query = format!("SELECT COUNT(*) FROM {}", table);
        sqlx::query_scalar(sqlx::AssertSqlSafe(query))
            .fetch_one(pool)
            .await
            .unwrap()
    }

    fn skill(topic: &str, sub: &str) -> SkillScheduleInput {
        SkillScheduleInput {
            topic_id: topic.to_string(),
            sub_skill: sub.to_string(),
            stability: 4.5,
            difficulty: 6.0,
            last_review: Some(1700000000000),
            due: Some(1700600000000),
            reviews: 3,
            correct_reviews: 2,
            aoa: 0.25,
        }
    }

    #[tokio::test]
    async fn save_attempt_writes_the_answer_and_returns_its_id() {
        let pool = pool().await;
        let id = save_attempt_impl(
            &pool,
            "linear_eq",
            "two_step",
            "medium",
            true,
            4200,
            Some("high"),
            None,
            1700000000000,
        )
        .await
        .unwrap();
        assert!(id > 0);
        let row: (String, String, String, i64, i64, Option<String>) = sqlx::query_as(
            "SELECT topic_id, sub_skill, difficulty, correct, response_ms, confidence FROM attempts WHERE id = ?",
        )
        .bind(id)
        .fetch_one(&pool)
        .await
        .unwrap();
        assert_eq!(row.0, "linear_eq");
        assert_eq!(row.1, "two_step");
        assert_eq!(row.2, "medium");
        assert_eq!(row.3, 1);
        assert_eq!(row.4, 4200);
        assert_eq!(row.5.as_deref(), Some("high"));
    }

    #[tokio::test]
    async fn save_performance_accumulates_the_aggregate() {
        let pool = pool().await;
        save_performance_impl(&pool, "algebra", "easy", true, 1000, None)
            .await
            .unwrap();
        save_performance_impl(&pool, "algebra", "easy", false, 2000, Some("sign"))
            .await
            .unwrap();
        let row: (i64, i64, i64, Option<String>) = sqlx::query_as(
            "SELECT attempts, correct, total_response_time_ms, last_error_type FROM user_topic_stats WHERE topic_id = ? AND difficulty = ?",
        )
        .bind("algebra")
        .bind("easy")
        .fetch_one(&pool)
        .await
        .unwrap();
        assert_eq!(row.0, 2);
        assert_eq!(row.1, 1);
        assert_eq!(row.2, 3000);
        assert_eq!(row.3.as_deref(), Some("sign"));
    }

    #[tokio::test]
    async fn save_skill_schedule_writes_every_skill_and_updates_one() {
        let pool = pool().await;
        save_skill_schedule_impl(
            &pool,
            &[skill("linear_eq", "two_step"), skill("geometry", "")],
        )
        .await
        .unwrap();
        assert_eq!(count(&pool, "review_skills").await, 2);
        let mut updated = skill("linear_eq", "two_step");
        updated.stability = 12.0;
        save_skill_schedule_impl(&pool, &[updated]).await.unwrap();
        let rows = load_skill_schedule_impl(&pool).await.unwrap();
        assert_eq!(rows.len(), 2);
        let row = rows.iter().find(|r| r.topic_id == "linear_eq").unwrap();
        assert_eq!(row.stability, 12.0);
    }

    #[tokio::test]
    async fn clear_performance_erases_the_answers_the_schedule_and_the_aggregate() {
        let pool = pool().await;
        save_attempt_impl(&pool, "algebra", "", "easy", true, 1000, None, None, 1)
            .await
            .unwrap();
        save_skill_schedule_impl(&pool, &[skill("algebra", "")])
            .await
            .unwrap();
        save_performance_impl(&pool, "algebra", "easy", true, 1000, None)
            .await
            .unwrap();
        clear_performance_impl(&pool).await.unwrap();
        assert_eq!(count(&pool, "attempts").await, 0);
        assert_eq!(count(&pool, "review_skills").await, 0);
        assert_eq!(count(&pool, "user_topic_stats").await, 0);
    }

    #[tokio::test]
    async fn deleting_one_record_erases_its_attempts_and_skills_for_the_topic() {
        let pool = pool().await;
        save_attempt_impl(&pool, "algebra", "", "easy", true, 1000, None, None, 1)
            .await
            .unwrap();
        save_attempt_impl(&pool, "geometry", "", "easy", true, 1000, None, None, 2)
            .await
            .unwrap();
        save_skill_schedule_impl(&pool, &[skill("algebra", ""), skill("geometry", "")])
            .await
            .unwrap();
        save_performance_impl(&pool, "algebra", "easy", true, 1000, None)
            .await
            .unwrap();
        save_performance_impl(&pool, "algebra", "hard", true, 1000, None)
            .await
            .unwrap();
        save_performance_impl(&pool, "geometry", "easy", true, 1000, None)
            .await
            .unwrap();
        delete_performance_record_impl(&pool, "algebra", "easy")
            .await
            .unwrap();
        let stats: Vec<(String, String)> = sqlx::query_as(
            "SELECT topic_id, difficulty FROM user_topic_stats ORDER BY topic_id, difficulty",
        )
        .fetch_all(&pool)
        .await
        .unwrap();
        assert_eq!(
            stats,
            vec![
                ("algebra".to_string(), "hard".to_string()),
                ("geometry".to_string(), "easy".to_string())
            ]
        );
        let attempts: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM attempts WHERE topic_id = 'algebra'")
                .fetch_one(&pool)
                .await
                .unwrap();
        assert_eq!(attempts, 0);
        let skills: i64 =
            sqlx::query_scalar("SELECT COUNT(*) FROM review_skills WHERE topic_id = 'algebra'")
                .fetch_one(&pool)
                .await
                .unwrap();
        assert_eq!(skills, 0);
    }

    #[tokio::test]
    async fn reset_all_data_erases_all_four_tables() {
        let pool = pool().await;
        save_attempt_impl(&pool, "algebra", "", "easy", true, 1000, None, None, 1)
            .await
            .unwrap();
        save_skill_schedule_impl(&pool, &[skill("algebra", "")])
            .await
            .unwrap();
        save_performance_impl(&pool, "algebra", "easy", true, 1000, None)
            .await
            .unwrap();
        sqlx::query("INSERT INTO scores (topic, score, total, difficulty, date) VALUES ('algebra', 5, 10, 'easy', '2026-01-01')")
            .execute(&pool)
            .await
            .unwrap();
        reset_all_data_impl(&pool).await.unwrap();
        assert_eq!(count(&pool, "attempts").await, 0);
        assert_eq!(count(&pool, "review_skills").await, 0);
        assert_eq!(count(&pool, "user_topic_stats").await, 0);
        assert_eq!(count(&pool, "scores").await, 0);
    }

    #[test]
    fn skill_schedule_input_reads_the_camel_case_fields_the_frontend_sends() {
        let input: SkillScheduleInput = serde_json::from_str(
            r#"{"topicId":"linear_eq","subSkill":"two_step","stability":4.5,"difficulty":6,"lastReview":1700000000000,"due":1700600000000,"reviews":3,"correctReviews":2,"aoa":0.25}"#,
        )
        .unwrap();
        assert_eq!(input.topic_id, "linear_eq");
        assert_eq!(input.sub_skill, "two_step");
        assert_eq!(input.correct_reviews, 2);
        assert_eq!(input.last_review, Some(1700000000000));
    }
}

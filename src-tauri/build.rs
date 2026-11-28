fn main() {
    // `generate_context!` refuses a `frontendDist` that does not exist at compile
    // time, and `cargo test`/`cargo check` run without the frontend build. Creating
    // the empty directory keeps those commands self-contained; a real build runs
    // `npm run build` first, so the assets are already there. The directory is
    // watched so deleting it reruns this script rather than leaving a cached
    // compile to fail against a path that no longer exists.
    println!("cargo:rerun-if-changed=../dist");
    let dist = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../dist");
    let profile = std::env::var("PROFILE").unwrap_or_default();
    if profile != "release" && !dist.exists() {
        let _ = std::fs::create_dir_all(&dist);
    }
    tauri_build::build();
}

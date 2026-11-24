// Validates and compiles poc/slint-console/ui/app.slint at build time, so `cargo build` is
// itself a check that the declarative UI is well formed.
fn main() {
    slint_build::compile("ui/app.slint").expect("compile ui/app.slint");
}

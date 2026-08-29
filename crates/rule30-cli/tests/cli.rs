use assert_cmd::Command;
use assert_fs::TempDir;

#[test]
fn generate_and_verify_are_an_end_to_end_round_trip() {
    let output = TempDir::new().unwrap();
    Command::cargo_bin("rule30")
        .unwrap()
        .args([
            "generate",
            "--width",
            "33",
            "--steps",
            "16",
            "--boundary",
            "fixed-zero",
            "--seed-index",
            "16",
            "--out",
        ])
        .arg(output.path())
        .assert()
        .success();

    Command::cargo_bin("rule30")
        .unwrap()
        .args(["verify", "--run"])
        .arg(output.path())
        .assert()
        .success()
        .stdout(predicates::str::contains("\"valid\":true"))
        .stdout(predicates::str::contains("\"row_count\":17"));
}

#[test]
fn generate_rejects_seed_outside_the_universe() {
    Command::cargo_bin("rule30")
        .unwrap()
        .args([
            "generate",
            "--width",
            "5",
            "--steps",
            "1",
            "--boundary",
            "wrap",
            "--seed-index",
            "5",
            "--out",
            "/tmp/rule30-invalid-seed",
        ])
        .assert()
        .code(2);
}

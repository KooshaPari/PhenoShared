use rule30_core::{
    Boundary, ExperimentRun, Row, Rule30Config, export_run, generate_rows, verify_run,
};

fn tiny_fixed_zero_run() -> ExperimentRun {
    let config = Rule30Config::new(9, Boundary::FixedZero).unwrap();
    let initial = Row::from_cells(vec![0, 0, 0, 0, 1, 0, 0, 0, 0], 9).unwrap();
    let rows = generate_rows(&config, &initial, 3).unwrap();
    ExperimentRun::new(config, initial, rows).unwrap()
}

#[test]
fn export_then_verify_round_trips_and_checksums() {
    let output = tempfile::tempdir().unwrap();
    let run = tiny_fixed_zero_run();

    export_run(&run, output.path()).unwrap();
    let verified = verify_run(output.path()).unwrap();

    assert_eq!(verified.row_count, run.rows().len() as u64);
    assert_eq!(verified.metadata.schema_version, 1);
}

#[test]
fn verifier_rejects_a_tampered_row_file() {
    let output = tempfile::tempdir().unwrap();
    export_run(&tiny_fixed_zero_run(), output.path()).unwrap();

    let rows = output.path().join("rows.parquet");
    let mut bytes = std::fs::read(&rows).unwrap();
    let offset = bytes.len() / 2;
    bytes[offset] ^= 0b0000_0001;
    std::fs::write(rows, bytes).unwrap();

    assert!(verify_run(output.path()).is_err());
}

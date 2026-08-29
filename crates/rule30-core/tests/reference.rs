use rule30_core::{Boundary, Row, Rule30Config, generate_rows, next_row};

#[test]
fn single_seed_matches_the_first_four_rule30_rows() {
    let config = Rule30Config::new(9, Boundary::FixedZero).unwrap();
    let seed = Row::from_cells(vec![0, 0, 0, 0, 1, 0, 0, 0, 0], 9).unwrap();
    let rows = generate_rows(&config, &seed, 4).unwrap();

    assert_eq!(rows[1].cells(), &[0, 0, 0, 1, 1, 1, 0, 0, 0]);
    assert_eq!(rows[2].cells(), &[0, 0, 1, 1, 0, 0, 1, 0, 0]);
    assert_eq!(rows[3].cells(), &[0, 1, 1, 0, 1, 1, 1, 1, 0]);
}

#[test]
fn wrap_boundary_reads_across_both_edges() {
    let config = Rule30Config::new(5, Boundary::Wrap).unwrap();
    let row = Row::from_cells(vec![1, 0, 0, 0, 0], 5).unwrap();

    assert_eq!(next_row(&config, &row).unwrap().cells(), &[1, 1, 0, 0, 1]);
}

#[test]
fn zero_width_is_rejected() {
    assert!(Rule30Config::new(0, Boundary::FixedZero).is_err());
}

#[test]
fn non_binary_cells_are_rejected() {
    assert!(Row::from_cells(vec![0, 2], 2).is_err());
}

use rule30_core::{Boundary, PackedRow, Row, Rule30Config, next_packed_row, next_row};

fn seed(width: usize, seed_index: usize) -> Row {
    let mut cells = vec![0; width];
    cells[seed_index] = 1;
    Row::from_cells(cells, width).unwrap()
}

#[test]
fn packed_and_reference_match_for_odd_word_boundaries() {
    for width in [1, 2, 63, 64, 65, 127, 128, 129] {
        for boundary in [Boundary::FixedZero, Boundary::Wrap] {
            let config = Rule30Config::new(width, boundary).unwrap();
            let mut reference = seed(width, width / 2);
            let mut packed = PackedRow::from_row(&reference);
            for _ in 0..96 {
                reference = next_row(&config, &reference).unwrap();
                packed = next_packed_row(&config, &packed).unwrap();
                assert_eq!(
                    packed.to_row().unwrap(),
                    reference,
                    "width={width}, boundary={boundary:?}"
                );
            }
        }
    }
}

#[test]
fn packed_tail_bits_are_always_zero() {
    let row = seed(65, 64);
    let packed = PackedRow::from_row(&row);
    assert_eq!(packed.words().len(), 2);
    assert_eq!(packed.words()[1] & !1, 0);
}

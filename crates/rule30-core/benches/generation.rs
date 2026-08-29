use criterion::{BenchmarkId, Criterion, criterion_group, criterion_main};
use rule30_core::{Boundary, PackedRow, Row, Rule30Config, next_packed_row, next_row};

fn seed(width: usize) -> Row {
    let mut cells = vec![0; width];
    cells[width / 2] = 1;
    Row::from_cells(cells, width).expect("valid one-cell seed")
}

fn generation_benchmark(criterion: &mut Criterion) {
    let mut group = criterion.benchmark_group("generation");
    for width in [257, 4_097, 65_537] {
        let config = Rule30Config::new(width, Boundary::FixedZero).expect("nonzero width");
        let initial = seed(width);
        group.bench_with_input(BenchmarkId::new("reference", width), &width, |bench, _| {
            bench.iter(|| {
                let mut row = initial.clone();
                for _ in 0..1_000 {
                    row = next_row(&config, &row).expect("reference generation succeeds");
                }
                row
            });
        });
        group.bench_with_input(BenchmarkId::new("packed", width), &width, |bench, _| {
            bench.iter(|| {
                let mut row = PackedRow::from_row(&initial);
                for _ in 0..1_000 {
                    row = next_packed_row(&config, &row).expect("packed generation succeeds");
                }
                row
            });
        });
    }
    group.finish();
}

criterion_group!(benches, generation_benchmark);
criterion_main!(benches);

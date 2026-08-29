# Generation benchmarks

Run `cargo bench -p rule30-core --bench generation` on an otherwise idle machine. The harness measures 1,000 fixed-zero generations from a centered one-cell seed at widths 257, 4,097, and 65,537, reporting elapsed time and throughput for the reference and packed representations.

Benchmark output is comparative only within a named machine and build profile. It does not establish scientific reproducibility or a correctness result; parity tests remain the behavioral gate.

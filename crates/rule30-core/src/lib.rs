//! Deterministic Rule 30 cellular-automaton primitives.

use std::{
    fmt,
    fs::{self, File},
    io::Write,
    path::Path,
    sync::Arc,
    time::{SystemTime, UNIX_EPOCH},
};

use parquet::{
    data_type::{ByteArray, ByteArrayType, Int64Type},
    file::{
        reader::{FileReader, SerializedFileReader},
        writer::SerializedFileWriter,
    },
    record::RowAccessor,
    schema::parser::parse_message_type,
};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "kebab-case")]
pub enum Boundary {
    FixedZero,
    Wrap,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct Rule30Config {
    width: usize,
    boundary: Boundary,
}

impl Rule30Config {
    pub fn new(width: usize, boundary: Boundary) -> Result<Self, Rule30Error> {
        if width == 0 {
            return Err(Rule30Error::ZeroWidth);
        }
        Ok(Self { width, boundary })
    }

    pub fn width(self) -> usize {
        self.width
    }

    pub fn boundary(self) -> Boundary {
        self.boundary
    }
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Row {
    cells: Vec<u8>,
}

impl Row {
    pub fn from_cells(cells: Vec<u8>, width: usize) -> Result<Self, Rule30Error> {
        if cells.len() != width {
            return Err(Rule30Error::WidthMismatch {
                expected: width,
                actual: cells.len(),
            });
        }
        if cells.iter().any(|&cell| cell > 1) {
            return Err(Rule30Error::NonBinaryCell);
        }
        Ok(Self { cells })
    }

    pub fn cells(&self) -> &[u8] {
        &self.cells
    }
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PackedRow {
    width: usize,
    words: Vec<u64>,
}

impl PackedRow {
    pub fn from_row(row: &Row) -> Self {
        let mut packed = Self {
            width: row.cells.len(),
            words: vec![0; row.cells.len().div_ceil(64)],
        };
        for (index, cell) in row.cells.iter().enumerate() {
            packed.set(index, *cell);
        }
        packed
    }

    pub fn to_row(&self) -> Result<Row, Rule30Error> {
        Row::from_cells(
            (0..self.width).map(|index| self.bit(index)).collect(),
            self.width,
        )
    }

    pub fn words(&self) -> &[u64] {
        &self.words
    }

    fn bit(&self, index: usize) -> u8 {
        ((self.words[index / 64] >> (index % 64)) & 1) as u8
    }

    fn set(&mut self, index: usize, value: u8) {
        let word = &mut self.words[index / 64];
        let mask = 1_u64 << (index % 64);
        if value == 1 {
            *word |= mask;
        } else {
            *word &= !mask;
        }
    }

    fn clear_tail_bits(&mut self) {
        let remainder = self.width % 64;
        if remainder != 0 {
            let last = self.words.last_mut().expect("nonzero width has words");
            *last &= (1_u64 << remainder) - 1;
        }
    }
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Rule30Error {
    ZeroWidth,
    WidthMismatch { expected: usize, actual: usize },
    NonBinaryCell,
    EmptyRun,
    InitialRowMismatch,
}

impl fmt::Display for Rule30Error {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::ZeroWidth => write!(formatter, "Rule 30 width must be greater than zero"),
            Self::WidthMismatch { expected, actual } => {
                write!(
                    formatter,
                    "row width {actual} does not match expected width {expected}"
                )
            }
            Self::NonBinaryCell => write!(formatter, "Rule 30 cells must be zero or one"),
            Self::EmptyRun => write!(
                formatter,
                "a Rule 30 experiment must contain an initial row"
            ),
            Self::InitialRowMismatch => {
                write!(formatter, "the first run row must equal the initial row")
            }
        }
    }
}

impl std::error::Error for Rule30Error {}

#[derive(Clone, Debug)]
pub struct ExperimentRun {
    config: Rule30Config,
    initial: Row,
    rows: Vec<Row>,
}

impl ExperimentRun {
    pub fn new(config: Rule30Config, initial: Row, rows: Vec<Row>) -> Result<Self, Rule30Error> {
        if rows.is_empty() {
            return Err(Rule30Error::EmptyRun);
        }
        if rows.first() != Some(&initial) {
            return Err(Rule30Error::InitialRowMismatch);
        }
        if rows.iter().any(|row| row.cells.len() != config.width) {
            return Err(Rule30Error::WidthMismatch {
                expected: config.width,
                actual: rows
                    .iter()
                    .find(|row| row.cells.len() != config.width)
                    .expect("a mismatched row exists")
                    .cells
                    .len(),
            });
        }
        Ok(Self {
            config,
            initial,
            rows,
        })
    }

    pub fn rows(&self) -> &[Row] {
        &self.rows
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct DatasetMetadata {
    pub schema_version: u32,
    pub generator: String,
    pub generator_version: String,
    pub created_at_utc: u64,
    pub width: usize,
    pub steps: usize,
    pub boundary: Boundary,
    pub initial_state_sha256: String,
    pub rows_sha256: String,
    pub row_count: u64,
}

#[derive(Clone, Debug)]
pub struct VerifiedRun {
    pub metadata: DatasetMetadata,
    pub row_count: u64,
}

#[derive(Debug)]
pub struct DatasetError(String);

impl DatasetError {
    fn new(message: impl Into<String>) -> Self {
        Self(message.into())
    }
}

impl fmt::Display for DatasetError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(&self.0)
    }
}

impl std::error::Error for DatasetError {}

impl From<std::io::Error> for DatasetError {
    fn from(error: std::io::Error) -> Self {
        Self::new(error.to_string())
    }
}

impl From<serde_json::Error> for DatasetError {
    fn from(error: serde_json::Error) -> Self {
        Self::new(error.to_string())
    }
}

impl From<parquet::errors::ParquetError> for DatasetError {
    fn from(error: parquet::errors::ParquetError) -> Self {
        Self::new(error.to_string())
    }
}

pub fn next_row(config: &Rule30Config, row: &Row) -> Result<Row, Rule30Error> {
    if row.cells.len() != config.width {
        return Err(Rule30Error::WidthMismatch {
            expected: config.width,
            actual: row.cells.len(),
        });
    }

    let mut cells = Vec::with_capacity(config.width);
    for index in 0..config.width {
        let left = neighbor(row.cells(), index, -1, config.boundary);
        let center = row.cells[index];
        let right = neighbor(row.cells(), index, 1, config.boundary);
        cells.push(left ^ (center | right));
    }
    Row::from_cells(cells, config.width)
}

pub fn next_packed_row(config: &Rule30Config, row: &PackedRow) -> Result<PackedRow, Rule30Error> {
    if row.width != config.width {
        return Err(Rule30Error::WidthMismatch {
            expected: config.width,
            actual: row.width,
        });
    }
    let mut next = PackedRow {
        width: row.width,
        words: vec![0; row.words.len()],
    };
    for index in 0..row.width {
        let left = packed_neighbor(row, index, -1, config.boundary);
        let center = row.bit(index);
        let right = packed_neighbor(row, index, 1, config.boundary);
        next.set(index, left ^ (center | right));
    }
    next.clear_tail_bits();
    Ok(next)
}

pub fn generate_rows(
    config: &Rule30Config,
    initial: &Row,
    steps: usize,
) -> Result<Vec<Row>, Rule30Error> {
    let mut rows = Vec::with_capacity(steps.saturating_add(1));
    rows.push(initial.clone());
    for _ in 0..steps {
        let next = next_row(config, rows.last().expect("initial row is present"))?;
        rows.push(next);
    }
    Ok(rows)
}

pub fn export_run(run: &ExperimentRun, output: &Path) -> Result<(), DatasetError> {
    fs::create_dir_all(output)?;
    let rows_path = output.join("rows.parquet");
    if rows_path.exists() {
        return Err(DatasetError::new(
            "refusing to overwrite existing rows.parquet",
        ));
    }
    let temporary_rows = output.join("rows.parquet.tmp");
    write_rows(&temporary_rows, run.rows())?;
    File::open(&temporary_rows)?.sync_all()?;
    fs::rename(&temporary_rows, &rows_path)?;

    let metadata = DatasetMetadata {
        schema_version: 1,
        generator: "rule30-core".to_owned(),
        generator_version: env!("CARGO_PKG_VERSION").to_owned(),
        created_at_utc: SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|error| DatasetError::new(error.to_string()))?
            .as_secs(),
        width: run.config.width(),
        steps: run.rows().len() - 1,
        boundary: run.config.boundary(),
        initial_state_sha256: sha256_hex(&pack_row(&run.initial)),
        rows_sha256: sha256_hex(&fs::read(&rows_path)?),
        row_count: run.rows().len() as u64,
    };
    let metadata_path = output.join("metadata.json");
    let temporary_metadata = output.join("metadata.json.tmp");
    let mut file = File::create(&temporary_metadata)?;
    file.write_all(&serde_json::to_vec_pretty(&metadata)?)?;
    file.write_all(b"\n")?;
    file.sync_all()?;
    fs::rename(temporary_metadata, metadata_path)?;
    Ok(())
}

pub fn verify_run(output: &Path) -> Result<VerifiedRun, DatasetError> {
    let metadata: DatasetMetadata =
        serde_json::from_slice(&fs::read(output.join("metadata.json"))?)?;
    if metadata.schema_version != 1 {
        return Err(DatasetError::new("unsupported dataset schema version"));
    }
    let rows_path = output.join("rows.parquet");
    if sha256_hex(&fs::read(&rows_path)?) != metadata.rows_sha256 {
        return Err(DatasetError::new("rows checksum does not match metadata"));
    }
    let rows = read_rows(&rows_path)?;
    if rows.len() as u64 != metadata.row_count {
        return Err(DatasetError::new("row count does not match metadata"));
    }
    if rows
        .iter()
        .any(|row| row.len() != metadata.width.div_ceil(8))
    {
        return Err(DatasetError::new(
            "packed row length does not match metadata width",
        ));
    }
    Ok(VerifiedRun {
        row_count: metadata.row_count,
        metadata,
    })
}

fn write_rows(path: &Path, rows: &[Row]) -> Result<(), DatasetError> {
    let schema = Arc::new(parse_message_type(
        "message rule30 { REQUIRED INT64 step; REQUIRED BINARY payload; }",
    )?);
    let file = File::create(path)?;
    let mut writer = SerializedFileWriter::new(file, schema, Default::default())?;
    let mut group = writer.next_row_group()?;
    let steps: Vec<i64> = (0..rows.len())
        .map(|step| i64::try_from(step).map_err(|_| DatasetError::new("step exceeds i64")))
        .collect::<Result<_, _>>()?;
    let payloads: Vec<ByteArray> = rows
        .iter()
        .map(|row| ByteArray::from(pack_row(row)))
        .collect();
    let mut step_writer = group
        .next_column()?
        .ok_or_else(|| DatasetError::new("missing step column"))?;
    step_writer
        .typed::<Int64Type>()
        .write_batch(&steps, None, None)?;
    step_writer.close()?;
    let mut payload_writer = group
        .next_column()?
        .ok_or_else(|| DatasetError::new("missing payload column"))?;
    payload_writer
        .typed::<ByteArrayType>()
        .write_batch(&payloads, None, None)?;
    payload_writer.close()?;
    group.close()?;
    writer.close()?;
    Ok(())
}

fn read_rows(path: &Path) -> Result<Vec<Vec<u8>>, DatasetError> {
    let reader = SerializedFileReader::new(File::open(path)?)?;
    let mut rows = Vec::new();
    for (expected_step, record) in reader.get_row_iter(None)?.enumerate() {
        let record = record?;
        if record.get_long(0)? != expected_step as i64 {
            return Err(DatasetError::new("steps are not monotonic from zero"));
        }
        rows.push(record.get_bytes(1)?.data().to_vec());
    }
    Ok(rows)
}

fn pack_row(row: &Row) -> Vec<u8> {
    let mut bytes = vec![0_u8; row.cells.len().div_ceil(8)];
    for (index, cell) in row.cells.iter().enumerate() {
        bytes[index / 8] |= cell << (index % 8);
    }
    bytes
}

fn sha256_hex(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

fn neighbor(cells: &[u8], index: usize, offset: isize, boundary: Boundary) -> u8 {
    match (index.checked_add_signed(offset), boundary) {
        (Some(neighbor_index), _) if neighbor_index < cells.len() => cells[neighbor_index],
        (_, Boundary::FixedZero) => 0,
        (_, Boundary::Wrap) if offset < 0 => cells[cells.len() - 1],
        (_, Boundary::Wrap) => cells[0],
    }
}

fn packed_neighbor(row: &PackedRow, index: usize, offset: isize, boundary: Boundary) -> u8 {
    match (index.checked_add_signed(offset), boundary) {
        (Some(neighbor_index), _) if neighbor_index < row.width => row.bit(neighbor_index),
        (_, Boundary::FixedZero) => 0,
        (_, Boundary::Wrap) if offset < 0 => row.bit(row.width - 1),
        (_, Boundary::Wrap) => row.bit(0),
    }
}

//! Deterministic Rule 30 cellular-automaton primitives.

use std::fmt;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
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
pub enum Rule30Error {
    ZeroWidth,
    WidthMismatch { expected: usize, actual: usize },
    NonBinaryCell,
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
        }
    }
}

impl std::error::Error for Rule30Error {}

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

fn neighbor(cells: &[u8], index: usize, offset: isize, boundary: Boundary) -> u8 {
    match (index.checked_add_signed(offset), boundary) {
        (Some(neighbor_index), _) if neighbor_index < cells.len() => cells[neighbor_index],
        (_, Boundary::FixedZero) => 0,
        (_, Boundary::Wrap) if offset < 0 => cells[cells.len() - 1],
        (_, Boundary::Wrap) => cells[0],
    }
}

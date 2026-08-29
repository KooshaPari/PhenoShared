use std::{path::PathBuf, process::ExitCode};

use clap::{Parser, Subcommand, ValueEnum};
use rule30_core::{
    Boundary, ExperimentRun, Row, Rule30Config, export_run, generate_rows, verify_run,
};
use serde_json::json;

#[derive(Parser)]
#[command(
    name = "rule30",
    about = "Generate and verify reproducible Rule 30 datasets"
)]
struct Cli {
    #[command(subcommand)]
    command: Command,
}

#[derive(Subcommand)]
enum Command {
    Generate {
        #[arg(long)]
        width: usize,
        #[arg(long)]
        steps: usize,
        #[arg(long, value_enum)]
        boundary: BoundaryArgument,
        #[arg(long)]
        seed_index: usize,
        #[arg(long)]
        out: PathBuf,
    },
    Inspect {
        #[arg(long)]
        run: PathBuf,
    },
    Verify {
        #[arg(long)]
        run: PathBuf,
    },
}

#[derive(Clone, Copy, ValueEnum)]
enum BoundaryArgument {
    FixedZero,
    Wrap,
}

impl From<BoundaryArgument> for Boundary {
    fn from(value: BoundaryArgument) -> Self {
        match value {
            BoundaryArgument::FixedZero => Self::FixedZero,
            BoundaryArgument::Wrap => Self::Wrap,
        }
    }
}

fn main() -> ExitCode {
    let cli = Cli::parse();
    match run(cli.command) {
        Ok(()) => ExitCode::SUCCESS,
        Err((code, error)) => {
            eprintln!("rule30: {error}");
            ExitCode::from(code)
        }
    }
}

fn run(command: Command) -> Result<(), (u8, String)> {
    match command {
        Command::Generate {
            width,
            steps,
            boundary,
            seed_index,
            out,
        } => {
            if seed_index >= width {
                return Err((
                    2,
                    format!("invalid argument: seed index {seed_index} is outside width {width}"),
                ));
            }
            generate(width, steps, boundary.into(), seed_index, out).map_err(|error| (1, error))
        }
        Command::Inspect { run } => inspect(run).map_err(|error| (1, error)),
        Command::Verify { run } => verify(run).map_err(|error| (1, error)),
    }
}

fn generate(
    width: usize,
    steps: usize,
    boundary: Boundary,
    seed_index: usize,
    out: PathBuf,
) -> Result<(), String> {
    let config = Rule30Config::new(width, boundary).map_err(|error| error.to_string())?;
    let mut cells = vec![0; width];
    cells[seed_index] = 1;
    let initial = Row::from_cells(cells, width).map_err(|error| error.to_string())?;
    let rows = generate_rows(&config, &initial, steps).map_err(|error| error.to_string())?;
    let experiment =
        ExperimentRun::new(config, initial, rows).map_err(|error| error.to_string())?;
    export_run(&experiment, &out).map_err(|error| error.to_string())?;
    let verified = verify_run(&out).map_err(|error| error.to_string())?;
    println!(
        "{}",
        json!({"valid": true, "row_count": verified.row_count, "run": out})
    );
    Ok(())
}

fn inspect(run: PathBuf) -> Result<(), String> {
    let verified = verify_run(&run).map_err(|error| error.to_string())?;
    println!(
        "{}",
        serde_json::to_string(&verified.metadata).map_err(|error| error.to_string())?
    );
    Ok(())
}

fn verify(run: PathBuf) -> Result<(), String> {
    let verified = verify_run(&run).map_err(|error| error.to_string())?;
    println!(
        "{}",
        json!({
            "valid": true,
            "row_count": verified.row_count,
            "rows_sha256": verified.metadata.rows_sha256,
        })
    );
    Ok(())
}

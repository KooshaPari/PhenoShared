//! KMobile CLI — entry point for the command-line interface.
//!
//! Delegates all commands to the appropriate adapters via the core ports.

use anyhow::Result;
use clap::Parser;

#[derive(Parser)]
#[command(name = "kmobile")]
#[command(about = "KMobile - Comprehensive mobile development and testing automation")]
#[command(version, long_about = None)]
struct Args {
    #[arg(long, global = true)]
    config: Option<String>,
    #[arg(long, global = true)]
    verbose: bool,
}

#[tokio::main]
async fn main() -> Result<()> {
    let args = Args::parse();
    let _config = kmobile_core::Config::load(args.config.as_deref())?;
    println!("KMobile CLI initialized (hexagonal refactor in progress)");
    Ok(())
}

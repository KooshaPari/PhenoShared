//! KMobile MCP Server — Model Context Protocol entry point.
//!
//! Handles stdio JSON-RPC and delegates to the core ports.

use anyhow::Result;
use clap::Parser;

#[derive(Parser)]
#[command(name = "kmobile-mcp")]
#[command(about = "KMobile MCP Server - Model Context Protocol server for mobile development")]
#[command(version, long_about = None)]
struct Args {
    #[arg(long, help = "Configuration file path")]
    config: Option<String>,
    #[arg(long, help = "Enable debug logging")]
    debug: bool,
}

#[tokio::main]
async fn main() -> Result<()> {
    let args = Args::parse();
    let _config = kmobile_core::Config::load(args.config.as_deref())?;
    println!("KMobile MCP server stub (hexagonal refactor in progress)");
    Ok(())
}

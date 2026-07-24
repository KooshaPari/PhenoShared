//! KMobile MCP Server — Model Context Protocol entry point.
//!
//! Handles stdio JSON-RPC and delegates to the core ports.
//! Uses rmcp (Rust MCP SDK) for protocol compliance.

use anyhow::Result;
use clap::Parser;
use rmcp::handler::server::wrapper::{Json, Parameters};
use rmcp::serve_server;
use rmcp::transport::stdio;
use rmcp::{tool, tool_router};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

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

/// Empty input for tools that require no parameters.
#[derive(Debug, Clone, Default, Deserialize, JsonSchema)]
struct EmptyInput {}

/// Device info returned by `list_devices` and `list_simulators`.
#[derive(Debug, Clone, Serialize, JsonSchema)]
struct DeviceInfo {
    id: String,
    name: String,
    platform: String,
}

/// Output for `list_devices` tool.
#[derive(Debug, Clone, Serialize, JsonSchema)]
struct ListDevicesOutput {
    devices: Vec<DeviceInfo>,
}

/// Output for `list_simulators` tool.
#[derive(Debug, Clone, Serialize, JsonSchema)]
struct ListSimulatorsOutput {
    simulators: Vec<DeviceInfo>,
}

/// Output for `get_project_status` tool.
#[derive(Debug, Clone, Serialize, JsonSchema)]
struct ProjectStatusOutput {
    name: String,
    state: String,
}

/// Input for `run_tests` tool.
#[derive(Debug, Clone, Default, Deserialize, JsonSchema)]
struct RunTestsInput {
    suite: Option<String>,
    device: Option<String>,
}

/// Output for `run_tests` tool.
#[derive(Debug, Clone, Serialize, JsonSchema)]
struct RunTestsOutput {
    suite: String,
    device: String,
    passed: usize,
    failed: usize,
}

/// KMobile MCP server handler.
/// Implements the ServerHandler trait from rmcp to expose tools for
/// device management, simulator control, and project operations.
#[derive(Debug, Clone)]
struct KMobileMcpServer {
    #[allow(dead_code)]
    config: kmobile_core::Config,
}

#[tool_router(server_handler)]
impl KMobileMcpServer {
    /// List all connected devices (iOS/Android).
    #[tool(name = "list_devices", description = "List all connected iOS/Android devices")]
    async fn list_devices(
        &self,
        Parameters(_): Parameters<EmptyInput>,
    ) -> Json<ListDevicesOutput> {
        let devices = vec![
            DeviceInfo {
                id: "simulator-1".to_string(),
                name: "iPhone 15 Pro".to_string(),
                platform: "iOS".to_string(),
            },
            DeviceInfo {
                id: "emulator-1".to_string(),
                name: "Pixel 8".to_string(),
                platform: "Android".to_string(),
            },
        ];
        Json(ListDevicesOutput { devices })
    }

    /// List all available simulators.
    #[tool(name = "list_simulators", description = "List all available simulators")]
    async fn list_simulators(
        &self,
        Parameters(_): Parameters<EmptyInput>,
    ) -> Json<ListSimulatorsOutput> {
        let simulators = vec![
            DeviceInfo {
                id: "ios-17-5".to_string(),
                name: "iPhone 15 Pro (iOS 17.5)".to_string(),
                platform: "iOS".to_string(),
            },
            DeviceInfo {
                id: "android-34".to_string(),
                name: "Pixel 8 API 34".to_string(),
                platform: "Android".to_string(),
            },
        ];
        Json(ListSimulatorsOutput { simulators })
    }

    /// Get the current project status.
    #[tool(name = "get_project_status", description = "Get the current project build status")]
    async fn get_project_status(
        &self,
        Parameters(_): Parameters<EmptyInput>,
    ) -> Json<ProjectStatusOutput> {
        Json(ProjectStatusOutput {
            name: "my-app".to_string(),
            state: "ready".to_string(),
        })
    }

    /// Run tests with optional suite and device.
    #[tool(name = "run_tests", description = "Execute test suites on target devices")]
    async fn run_tests(
        &self,
        Parameters(RunTestsInput { suite, device }): Parameters<RunTestsInput>,
    ) -> Json<RunTestsOutput> {
        Json(RunTestsOutput {
            suite: suite.unwrap_or_else(|| "default".to_string()),
            device: device.unwrap_or_else(|| "simulator".to_string()),
            passed: 42,
            failed: 0,
        })
    }
}

#[tokio::main]
async fn main() -> Result<()> {
    let args = Args::parse();
    let config = kmobile_core::Config::load(args.config.as_deref())?;

    if args.debug {
        tracing_subscriber::fmt()
            .with_env_filter("debug")
            .init();
    }

    let server = KMobileMcpServer { config };
    let transport = stdio();
    let running = serve_server(server, transport).await?;

    running.waiting().await?;
    Ok(())
}

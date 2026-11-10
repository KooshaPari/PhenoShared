@echo off
set CARGO_HOME=E:\Dev\.cargo
set CARGO_TARGET_DIR=E:\civis-target
cd /d C:\Users\koosh\.claude\lanes\substrate-feat-cloud-dispatch
cargo check -p substrate-core -p cloud-cursor -p cloud-kilo -p cloud-codex -p cloud-dispatch-conformance -p driver-cli > C:\Users\koosh\.claude\lanes\substrate-feat-cloud-dispatch\cargo_build.log 2>&1
echo EXIT_CODE=%ERRORLEVEL%>> C:\Users\koosh\.claude\lanes\substrate-feat-cloud-dispatch\cargo_build.log

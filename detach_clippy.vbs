Set WshShell = CreateObject("WScript.Shell")

' Set environment in the WshShell process environment so the launched cmd session inherits it
Set env = WshShell.Environment("PROCESS")
env("CARGO_HOME") = "E:\Dev\.cargo"
env("CARGO_TARGET_DIR") = "E:\civis-target"

' Kill existing cargo/rustc, clean lock files, then run clippy
WshShell.Run "cmd /c taskkill /F /IM cargo.exe >nul 2>&1 & taskkill /F /IM rustc.exe >nul 2>&1 & del /q ""E:\Dev\.cargo\.package-cache"" 2>nul & del /q ""E:\Dev\.cargo\.package-cache-mutate"" 2>nul & C:\Users\koosh\.claude\lanes\substrate-feat-cloud-dispatch\run_clippy.cmd", 0, False

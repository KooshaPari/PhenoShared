@echo off
rem ocgo pool launcher for the ocgo-pool service (runs as SYSTEM, so every user path is explicit).
cd /d C:\Users\koosh\CodeProjects\ocgo
"C:\Users\koosh\CodeProjects\ocgo\ocgo.exe" serve --env "C:\Users\koosh\Ocgo.env" --addr 127.0.0.1:8791 --luna --luna-auth "C:\Users\koosh\.jcode\openai-auth.json" --claude --claude-auth "C:\Users\koosh\.kcode\auth.json" --client-key-file "C:\ProgramData\ocgo\client.key"

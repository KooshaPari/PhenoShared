@echo off
rem Launch kcode against the local key pool instead of talking to opencode-go directly.
rem The pool rotates keys, parks exhausted ones, heals broken streams, and injects the
rem x-opencode-session header that opencode.ai requires.
setlocal
call "%~dp0ocgo-pool-ensure.cmd" >nul
set "OCGO_POOL_KEY=ocgo-pool-local"
set "KCODE_OPENROUTER_API_BASE=http://127.0.0.1:8791/v1"
set "KCODE_OPENROUTER_API_KEY_NAME=OCGO_POOL_KEY"
endlocal & set "OCGO_POOL_KEY=ocgo-pool-local" & set "KCODE_OPENROUTER_API_BASE=http://127.0.0.1:8791/v1" & set "KCODE_OPENROUTER_API_KEY_NAME=OCGO_POOL_KEY"
kcode %*

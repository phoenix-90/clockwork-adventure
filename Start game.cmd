@echo off
rem Double-click to play. Close this window to stop the game.
cd /d "%~dp0"
set "PATH=%ProgramFiles%\nodejs;%PATH%"
if not exist node_modules call npm install
call npm run dev -- --open
pause

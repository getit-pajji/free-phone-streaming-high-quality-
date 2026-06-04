@echo off
title Streaming GetIt
echo.
echo  ====================================
echo   Streaming GetIt - Phone to OBS
echo  ====================================
echo.

:: Check if Node.js is installed
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not installed!
    echo Please download it from: https://nodejs.org/
    echo.
    pause
    exit /b 1
)

:: Check if node_modules exists, install if not
if not exist "node_modules" (
    echo [*] Installing dependencies...
    call npm install
    echo.
)

:: Check if binaries exist
if not exist "bin\scrcpy.exe" (
    echo [*] Setting up streaming binaries...
    node scripts/setup-binaries.js
    echo.
)

echo [*] Launching Streaming GetIt...
echo.
npx electron .

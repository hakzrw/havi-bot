@echo off
chcp 65001 >nul
title Haki
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
node launcher.js
echo.
echo Haki has stopped.
pause
exit /b
:nonode
echo Node.js was not found. Install it from https://nodejs.org and try again.
pause
exit /b 1

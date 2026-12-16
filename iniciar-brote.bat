@echo off
setlocal
cd /d "%~dp0"
title Brote - Inicio rapido
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\iniciar-brote.ps1"
if errorlevel 1 (
  echo.
  echo Brote no pudo iniciarse. Revisa el diagnostico anterior.
  pause
)
endlocal

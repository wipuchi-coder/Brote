@echo off
cd /d "%~dp0"
title Brote - Estudiar
node server.js --estudio --abrir
if errorlevel 1 pause

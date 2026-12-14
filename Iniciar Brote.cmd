@echo off
cd /d "%~dp0"
title Brote - Plan de estudio
node server.js --abrir
if errorlevel 1 pause

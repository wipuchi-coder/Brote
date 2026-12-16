@echo off
cd /d "%~dp0"
title Brote - Validar recomendaciones
node desktop/validate.mjs --abrir
if errorlevel 1 pause

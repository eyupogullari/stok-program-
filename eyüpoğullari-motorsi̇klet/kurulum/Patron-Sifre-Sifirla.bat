@echo off
chcp 65001 >nul
title EYUPOGULLARI MOTORSIKLET - Patron Sifre Sifirlama
cd /d "%~dp0.."
node kurulum\reset-patron.mjs
echo.
pause

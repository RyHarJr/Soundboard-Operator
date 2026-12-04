@echo off
title Soundboard Operator - URL Downloader Helper
cd /d "%~dp0"
set RYHAR_API_KEY=RyAPI
echo ====================================================
echo   Soundboard Operator - YouTube ^& TikTok Downloader
echo ====================================================
echo.
echo Menjalankan helper lokal di http://127.0.0.1:3456 ...
echo Biarkan jendela ini tetap terbuka saat ingin mengunduh
echo URL YouTube atau TikTok langsung dari soundboard.
echo.
node "%~dp0server.js"
pause


@echo off
title Soundboard Operator - URL Downloader Helper
cd /d "%~dp0"
echo ====================================================
echo   Soundboard Operator - YouTube ^& TikTok Downloader
echo ====================================================
echo.
echo Menjalankan helper lokal di http://127.0.0.1:2255 ...
echo Biarkan jendela ini tetap terbuka saat ingin mengunduh
echo URL YouTube atau TikTok langsung dari soundboard.
echo.
node "%~dp0server.js"
pause


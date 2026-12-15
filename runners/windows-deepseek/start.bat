@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 小一 DeepSeek-R1（雲端，不需顯卡）
echo 請在「另一台 Windows」雙擊本檔，不要在開發機當運算主機。
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
if errorlevel 1 pause

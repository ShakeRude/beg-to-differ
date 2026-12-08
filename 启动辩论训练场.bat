@echo off
chcp 65001 >nul
title We Beg to Differ - 不敢苟同
cd /d "%~dp0\app"
echo ============================================
echo   We Beg to Differ · 不敢苟同
echo   辩论训练场正在启动，请稍候……
echo   浏览器将自动打开，关闭本黑窗口即停止软件
echo ============================================
start "" "http://localhost:4173/"
npm run preview -- --host --port 4173

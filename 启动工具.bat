@echo off
chcp 65001 >nul
title 银行流水解析工具
echo 正在启动银行流水解析工具...
echo 请稍候...
cd /d "%~dp0"
npm start
pause
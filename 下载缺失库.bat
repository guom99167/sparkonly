@echo off
chcp 65001 >nul
title 下载缺失的JavaScript库
echo ════════════════════════════════════════
echo     下载缺失的JavaScript库
echo ════════════════════════════════════════
echo.

set "LIB_DIR=src\lib"
set "CDN_URL=https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.5.3/papaparse.min.js"
set "LOCAL_FILE=%LIB_DIR%\papaparse.min.js"

echo 正在检查目录...
if not exist "%LIB_DIR%" (
    echo ❌ 错误：找不到 %LIB_DIR% 目录
    pause
    exit /b 1
)

echo 正在下载PapaParse库...
echo 从: %CDN_URL%
echo 到: %LOCAL_FILE%
echo.

REM 尝试使用curl下载
curl --version >nul 2>nul
if errorlevel 1 (
    echo ❌ 未找到curl命令，请手动下载：
    echo 1. 打开浏览器访问：%CDN_URL%
    echo 2. 右键页面 → 另存为...
    echo 3. 保存到：%LOCAL_FILE%
    echo 4. 然后按任意键继续...
    pause
    goto :check_file
)

curl -L -o "%LOCAL_FILE%" "%CDN_URL%"
if errorlevel 1 (
    echo ❌ curl下载失败，请手动下载：
    echo 1. 打开浏览器访问：%CDN_URL%
    echo 2. 右键页面 → 另存为...
    echo 3. 保存到：%LOCAL_FILE%
    echo 4. 然后按任意键继续...
    pause
    goto :check_file
)

:check_file
if exist "%LOCAL_FILE%" (
    echo ✓ PapaParse库下载成功！
    echo 文件大小：
    for %%F in ("%LOCAL_FILE%") do echo     %%~zF 字节
) else (
    echo ❌ 文件下载失败！
    echo 请手动下载并放置到正确位置
    pause
    exit /b 1
)

echo.
echo 正在更新HTML文件使用本地库...
set "HTML_FILE=src\index.html"

REM 备份原文件
if exist "%HTML_FILE%" (
    copy "%HTML_FILE%" "%HTML_FILE%.bak" >nul
    echo ✓ 已备份原文件：%HTML_FILE%.bak
)

REM 使用PowerShell替换CDN链接为本地文件
powershell -Command "(Get-Content '%HTML_FILE%' -Raw) -replace 'https://cdnjs\.cloudflare\.com/ajax/libs/PapaParse/5\.5\.3/papaparse\.min\.js', 'lib/papaparse.min.js' | Set-Content '%HTML_FILE%'"

if errorlevel 1 (
    echo ⚠  自动更新失败，需要手动修改：
    echo 请编辑 %HTML_FILE%
    echo 将第325行：<script src="https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.5.3/papaparse.min.js"></script>
    echo 修改为：<script src="lib/papaparse.min.js"></script>
    echo.
    echo 按任意键继续...
    pause
) else (
    echo ✓ HTML文件更新成功！
)

echo.
echo ✅ 修复完成！
echo.
echo 接下来：
echo 1. 停止当前运行的服务器（按 Ctrl+C）
echo 2. 重新启动：npm start
echo 3. 访问：http://localhost:3000
echo 4. 点击"选择文件"测试是否正常
echo.

pause
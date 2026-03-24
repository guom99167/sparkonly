@echo off
echo 正在启动本地HTTP服务器...
echo 请访问: http://localhost:8000/src/
echo 按 Ctrl+C 停止服务器
echo.
python -m http.server 8000
pause
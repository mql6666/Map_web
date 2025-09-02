@echo off
SETLOCAL

:: 设置项目目录
set PROJECT_DIR=%~dp0%

:: 进入项目目录
cd /d "%PROJECT_DIR%"

:: 创建日志文件
set "LOG_FILE=%PROJECT_DIR%backend-debug.log"
if exist "%LOG_FILE%" del "%LOG_FILE%"

:: 记录环境信息
echo ### 系统信息 >> "%LOG_FILE%"
date /t >> "%LOG_FILE%"
time /t >> "%LOG_FILE%"
echo.

:: 检查Java安装
echo ### 检查Java安装 >> "%LOG_FILE%"
where java >> "%LOG_FILE%" 2>&1
java --version >> "%LOG_FILE%" 2>&1
echo.

:: 检查文件结构
echo ### 检查文件结构 >> "%LOG_FILE%"
dir target\*.jar >> "%LOG_FILE%" 2>&1
echo.

:: 检查JAR文件
echo ### 检查JAR文件 >> "%LOG_FILE%"
jar tf target\map-web-1.0.0.jar >> "%LOG_FILE%" 2>&1
echo.

:: 启动应用
echo ### 启动应用 >> "%LOG_FILE%"
echo Starting application at: && date /t && time /t >> "%LOG_FILE%"
java -jar target\map-web-1.0.0.jar >> "%LOG_FILE%" 2>&1
echo Application exited with code: %errorlevel% >> "%LOG_FILE%"
echo.
echo Application exited with code: %errorlevel%

echo.
echo ### 错误日志 >> "%LOG_FILE%"
type "%LOG_FILE%"

echo.
echo 按任意键退出...
pause >nul
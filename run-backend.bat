@echo off
SETLOCAL

:: 设置项目目录
set PROJECT_DIR=%~dp0%

:: 进入项目目录
cd /d "%PROJECT_DIR%"

echo Starting Map Download Tool Backend...
echo Project Directory: %PROJECT_DIR%

:: 检查Java是否存在
where java >nul 2>&1
if %errorlevel% neq 0 (
    echo Java not found. Please make sure Java is installed and added to PATH.
    exit /b 1
)

:: 检查JAR文件是否存在
if not exist "target\*.jar" (
    echo No JAR file found in target directory. Please build the project first.
    exit /b 1
)

:: 获取JAR文件名
for %%F in (target\*.jar) do set JAR_FILE=%%F

echo Found JAR file: %JAR_FILE%

:: 启动应用
java -jar "%JAR_FILE%"
if %errorlevel% neq 0 (
    echo Failed to start the application.
    exit /b %errorlevel%
)

ENDLOCAL
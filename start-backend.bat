@echo off
SETLOCAL

:: 设置项目目录
set PROJECT_DIR=%~dp0%

:: 进入项目目录
cd /d "%PROJECT_DIR%"

:: 检查Java是否存在
where java >nul 2>&1
if %errorlevel% neq 0 (
    echo Java not found. Please make sure Java is installed and added to PATH.
    echo Java not found. Please make sure Java is installed and added to PATH. > backend-startup.log
    timeout /t 10 /nobreak >nul
    exit /b 1
)

:: 检查JAR文件是否存在
if not exist "target\*.jar" (
    echo No JAR file found in target directory. Please build the project first.
    echo No JAR file found in target directory. Please build the project first. > backend-startup.log
    timeout /t 10 /nobreak >nul
    exit /b 1
)

:: 获取JAR文件名
for %%F in (target\*.jar) do set JAR_FILE=%%F

echo Found JAR file: %JAR_FILE%
echo.

:: 启动应用
java -jar "%JAR_FILE%"
if %errorlevel% neq 0 (
    echo Failed to start the application. Error code: %errorlevel% > backend-startup.log
    echo Failed to start the application. Error code: %errorlevel%
    timeout /t 10 /nobreak >nul
    exit /b %errorlevel%
)

ENDLOCAL
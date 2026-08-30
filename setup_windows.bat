@echo off
echo ==============================================
echo LibraryPro Offline - Initial Setup
echo ==============================================

echo Checking for Python...
python --version >nul 2>&1
IF %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Python is not installed or not in PATH!
    echo Please install Python 3.10+ from python.org and check "Add Python to PATH" during installation.
    pause
    exit /b 1
)

echo Python found! Installing required AI models (PaddleOCR)...
pip install -r requirements.txt

echo ==============================================
echo Setup Complete! You can now run the LibraryPro software.
echo ==============================================
pause

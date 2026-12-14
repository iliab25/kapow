@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0register-associations.ps1" -Unregister
pause

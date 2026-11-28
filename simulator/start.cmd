@echo off
if exist "%~dp0..\UA.exe" (
    start "" "%~dp0..\UA.exe"
) else (
    start "" "%~dp0index.html"
)

@echo off
rem Baut index.html und online\ki-aus-2050.html neu aus daten\ und quelle\
cd /d "%~dp0"
where node >nul 2>nul && (node werkzeuge\bauen.js) || ("D:\Node.js\node.exe" werkzeuge\bauen.js)
pause

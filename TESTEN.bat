@echo off
rem Baut neu und prueft Daten und Suche automatisch (118 Tests)
cd /d "%~dp0"
where node >nul 2>nul && (node werkzeuge\testen.js) || ("D:\Node.js\node.exe" werkzeuge\testen.js)
pause

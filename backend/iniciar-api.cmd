@echo off
REM Inicia la API de AvisAR en Windows (doble clic). Requiere haber corrido antes "npm install" y "npm run setup".
cd /d "%~dp0"
echo Iniciando AvisAR API en http://localhost:3000 ...
node src\server.js
pause

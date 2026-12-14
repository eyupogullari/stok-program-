@echo off
cd /d "%~dp0.."
if not exist "data" mkdir "data"
if exist "data\.stop-service" del /f /q "data\.stop-service"

:LOOP
if exist "data\.stop-service" exit /b 0
echo [%date% %time%] Eyupogullari Servis sunucusu baslatiliyor... >> "data\server-service.log"
if exist "node_modules\.bin\tsx.cmd" (
  call "node_modules\.bin\tsx.cmd" server.ts --prod >> "data\server-service.log" 2>&1
) else (
  call npx --yes tsx server.ts --prod >> "data\server-service.log" 2>&1
)
if exist "data\.stop-service" exit /b 0
echo [%date% %time%] Sunucu kapandi, 3 saniye icinde otomatik yeniden baslatiliyor... >> "data\server-service.log"
timeout /t 3 /nobreak >nul
goto LOOP

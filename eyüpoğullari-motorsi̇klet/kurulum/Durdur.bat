@echo off
chcp 65001 >nul
cd /d "%~dp0.."
if not exist "data" mkdir "data"
echo stop > "data\.stop-service"

for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000 " ^| findstr "LISTENING"') do (
  taskkill /F /PID %%a >nul 2>nul
)

echo EYUPOGULLARI MOTORSIKLET arka plan sunucusu durduruldu.
echo Tekrar baslatmak icin "ArkaPlan-Calistir.vbs" dosyasina cift tiklayin.
if "%~1"=="" pause

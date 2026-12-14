@echo off
chcp 65001 >nul
title EYUPOGULLARI MOTORSIKLET - Kurulum ve Baslatma
color 1F

cd /d "%~dp0.."
set "APP_DIR=%cd%"

echo ====================================================================
echo   EYUPOGULLARI MOTORSIKLET - WINDOWS KURULUM VE SUREKLI SERVIS
echo ====================================================================
echo.
echo Kurulum Klasoru: %APP_DIR%
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [HATA] Bilgisayarda Node.js kurulu degil!
  echo.
  echo Lutfen acilacak sayfadan "LTS" surumunu indirip kurun,
  echo kurulum bittikten sonra bu dosyayi tekrar calistirin.
  pause
  start "" "https://nodejs.org/"
  exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [1/5] Node.js bulundu (%NODE_VER%). Paketler yukleniyor...
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo [BILGI] Standart yukleme uyarisi nedeniyle uyumlu mod ile tekrar deneniyor...
  call npm install --legacy-peer-deps --no-audit --no-fund
)
if errorlevel 1 (
  echo [HATA] npm install sirasinda hata olustu. Internet baglantinizi kontrol edin.
  pause
  exit /b 1
)

echo.
echo [2/5] Program derleniyor (npm run build)...
call npm run build
if errorlevel 1 (
  echo [HATA] Derleme sirasinda hata olustu.
  echo        Node.js surumunuz eski ise https://nodejs.org adresinden guncel LTS surumunu kurup tekrar deneyin.
  pause
  exit /b 1
)

echo.
echo [3/5] Windows Guvenlik Duvari (Port 3000) ayarlaniyor...
netsh advfirewall firewall delete rule name="Eyupogullari Motor Servis (Port 3000)" >nul 2>nul
netsh advfirewall firewall add rule name="Eyupogullari Motor Servis (Port 3000)" dir=in action=allow protocol=TCP localport=3000 >nul 2>nul
if errorlevel 1 (
  echo [BILGI] Guvenlik duvari kurali eklemek icin yonetici izni gerekebilir.
  echo         Telefonlar baglanamazsa bu dosyaya sag tiklayip "Yonetici olarak calistir" secin.
) else (
  echo         Port 3000 dukkan Wi-Fi agindaki telefon ve tabletlere acildi.
)

echo.
echo [4/5] Bilgisayar acilisinda otomatik calisma (Baslangic) kuruluyor...
set "STARTUP_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "STARTUP_VBS=%STARTUP_DIR%\EyupogullariMotorServis.vbs"
(
  echo Set WshShell = CreateObject("WScript.Shell"^)
  echo WshShell.CurrentDirectory = "%APP_DIR%"
  echo WshShell.Run "wscript.exe ""%APP_DIR%\kurulum\ArkaPlan-Calistir.vbs""", 0, False
) > "%STARTUP_VBS%"

set "DESKTOP_DIR=%USERPROFILE%\Desktop"
for /f "usebackq delims=" %%D in (`powershell -NoProfile -Command "[Environment]::GetFolderPath('Desktop')" 2^>nul`) do (
  if exist "%%D" set "DESKTOP_DIR=%%D"
)
set "DESKTOP_LNK=%DESKTOP_DIR%\EYUPOGULLARI MOTORSIKLET.cmd"
(
  echo @echo off
  echo set "EDGE=%%ProgramFiles(x86)%%\Microsoft\Edge\Application\msedge.exe"
  echo if not exist "%%EDGE%%" set "EDGE=%%ProgramFiles%%\Microsoft\Edge\Application\msedge.exe"
  echo set "CHROME=%%ProgramFiles%%\Google\Chrome\Application\chrome.exe"
  echo if not exist "%%CHROME%%" set "CHROME=%%ProgramFiles(x86)%%\Google\Chrome\Application\chrome.exe"
  echo if exist "%%CHROME%%" ^(
  echo   start "" "%%CHROME%%" --app=http://localhost:3000
  echo ^) else if exist "%%EDGE%%" ^(
  echo   start "" "%%EDGE%%" --app=http://localhost:3000
  echo ^) else ^(
  echo   start "" "http://localhost:3000"
  echo ^)
) > "%DESKTOP_LNK%"

echo         Masaustu uygulama kisayolu ve Windows Baslangic servisi olusturuldu.

echo.
echo [5/5] Program arka planda surekli calisma modunda baslatiliyor...
if not exist "%APP_DIR%\data" mkdir "%APP_DIR%\data"
echo setup-locked > "%APP_DIR%\data\.setup-locked"
call "%APP_DIR%\kurulum\Durdur.bat" silent >nul 2>nul
timeout /t 1 /nobreak >nul
start "" wscript.exe "%APP_DIR%\kurulum\ArkaPlan-Calistir.vbs"
timeout /t 3 /nobreak >nul

echo.
echo ====================================================================
echo   KURULUM TAMAMLANDI!
echo   - Program arka planda surekli calisiyor (PC acilinca oto baslar).
echo   - Masaustundeki "EYUPOGULLARI MOTORSIKLET" kisayolundan acabilirsiniz.
echo   - PC ekraninda ESC tusuna basarak program penceresini kapatabilirsiniz.
echo   - Onemli: Ana PC uyku moduna gecerse telefon baglantisi kesilir;
echo     Windows Guc Ayarlarindan "Uyku: Hicbir zaman" seciniz.
echo ====================================================================
echo.
call "%DESKTOP_LNK%"
pause

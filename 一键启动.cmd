@echo off
setlocal
pushd "%~dp0" || exit /b 1
for /d %%D in (*) do if exist "%%D\src\Ledger.cs" (
    cd /d "%%D"
    goto found
)
if not exist "src\Ledger.cs" (
    echo Please extract all the files before opening this launcher.
    goto failed
)
:found
if /i "%~1"=="--build" goto build
if exist "Billens.exe" goto launch
:build
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" set "CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%CSC%" (
    echo The Windows .NET Framework compiler is missing. See README.md.
    goto failed
)
echo Preparing Billens for Windows...
"%CSC%" /codepage:65001 /nologo /target:winexe /out:Billens.exe /win32icon:src\jd.ico /optimize+ /reference:System.Web.Extensions.dll /reference:System.IO.Compression.dll /reference:System.Xml.Linq.dll /resource:src\index.html,index.html /resource:src\app.js,app.js /resource:src\season\cities.json,cities.json /resource:src\season\season.js,season.js /resource:src\style.css,style.css /resource:src\icons.js,icons.js /resource:src\art.svg,art.svg /reference:System.Drawing.dll /resource:src\appearance.js,appearance.js /resource:src\appearance.css,appearance.css src\Ledger.cs
if errorlevel 1 goto failed
if /i "%~1"=="--build" (
    popd
    exit /b 0
)
:launch
start "" "%CD%\Billens.exe"
if errorlevel 1 goto failed
popd
exit /b 0
:failed
echo Could not start Billens. Extract all files to a folder you can write to.
popd
if /i not "%~1"=="--build" pause
exit /b 1

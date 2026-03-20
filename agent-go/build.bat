@echo off
echo ==========================================
echo   CONSTRUINDO O AGENTE E INSTALADOR
echo ==========================================
echo.

echo [1/3] Compilando o Agente (RemotelyAgent.exe)...
go build -ldflags "-s -w -H windowsgui" -o "RemotelyAgent.exe" main.go
if %errorlevel% neq 0 (
    echo Erro ao compilar o agente.
    pause
    exit /b %errorlevel%
)

echo [2/3] Copiando agente para o diretorio do instalador...
copy /Y "RemotelyAgent.exe" "installer\RemotelyAgent.exe" >nul

echo [3/3] Compilando o Instalador (Setup_Remotely.exe)...
cd installer
go build -ldflags "-s -w -H windowsgui" -o "Setup_Remotely.exe" main.go
cd ..
if %errorlevel% neq 0 (
    echo Erro ao compilar o instalador.
    pause
    exit /b %errorlevel%
)

echo.
echo ==========================================
echo   CONCLUIDO COM SUCESSO!
echo   O seu instalador esta pronto em:
echo   agent-go\installer\Setup_Remotely.exe
echo ==========================================
pause

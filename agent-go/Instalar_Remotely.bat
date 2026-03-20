@echo off
:: ============================================================
::  Remotely Agent - Instalador Windows Classico
::  Instala em C:\RemotelyAgent e registra inicializacao
:: ============================================================

echo.
echo  ==========================================
echo    REMOTELY AGENT - Instalador v1.0
echo  ==========================================
echo.

:: Verificar permissoes de administrador
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo  AVISO: Execute este instalador como Administrador!
    echo  Clique com o botao direito -^> "Executar como administrador"
    pause
    exit /b 1
)

:: Definir diretorio de instalacao
set INSTALL_DIR=C:\RemotelyAgent
set EXE_NAME=RemotelyAgent.exe

echo  [1/4] Criando diretorio de instalacao: %INSTALL_DIR%
if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"

echo  [2/4] Copiando arquivos do agente...
copy /Y "%~dp0%EXE_NAME%" "%INSTALL_DIR%\%EXE_NAME%" >nul
if %errorLevel% neq 0 (
    echo  ERRO: Falha ao copiar o arquivo!
    pause
    exit /b 1
)

echo  [3/4] Registrando inicializacao automatica com o Windows...
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\Run" /v "RemotelyAgent" /t REG_SZ /d "%INSTALL_DIR%\%EXE_NAME%" /f >nul
if %errorLevel% neq 0 (
    echo  AVISO: Nao foi possivel registrar o inicio automatico.
)

echo  [4/4] Iniciando o agente remoto...
start "" "%INSTALL_DIR%\%EXE_NAME%"

echo.
echo  ==========================================
echo    Instalacao concluida com sucesso!
echo  ==========================================
echo.
echo  O agente Remotely esta rodando na bandeja
echo  do sistema (ao lado do relogio).
echo.
echo  Clique no icone azul na bandeja para ver
echo  seu Codigo de Acesso e Senha.
echo.
pause

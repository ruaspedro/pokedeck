@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Pokedeckt - setup
cd /d "%~dp0"

echo.
echo  ==============================================
echo    Pokedeckt - instalacao e inicializacao
echo  ==============================================
echo.
echo  O site e feito em HTML, CSS e JavaScript puros (sem build).
echo  A unica dependencia e o Python 3, usado como servidor local.
echo.

if not exist "index.html" (
  echo  [ERRO] index.html nao encontrado. Rode este arquivo de dentro da pasta do projeto.
  goto :fail
)

rem ---------- 1. Python 3 ----------
call :find_python
if defined PY goto :have_python

echo  [..] Python 3 nao encontrado. Instalando pelo winget...
where winget >nul 2>nul
if errorlevel 1 (
  echo  [ERRO] O winget nao esta disponivel neste Windows.
  goto :manual
)
winget install --exact --id Python.Python.3.12 --scope user --silent --accept-package-agreements --accept-source-agreements
call :find_python
if defined PY goto :have_python
echo  [ERRO] A instalacao automatica do Python nao funcionou.

:manual
echo.
echo  Instale o Python 3 manualmente em https://www.python.org/downloads/
echo  (marque "Add python.exe to PATH") e rode este setup.bat de novo.
start "" "https://www.python.org/downloads/"
goto :fail

:have_python
echo  [OK] Python 3 encontrado
echo       %PY%

rem ---------- 2. Internet (APIs, imagens das cartas e fontes) ----------
"%PY%" -c "import urllib.request as u; u.urlopen('https://api.tcgdex.net/v2/pt/sets', timeout=10)" >nul 2>nul
if errorlevel 1 (
  echo  [AVISO] Nao consegui acessar a API da TCGdex. O site precisa de internet
  echo          para buscar cartas, precos, imagens e fontes.
) else (
  echo  [OK] Acesso a internet e a API da TCGdex
)

rem ---------- 3. Porta livre ----------
set "PORT="
for %%p in (5500 5501 5502 8000 8080 8888) do (
  if not defined PORT (
    call :port_free %%p
    if not errorlevel 1 set "PORT=%%p"
  )
)
if not defined PORT (
  echo  [ERRO] Nenhuma porta livre entre 5500, 5501, 5502, 8000, 8080 e 8888.
  goto :fail
)
echo  [OK] Porta %PORT% livre
echo.
echo  Tudo pronto. Conta de teste: usuario "teste", senha "123".
echo.

rem ---------- 4. Iniciar ----------
choice /c SN /n /t 15 /d S /m "  Abrir o site agora? [S/N] "
if errorlevel 2 goto :done

start "Pokedeckt - servidor (feche esta janela para parar o site)" "%PY%" -m http.server %PORT% --bind 127.0.0.1
timeout /t 2 /nobreak >nul
start "" "http://localhost:%PORT%/"
echo.
echo  Site aberto em http://localhost:%PORT%/
echo  Para parar, feche a janela "Pokedeckt - servidor".
echo  Para abrir de novo depois, rode este setup.bat outra vez.

:done
echo.
pause
exit /b 0

:fail
echo.
pause
exit /b 1

rem ---------- Funcoes ----------

rem Procura um Python 3 de verdade (ignora o atalho da Microsoft Store) e guarda o caminho em PY.
:find_python
set "PY="
for %%c in (python python3) do (
  if not defined PY (
    for /f "delims=" %%p in ('%%c -c "import sys; sys.version_info >= (3, 7) and print(sys.executable)" 2^>nul') do set "PY=%%p"
  )
)
if not defined PY (
  for /f "delims=" %%p in ('py -3 -c "import sys; sys.version_info >= (3, 7) and print(sys.executable)" 2^>nul') do set "PY=%%p"
)
if not defined PY (
  for /d %%d in ("%LOCALAPPDATA%\Programs\Python\Python3*" "%ProgramFiles%\Python3*") do (
    if exist "%%~d\python.exe" set "PY=%%~d\python.exe"
  )
)
exit /b 0

rem Sai com 0 se a porta %1 estiver livre, 1 se estiver em uso.
:port_free
"%PY%" -c "import socket, sys; p = int(sys.argv[1]); c = socket.socket(); c.settimeout(0.5); busy = c.connect_ex(('127.0.0.1', p)) == 0; s = socket.socket(); sys.exit(1 if busy else s.bind(('127.0.0.1', p)))" %1 >nul 2>nul
exit /b %errorlevel%

@echo off
setlocal EnableExtensions

title GatePass Pro Launcher

set "ROOT_DIR=%~dp0"
if "%ROOT_DIR:~-1%"=="\" set "ROOT_DIR=%ROOT_DIR:~0,-1%"
set "BACKEND_DIR=%ROOT_DIR%\backend"
set "FRONTEND_DIR=%ROOT_DIR%\frontend"
set "BACKEND_URL=http://localhost:5000"
set "BACKEND_HEALTH_URL=http://localhost:5000/api/health"
set "FRONTEND_URL=http://localhost:5173"

echo ============================================================================
echo   GatePass Pro - Windows Desktop Launcher
echo ============================================================================
echo.

REM --- 1. Verify Node.js and npm ---
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js was not found in your system PATH.
    echo         Please install Node.js ^(v18 or later^) and restart Windows.
    echo.
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm was not found in your system PATH.
    echo         Please verify your Node.js installation includes npm.
    echo.
    pause
    exit /b 1
)

REM --- 2. Verify Project Folders, Dependencies, and .env ---
if not exist "%BACKEND_DIR%\package.json" (
    echo [ERROR] Backend project not found at:
    echo         "%BACKEND_DIR%"
    echo.
    pause
    exit /b 1
)

if not exist "%FRONTEND_DIR%\package.json" (
    echo [ERROR] Frontend project not found at:
    echo         "%FRONTEND_DIR%"
    echo.
    pause
    exit /b 1
)

if not exist "%BACKEND_DIR%\node_modules" (
    echo [ERROR] Backend dependencies are missing in "%BACKEND_DIR%\node_modules".
    echo         Open a terminal in "%BACKEND_DIR%" and run: npm install
    echo.
    pause
    exit /b 1
)

if not exist "%FRONTEND_DIR%\node_modules" (
    echo [ERROR] Frontend dependencies are missing in "%FRONTEND_DIR%\node_modules".
    echo         Open a terminal in "%FRONTEND_DIR%" and run: npm install
    echo.
    pause
    exit /b 1
)

if not exist "%BACKEND_DIR%\.env" (
    echo [ERROR] Missing backend configuration file: "%BACKEND_DIR%\.env"
    echo         Copy "%BACKEND_DIR%\.env.example" to "%BACKEND_DIR%\.env"
    echo         and configure your environment variables before starting.
    echo.
    pause
    exit /b 1
)

REM --- 3. Check MongoDB Service / Port 27017 ---
echo [1/4] Checking MongoDB database availability ^(127.0.0.1:27017^)...
call :check_tcp_port 127.0.0.1 27017
if not errorlevel 1 goto mongo_ready

echo [INFO] MongoDB is not responding yet. Attempting to start MongoDB service...
sc query MongoDB >nul 2>&1
if not errorlevel 1 net start MongoDB >nul 2>&1

set /a MONGO_TRIES=0
:wait_mongo
set /a MONGO_TRIES+=1
call :sleep_ms 1000
call :check_tcp_port 127.0.0.1 27017
if not errorlevel 1 goto mongo_ready
if %MONGO_TRIES% LSS 10 goto wait_mongo

echo.
echo [ERROR] Unable to connect to MongoDB on 127.0.0.1:27017.
echo.
echo How to fix:
echo   1. Open Windows Services ^(Win+R, type services.msc^) and start
echo      "MongoDB Server ^(MongoDB^)".
echo   2. Or run Command Prompt as Administrator and execute:
echo      net start MongoDB
echo   3. If Windows just restarted, wait a few seconds and try again.
echo.
pause
exit /b 1

:mongo_ready
echo [OK]   MongoDB is running and reachable on port 27017.

REM --- 4. Check / Start Backend (Port 5000) ---
echo.
echo [2/4] Checking Backend server ^(%BACKEND_URL%^)...
call :check_http "%BACKEND_HEALTH_URL%"
if not errorlevel 1 (
    echo [OK]   Backend server is already running. Skipping duplicate startup.
    goto backend_ready
)

call :check_localhost_port 5000
if not errorlevel 1 (
    echo.
    echo [ERROR] Port 5000 is already in use by another process that is not
    echo         responding cleanly at %BACKEND_HEALTH_URL%.
    echo         Please free port 5000 and launch GatePass Pro again.
    echo.
    pause
    exit /b 1
)

echo [INFO] Launching Backend terminal window ^(npm start^)...
start "GatePass Pro - Backend (Port 5000)" /D "%BACKEND_DIR%" cmd /k "npm start"

set /a BACKEND_TRIES=0
:wait_backend
set /a BACKEND_TRIES+=1
call :check_http "%BACKEND_HEALTH_URL%"
if not errorlevel 1 goto backend_ok
if %BACKEND_TRIES% GEQ 25 (
    echo.
    echo [ERROR] Backend server did not become ready within 25 seconds.
    echo         Check the "GatePass Pro - Backend ^(Port 5000^)" window for errors
    echo         ^(for example: MongoDB connection, missing .env keys, or port conflicts^).
    echo.
    pause
    exit /b 1
)
call :sleep_ms 1000
goto wait_backend

:backend_ok
echo [OK]   Backend server is ready at %BACKEND_URL%.
:backend_ready

REM --- 5. Check / Start Frontend (Port 5173) ---
echo.
echo [3/4] Checking Frontend server ^(%FRONTEND_URL%^)...
call :check_http "%FRONTEND_URL%"
if not errorlevel 1 (
    echo [OK]   Frontend server is already running. Skipping duplicate startup.
    goto frontend_ready
)

call :check_localhost_port 5173
if not errorlevel 1 (
    echo.
    echo [ERROR] Port 5173 is already in use by another process that is not
    echo         serving GatePass Pro. Please free port 5173 and try again.
    echo.
    pause
    exit /b 1
)

echo [INFO] Launching Frontend terminal window ^(npm run dev^)...
start "GatePass Pro - Frontend (Port 5173)" /D "%FRONTEND_DIR%" cmd /k "npm run dev"

set /a FRONTEND_TRIES=0
:wait_frontend
set /a FRONTEND_TRIES+=1
call :check_http "%FRONTEND_URL%"
if not errorlevel 1 goto frontend_ok
if %FRONTEND_TRIES% GEQ 30 (
    echo.
    echo [ERROR] Frontend server did not become ready within 30 seconds.
    echo         Check the "GatePass Pro - Frontend ^(Port 5173^)" window for Vite errors.
    echo.
    pause
    exit /b 1
)
call :sleep_ms 1000
goto wait_frontend

:frontend_ok
echo [OK]   Frontend server is ready at %FRONTEND_URL%.
:frontend_ready

REM --- 6. Open Default Browser ---
echo.
echo [4/4] Opening GatePass Pro in your default browser...
start "" "%FRONTEND_URL%"

echo.
echo ============================================================================
echo   GatePass Pro is running!
echo   - Frontend : %FRONTEND_URL%
echo   - Backend  : %BACKEND_URL%
echo   Keep the Backend and Frontend terminal windows open while using the app.
echo ============================================================================
call :sleep_ms 3000
exit /b 0

REM --- Helper: Sleep cleanly even when stdin is redirected ---
:sleep_ms
node -e "setTimeout(()=>process.exit(0),Number(process.argv[1])||1000);" "%~1" >nul 2>&1
exit /b 0

REM --- Helper: Check TCP port on specific host ---
:check_tcp_port
node -e "const net=require('net');const s=net.connect(Number(process.argv[2]),process.argv[1]);s.setTimeout(1500);s.on('connect',()=>{s.destroy();process.exit(0);});s.on('error',()=>process.exit(1));s.on('timeout',()=>{s.destroy();process.exit(1);});" "%~1" "%~2" >nul 2>&1
exit /b %errorlevel%

REM --- Helper: Check TCP port on IPv4 (127.0.0.1) or IPv6 (::1) localhost ---
:check_localhost_port
node -e "const net=require('net');const p=Number(process.argv[1]);const tryHost=(h)=>new Promise((res)=>{const s=net.connect(p,h);s.setTimeout(1000);s.on('connect',()=>{s.destroy();res(true);});s.on('error',()=>res(false));s.on('timeout',()=>{s.destroy();res(false);});});Promise.all([tryHost('127.0.0.1'),tryHost('::1')]).then(([a,b])=>process.exit((a||b)?0:1));" "%~1" >nul 2>&1
exit /b %errorlevel%

REM --- Helper: Check HTTP 2xx/3xx readiness ---
:check_http
node -e "fetch(process.argv[1],{signal:AbortSignal.timeout(2000)}).then((r)=>process.exit(r.ok?0:1)).catch(()=>process.exit(1));" "%~1" >nul 2>&1
exit /b %errorlevel%

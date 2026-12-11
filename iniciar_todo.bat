@echo off
echo ============================================
echo   Ruta Segura - Iniciando todos los servicios
echo ============================================

netstat -an | findstr ":3306" >nul
if errorlevel 1 (
    echo [AVISO] MySQL no parece estar escuchando en el puerto 3306.
    echo Inicia MySQL Server antes de usar el backend.
) else (
    echo [OK] MySQL detectado en el puerto 3306.
)

start "RutaSegura - Backend" cmd /k "cd /d %~dp0backend && venv\Scripts\python.exe manage.py runserver 0.0.0.0:8000"
start "RutaSegura - Frontend Web" cmd /k "cd /d %~dp0frontend && python -m http.server 5500 --bind 0.0.0.0"
start "RutaSegura - PWA Movil" cmd /k "cd /d %~dp0movil && python -m http.server 5501 --bind 0.0.0.0"

echo.
echo Servicios lanzados en 3 ventanas:
echo   Backend:      http://127.0.0.1:8000/api/
echo   Frontend Web: http://127.0.0.1:5500/index.html
echo   PWA Movil:    http://127.0.0.1:5501/
echo.
pause

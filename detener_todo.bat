@echo off
echo ============================================
echo   Ruta Segura - Deteniendo servicios
echo ============================================

taskkill /FI "WINDOWTITLE eq RutaSegura - Backend*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq RutaSegura - Frontend Web*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq RutaSegura - PWA Movil*" /T /F >nul 2>&1

echo Servicios detenidos.
pause

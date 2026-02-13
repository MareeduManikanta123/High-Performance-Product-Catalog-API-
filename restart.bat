@echo off
echo ========================================
echo  RESTARTING API WITH 50 PRODUCTS
echo ========================================
echo.

cd /d "M:\GPP_work\GPP\High-Performance Product Catalog API"

echo Stopping containers...
docker-compose down

echo.
echo Building and starting containers...
docker-compose up --build -d

echo.
echo Waiting for services to start (20 seconds)...
timeout /t 20 /nobreak > nul

echo.
echo Testing API...
curl http://localhost:3001/api/products

echo.
echo ========================================
echo  DONE! Open http://localhost:3001
echo ========================================
pause

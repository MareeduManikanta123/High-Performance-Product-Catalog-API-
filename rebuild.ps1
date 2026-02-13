# Rebuild and restart containers with 50 products
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host " REBUILDING API WITH 50 PRODUCTS" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

Set-Location "M:\GPP_work\GPP\High-Performance Product Catalog API"

Write-Host "Stopping containers..." -ForegroundColor Yellow
docker-compose down 2>&1 | Out-Null

Write-Host "Rebuilding and starting containers..." -ForegroundColor Yellow
docker-compose up --build -d

Write-Host "`nWaiting for services to start (25 seconds)..." -ForegroundColor Yellow
Start-Sleep -Seconds 25

Write-Host "`nTesting API..." -ForegroundColor Green
try {
    $result = Invoke-RestMethod -Uri "http://localhost:3001/api/products" -Method Get
    Write-Host "SUCCESS! Total Products: $($result.count)" -ForegroundColor Green
    Write-Host "Total Pages: $($result.totalPages)" -ForegroundColor Green
} catch {
    Write-Host "Error: $_" -ForegroundColor Red
}

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host " DONE! Open: http://localhost:3001" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

Read-Host "Press Enter to exit"

Write-Host "Starting BriefReady (Backend + Frontend)..." -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd backend; python -m uvicorn app.main:app --reload --port 8000"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd frontend; npm run dev"

Write-Host "Backend API:  http://localhost:8000/docs" -ForegroundColor Green
Write-Host "Frontend App: http://localhost:5173" -ForegroundColor Green

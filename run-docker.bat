@echo off
rem Newzello: build and run the whole system in Docker, then run checks.
rem All output goes to docker-results.txt next to this file.
cd /d "%~dp0"
set LOG=docker-results.txt
set NET=newzello_default
set GW=http://gateway:4000/graphql
set NODE=docker run --rm --network %NET% -v "%cd%\scripts:/s" -e GATEWAY_URL=%GW% node:22-alpine
echo Newzello Docker run %date% %time% > %LOG%
echo Running, this takes a few minutes. Progress goes to %LOG%.
docker version >> %LOG% 2>&1
echo. >> %LOG% & echo == build and start == >> %LOG%
docker compose -p newzello up --build -d >> %LOG% 2>&1
if errorlevel 1 (echo BUILD FAILED >> %LOG% & echo Build failed, see %LOG% & pause & exit /b 1)
timeout /t 25 /nobreak > nul
docker compose -p newzello ps >> %LOG% 2>&1
echo. >> %LOG% & echo == e2e == >> %LOG%
%NODE% node /s/e2e.mjs >> %LOG% 2>&1
echo. >> %LOG% & echo == ratelimit (default limits) == >> %LOG%
%NODE% node /s/loadtest.mjs ratelimit >> %LOG% 2>&1
echo. >> %LOG% & echo == restart gateway with raised limits == >> %LOG%
set RATE_CAPACITY=100000
set RATE_REFILL=100000
docker compose -p newzello up -d gateway >> %LOG% 2>&1
timeout /t 10 /nobreak > nul
echo. >> %LOG% & echo == catalog 100 rps == >> %LOG%
docker run --rm --network %NET% -v "%cd%\scripts:/s" -e GATEWAY_URL=%GW% -e RATE=100 -e SECONDS=30 node:22-alpine node /s/loadtest.mjs catalog >> %LOG% 2>&1
echo. >> %LOG% & echo == order 20 clients == >> %LOG%
docker run --rm --network %NET% -v "%cd%\scripts:/s" -e GATEWAY_URL=%GW% -e CLIENTS=20 -e ROUNDS=10 node:22-alpine node /s/loadtest.mjs order >> %LOG% 2>&1
echo. >> %LOG% & echo == billing down == >> %LOG%
docker compose -p newzello stop billing-service >> %LOG% 2>&1
docker run --rm --network %NET% -v "%cd%\scripts:/s" -e GATEWAY_URL=%GW% -e RATE=20 -e SECONDS=5 node:22-alpine node /s/loadtest.mjs catalog >> %LOG% 2>&1
docker compose -p newzello start billing-service >> %LOG% 2>&1
echo. >> %LOG% & echo == mongo databases == >> %LOG%
docker compose -p newzello exec -T mongo mongosh --quiet --eval "db.adminCommand('listDatabases').databases.forEach(d=>print(d.name))" >> %LOG% 2>&1
docker compose -p newzello images >> %LOG% 2>&1
echo DONE >> %LOG%
echo Done. The app is running at http://localhost:8080
pause

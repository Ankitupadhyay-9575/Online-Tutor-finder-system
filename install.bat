@echo off
echo ========================================
echo    Tutor Finder System Installation
echo ========================================
echo.

echo Installing root dependencies...
call npm install

echo.
echo Installing server dependencies...
cd server
call npm install
cd ..

echo.
echo Installing client dependencies...
cd client
call npm install
cd ..

echo.
echo ========================================
echo    Installation Complete!
echo ========================================
echo.
echo Next steps:
echo 1. Copy server/env.example to server/.env
echo 2. Update the .env file with your configuration
echo 3. Start MongoDB service
echo 4. Run: npm run dev
echo.
echo For more information, see README.md
pause


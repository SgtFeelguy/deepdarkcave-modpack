@echo off
chcp 65001 >nul
echo [1/3] Обновление индекса Packwiz...
packwiz.exe refresh

echo [2/3] Добавление изменений...
git add .
git commit -m "Обновление сборки"

echo [3/3] Отправка на GitHub...
git push --force

echo.
echo Готово! Обновление опубликовано на GitHub.
pause

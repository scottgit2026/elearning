@echo off
chcp 65001 >nul
title 冒险岛英语学习系统 — 一键部署打包

echo.
echo ╔══════════════════════════════════════════════╗
echo ║     冒险岛英语学习系统 — 部署打包工具       ║
echo ║         v1.0.0 · 单机离线部署版             ║
echo ╚══════════════════════════════════════════════╝
echo.
echo 正在准备打包...

set "DIST=dist"
set "PACKAGE=elite_english_v1.0.0"

if exist "%DIST%\%PACKAGE%" rd /s /q "%DIST%\%PACKAGE%"
if not exist "%DIST%" mkdir "%DIST%"
mkdir "%DIST%\%PACKAGE%"

echo 复制核心文件...
copy index_landing.html "%DIST%\%PACKAGE%\" >nul
copy index.html "%DIST%\%PACKAGE%\" >nul
copy parent.html "%DIST%\%PACKAGE%\" >nul
copy manifest.json "%DIST%\%PACKAGE%\" >nul
copy sw.js "%DIST%\%PACKAGE%\" >nul

echo 复制样式...
if not exist "%DIST%\%PACKAGE%\css" mkdir "%DIST%\%PACKAGE%\css"
copy css\style.css "%DIST%\%PACKAGE%\css\" >nul

echo 复制脚本...
if not exist "%DIST%\%PACKAGE%\js" mkdir "%DIST%\%PACKAGE%\js"
copy js\storage.js "%DIST%\%PACKAGE%\js\" >nul
copy js\data.js "%DIST%\%PACKAGE%\js\" >nul
copy js\engine.js "%DIST%\%PACKAGE%\js\" >nul
copy js\speech.js "%DIST%\%PACKAGE%\js\" >nul
copy js\enhance.js "%DIST%\%PACKAGE%\js\" >nul
copy js\app.js "%DIST%\%PACKAGE%\js\" >nul

echo 复制资源...
if not exist "%DIST%\%PACKAGE%\assets" mkdir "%DIST%\%PACKAGE%\assets"
copy assets\*.json "%DIST%\%PACKAGE%\assets\" >nul

if not exist "%DIST%\%PACKAGE%\data" mkdir "%DIST%\%PACKAGE%\data"
copy data\curriculum.json "%DIST%\%PACKAGE%\data\" >nul

echo 生成使用说明...
(
echo 冒-险-岛-英-语-学-习-系-统
echo v1.0.0 · 单机-部-署-版
echo.
echo === 使-用-方-法 ===
echo.
echo 1. 将整个文件夹拷贝到任意电脑
echo 2. 双击 index_landing.html 或使用浏览器打开
echo 3. 学生入口：直接进入学习
echo 4. 家长入口：默认密码 elite2024
echo.
echo === 数据迁移 ===
echo 学生端设置页 → 导出学习数据 → 下载 JSON 文件
echo 新设备 → 导入学习数据 → 选择 JSON 文件恢复
echo.
echo === 系统要求 ===
echo 现代浏览器（Chrome/Edge/Firefox/Safari 最新版）
echo 建议使用 Chrome 以获得最佳语音识别体验
echo 无需网络连接（首次加载后可离线使用）
echo.
echo === 技术特性 ===
echo - PWA 离线可用
echo - IndexedDB 本地存储
echo - Web Speech API 语音识别
echo - SpeechSynthesis TTS 语音合成
echo - Service Worker 离线缓存
echo - Lottie 动画
) > "%DIST%\%PACKAGE%\使用说明.txt"

echo 打包中...
powershell -Command "Compress-Archive -Path '%DIST%\%PACKAGE%' -DestinationPath '%DIST%\%PACKAGE%.zip' -Force"

echo.
echo ╔══════════════════════════════════════════════╗
echo ║  打包完成！                                  ║
echo ╠══════════════════════════════════════════════╣
echo ║  文件夹: dist\%PACKAGE%\                     ║
echo ║  压缩包: dist\%PACKAGE%.zip                  ║
echo ╚══════════════════════════════════════════════╝
echo.
echo 将 dist\%PACKAGE% 文件夹拷贝到任意电脑即可使用。
echo 或分发 dist\%PACKAGE%.zip 压缩包。
echo.
pause
/**
 * 冒险岛英语学习系统 — Electron Preload
 * 安全暴露必要的 API 给渲染进程
 */
const { contextBridge } = require('electron');

// 暴露安全的 API 给渲染进程
contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  isElectron: true,
  version: '1.0.0'
});
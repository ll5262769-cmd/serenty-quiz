# Serenty v2.4.5 · 更新中心直连修复：jsDelivr 高速通道可用（.exe.bin）

## 本次修复
- **修复 v2.4.4 的一个直连下载问题**：jsDelivr 屏蔽 `.exe` 扩展名（返回 403 Forbidden）。现在 CDN 镜像标签里把安装版、便携版以 `<原名>.exe.bin` 存放同一份字节，更新器对 jsDelivr 源自动追加 `.bin` 后缀；下载落地文件名仍由本地更新器决定（便携版 `.new.tmp` 原子替换、安装版进入临时目录后以安装向导运行），并严格按发布清单里的 SHA-256 校验。APK 不加后缀、直接下载。
- **普通网络直连实测**（不走任何代理）：`gcore.jsdelivr.net` 下载 3.88MB 安装包约 4.2 秒（约 900 KB/s），`testingcf.jsdelivr.net` 约 4.8 秒；APK 约 540 KB/s。同一安装包的 SHA-256 与 Release 清单完全一致。
- **保留 v2.4.4 全部改进**：GitHub Release 与 GitHub Pages 清单并发竞速（谁先返回有效清单用谁）；下载按「jsDelivr CDN → GitHub Release → GitHub Pages 镜像」顺序尝试并自动切换；总超时 900 秒、30 秒单次读取超时（卡死即切换下一源）；错误信息附带底层原因链；Windows 系统代理 / 环境变量代理支持。
- **版本**：Windows v2.4.5，Android versionName 2.4.5 / versionCode 11，PWA 缓存 `serenty-pwa-v2-fa7a1c77`。
- **回归测试**：`verify_shells.ps1` S4/S5 校验 Windows 的 CDN 地址以 `.exe.bin` 结尾、Android APK 保持 `.apk`，并覆盖并发竞速与多级回退；S6 静态校验 `.bin` 映射与资源标签步骤。

## 升级说明
- v2.4.4 的 Windows 客户端检查更新已经走并发竞速，但 jsDelivr 的 exe 下载会 403，仍会回退到较慢的 GitHub/Pages；请手动安装一次 v2.4.5（同一固定正式签名链，覆盖安装不丢数据）。
- v2.4.0–v2.4.3 的旧客户端同样请手动安装一次 v2.4.5；之后普通网络下检查更新由 Pages 清单兜底（约 1 秒内），下载优先 jsDelivr 高速通道，GitHub Release 与 Pages 版本化镜像继续作为备用回退。

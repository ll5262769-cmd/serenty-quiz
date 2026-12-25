# Serenty · 三合一专业课离线刷题

Windows 桌面端、Android 原生 WebView 应用与 iPhone PWA 三端同源的离线刷题软件。内置三门严格隔离的专业课，共 **622 道题**，全部带三段式教学解析。

| 课程 | 题量 |
| --- | ---: |
| 高电压绝缘技术 | 225 |
| 电力工程 | 125 |
| 电工材料基础 | 272 |

## 立即使用

| 平台 | 推荐方式 |
| --- | --- |
| iPhone / iPad | 用 Safari 打开 **[Serenty PWA](https://ll5262769-cmd.github.io/serenty-quiz/)**，等待离线缓存完成后点「分享 → 添加到主屏幕」 |
| Windows 10 / 11 | 从 **[v1.0.0 发布页](https://github.com/ll5262769-cmd/serenty-quiz/releases/tag/v1.0.0)** 下载 `Serenty_1.0.0_x64-setup.exe` 安装，或下载 `Serenty-Windows-Portable.exe` 免安装运行 |
| Android 7.0+ | 从发布页下载 `Serenty-Android.apk`，传到手机后允许「安装未知应用」并安装 |
| 任意电脑，离线备用 | 下载单文件 `Serenty_三合一专业课刷题.html`，双击即可在浏览器中使用 |

离线 PWA 压缩包、源码工程压缩包、完整安装说明与校验值同样附在发布页。GitHub Release 会把含中文的附件名转为纯英文（`Serenty_iPhone_PWA_Offline.zip`、`Serenty_Offline_Quiz.html`、`Serenty_Source_and_Cloud_Build.zip`、`Serenty_Installation_Guide.md`），内容不变；本机与 Google Drive 发布包保留中文名。详细步骤见 **[三端安装与使用指南](README_三端打包与使用指南.md)**。

## 功能

- **三端独立离线**：内嵌题库与资源，不依赖在线接口；断网、飞行模式可继续刷题。
- **双主题图标联动**：日间「暖纸星仪」/ 夜间「暗曜赤铜」，窗口图标、PWA 主屏图标与 Android 图标随主题适配。
- **做题反馈**：2.6 秒「做题王」星核粒子开屏（轻触跳过）、答对切题粒子消散、连对燃力反馈、星标与挖空微星。
- **三段式教学解析**：直觉类比 → 推导/踩分点 → 易错提醒，答后展开。
- **学习工具**：错题本、重测轮次、答题卡、筛选、全局搜索、速查口诀与计算题图示。
- **跨设备迁移**：`UQZ1:` 进度码支持智能合并，兼容旧版 `HVI1:` / `PS1:` / `EM1:`。
- **本地优先**：无账号系统；进度保存在本机，Windows 可把数据目录切换到 Google Drive / OneDrive 同步盘。
- **Windows 运行说明**：标准安装包会安装到纯英文的 `%LOCALAPPDATA%\Serenty`；免安装版请先移到纯英文、无空格的目录（如 `D:\Serenty\`）再双击，避免 WebView2 在中文启动路径下崩溃。

## 仓库结构

```text
.github/workflows/        三端云端编译 + GitHub Pages 发布
src/                      前端源码（核心逻辑、粒子、样式、界面）
courses/                  三门课程 JSON 题库
shells/desktop-tauri/     Tauri 2 Windows 壳
shells/android-webview/   Kotlin + WebView Android 壳
dist/                     已构建的单文件 HTML、PWA 静态包
scripts/build.ps1         本地重建全部前端产物与压缩包
scripts/verify_shells.ps1 PWA / 双壳桥接 / 归档完整性验证
```

## 自动构建

推送 `main` 或手动运行 `.github/workflows/build-three-platforms.yml`，GitHub Actions 会并行生成：

1. `Windows-Tauri-EXE`：`Serenty-Windows-Portable.exe` 与 NSIS 安装包。
2. `Android-Kotlin-APK`：`Serenty-Android.apk`（debug 签名，可直接侧载）。
3. `Serenty-iPhone-PWA`：PWA 离线静态包。

`deploy-iphone-pwa.yml` 在 `dist/pwa/**` 变化或手动触发时，把 PWA 部署到 GitHub Pages。

本地重建（Windows PowerShell 5.1+）：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\verify_shells.ps1
```

本地构建输出位于 `dist\release\`；若检测到已挂载的 Google Drive（`G:\我的云端硬盘`），也会同步更新其中的交接文件。

## 产物校验

发布页附带 `SHA256SUMS.txt`。下载后可在 PowerShell 中核对：

```powershell
Get-FileHash .\Serenty_1.0.0_x64-setup.exe -Algorithm SHA256
Get-Content .\SHA256SUMS.txt
```

Windows 与 Android 安装包未使用商业代码签名证书，首次安装时系统可能出现「未知发布者 / 未识别应用」提示。文件全部由本仓库的 GitHub Actions 从已提交源码构建，可对照校验值确认。

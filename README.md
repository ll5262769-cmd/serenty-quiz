# Serenty 2.2 · 校园与专业课离线工作台

**Serenty v2.2.0（精密光轨晶格）** 是面向高校学生的三端离线学习与校园工作台：Windows 桌面端、Android 原生 WebView 应用与 iPhone / iPad PWA 同源发布，另有零预设题库的通用高校纯净版单文件网页。

完整版内置哈尔滨理工大学三门严格隔离的专业课，共 **622 道题**，全部带三段式教学解析：

| 课程 | 题量 |
| --- | ---: |
| 高电压绝缘技术 | 225 |
| 电力工程 | 125 |
| 电工材料基础 | 272 |

## 立即使用

| 平台 | 推荐方式 |
| --- | --- |
| iPhone / iPad | 用 Safari 打开 **[Serenty PWA](https://ll5262769-cmd.github.io/serenty-quiz/)**，等待离线缓存完成后点「分享 → 添加到主屏幕」 |
| Windows 10 / 11 x64 | 从 **[最新发布页](https://github.com/ll5262769-cmd/serenty-quiz/releases/latest)** 下载 `Serenty_2.2.0_x64-setup.exe` 安装，或下载 `Serenty-Windows-Portable.exe` 免安装运行 |
| Android 7.0+ | 从发布页下载 `Serenty-Android.apk`，传到手机后允许「安装未知应用」并安装；覆盖安装保留原有进度 |
| 通用高校纯净版 | 下载 `Serenty_Generic_Clean.html`（本地文件名 `Serenty_通用高校纯净版.html`），零预设题库，可导入自己的课程包与 `.ics` 课表 |
| 完整版单文件离线备用 | 下载 `Serenty_Offline_Quiz.html`（本地文件名 `Serenty_三合一专业课刷题.html`），双击即可在浏览器中使用 |

> GitHub Release 会自动去除中文附件名的非 ASCII 字符，因此发布页使用纯英文名：`Serenty_iPhone_PWA_Offline.zip`、`Serenty_Offline_Quiz.html`、`Serenty_Generic_Clean.html`、`Serenty_Source_and_Cloud_Build.zip`、`Serenty_Installation_Guide.md`；本机交付包与源码目录保留中文名，内容完全相同。详细步骤见 **[三端安装与使用指南](README_三端打包与使用指南.md)**。

## v2.2.0 亮点

- **光轨晶格视觉升级**：示波点阵锁相开屏与 4K 立体徽章、悬停/轻划局部相位撕裂与轻点重组、44px/36px 正交微栅动态背景、赤铜游标刻度滑块与原地 DOM 更新。
- **一软两态**：默认哈理工模式（3D 新主楼、教务在线周课表/排考/空教室/评教）；可切通用高校模式（精密天球星仪「教务控制台」，导入 `.ics` 课表、手动增删课程与考试，全程离线）。
- **学习工作台**：622 题三段式教学解析、错题本、重测、答题卡、筛选、跨课程搜索、速查口诀、计算题图示、学习热力图、每日目标与固定启动空间。
- **课程管理**：内置课程也可安全删除（倒计时 + 完整课程名确认 + 12 秒撤销 + 重开恢复），支持分享导出 `*.course.json` 课程包。
- **双主题联动**：日间「暖纸星仪」/ 夜间「暗曜赤铜」，Windows 窗口图标、Android 桌面图标与 PWA 图标随主题适配。
- **跨设备进度**：`UQZ1:` 进度码智能合并，兼容旧版 `HVI1:` / `PS1:` / `EM1:`，覆盖安装不丢进度。
- **离线优先**：题库、解析、课表编辑与刷题记录均在本地；教务在线直连功能需要联网访问校园教务系统，登录信息保存在本机安全存储中。

### Windows 路径说明

标准安装包安装到纯英文的 `%LOCALAPPDATA%\Serenty`。便携版请放在纯英文、无空格的目录（如 `D:\Serenty\` 或默认下载目录）再双击；不要直接在含中文或特殊字符的目录中运行，以免 WebView2 在非 ASCII 启动路径下异常退出。

## 仓库结构

```text
.github/workflows/        三端云端编译 + GitHub Pages 发布
src/                      前端源码（刷题核心、校园/教务、粒子与样式、界面）
courses/                  三门课程 JSON 题库
shells/desktop-tauri/     Tauri 2 Windows 壳（系统主题、教务请求与本地安全存储）
shells/android-webview/   Kotlin + WebView Android 壳（含窗口安全区修复与校园代理）
dist/                     已构建的完整版/通用纯净版 HTML、PWA 静态包
scripts/build.ps1         本地重建前端、双壳资源与压缩包
scripts/verify_shells.ps1 PWA / 双壳桥接 / v2.2.0 / 归档完整性验证
scripts/verify_cdp.ps1    0–39 项全量浏览器回归与截图
```

## 自动构建

推送 `main` 或手动运行 `.github/workflows/build-three-platforms.yml`，GitHub Actions 会并行生成：

1. `Windows-Tauri-EXE`：`Serenty-Windows-Portable.exe` 与 `Serenty_2.2.0_x64-setup.exe`。
2. `Android-Kotlin-APK`：`Serenty-Android.apk`（versionCode 4 / versionName 2.2.0，debug 签名，可直接侧载）。
3. `Serenty-iPhone-PWA`：PWA 离线静态包。

`deploy-iphone-pwa.yml` 在 `dist/pwa/**` 变化或手动触发时，自动部署到 GitHub Pages。

### 本地重建与验证（Windows PowerShell 5.1+）

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\verify_shells.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\verify_cdp.ps1
```

`build.ps1` 默认只写本地 `dist\` 与 Windows / Android 壳层资源，不触碰 Google Drive；确需镜像时显式传入 `-SyncDrive`。本地产物包括：

- `dist\Serenty_三合一专业课刷题.html`（完整版，622 题）
- `dist\Serenty_通用高校纯净版.html`（通用高校模式，零预设题库）
- `dist\pwa\` 与 `dist\Serenty_iPhone_PWA离线包.zip`（缓存 `serenty-pwa-v2-e41b62d1`）
- `dist\Serenty_三端源码与云端打包工程.zip`（不含嵌套压缩包与本地产物）

## 产物校验

发布页附带 `SHA256SUMS.txt`。下载后可在 PowerShell 中核对：

```powershell
Get-FileHash .\Serenty_2.2.0_x64-setup.exe -Algorithm SHA256
Get-Content .\SHA256SUMS.txt
```

Windows 与 Android 安装包未使用商业代码签名证书，首次安装时系统可能出现「未知发布者 / 未识别应用」提示。Android 包为 debug 签名；文件全部由本仓库的 GitHub Actions 从已提交源码构建，可对照发布页校验值确认。

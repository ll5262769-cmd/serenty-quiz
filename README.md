# Serenty 2.3 · 校园与专业课离线工作台

**Serenty v2.3.0** 是面向高校学生的三端离线学习与校园工作台：Windows 桌面端、Android 原生 WebView 应用与 iPhone / iPad PWA 同源发布，另有零预设题库的通用高校纯净版单文件网页。

完整版内置哈尔滨理工大学三门严格隔离的专业课，共 **622 道题**（已通过逐题校验：`errors=0`、`warnings=0`），全部带三段式教学解析：

| 课程 | 题量 |
| --- | ---: |
| 高电压绝缘技术 | 225 |
| 电力工程 | 125 |
| 电工材料基础 | 272 |

## 立即使用

| 平台 | 推荐方式 |
| --- | --- |
| iPhone / iPad | 用 Safari 打开 **[Serenty PWA](https://ll5262769-cmd.github.io/serenty-quiz/)**，等待离线缓存完成后点「分享 → 添加到主屏幕」 |
| Windows 10 / 11 x64 | 从 **[最新发布页](https://github.com/ll5262769-cmd/serenty-quiz/releases/latest)** 下载 `Serenty_2.3.0_x64-setup.exe` 安装，或下载 `Serenty-Windows-Portable.exe` 免安装运行 |
| Android 7.0+ | 从发布页下载 `Serenty-Android.apk`（versionCode 5 / versionName 2.3.0），传到手机后允许「安装未知应用」并安装；覆盖安装保留原有进度 |
| 通用高校纯净版 | 下载 `Serenty_Generic_Clean.html`（本地文件名 `Serenty_通用高校纯净版.html`），零预设题库，可导入自己的课程包与 `.ics` 课表 |
| 完整版单文件离线备用 | 下载 `Serenty_Offline_Quiz.html`（本地文件名 `Serenty_三合一专业课刷题.html`），双击即可在浏览器中使用 |

> GitHub Release 会自动去除中文附件名的非 ASCII 字符，因此发布页使用纯英文名：`Serenty_iPhone_PWA_Offline.zip`、`Serenty_Offline_Quiz.html`、`Serenty_Generic_Clean.html`、`Serenty_Source_and_Cloud_Build.zip`、`Serenty_Installation_Guide.md`；本机交付包与源码目录保留中文名，内容完全相同。详细步骤见 **[三端安装与使用指南](README_三端打包与使用指南.md)**。

## v2.3.0 更新亮点

- **Twilight Veil 晨昏过渡**：日夜切换加入日落 / 日出纱幕动画，过渡期间动态背景持续运行不冻结；品牌锁标撕裂效果补齐 PAD 留白与指针清理。
- **3D 哈理工主楼俯视投影修正**：航空俯视视角下屋顶与地面的高低、前后关系正确，校园门户文字与模型仍保持零重叠。
- **持久学习工具条**：`#study-toolbar` 刷题模式切换采用同节点原位滑动，列表说明支持折叠展开，切题不再重建控件。
- **三级掌握度与学习闭环**：新增三级掌握度色阶（答对 +1、答错 -2，可跨零）、赤铜火焰徽章、本轮待办轮次、撤回上一题与循环刷题提示。
- **移动端工作台抽屉**：390px / 360px 竖屏新增左侧学习工作台抽屉、答题卡掌握度图例与返回键关闭；移除重复图钉按钮，全程零横向溢出。
- **分级按住确认、打印预览与设置吸顶锚点**：危险操作按等级确认，新增打印预览，设置面板三段式吸顶导航。
- **教务与诊断增强**：空教室表格解析更稳健，诊断摘要自动脱敏，往年试卷折叠展示。
- **v2.2 精密光轨晶格延续**：示波点阵锁相开屏、4K 立体徽章、品牌相位撕裂、44px/36px 正交微栅背景、赤铜游标刻度滑块、一软两态（哈理工 / 通用高校）与跨课程搜索全部保留。
- **离线优先**：题库、解析、课表编辑与刷题记录均在本地；教务在线直连功能需要联网访问校园教务系统，登录信息保存在本机安全存储中。

### Windows 路径说明

标准安装包安装到纯英文的 `%LOCALAPPDATA%\Serenty`。便携版请放在纯英文、无空格的目录（如 `D:\Serenty\` 或默认下载目录）再双击；不要直接在含中文或特殊字符的目录中运行，以免 WebView2 在非 ASCII 启动路径下异常退出。

## 仓库结构

```text
.github/workflows/        三端云端编译 + GitHub Pages 发布
src/                      前端源码（刷题核心、校园/教务、粒子与样式、界面）
courses/                  三门课程 JSON 题库（v2.3.0 已逐题审计）
shells/desktop-tauri/     Tauri 2 Windows 壳（系统主题、教务请求、原子落盘与本地安全存储）
shells/android-webview/   Kotlin + WebView Android 壳（安全区、校园代理、触感反馈）
dist/                     已构建的完整版/通用纯净版 HTML、PWA 静态包
scripts/build.ps1         本地重建前端、双壳资源与压缩包
scripts/verify_shells.ps1 PWA / 双壳桥接 / v2.3.0 / 归档完整性验证
scripts/verify_cdp.ps1    0–47 项全量浏览器回归与截图
```

## 自动构建

推送 `main` 或手动运行 `.github/workflows/build-three-platforms.yml`，GitHub Actions 会并行生成：

1. `Windows-Tauri-EXE`：`Serenty-Windows-Portable.exe` 与 `Serenty_2.3.0_x64-setup.exe`。
2. `Android-Kotlin-APK`：`Serenty-Android.apk`（versionCode 5 / versionName 2.3.0，debug 签名，可直接侧载）。
3. `Serenty-iPhone-PWA`：PWA 离线静态包。

`deploy-iphone-pwa.yml` 在 `dist/pwa/**` 变化或手动触发时，自动部署到 GitHub Pages。

### 本地重建与验证（Windows PowerShell 5.1+）

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\verify_shells.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\verify_cdp.ps1
```

`build.ps1` 默认只写本地 `dist\` 与 Windows / Android 壳层资源，不触碰 Google Drive；确需镜像时显式传入 `-SyncDrive`。本地产物包括：

- `dist\Serenty_三合一专业课刷题.html`（完整版，622 题，SHA-256 `3CCC3D399F31B2EC9633E8A11CBC37FDB7336B6804EECB972DB23B9A9E8EFFAD`）
- `dist\Serenty_通用高校纯净版.html`（通用高校模式，零预设题库）
- `dist\pwa\` 与 `dist\Serenty_iPhone_PWA离线包.zip`（缓存 `serenty-pwa-v2-0fad58d0`）
- `dist\Serenty_三端源码与云端打包工程.zip`（不含 `.git`、旧产物或嵌套压缩包）

## 产物校验

发布页附带 `SHA256SUMS.txt`。下载后可在 PowerShell 中核对：

```powershell
Get-FileHash .\Serenty_2.3.0_x64-setup.exe -Algorithm SHA256
Get-Content .\SHA256SUMS.txt
```

Windows 与 Android 安装包未使用商业代码签名证书，首次安装时系统可能出现「未知发布者 / 未识别应用」提示。Android 包为 debug 签名；文件全部由本仓库的 GitHub Actions 从已提交源码构建，可对照发布页校验值确认。

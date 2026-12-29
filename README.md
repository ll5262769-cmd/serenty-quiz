# Serenty 2.4 · 校园与专业课离线工作台

**Serenty v2.4.2** 是面向高校学生的三端离线学习与校园工作台：Windows 桌面端、Android 固定正式签名 APK 与 iPhone / iPad PWA 同源发布，另有零预设题库的通用高校纯净版单文件网页。

完整版内置哈尔滨理工大学三门严格隔离的专业课，共 **622 道题**（逐题审计 `errors=0`、`warnings=0`），全部带三段式教学解析：

| 课程 | 题量 |
| --- | ---: |
| 高电压绝缘技术 | 225 |
| 电力工程 | 125 |
| 电工材料基础 | 272 |

## v2.4.2 重要修复：空教室恢复可用

- 教务的 `roomschedulequery.jsdo` 只是筛选表单页，向它回发 POST 只会拿回同一张表单（诊断中 `tableCount=2`、`matchedHeaderRow=-1`、`class=broken_tab`）。
- 现改为读取表单里的教学区、教学楼、教学周、星期，直接 POST **`roomschedule_week.jsdo`**（`room=-1`）获取整栋楼实时占用矩阵。
- 新增嵌套 `tr[id=trNNN]` 占用表解析：提取每间教室名与内层 11/12 小节表，识别红点 `●` 占用标记，并合并为 6 个大节供界面筛选；旧平面表格解析继续兼容。
- 「全部教学楼（分批）」自动跳过“请选择 / 全部”占位项。
- 回归测试模拟真实“表单回显 + 独立周占用接口 + 11 小节红点表”，并新增检查 57 精确验证占用格映射。

## 立即使用

| 平台 | 推荐方式 |
| --- | --- |
| iPhone / iPad | 用 Safari 打开 **[Serenty PWA](https://ll5262769-cmd.github.io/serenty-quiz/)**，等待离线缓存完成后点「分享 → 添加到主屏幕」 |
| Windows 10 / 11 x64 | 从 **[最新发布页](https://github.com/ll5262769-cmd/serenty-quiz/releases/latest)** 下载 `Serenty_2.4.2_x64-setup.exe`，或 `Serenty-Windows-Portable.exe`；应用内支持检测新版与一键更新 |
| Android 7.0+ | 下载 `Serenty-Android.apk`（固定正式签名，versionCode 8 / v2.4.2）。v2.4.x 可直接覆盖升级；v2.3.x debug 包请先整机备份 → 卸载 → 安装 → 恢复 |
| 通用高校纯净版 | `Serenty_Generic_Clean.html`（本地名 `Serenty_通用高校纯净版.html`），零预设题库，可导入课程包与 `.ics` 课表 |
| 完整版单文件离线备用 | `Serenty_Offline_Quiz.html`（本地名 `Serenty_三合一专业课刷题.html`） |

> GitHub Release 自动将含中文的附件显示为纯英文名；Windows 安装包、便携版、APK、`update-manifest.json`、`SHA256SUMS.txt` 名称不变。

## v2.4 系列功能

- **三端自主更新**：Windows 安装版 NSIS 静默更新、便携版原位替换 `.old` 后重启、Android 校验签名证书 SHA-256 与安装包哈希后唤起系统安装器、PWA 平滑切换新 Service Worker；更新前自动保存 `serenty-full-backup-v1` 整机快照，可跳过单版本。
- **安卓固定正式签名**：RSA 正式签名由 CI Secrets 注入并由 `apksigner verify` 核验；当前 versionCode 8 / versionName 2.4.2。
- **公式出版级排版**：高电压绝缘技术 158 处公式语义化（`.frac` 堆叠分式、`.sqrt`、`.phasor`、`.vec`、`.math-block`）。
- **双栏独立顺滑滚动**：题目列表与右侧答题卡独立滚动、不串动，点击题号保留侧栏位置。
- **整机备份一键恢复**：涵盖自导课程、全科进度、教务缓存与考试日程；桌面端原子落盘与备份文件、Android `fd.sync()` 加固。
- **复习工具**：错题本 Markdown / 打印附带解析、全科搜题范围与最近搜索、顽固错题 15 分钟冲刺卷、同日考完自动折叠、教务请求 0ms 取消。
- **一软两态**：哈理工模式（3D 新主楼、教务在线）与通用高校模式（天球星仪、`.ics` 导入、离线课表）。
- **离线优先**：刷题与本地课表不依赖网络；教务在线（课表 / 考试 / 空教室 / 评教）需联网并在本机安全保存登录态。

### Windows 路径说明

标准安装包安装到纯英文的 `%LOCALAPPDATA%\Serenty`。便携版请放在纯英文、无空格的目录（如 `D:\Serenty\` 或默认下载目录）再双击；不要直接在含中文或特殊字符的目录中运行旧版，以免 WebView2 在异常启动路径下退出。

## 自动构建与验证

推送 `main` 或手动运行 `.github/workflows/build-three-platforms.yml`：生成 `Windows-Tauri-EXE`、`Android-Kotlin-APK`（固定签名 Release）、`Serenty-iPhone-PWA`。推送 `v*.*.*` 标签时，`publish-release` 作业自动生成 `update-manifest.json`、校验清单并创建/更新 GitHub Release。`deploy-iphone-pwa.yml` 在 `dist/pwa/**` 更新时自动部署 Pages。

本地重建（Windows PowerShell 5.1+，默认只写本地 `dist\` 与壳层，不触碰 Google Drive）：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\verify_shells.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\verify_cdp.ps1
```

- `verify_shells.ps1`：S1–S6 壳层 / 固定签名 / 更新器 / PWA / 归档完整性。
- `verify_cdp.ps1`：0–57 全量浏览器回归，其中检查 32 验证实际调用 `roomschedule_week.jsdo`（`room=-1`），检查 57 验证 11 小节红点表到 6 大节的精确映射。
- 产物：`dist\Serenty_三合一专业课刷题.html`、`dist\Serenty_通用高校纯净版.html`、`dist\pwa\`（含 `pwa-version.json`）、PWA 与源码 ZIP。

## 产物校验

发布页附带 `SHA256SUMS.txt` 与 `update-manifest.json`，更新器会校验 SHA-256 / 签名证书指纹。Windows 与 Android 安装包未使用商业代码签名证书，系统首次安装可能提示未知发布者；Android 自 v2.4.0 起使用固定正式签名，后续版本可直接覆盖升级。

# Serenty 2.4 · 校园与专业课离线工作台

**Serenty v2.4.3** 是面向高校学生的三端离线学习与校园工作台：Windows 桌面端、Android 固定正式签名 APK 与 iPhone / iPad PWA 同源发布，另有零预设题库的通用高校纯净版单文件网页。

完整版内置哈尔滨理工大学三门严格隔离的专业课，共 **622 道题**（逐题审计 `errors=0`、`warnings=0`），全部带三段式教学解析：

| 课程 | 题量 |
| --- | ---: |
| 高电压绝缘技术 | 225 |
| 电力工程 | 125 |
| 电工材料基础 | 272 |

## v2.4.3 重要修复：更新中心支持代理与备用更新源

- **Windows 更新器支持代理**：reqwest 启用 `system-proxy`，并显式读取 `HTTPS_PROXY / ALL_PROXY / HTTP_PROXY` 环境变量与当前用户 Windows 系统代理（`ProxyEnable / ProxyServer`，兼容 `host:port` 与 `http=…;https=…` 写法）。Clash / Verge 等本地代理开启后，检查更新与下载安装包会自动走代理，不再直连 GitHub 超时。
- **GitHub Pages 备用更新源**：发布后 Pages 在 PWA 之外同步部署 `update-manifest.json` 与 `updates/<tag>/`（安装版、便携版、APK）。镜像清单中的下载地址全部指向 Pages 版本化路径，SHA-256 与 Release 完全一致。
- **检查与下载双源自动回退**：更新中心先请求 GitHub Release 清单，失败时自动改试 Pages 镜像清单；若 GitHub 清单可达但 GitHub 资产下载失败，会自动切换同一版本的 Pages 镜像资产重新下载并继续校验 SHA-256。Windows 与 Android 均生效，更新中心会标注「更新源：GitHub Pages 备用镜像」。
- **失败提示更清晰**：检查连接超时 8 秒、总超时 10 秒；两个源都不可达时提示检查网络、开启系统代理/加速器，或点击「发布页」手动下载。
- **版本**：Windows v2.4.3、Android versionName 2.4.3 / versionCode 9、PWA 缓存 `serenty-pwa-v2-259154f2`。
- **旧版用户注意**：v2.4.0–v2.4.2 的旧版客户端本身没有代理与镜像能力；若所在网络直连 GitHub 超时，旧版无法自动检测到 v2.4.3，请手动下载安装一次 v2.4.3（同一固定正式签名链，覆盖安装数据不丢），之后即可使用新的更新中心。

## v2.4.2 延续：空教室实时查询

- 直接 POST `roomschedule_week.jsdo`（`room=-1`）获取整栋楼实时占用矩阵；解析 `tr[id=trNNN]` 内层 11/12 小节表，识别红点 `●` 合并为 6 大节；「全部教学楼（分批）」自动跳过占位项。回归检查 32、57 持续覆盖。

## 立即使用

| 平台 | 推荐方式 |
| --- | --- |
| iPhone / iPad | 用 Safari 打开 **[Serenty PWA](https://ll5262769-cmd.github.io/serenty-quiz/)**，等待离线缓存完成后点「分享 → 添加到主屏幕」 |
| Windows 10 / 11 x64 | 从 **[最新发布页](https://github.com/ll5262769-cmd/serenty-quiz/releases/latest)** 下载 `Serenty_2.4.3_x64-setup.exe`，或 `Serenty-Windows-Portable.exe`；应用内支持检测新版与一键更新（GitHub 不可达时自动走 [Pages 镜像](https://ll5262769-cmd.github.io/serenty-quiz/update-manifest.json)） |
| Android 7.0+ | 下载 `Serenty-Android.apk`（固定正式签名，versionCode 9 / v2.4.3）。v2.4.x 可直接覆盖升级；v2.3.x debug 包请先整机备份 → 卸载 → 安装 → 恢复 |
| 通用高校纯净版 | `Serenty_Generic_Clean.html`（本地名 `Serenty_通用高校纯净版.html`），零预设题库，可导入课程包与 `.ics` 课表 |
| 完整版单文件离线备用 | `Serenty_Offline_Quiz.html`（本地名 `Serenty_三合一专业课刷题.html`） |

> GitHub Release 自动将含中文的附件显示为纯英文名；Windows 安装包、便携版、APK、`update-manifest.json`、`SHA256SUMS.txt` 名称不变。

## v2.4 系列功能

- **三端自主更新**：Windows 安装版 NSIS 静默更新、便携版原位替换 `.old` 后重启、Android 校验签名证书 SHA-256 与安装包哈希后唤起系统安装器、PWA 平滑切换新 Service Worker；更新前自动保存 `serenty-full-backup-v1` 整机快照，可跳过单版本。v2.4.3 起 Windows 支持系统/环境代理，所有平台支持 GitHub Pages 备用源与下载自动重试。
- **安卓固定正式签名**：RSA 正式签名由 CI Secrets 注入并由 `apksigner verify` 核验；当前 versionCode 9 / versionName 2.4.3。
- **公式出版级排版**：高电压绝缘技术 158 处公式语义化（`.frac` 堆叠分式、`.sqrt`、`.phasor`、`.vec`、`.math-block`）。
- **双栏独立顺滑滚动**：题目列表与右侧答题卡独立滚动、不串动，点击题号保留侧栏位置。
- **整机备份一键恢复**：涵盖自导课程、全科进度、教务缓存与考试日程；桌面端原子落盘与备份文件、Android `fd.sync()` 加固。
- **复习工具**：错题本 Markdown / 打印附带解析、全科搜题范围与最近搜索、顽固错题 15 分钟冲刺卷、同日考完自动折叠、教务请求 0ms 取消。
- **一软两态**：哈理工模式（3D 新主楼、教务在线）与通用高校模式（天球星仪、`.ics` 导入、离线课表）。
- **离线优先**：刷题与本地课表不依赖网络；教务在线（课表 / 考试 / 空教室 / 评教）需联网并在本机安全保存登录态。

### Windows 路径说明

标准安装包安装到纯英文的 `%LOCALAPPDATA%\Serenty`。便携版请放在纯英文、无空格的目录（如 `D:\Serenty\` 或默认下载目录）再双击；不要直接在含中文或特殊字符的目录中运行旧版，以免 WebView2 在异常启动路径下退出。

## 自动构建与验证

推送 `main` 或手动运行 `.github/workflows/build-three-platforms.yml`：生成 `Windows-Tauri-EXE`、`Android-Kotlin-APK`（固定签名 Release）、`Serenty-iPhone-PWA`。推送 `v*.*.*` 标签时，`publish-release` 作业自动生成 `update-manifest.json`、校验清单并创建/更新 GitHub Release，随后显式派发 `deploy-iphone-pwa.yml`（`--ref main`）；部署作业以最新 Release 资产组装 Pages 站点（PWA 根目录 + `update-manifest.json` + `updates/<tag>/` 镜像）并发布，确保 Pages 环境仅允许 `main` 分支部署的限制不会阻断发布。

本地重建（Windows PowerShell 5.1+，默认只写本地 `dist\` 与壳层，不触碰 Google Drive）：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\verify_shells.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\verify_cdp.ps1
```

- `verify_shells.ps1`：S1–S6 壳层 / 固定签名 / 更新器（含代理、镜像回退与下载重试）/ PWA / 归档完整性。
- `verify_cdp.ps1`：0–57 全量浏览器回归，其中检查 32 验证实际调用 `roomschedule_week.jsdo`（`room=-1`），检查 57 验证 11 小节红点表到 6 大节的精确映射。
- 产物：`dist\Serenty_三合一专业课刷题.html`、`dist\Serenty_通用高校纯净版.html`、`dist\pwa\`（含 `pwa-version.json`）、PWA 与源码 ZIP。

## 产物校验

发布页附带 `SHA256SUMS.txt` 与 `update-manifest.json`，更新器会校验 SHA-256 / 签名证书指纹；Pages 镜像清单与版本化资产提供相同的 SHA-256。Windows 与 Android 安装包未使用商业代码签名证书，系统首次安装可能提示未知发布者；Android 自 v2.4.0 起使用固定正式签名，后续版本可直接覆盖升级。

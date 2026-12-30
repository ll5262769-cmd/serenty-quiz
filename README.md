# Serenty 3.0 · 校园与专业课双端学术工作台

**Serenty v3.0.0** 是面向高校学生的 **Windows + Android 双端离线学习与校园工作台**，并同步生成零预设题库的通用高校纯净版单文件网页与完整版单文件离线网页（自 v3.0.0 起不再维护苹果端 / iPhone PWA）。

完整版内置哈尔滨理工大学三门严格隔离的专业课，共 **622 道题**（逐题审计 `errors=0`、`warnings=0`），全部带三段式教学解析：

| 课程 | 题量 |
| --- | ---: |
| 高电压绝缘技术 | 225 |
| 电力工程 | 125 |
| 电工材料基础 | 272 |

## v3.0.0 核心升级：五板块极简学术工作台

- **五大平权板块**：`今日` · `日程` · `刷题` · `成绩` · `教务`。桌面端（`≥960px`）左侧 `208px` 通透可折叠导航轨 + 课程色点直达，切入刷题自动折叠左轨保双栏空间，切回其余板块自动展开；移动端（`<960px`）统一收口至左上滑出抽屉；完整保留原精密光轨测绘晶格背景。
- **极简三层「今日」总览 & `≤45m` 顶栏微胶囊**：冷启动统一落入 `今日`（4 格平权细线速览、最多 3 条左竖线提要、折叠已上课时间轴与近期待办轻输入）；非首页距下节课 `≤45m` 时顶栏浮现第 2 级轻提醒微胶囊（`≤15m` 轻柔脉动），平时彻底隐身。
- **刷题双段微切复制胶囊（未配 Key 零干扰）**：全 6 大题型统一提供 **「带提问引导」（自动附带 `【我的误选】`）** ⇄ **「仅题目与选项」（纯净剥离提示词 / 答案 / 解析）**，一键秒复制且记忆偏好。
- **日程增强与实时自习推荐**：支持单周/单日临时调课覆盖（`add` / `replace` / `cancel`）、4 字段 DDL + 离线微信群通知正则解析、周表顶行近期截止条，以及冷启动零打扰的逐级扫楼零缓存「现在去哪自习」推荐。
- **方案 B 跨天巩固队列 & 专注独立收口**：错题重测攻克后按 `1→3→7→15天→毕业` 轻巩固（首次直接答对永不入队，答错立刻归零重回错题本）；`◎ 专注 · 3D新主楼 / 轨道星仪` 独立收口完整保留全部交互。
- **国内高速双端更新（承接 v2.4.5）**：GitHub Release 与 GitHub Pages 清单并发竞速；大文件下载按「jsDelivr CDN（`.exe.bin` / `.apk`）→ GitHub Release → GitHub Pages 版本化镜像」顺序自动切换并严格校验 SHA-256。

## 立即使用

| 平台 | 推荐方式 |
| --- | --- |
| Windows 10 / 11 x64 | 从 **[最新发布页](https://github.com/ll5262769-cmd/serenty-quiz/releases/latest)** 下载 `Serenty_3.0.0_x64-setup.exe`，或 `Serenty-Windows-Portable.exe`；应用内支持检测新版与一键更新（GitHub 不可达时自动走 [Pages 镜像](https://ll5262769-cmd.github.io/serenty-quiz/update-manifest.json)，大文件优先 jsDelivr CDN） |
| Android 7.0+ | 下载 `Serenty-Android.apk`（固定正式签名，`versionCode 12` / `v3.0.0`）。v2.4.x 可直接覆盖升级；更早 debug 包请先整机备份 → 卸载 → 安装 → 恢复 |
| 通用高校纯净版 | `Serenty_Generic_Clean.html`（本地名 `Serenty_通用高校纯净版.html`），零预设题库，可导入课程包与 `.ics` 课表 |
| 完整版单文件离线备用 | `Serenty_Offline_Quiz.html`（本地名 `Serenty_三合一专业课刷题.html`） |

> GitHub Release 自动将含中文的附件显示为纯英文名；Windows 安装包、便携版、APK、`update-manifest.json`、`SHA256SUMS.txt` 名称不变。

## 延续核心能力

- **双端自主更新与安全底线**：Windows 安装版 NSIS 静默更新、便携版原位替换 `.old` 后重启、Android 校验签名证书 SHA-256 与安装包哈希后唤起系统安装器；更新前自动保存 `serenty-full-backup-v1` 整机快照，可跳过单版本。支持 Windows 系统代理 / 环境变量代理与 30 秒卡死切换下一源。
- **安卓固定正式签名**：RSA-4096 正式签名由 CI Secrets 注入并经 `apksigner verify` 核验；当前 `versionCode 12` / `versionName 3.0.0`。
- **公式出版级排版 & 双栏独立滚动**：高电压绝缘技术 158 处公式语义化（`.frac` 堆叠分式、`.sqrt`、`.phasor`、`.vec`、`.math-block`）；刷题题列与右侧答题卡独立顺滑滚动，点击题号保留侧栏位置。
- **整机备份一键恢复 & 离线优先**：涵盖自导课程、全科进度、待办、临时调课、复制偏好与考试日程；刷题与本地课表不依赖网络，空教室仅驻内存不落盘。
- **一软两态**：哈理工模式（3D 新主楼、教务在线）与通用高校模式（天球星仪、`.ics` 导入、离线课表）。

### Windows 路径说明

标准安装包安装到纯英文的 `%LOCALAPPDATA%\Serenty`。便携版请放在纯英文、无空格的目录（如 `D:\Serenty\` 或默认下载目录）再双击，以免 WebView2 在异常路径下退出。

## 自动构建与验证

推送 `main` 或手动运行 `.github/workflows/build-three-platforms.yml`：生成 `Windows-Tauri-EXE`、`Android-Kotlin-APK`（固定签名 Release）。推送 `v*.*.*` 标签时，`publish-release` 作业自动生成 `update-manifest.json`（含 jsDelivr `mirrors` 声明）并创建/更新 GitHub Release，随后把安装版、便携版（以 `.exe.bin` 存放）与 APK 推送到资源标签 `assets-<tag>` 供 jsDelivr `/gh` 分发，再显式派发 `deploy-update-mirror.yml`（`--ref main`）部署 GitHub Pages 更新镜像（`update-manifest.json` + `updates/<tag>/`）。

本地重建（Windows PowerShell 5.1+，默认只写本地 `dist\` 与壳层，不触碰 Google Drive）：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\verify_shells.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\verify_cdp.ps1
```

- `verify_shells.ps1`：S1–S6 离线 HTML（默认落入 `今日`）、版本 `3.0.0` / `vc=12` 一致性、苹果端彻底清理、Windows Tauri / Android WebView 桥接与更新器多级回退、安全与品牌红线。
- `verify_cdp.ps1`：0–63 项共 69 个浏览器端到端回归断言（含五板块左轨与三层今日、非首页 `≤45m` 微胶囊、双段复制胶囊、单周临时调课与离线通知解析、逐级扫楼零缓存、方案 B 跨天巩固与全量备份往返、双栏独立滚动与 622 题零警告）。
- 产物：`dist\Serenty_三合一专业课刷题.html`、`dist\Serenty_通用高校纯净版.html` 与 `dist\Serenty_源码与云端打包工程.zip`。

## 产物校验

发布页附带 `SHA256SUMS.txt` 与 `update-manifest.json`，更新器会校验 SHA-256 / 签名证书指纹；Pages 镜像与 jsDelivr 镜像分发的是同一份二进制与相同的 SHA-256。Windows 与 Android 安装包未使用商业代码签名证书，系统首次安装可能提示未知发布者；Android 自 v2.4.0 起使用固定正式签名，后续版本可直接覆盖升级。

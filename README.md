# Serenty 3.2 · 校园与专业课双端学术工作台

**Serenty v3.2.0** 是面向高校学生的 **Windows + Android 双端离线学习与校园工作台**，并同步生成零预设题库的通用高校纯净版单文件网页与完整版单文件离线网页（自 v3.0.0 起不再维护苹果端 / iPhone PWA）。

完整版内置哈尔滨理工大学三门严格隔离的专业课，共 **622 道题**（逐题审计 `errors=0`、`warnings=0`），全部带三段式教学解析：

| 课程 | 题量 |
| --- | ---: |
| 高电压绝缘技术 | 225 |
| 电力工程 | 125 |
| 电工材料基础 | 272 |

## v3.2.0 核心升级（含 v3.1.0）

- **可选可切换 AI 底座（BYOK · 未配 Key 100% 零干扰）**：预设 DeepSeek / 通义百炼 / Kimi / 自定义 OpenAI 兼容端点；Windows Rust（DPAPI 加密，本机回环支持 Ollama）与 Android Kotlin（KeyStore 加密，死守 HTTPS）双端原生零 CORS 代理；API Key 独立隔离永不落入整机备份。
- **AI 错题私教与变式题收录**：配好 Key 后题卡胶囊无损升级为 `[✦ AI 私教 | 复制 | ⇄]`，流式三步闭环（① 苏格拉底点拨 → ② 原理拆解 → ③ 变式题当场作答并收录至 `course_variants`）+ 自由追问；未配 Key 时 100% 保持原双模秒复制零报错。
- **共用 AI 底座效率能力**：书架「分段向导」支持 `AI 自动切片成库`（坏 JSON 自动重试）；群通知粘贴支持 `AI 拆解多条`（确认勾选后才落盘）；`今日` 页提供按需点击的 `✦ 简报`。
- **成绩档案与多口径 GPA 沙盘**：哈理工原生抓取永久归档 + 通用表格粘贴/手动录入；支持哈理工 5.0 / 标准 4.0 / 北大 4.0、五级/二级制与重修去重、趋势折线图、What-If 目标/重修沙盘、隐私模糊并联动「今日」第 4 格。
- **零 Key 题库快建 & Patch Overlay 单题微调**：离线 0.5 秒文本秒导、`.docx/.txt/.md` 免 Key 分段容错粘贴、单题勘误补丁（不改只读原包）与纯净分享包导出（默认剥离个人记录与 AI 变式题）。
- **考场抢分三件套**：非考纲专题免刷过滤、主观/计算大题踩分点勾选自评、`A4 一页纸救命速查单` 双/三栏打印排版。
- **五大平权板块与极简视觉（v3.0 基座）**：`今日` · `日程` · `刷题` · `成绩` · `教务`；桌面可折叠左轨（进刷题自动收起保双栏），手机端统一抽屉与 `≤45m` 临上课微胶囊，100% 透出原精密光轨测绘晶格背景；方案 B 错题本攻克后进入 `1→3→7→15天` 跨天巩固；`◎ 专注 · 3D新主楼 / 轨道星仪` 独立收口。

## 立即使用

| 平台 | 推荐方式 |
| --- | --- |
| Windows 10 / 11 x64 | 从 **[最新发布页](https://github.com/ll5262769-cmd/serenty-quiz/releases/latest)** 下载 `Serenty_3.2.0_x64-setup.exe`，或 `Serenty-Windows-Portable.exe`；应用内支持检测新版与一键更新（GitHub 不可达时自动走 [Pages 镜像](https://ll5262769-cmd.github.io/serenty-quiz/update-manifest.json)，大文件优先 jsDelivr CDN） |
| Android 7.0+ | 下载 `Serenty-Android.apk`（固定正式签名，`versionCode 14` / `v3.2.0`）。v2.4.x / v3.0.x 可直接覆盖升级；更早 debug 包请先整机备份 → 卸载 → 安装 → 恢复 |
| 通用高校纯净版 | `Serenty_Generic_Clean.html`（本地名 `Serenty_通用高校纯净版.html`），零预设题库，可导入课程包与 `.ics` 课表 |
| 完整版单文件离线备用 | `Serenty_Offline_Quiz.html`（本地名 `Serenty_三合一专业课刷题.html`） |

> GitHub Release 自动将含中文的附件显示为纯英文名；Windows 安装包、便携版、APK、`update-manifest.json`、`SHA256SUMS.txt` 名称不变。

## 延续核心能力

- **双端自主更新与安全底线**：Windows 安装版 NSIS 静默更新、便携版原位替换 `.old` 后重启、Android 校验签名证书 SHA-256 与安装包哈希后唤起系统安装器；更新前自动保存 `serenty-full-backup-v1` 整机快照，可跳过单版本。支持 Windows 系统代理 / 环境变量代理与 30 秒卡死切换下一源。
- **安卓固定正式签名**：RSA-4096 正式签名由 CI Secrets 注入并经 `apksigner verify` 核验；当前 `versionCode 14` / `versionName 3.2.0`。
- **公式出版级排版 & 双栏独立滚动**：高电压绝缘技术 158 处公式语义化；刷题题列与右侧答题卡独立顺滑滚动，点击题号保留侧栏位置。
- **整机备份一键恢复 & 离线优先**：涵盖自导课程、全科进度、成绩档案、勘误补丁、变式题、待办、临时调课与考试日程（**绝不含 AI API Key**）；空教室仅驻内存不落盘。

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

- `verify_shells.ps1`：S1–S6 离线 HTML、版本 `3.2.0` / `vc=14` 一致性、苹果端清理、Windows Tauri / Android WebView 桥接（含原生 AI 代理/SSE/Vault 与 Android HTTPS 强制拦截）、安全与品牌红线。
- `verify_cdp.ps1`：0–73 项端到端回归断言（涵盖五板块今日、双模复制、成绩档案与 GPA 沙盘、离线快建与补丁隔离、考场抢分三件套、未配 Key 零干扰、三步流式私教 + 变式题收录、确认式多待办与按需简报、备份无 Key 泄密与 622 题零警告）。
- 产物：`dist\Serenty_三合一专业课刷题.html`、`dist\Serenty_通用高校纯净版.html` 与 `dist\Serenty_源码与云端打包工程.zip`。

## 产物校验

发布页附带 `SHA256SUMS.txt` 与 `update-manifest.json`，更新器会校验 SHA-256 / 签名证书指纹；Pages 镜像与 jsDelivr 镜像分发的是同一份二进制与相同的 SHA-256。Windows 与 Android 安装包未使用商业代码签名证书，系统首次安装可能提示未知发布者；Android 自 v2.4.0 起使用固定正式签名，后续版本可直接覆盖升级。

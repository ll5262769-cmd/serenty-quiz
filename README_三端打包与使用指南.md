# Serenty 3.2 双端打包与使用指南

**Serenty 3.2（v3.2.0 · 成绩档案 + 零门槛建库 + 考场抢分 + 可选 BYOK AI 底座）** 是面向高校学生的 **Windows + Android 双端离线学习与校园工作台**（自 v3.0.0 起不再维护苹果端 / iPhone PWA）。完整版内置哈尔滨理工大学三门严格隔离专业课（共 **622 道题**，100% 含三段式教学解析），并同时生成零预设题库的 **`Serenty_通用高校纯净版.html`** 供外校同学开箱即用：
- 《高电压绝缘技术》（225 题）
- 《电力工程》（125 题）
- 《电工材料基础》（272 题）

### v3.2.0 核心特性（含 v3.1.0）
- **可选可切换 AI 底座（BYOK · 未配 Key 100% 零干扰）**：预设 DeepSeek / 通义百炼 / Kimi / 自定义 OpenAI 兼容端点；Windows Rust（DPAPI 加密，本机回环支持 Ollama）与 Android Kotlin（KeyStore 加密，死守 HTTPS 基线）双端原生零 CORS 代理；API Key 独立隔离，**永不写入整机备份 JSON**。
- **AI 错题私教与变式题收录**：未配 Key 时 100% 保持原双模秒复制零报错；配好 Key 后胶囊升级为 `[✦ AI 私教 | 复制 | ⇄]`，流式三步闭环（① 苏格拉底点拨 → ② 原理拆解 → ③ 当场变式题作答并收录至 `course_variants`）+ 自由追问；纯净分享导出默认剥离个人 AI 变式题。
- **共用 AI 底座效率能力**：书架「分段向导」支持 `AI 自动切片成库`（含失败自动重试）；群通知粘贴支持 `AI 拆解多条`（确认勾选后才写入待办）；`今日` 页提供按需点击的 `✦ 简报`。
- **成绩档案与多口径 GPA 沙盘**：哈理工原生抓取永久归档 + 通用表格粘贴与手动录入；支持哈理工 5.0 / 标准 4.0 / 北大 4.0、五级/二级制与重修去重、趋势折线图、What-If 目标与重修沙盘、隐私模糊并联动「今日」第 4 格。
- **零 Key 题库快建 & Patch Overlay 单题微调**：离线 0.5 秒文本秒导、`.docx/.txt/.md` 免 Key 分段容错粘贴、单题勘误补丁（不改只读原包）与纯净分享包导出。
- **考场抢分三件套**：非考纲专题免刷过滤、主观/计算大题踩分点勾选自评、`A4 一页纸救命速查单` 双/三栏打印排版。
- **五大平权板块（v3.0 基座）**：`今日` · `日程` · `刷题` · `成绩` · `教务`；桌面可折叠左轨、手机左上抽屉、`≤45m` 临上课微胶囊、方案 B 错题本 `1→3→7→15天` 巩固队列、`◎ 专注 · 3D新主楼 / 轨道星仪`。

### 延续的更新中心能力
- **检查更新双源并发竞速**：同时向 GitHub Release 与 GitHub Pages 镜像请求更新清单，谁先返回有效清单即采用；直连时 Pages 清单通常 1 秒内返回。
- **jsDelivr 高速下载通道**：CI 把安装版、便携版（`.exe.bin`）、APK 推到 `assets-v<版本>` 资源标签，按「jsDelivr CDN → GitHub Release → GitHub Pages 镜像」顺序尝试并严格校验 SHA-256。
- **代理与卡死检测**：Windows 支持环境变量与系统代理；总超时 900 秒、30 秒无数据即切换下一源。
- **Android 固定正式签名（当前 `versionCode = 14`）**：CI 从 GitHub Secrets 注入 RSA-4096 固定签名证书并经 `apksigner verify` 核验后发布 Release APK。自 `v2.4.x` / `v3.0.x` 起均可直接覆盖安装并保留全部数据。

### 双端自主更新说明
- **Windows 安装版（NSIS）**：`Serenty_3.2.0_x64-setup.exe`，流式下载 + SHA-256 校验后以 `/P /R /UPDATE` 被动静默更新并重启。
- **Windows 便携版（免安装）**：`Serenty-Windows-Portable.exe`，零 `.cmd` 脚本、原地原子替换 `.old` 后重启。
- **Android APK**：`Serenty-Android.apk`，后台比对签名证书 SHA-256 指纹与安装包完整性，引导授权后唤起系统安装器。
- **更新前自动整机备份 & 跳过此版本**：更新前自动保存 `serenty-full-backup-v1` 快照，支持实时 MB 进度、取消清理与跳过单版本提醒。

### 双主题图标联动说明
- **软件顶栏 & 浏览器标签页**：随软件内日间 / 夜间模式即时无缝切换（暖纸星仪 ↔ 暗曜赤铜）。
- **Windows 独立 `.exe`**：软件内切换日间 / 夜间模式时，窗口标题栏与任务栏图标同步实时切换。
- **Android `.apk`**：内置 `mipmap-*`（日间）与 `mipmap-night-*`（夜间），Android 10+ 跟随系统深浅色自动切换桌面图标。

---

## 一、Windows 电脑（Tauri 2 独立 `.exe`）& 安卓手机（Kotlin 薄壳 `.apk`）

本工程已配好 **GitHub Actions 全自动云端编译脚本**，你的电脑**不需要安装** Node.js、Rust、Android Studio 或 Gradle：

1. 登录 GitHub，新建或打开已有仓库（`serenty-quiz`）。
2. 解压 **`Serenty_源码与云端打包工程.zip`**，把里面的全部文件（**务必包含隐藏的 `.github` 文件夹**）上传推送到 `main` 分支。
3. 打开仓库顶部的 **Actions** 页面：
   - 会自动运行 **`Build Serenty (Windows EXE + Android APK)`**（也可点右侧 **Run workflow** 手动触发）。
   - 等待约 **3–6 分钟**，全部任务变绿后，在 **Artifacts** 或 **Releases** 下载：
     - **`Serenty-Windows-Portable.exe`**：双击直接打开，免安装。
     - **`Serenty_3.2.0_x64-setup.exe`**：标准安装包（推荐安装到纯英文 `%LOCALAPPDATA%\Serenty`）。
     - **`Serenty-Android.apk`**：发到安卓手机直接点击安装（无需浏览器、零危险权限，支持直连校园教务在线与 AI 接口）。

> 推送 `v*.*.*` 标签时，CI 会自动创建/更新 GitHub Release，将 `.exe.bin` / `.apk` 推送至 `assets-<tag>` 资源标签供 jsDelivr 分发，并触发 `deploy-update-mirror.yml` 部署 GitHub Pages 更新镜像（`update-manifest.json` + `updates/<tag>/`）。

### Windows 独立软件专属能力
- 独立窗口 + 专属双主题星核星轨图标（随日/夜间模式切换），**清理浏览器缓存绝不丢进度**。
- 在软件右上角 **「设置 → 桌面端数据目录」** 可把存档目录直接改到你的 **Google Drive / OneDrive 同步盘** 里。

---

## 二、离线网页单文件版（零安装备用）

- **`Serenty_三合一专业课刷题.html`**：完整版内置哈理工 3 门专业课共 622 题，双击浏览器即开即刷。
- **`Serenty_通用高校纯净版.html`**：零预设题库，可导入课程包与 `.ics` 课表，供任意高校同学使用。

---

## 三、电脑 ↔ 手机进度无损同步

1. 打开旧设备上的 Serenty → **「设置 → 跨设备进度备份与智能合并」** → 复制当前进度码（`UQZ1:` 开头，兼容旧版 `HVI1:` / `PS1:` / `EM1:`），或导出整机备份 JSON（`serenty-full-backup-v1`，含自导课程、全科进度、成绩档案、勘误补丁、变式题、待办、临时调课与复制偏好，**不含 AI API Key**）。
2. 发送到另一台设备并粘贴/导入，选择 **智能合并** 即可按时间戳无损合并，绝不冲掉另一端的新进度、星标、便签或巩固阶梯。

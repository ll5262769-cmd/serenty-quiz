# Serenty 2.2 三端打包与使用指南

> 源代码仓库：<https://github.com/ll5262769-cmd/serenty-quiz>
> 最新发布与下载页：<https://github.com/ll5262769-cmd/serenty-quiz/releases/latest>
> iPhone / iPad 在线安装入口：<https://ll5262769-cmd.github.io/serenty-quiz/>

**Serenty 2.2（v2.2.0 · 精密光轨晶格）** 是面向全高校学生的三端离线学习与校园工作台：完整版内置哈尔滨理工大学三门严格隔离专业课（共 **622 道题**，100% 含三段式傻瓜教学解析），并同时生成零预设题库的 **`Serenty_通用高校纯净版.html`** 供外校同学开箱即用：

- 《高电压绝缘技术》（225 题）
- 《电力工程》（125 题）
- 《电工材料基础》（272 题）

## 发布包一览

| 本地交付文件名 | GitHub Release 附件名 | 用途 |
| --- | --- | --- |
| `Serenty_2.2.0_x64-setup.exe` | 同名 | Windows 10/11 x64 标准安装包（NSIS） |
| `Serenty-Windows-Portable.exe` | 同名 | Windows x64 免安装版（见下方路径说明） |
| `Serenty-Android.apk` | 同名 | Android 7.0+ 安装包（versionCode 4 / v2.2.0，debug 签名，可直接覆盖安装） |
| `Serenty_iPhone_PWA离线包.zip` | `Serenty_iPhone_PWA_Offline.zip` | PWA 离线静态包（缓存 `serenty-pwa-v2-e41b62d1`） |
| `Serenty_三合一专业课刷题.html` | `Serenty_Offline_Quiz.html` | 完整版单文件离线网页（622 题） |
| `Serenty_通用高校纯净版.html` | `Serenty_Generic_Clean.html` | 通用高校模式单文件（零预设题库，可导入课程包与 `.ics` 课表） |
| `Serenty_三端源码与云端打包工程.zip` | `Serenty_Source_and_Cloud_Build.zip` | 完整源码、题库、壳层与 GitHub Actions 工作流 |
| `Serenty_三端安装与使用指南.md` | `Serenty_Installation_Guide.md` | 本安装、同步、重建与校验说明 |
| `SHA256SUMS.txt` | 同名 | 发布文件 SHA-256 校验值 |

> GitHub Release 会自动去除中文附件名中的非 ASCII 字符，因此含中文的附件在发布页使用上表的纯英文名；本机交付包与源码目录保留中文名，内容完全相同。

---

## v2.2.0 核心特性

- **示波点阵锁相 + 4K 矢量晶化开屏**：正交精密微栅、柔和扫描激光带、四角锁定直角取景框与实时相位遥测（`PHASE 60.0 Hz`），超细双螺旋星尘尾流晶化为 4K 立体 Serenty 徽章与印刷级衬线字标，自适应 Windows 宽屏与 Android/iPhone 竖屏安全区。
- **电磁相位解构撕裂品牌锁标**：悬停/轻划处局部溶解触发水平相位错位、赤铜/流金双色色散与短距微连线，移开硬朗锁相归位；轻点触发脉冲重组，空闲自动休眠。
- **精密光轨晶格动态背景板**：离屏缓存 44px（手机 36px）正交微栅、边缘脉冲光丝、鼠标邻近交点亮与四角取景角标；纯净模式或关闭背景暗纹时隐藏并暂停。
- **精密赤铜游标刻度真滑动按钮**：分段胶囊 `.seg-thumb` 游标竖刻度、`translate3d` 弹簧滑行，拨动开关暖铜渐变扫过，设置与筛选面板原地更新 DOM。
- **一软两态**：默认哈理工模式保留 3D 新主楼与教务在线（周课表 / 排考 / 空教室 / 评教）；通用高校模式切换为精密天球星仪「教务控制台」，支持 `.ics` 课表与手动课程/考试管理，全程离线。
- **学习工作台**：三段式解析、错题本、重测、答题卡、跨课程搜索、速查口诀、计算题图示、学习热力图、每日目标、固定启动空间、双主题联动图标、`UQZ1:` 跨设备进度无损智能合并。
- **内置课程可管理**：倒计时 + 完整课程名确认 + 12 秒撤销 + 重开恢复，支持导出 `*.course.json` 分享。
- **构建防误写保护**：`scripts/build.ps1` 默认只写本地 `dist\` 与壳层资源，不触碰 Google Drive；仅显式传入 `-SyncDrive` 时才镜像到已挂载云盘。

---

## 一、Windows 电脑（Tauri 2 独立 `.exe`）

1. 打开发布页，下载 `Serenty_2.2.0_x64-setup.exe`，按向导完成安装，然后从开始菜单或桌面启动 **Serenty**。
2. 不想安装时可使用 `Serenty-Windows-Portable.exe`；Windows 11 已内置 WebView2，较旧 Windows 10 如提示缺少 WebView2 Runtime，可先安装微软官方运行时或改用标准安装包。
3. Windows 与 Android 包未使用商业代码签名证书，SmartScreen 可能提示「未知发布者」。确认文件来自本仓库发布页并用 `SHA256SUMS.txt` 核对后，可选择「更多信息 → 仍要运行」。

> **Windows 便携版路径提醒**：部分机器上 WebView2 从含中文或特殊字符的启动路径运行时会异常退出。请不要把便携版直接放在「新建文件夹」或中文云盘目录中运行，应先复制到 `D:\Serenty\` 这类纯英文、无空格目录。浏览器从 GitHub Release 下载时默认存入纯英文的 Downloads 目录，可直接运行。

Windows 专属能力：独立窗口与双主题图标，清理浏览器缓存不丢进度；右上角 **「设置 → 桌面端数据目录」** 可把存档切到 Google Drive / OneDrive 同步盘；教务在线请求与登录信息由 Tauri 本地安全存储处理。

---

## 二、安卓手机（Kotlin WebView 原生壳）

1. 从发布页下载 `Serenty-Android.apk`，通过文件传输助手、USB 或网盘发送到手机。
2. 点开 APK，首次安装按提示允许当前文件管理器/浏览器「安装未知应用」。
3. Play Protect 如提示未知开发者，这是自行构建的 debug 签名包，选择继续安装即可。
4. **直接覆盖安装 v2.2.0**：versionCode 为 4，已有刷题进度、星标、便签、课程与彩蛋保留；若改装的旧包签名不同导致无法覆盖，先在旧版导出 `UQZ1:` 进度码，再卸载重装并恢复。
5. 支持 Android 7.0+，已修复状态栏、挖孔/胶囊、导航栏与输入法（IME）安全区；题库与刷题完全离线，教务在线直连需要网络权限，应用仅声明 `INTERNET` 必要权限，不申请通讯录、短信、存储或定位权限。

---

## 三、苹果手机 iPhone / iPad（PWA 离线主屏 App）

### 方式 A：直接使用已部署的 GitHub Pages（推荐）

1. 在 iPhone / iPad 自带 **Safari** 打开：
   **<https://ll5262769-cmd.github.io/serenty-quiz/>**
2. 首次保持联网，等待页面完成离线缓存（版本缓存 `serenty-pwa-v2-e41b62d1`）。
3. 点击 Safari 底部 **分享 → 添加到主屏幕 → 添加**。
4. 从主屏图标启动：全屏无地址栏，断网/飞行模式可继续刷题与离线课表；进度保存在本机。版本更新后联网打开一次即可自动拉取新缓存。

> 必须使用 Safari 的「添加到主屏幕」；仅在微信内置浏览器打开不会安装为离屏 App。

### 方式 B：自行托管离线包（备用）

1. 登录 Cloudflare 控制台 → **Workers & Pages → 创建 → Pages → 上传资产（Direct Upload）**。
2. 上传 `Serenty_iPhone_PWA离线包.zip`（GitHub Release 中名为 `Serenty_iPhone_PWA_Offline.zip`），或解压后上传 `index.html`、`manifest.webmanifest`、`sw.js`、`_headers`、`icons/`，点部署。
3. 用 Safari 打开生成的 `https://xxx.pages.dev` → 等待缓存完成 → 分享 → 添加到主屏幕。

---

## 四、单文件离线备用版与通用高校纯净版

- **完整版** `Serenty_三合一专业课刷题.html`（Release：`Serenty_Offline_Quiz.html`）：双击用 Chrome、Edge 或 Safari 打开，内置三门 622 题与全部界面逻辑，与 PWA、Windows、Android 使用同一份数据。
- **通用高校纯净版** `Serenty_通用高校纯净版.html`（Release：`Serenty_Generic_Clean.html`）：零预设题库、默认通用高校模式，可自行导入 `.course.json` 课程包与 `.ics` 课表，适合外校同学或分享给其他学校。
- 进度保存在当前浏览器本地存储；跨浏览器/设备可通过「设置」中的 `UQZ1:` 进度码迁移。

---

## 五、电脑 ↔ 手机进度无损同步

1. 旧设备打开 Serenty → 右上角 **「设置 → 跨设备进度备份与智能合并」** → **复制当前进度码**（`UQZ1:` 开头，兼容 `HVI1:` / `PS1:` / `EM1:`）。
2. 发送到另一台设备，粘贴到「恢复进度」并选 **智能合并**。
3. 按题时间戳合并，不会冲掉另一端更新的进度、星标、便签或彩蛋；Android 覆盖安装同样保留本机数据。

---

## 六、校验与数据说明

- 发布页附带 `SHA256SUMS.txt`，PowerShell 批量核对：

```powershell
Get-Content .\SHA256SUMS.txt | ForEach-Object {
  $hash, $name = $_ -split '\s+\*?', 2
  $actual = (Get-FileHash -LiteralPath $name -Algorithm SHA256).Hash.ToLower()
  [pscustomobject]@{ File = $name; OK = ($actual -eq $hash.ToLower()) }
}
```

- 刷题、题库、图标、课表编辑与本地进度均在本地；只有使用教务在线功能时才会访问校园教务系统，登录凭据保存在系统安全存储中，不写入课程包或进度码。
- Windows 与 Android 安装包未使用商业代码签名证书，Android 为 debug 签名；全部制品由 GitHub Actions 从本仓库已提交源码构建，可对照校验值核对。

---

## 七、从源码重新构建（维护者）

### GitHub Actions 全自动云端构建

推送到 `main` 或手动运行 **Actions → Build Serenty (Windows EXE + Android APK + iPhone PWA) → Run workflow**，约 3–6 分钟：

- **Windows-Tauri-EXE**：`Serenty-Windows-Portable.exe`、`Serenty_2.2.0_x64-setup.exe`。
- **Android-Kotlin-APK**：`Serenty-Android.apk`。
- **Serenty-iPhone-PWA**：PWA 离线静态包。

`Deploy Serenty iPhone PWA to GitHub Pages` 在 `dist/pwa/**` 更新或手动触发时自动部署。工作流使用运行器自带 Android SDK、Java 17、Node.js 20 与 Rust stable。

### 本地重建与验证（Windows PowerShell 5.1+）

```powershell
# 默认只写本地 dist\ 与 Windows/Android 壳层资源，Google Drive 零改动
powershell -ExecutionPolicy Bypass -File .\scripts\build.ps1

# 真需要镜像到 Google Drive 时才显式传入
powershell -ExecutionPolicy Bypass -File .\scripts\build.ps1 -SyncDrive

# 壳层 / PWA / 桥接 / 版本 / 归档完整性（S1–S6）
powershell -ExecutionPolicy Bypass -File .\scripts\verify_shells.ps1

# 0–39 项全量浏览器回归
powershell -ExecutionPolicy Bypass -File .\scripts\verify_cdp.ps1
```

本地重建输出：`dist\Serenty_三合一专业课刷题.html`、`dist\Serenty_通用高校纯净版.html`、`dist\pwa\`、`dist\Serenty_iPhone_PWA离线包.zip`、`dist\Serenty_三端源码与云端打包工程.zip`。源码压缩包不包含 `.git`、旧产物或嵌套压缩包。Windows EXE 与 Android APK 由 Actions 构建（或在安装 Rust/Tauri 与 Android SDK 后本地构建）。

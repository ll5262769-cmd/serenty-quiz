# Serenty 三端安装与使用指南

> 源代码仓库：<https://github.com/ll5262769-cmd/serenty-quiz>  
> 发布与下载页：<https://github.com/ll5262769-cmd/serenty-quiz/releases/tag/v1.0.0>  
> iPhone / iPad 在线安装入口：<https://ll5262769-cmd.github.io/serenty-quiz/>

内含三门严格隔离的专业课（共 **622 道题**，100% 含三段式教学解析）：

- 《高电压绝缘技术》（225 题）
- 《电力工程》（125 题）
- 《电工材料基础》（272 题）

特色功能：双主题星核星轨图标（日间「暖纸星仪」/ 夜间「暗曜赤铜」）、2.6s「做题王」粒子汇聚开屏（轻触立即跳过）、答对切题化为粒子消散、连对燃力火星、星标与挖空微星、刷完任一科全部选择题解锁「你才是真正的做题王」可交互粒子彩蛋。

## 发布包一览

| 文件 | 用途 |
| --- | --- |
| `Serenty_1.0.0_x64-setup.exe` | Windows 10/11 x64 标准安装包（NSIS） |
| `Serenty-Windows-Portable.exe` | Windows x64 免安装单文件版，依赖系统 WebView2 运行时 |
| `Serenty-Android.apk` | Android 7.0+ 离线安装包（debug 签名，可直接侧载） |
| `Serenty_iPhone_PWA离线包.zip` | PWA 离线静态包，供 Cloudflare Pages 等方式自行托管 |
| `Serenty_三合一专业课刷题.html` | 单文件离线备用版，双击用现代浏览器打开 |
| `Serenty_三端源码与云端打包工程.zip` | 完整源码与 GitHub Actions 工作流 |
| `SHA256SUMS.txt` | 发布文件 SHA-256 校验值 |

> **文件名说明**：Google Drive 发布包与本机交付目录保留上表的中文文件名。GitHub Release 会自动去除附件名里的非 ASCII 字符，因此发布页上四个含中文的附件显示为：`Serenty_iPhone_PWA_Offline.zip`（对应 `Serenty_iPhone_PWA离线包.zip`）、`Serenty_Offline_Quiz.html`（对应 `Serenty_三合一专业课刷题.html`）、`Serenty_Source_and_Cloud_Build.zip`（对应 `Serenty_三端源码与云端打包工程.zip`）、`Serenty_Installation_Guide.md`（对应 `Serenty_三端安装与使用指南.md`）。文件内容完全相同，Windows 与 Android 安装包名不变。

---

## 一、Windows 电脑（推荐标准安装包）

1. 打开发布页，下载 `Serenty_1.0.0_x64-setup.exe`。
2. 双击安装包并按向导完成安装，然后从开始菜单或桌面启动 **Serenty**。
3. 如果 SmartScreen 提示「Windows 已保护你的电脑」，这是因为安装包未购买商业代码签名证书：点「更多信息 → 仍要运行」即可。请在运行前用 `SHA256SUMS.txt` 核对文件。
4. 不想安装时，可下载 `Serenty-Windows-Portable.exe`。**请先把该文件移动到纯英文、无空格的目录（例如 `D:\Serenty\`），再双击运行。** Windows 11 已内置 WebView2；较旧 Windows 10 如果提示缺少 WebView2 Runtime，可先安装微软官方运行时，或改用标准安装包。

> **Windows 便携版路径提醒**：WebView2 在部分机器上从含中文或特殊字符的路径启动时，浏览器子进程会异常退出（表现为闪退或 `Failed to setup app`）。因此不要把 `Serenty-Windows-Portable.exe` 直接放在中文目录（如「新建文件夹」）或云端硬盘中文目录中运行，请先复制到 `D:\Serenty\` 这类纯英文目录。浏览器从 GitHub Release 下载时默认存入 `C:\Users\LI\Downloads`（纯英文路径）可直接运行。标准安装包则安装到 `%LOCALAPPDATA%\Serenty`（纯英文路径），从开始菜单启动即可。

### 桌面端专属能力

- 独立窗口与星核图标，清理浏览器缓存不会丢进度。
- 右上角 **「设置 → 桌面端数据目录」** 可把存档目录直接改到 Google Drive / OneDrive 同步盘。
- 进阶：在 PowerShell 中可先核对下载的安装包：

```powershell
Get-FileHash .\Serenty_1.0.0_x64-setup.exe -Algorithm SHA256
# 与 SHA256SUMS.txt 中同名行的值比对
```

---

## 二、安卓手机（Kotlin WebView 原生壳）

1. 从发布页下载 `Serenty-Android.apk`，通过微信文件传输助手、USB 或网盘发送到手机。
2. 在手机上点开 APK；首次安装按提示允许当前文件管理器/浏览器「安装未知应用」。
3. 如 Play Protect 提示未知开发者，是因为这是自行构建的 debug 签名包，选择继续安装即可。
4. 桌面出现星核图标后点击打开。应用不申请联网、通讯录、存储或定位等危险权限，代码与题库全部打包在 APK 内，断网可用。

支持 Android 7.0 及以上；桌面图标会在 Android 10+ 跟随系统深浅色切换。若以后自行重新编译并覆盖安装时提示签名不一致，请先在旧版导出进度码，再卸载旧版、安装新版并恢复。

---

## 三、苹果手机 iPhone / iPad（PWA 离线主屏 App）

### 方式 A：直接使用已经部署好的 GitHub Pages（推荐，零操作）

1. 在 iPhone / iPad 自带的 **Safari** 打开：  
   **<https://ll5262769-cmd.github.io/serenty-quiz/>**
2. 首次打开保持联网约 2 秒，等待页面加载完成并写入离线缓存。
3. 点击 Safari 底部 **分享图标 → 添加到主屏幕 → 添加**。
4. 从主屏幕星核图标启动：全屏无地址栏，断网/飞行模式仍可打开；进度保存在本机，永不过期。

> 必须使用 Safari 的「添加到主屏幕」，仅在微信内置浏览器里打开不会安装为离屏 App。首次离线缓存完成前请保持网络畅通；之后更新版本时，联网打开一次即可自动拉取新缓存。

### 方式 B：自行托管离线包（备用）

1. 登录 Cloudflare 控制台 → **Workers & Pages → 创建 → Pages → 上传资产（Direct Upload）**。
2. 直接上传 `Serenty_iPhone_PWA离线包.zip`（GitHub Release 下载时名为 `Serenty_iPhone_PWA_Offline.zip`；或解压后上传其中的 `index.html`、`manifest.webmanifest`、`sw.js`、`_headers`、`icons/`），点部署。
3. 用 Safari 打开生成的 `https://xxx.pages.dev` 链接 → 等缓存完成 → 分享 → 添加到主屏幕。

也可以把本仓库推到自己的 GitHub，并在 **Settings → Pages → Source** 选择 **GitHub Actions**；仓库内置的 `deploy-iphone-pwa.yml` 会自动发布。

---

## 四、单文件离线备用版

双击 `Serenty_三合一专业课刷题.html`，用 Chrome、Edge 或 Safari 打开即可。它与 PWA、Windows、Android 使用同一份 622 题数据与同一套核心逻辑，适合没有网络、无法安装程序或临时在别的电脑刷题时使用。进度保存在该浏览器的本地存储中，可通过「设置」里的进度码迁移。

---

## 五、电脑 ↔ 手机进度无损同步

1. 打开旧设备上的 Serenty → 右上角 **「设置 → 跨设备进度备份与智能合并」** → 点 **复制当前进度码**（`UQZ1:` 开头，兼容旧版 `HVI1:` / `PS1:` / `EM1:`）。
2. 发送到另一台设备（如微信文件传输助手），粘贴到「恢复进度」框中，选 **智能合并** 并确认。
3. 按题时间戳合并，不会冲掉另一端更新的进度、星标、便签或已解锁的「做题王」彩蛋。

---

## 六、校验与数据安全

- 所有发布文件的 SHA-256 都在 `SHA256SUMS.txt`。PowerShell 批量核对示例：

```powershell
Get-Content .\SHA256SUMS.txt | ForEach-Object {
  $hash, $name = $_ -split '\s+\*?', 2
  $actual = (Get-FileHash -LiteralPath $name -Algorithm SHA256).Hash.ToLower()
  [pscustomobject]@{ File = $name; OK = ($actual -eq $hash.ToLower()) }
}
```

- Windows 与 Android 安装包未使用商业代码签名证书，因此系统可能提示未知发布者。它们由公开仓库的 GitHub Actions 从已提交源码直接构建，可下载 Actions Artifacts 与发布页附件交叉核对。
- 应用不需要账号、不接入遥测；题库、图标与逻辑都在本地包内。学习进度仅保存在本机或你主动选择的同步目录中。

---

## 七、从源码重新构建（维护者）

### GitHub Actions 全自动构建

推送到 `main` 或手动运行 **Actions → Build Serenty (Windows EXE + Android APK + iPhone PWA) → Run workflow**，约 3–6 分钟完成：

- **Windows-Tauri-EXE**：`Serenty-Windows-Portable.exe`、`Serenty_1.0.0_x64-setup.exe`。
- **Android-Kotlin-APK**：`Serenty-Android.apk`。
- **Serenty-iPhone-PWA**：PWA 离线静态包。

工作流使用 GitHub 托管运行器自带的 Android SDK、Java 17、Node.js 20 与 Rust stable，无需本机安装 Tauri / Android Studio。`Deploy Serenty iPhone PWA to GitHub Pages` 会在 `dist/pwa/**` 更新时自动部署。

### 本地重建与验证（Windows PowerShell 5.1+）

```powershell
# 重新拼装单文件 HTML、PWA，并生成 dist\release\ 下的压缩包
powershell -ExecutionPolicy Bypass -File .\scripts\build.ps1

# PWA 离线重载、双壳桥接测试、源码与归档完整性检查
powershell -ExecutionPolicy Bypass -File .\scripts\verify_shells.ps1
```

`build.ps1` 会自动识别仓库根目录；若检测到 `G:\我的云端硬盘`，会同步更新交接文件。Windows 原生 EXE 与 Android APK 由 Actions 生成（或在本机安装 Rust / Tauri 与 Android SDK 后手动构建）。

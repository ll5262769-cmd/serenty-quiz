# Serenty 三端打包与使用指南

内含三门严格隔离的专业课（共 **622 道题**，100% 含三段式傻瓜教学解析）：
- 《高电压绝缘技术》（225 题）
- 《电力工程》（125 题）
- 《电工材料基础》（272 题）

特色功能：双主题星核星轨图标（日间「暖纸星仪」/ 夜间「暗曜赤铜」）、2.6s「做题王」粒子汇聚开屏（轻触立即跳过）、答对切题化为粒子消散、连对燃力火星、星标与挖空微星、刷完任一科全部选择题解锁「你才是真正的做题王」可交互粒子彩蛋。

### 双主题图标联动说明
- **软件顶栏 & 浏览器标签页**：随软件内日间 / 夜间模式即时无缝切换（暖纸星仪 ↔ 暗曜赤铜）。
- **Windows 独立 `.exe`**：软件内切换日间 / 夜间模式时，窗口标题栏与任务栏图标同步实时切换。
- **Android `.apk`**：内置 `mipmap-*`（日间 A）与 `mipmap-night-*`（夜间 B），Android 10+ 跟随系统深浅色自动切换桌面图标。
- **iPhone PWA**：离线包内置日/夜间两套高清图标；在 Safari 添加到主屏幕时，会按当前选择的日间或夜间模式固化对应的桌面图标。

---

## 一、苹果手机 iPhone（PWA 离线主屏 App，免费永不过期）

不需要苹果开发者年费，也不用 7 天重签！

### 推荐方式：Cloudflare Pages（约 30 秒搞定）
1. 在电脑浏览器打开 Cloudflare 控制台并登录（免费账号即可）。
2. 进入 **Workers & Pages → 创建 → Pages → 上传资产（Direct Upload）**。
3. 将云盘里的 **`Serenty_iPhone_PWA离线包.zip`** 直接拖进去（或解压后把里面的 `index.html`、`manifest.webmanifest`、`sw.js`、`_headers`、`icons/` 上传），点 **部署**。
4. 得到一个专属 `https://xxx.pages.dev` 链接。
5. 用 **iPhone 自带的 Safari 浏览器**打开一次该链接 → 等 2 秒完成离线缓存 → 点底部 **分享图标 → 添加到主屏幕**。
6. 以后直接点桌面上的 **Serenty 星核星轨图标** 启动：**全屏无地址栏、断网飞行模式照常秒开、进度自动保存、永不过期！**

> 备选：上传本工程到 GitHub 并在仓库 **Settings → Pages → Source** 选择 **GitHub Actions**，也可自动发布 iPhone PWA 链接。

---

## 二、Windows 电脑（Tauri 2 独立 `.exe`）& 安卓手机（Kotlin 薄壳 `.apk`）

本工程已配好 **GitHub Actions 全自动云端编译脚本**，你的电脑**不需要安装** Node.js、Rust、Android Studio 或 Gradle：

1. 登录 GitHub，新建一个仓库（**Private 私有仓库也可以**），仓库名填 `serenty-quiz`。
2. 解压 **`Serenty_三端源码与云端打包工程.zip`**，把里面的全部文件（**注意：务必包含隐藏的 `.github` 文件夹！**）上传推送到该仓库的 `main` 分支。
3. 打开仓库顶部的 **Actions** 页面：
   - 会自动开始运行 **`Build Serenty (Windows EXE + Android APK + iPhone PWA)`**（也可点右侧 **Run workflow** 手动触发）。
   - 等待约 **3–6 分钟**，三个任务全部变绿后，滑到页面最下方 **Artifacts**：
     - **`Windows-Tauri-EXE`**：下载解压即得 `Serenty-Windows-Portable.exe`（双击直接打开，免安装）和 `Serenty_1.0.0_x64-setup.exe`（标准安装包）。
     - **`Android-Kotlin-APK`**：下载解压即得 `Serenty-Android.apk`，发到安卓手机直接点击安装即可（无需浏览器、零危险权限）。
     - **`Serenty-iPhone-PWA`**：最新的 PWA 离线静态包。

### Windows 独立软件专属能力
- 独立窗口 + 专属双主题星核星轨图标（随日/夜间模式切换），**清理浏览器缓存绝不丢进度**。
- 在软件右上角 **「设置 → 桌面端数据目录」** 可把存档目录直接改到你的 **Google Drive / OneDrive 同步盘** 里。

---

## 三、电脑 ↔ 手机进度无损同步

1. 打开旧设备上的 Serenty → 右上角 **「设置 → 跨设备进度备份与智能合并」** → 点 **复制当前进度码**（`UQZ1:` 开头，兼容旧版 `HVI1:` / `PS1:` / `EM1:`）。
2. 发送到另一台设备（如微信文件传输助手），粘贴到「恢复进度」框中，选 **智能合并** 点确认。
3. 按题时间戳合并，**绝不会冲掉另一端的新进度、星标、便签或已解锁的「做题王」彩蛋**。

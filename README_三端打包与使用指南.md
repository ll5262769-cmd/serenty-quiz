# Serenty 2.4 三端打包与使用指南

**Serenty 2.4（v2.4.5 · 更新中心直连优化：双源并发竞速 + jsDelivr 高速下载通道 + 安卓固定签名 + 三端自主更新闭环）** 是面向全高校学生的三端离线学习与校园工作台：完整版内置哈尔滨理工大学三门严格隔离专业课（共 **622 道题**，100% 含三段式傻瓜教学解析），并同时生成零预设题库的 **`Serenty_通用高校纯净版.html`** 供外校同学开箱即用：
- 《高电压绝缘技术》（225 题）
- 《电力工程》（125 题）
- 《电工材料基础》（272 题）

### v2.4.5 重要修复：不开 VPN 的普通网络也能检查并下载更新（jsDelivr .exe.bin）
- **检查并发竞速**：同时向 GitHub Release 与 GitHub Pages 镜像请求更新清单，谁先返回有效清单就用谁；直连时 Pages 清单通常 1 秒内返回，不再先等 GitHub 10 秒超时。
- **jsDelivr 高速下载通道**：发布时 CI 把安装版、便携版、APK 推到仓库的 `assets-v<版本>` 资源标签，清单 `mirrors` 声明 `gcore.jsdelivr.net`、`testingcf.jsdelivr.net` 下载地址。jsDelivr 屏蔽 `.exe` 扩展名，因此安装版/便携版以 `.exe.bin` 存放同一份字节，更新器对 jsDelivr 源自动追加 `.bin`（APK 保持 `.apk`）；实测直连 gcore 下载 3.88MB 安装包约 4.2 秒。更新器按「jsDelivr CDN → GitHub Release → GitHub Pages 镜像」顺序尝试，失败自动切换，下载后仍严格校验 SHA-256。
- **下载超时与卡死检测**：总超时 900 秒、30 秒无数据即判定该源卡死并切换下一源；错误信息附带底层原因链。
- **旧版用户注意**：v2.4.0–v2.4.3 旧客户端没有并发竞速与 jsDelivr 通道（v2.4.4 的 jsDelivr exe 下载会 403），请手动安装一次 v2.4.5（同一固定正式签名链，覆盖安装数据不丢）。

### v2.4.3 重要修复：更新中心在中国网络环境下可用
- **Windows 更新器支持代理**：启用 reqwest `system-proxy`，并显式读取 `HTTPS_PROXY / ALL_PROXY / HTTP_PROXY` 环境变量与 Windows 当前用户系统代理（`ProxyEnable / ProxyServer`，兼容 `host:port` 与 `http=…;https=…`）。开启 Clash / Verge 等系统代理后，检查更新与下载安装包会自动走代理。
- **GitHub Pages 备用更新源**：发布后 Pages 在 PWA 之外同步部署 `update-manifest.json` 与 `updates/<tag>/`（安装版、便携版、APK），镜像地址为 `https://ll5262769-cmd.github.io/serenty-quiz/update-manifest.json`，SHA-256 与 Release 一致。
- **检查和下载双源自动回退**：GitHub 清单不可达时自动改试 Pages 镜像清单；GitHub 资产下载失败时自动切换同版本 Pages 镜像重新下载。Windows 与 Android 均生效，更新中心会标注「更新源：GitHub Pages 备用镜像」。
- **旧版用户注意**：v2.4.0–v2.4.2 旧客户端自身没有代理与镜像能力；若所在网络直连 GitHub 超时，请手动下载安装一次 v2.4.3（同一固定正式签名链，覆盖安装数据不丢），此后即可使用新的更新中心。

### v2.4.2 重要修复
- **空教室查询已恢复**：旧逻辑把筛选表单回发到 `roomschedulequery.jsdo`，只能拿回同一张表单。现改为读取表单中的教学区、教学楼、教学周与星期，POST 到 `roomschedule_week.jsdo`（`room=-1`）获取整栋楼实时占用；新增嵌套 `tr[id=trNNN]` 占用表解析，识别红点 `●` 并把 11/12 小节映射为 6 个大节。「全部教学楼」分批查询会跳过占位选项。

### 核心特性（v2.4.5 更新中心直连优化 + 安卓固定正式签名 + 三端一键更新）
- **Android 固定正式签名（当前 `versionCode = 11`）**：CI 从 GitHub Secrets 注入 RSA-4096 固定签名证书并经 `apksigner verify` 核验后发布 Release APK。**从 v2.3.0（debug 签名）升级到 v2.4.0 只需一次性「整机备份 → 卸载旧版 → 安装新版 → 恢复备份」**，此后所有版本均可直接覆盖安装并保留全部进度。
- **三端自主检测与一键更新**：
  - **Windows 安装版（NSIS）**：并发请求 `releases/latest/download/update-manifest.json` 与 GitHub Pages 镜像清单，取先返回者；支持环境变量与 Windows 系统代理；下载按 jsDelivr CDN → GitHub Release → Pages 镜像顺序尝试，流式下载 + SHA-256 校验，以 `/P /R /UPDATE` 被动静默更新并重启。
  - **Windows 便携版（免安装）**：零 `.cmd` 脚本、全中文路径安全，将当前 exe 改名 `.old`、原地原子替换新版本并重启，启动后自动清理 `.old`。
  - **Android APK**：后台拉取清单、比对签名证书 SHA-256 指纹与安装包完整性，引导授予未知来源权限后通过 `FileProvider` 直接唤起系统安装器。
  - **iPhone / 浏览器 PWA**：仅读取同源 `pwa-version.json`；用户点击「立即更新并刷新」且进度落盘后才发送 `SERENTY_SKIP_WAITING` 平滑刷新。
  - **更新前自动整机备份 & 跳过此版本**：更新前自动保存 `serenty-full-backup-v1` 快照，支持实时 MB 进度、取消清理与跳过单版本提醒。
- **既有能力延续（v2.3.2）**：纸张燃烬双层日夜切换（`1420ms` 从容节奏 + 零阻断交互穿透）、错题重测/新一轮全题型答案遮挡、三级掌握度色阶、赤铜火焰角标、精密光轨晶格与一软两态（哈理工 / 通用高校）。

### 既有能力（v2.1.0 延续）
- **一软两态（默认哈理工模式，支持固定通用高校模式）**：
  - **哈理工专属模式**：保留 3D 哈尔滨理工大学新主楼、教务在线直连（周课表 / 排考 / 零缓存空教室 / 11 优 2 良防全优评教）。
  - **通用高校模式（「教务控制台」）**：3D 切换为 **Serenty 精密天球星仪**，左侧独立空间自动命名为「教务控制台」，支持导入 WakeUp/苹果日历标准 **`.ics` 课表**、手动增删课程与自定义考试日程，全程离线可用。
- **内置课程真删除释放内存 & 课程包分享导出**：书架「管理课程」下所有课程（含内置课程）均支持安全删除（1.5s 倒计时 + 完整课程名确认 + 12s 撤销 + 底部重开恢复），并支持一键导出 `*.course.json` 题库包分享给同学。
- **全场景搜索直达 & 跨课程搜题**：门户语义命令栏支持回车 / 手机软键盘「前往」/ 显式「前往 ↵」按钮跳转与跨全部可见课程搜题直达原题；刷题全局搜索框支持回车直达首条命中。
- **丝滑体验升级**：根治 Windows 端日夜切换抖动跳色；新增双端深色冷启动防闪白；全站升级 Apple 风格 GPU 进退场过渡、极淡星仪氛围背景（可关）、iOS 弹性开关、果冻 Q 弹品牌图标、手机端「筛选与模式」折叠手风琴 + 横滑胶囊条、今日建议刷题量提示、AI 导课提示词双场景模板（整科备考 / 拍照·错题速记），以及作者署名处的「关于 Serenty 四重寓意」卡片。
- **构建防误写云盘保护**：`scripts/build.ps1` 默认仅写入本地 `dist\` 与多端壳层目录，**绝不自动覆写云盘**；仅显式传入 `-SyncDrive` 参数时才同步镜像至 Google Drive。
- **固定启动页**：门户门卡与子空间顶栏提供图钉按钮，可固定冷启动直达门户、教务/教务控制台或刷题空间。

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

> 备选：上传本工程到 GitHub 并在仓库 **Settings → Pages → Source** 选择 **GitHub Actions**，也可自动发布 iPhone PWA 链接。每次 Release 发布成功后，Pages 还会同步部署 `update-manifest.json` 与 `updates/<tag>/` 安装包镜像；同一份安装版/便携版/APK 也会推送到 `assets-<tag>` 资源标签供 jsDelivr CDN 分发，作为更新中心的高速下载源。

---

## 二、Windows 电脑（Tauri 2 独立 `.exe`）& 安卓手机（Kotlin 薄壳 `.apk`）

本工程已配好 **GitHub Actions 全自动云端编译脚本**，你的电脑**不需要安装** Node.js、Rust、Android Studio 或 Gradle：

1. 登录 GitHub，新建或打开已有仓库（**Private 私有仓库也可以**），仓库名填 `serenty-quiz`。
2. 解压 **`Serenty_三端源码与云端打包工程.zip`**，把里面的全部文件（**注意：务必包含隐藏的 `.github` 文件夹！**）上传推送到该仓库的 `main` 分支。
3. 打开仓库顶部的 **Actions** 页面：
   - 会自动开始运行 **`Build Serenty (Windows EXE + Android APK + iPhone PWA)`**（也可点右侧 **Run workflow** 手动触发）。
   - 等待约 **3–6 分钟**，三个任务全部变绿后，滑到页面最下方 **Artifacts**：
     - **`Windows-Tauri-EXE`**：下载解压即得 `Serenty-Windows-Portable.exe`（双击直接打开，免安装）和 `Serenty_2.4.5_x64-setup.exe`（标准安装包）。
     - **`Android-Kotlin-APK`**：下载解压即得 `Serenty-Android.apk`，发到安卓手机直接点击安装即可（无需浏览器、零危险权限，支持直连校园教务在线）。
     - **`Serenty-iPhone-PWA`**：最新的 PWA 离线静态包。

### Windows 独立软件专属能力
- 独立窗口 + 专属双主题星核星轨图标（随日/夜间模式切换），**清理浏览器缓存绝不丢进度**。
- 在软件右上角 **「设置 → 桌面端数据目录」** 可把存档目录直接改到你的 **Google Drive / OneDrive 同步盘** 里。

---

## 三、电脑 ↔ 手机进度无损同步

1. 打开旧设备上的 Serenty → 右上角 **「设置 → 跨设备进度备份与智能合并」** → 点 **复制当前进度码**（`UQZ1:` 开头，兼容旧版 `HVI1:` / `PS1:` / `EM1:`）。
2. 发送到另一台设备（如微信文件传输助手），粘贴到「恢复进度」框中，选 **智能合并** 点确认。
3. 按题时间戳合并，**绝不会冲掉另一端的新进度、星标、便签或已解锁的题型彩蛋**。

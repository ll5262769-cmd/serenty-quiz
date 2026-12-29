# Serenty v2.4.3 · 更新中心修复：系统代理支持 + GitHub Pages 备用更新源

## 本次修复
- **Windows 更新器支持代理**：reqwest 启用 `system-proxy`，并显式读取 `HTTPS_PROXY / ALL_PROXY / HTTP_PROXY` 环境变量与当前用户 Windows 系统代理（`ProxyEnable / ProxyServer`，兼容 `host:port` 与 `http=…;https=…` 写法）。Clash / Verge 等本地代理开启后，检查更新与下载安装包会自动走代理，不再直连 GitHub 超时。
- **新增 GitHub Pages 备用更新源**：每次发布后，Pages 站点在原有 PWA 之外同步部署 `update-manifest.json` 与 `updates/<tag>/` 下的安装版、便携版、APK；镜像清单中的下载地址全部指向 Pages 版本化路径，SHA-256 与 Release 完全一致。
- **检查与下载双源自动回退**：更新中心先请求 GitHub Release 清单，失败时自动改试 Pages 镜像清单；若清单可达但 GitHub 资产下载失败，会自动切换到同一版本的 Pages 镜像资产重新下载（仍校验 SHA-256）。Windows 与 Android 均生效，更新中心会标注「更新源：GitHub Pages 备用镜像」。
- **更快的失败反馈**：检查连接超时 8 秒、总超时 10 秒；两个源都失败时给出中文提示，引导检查网络、开启系统代理/加速器，或点击「发布页」手动下载。
- **版本**：Windows v2.4.3，Android versionName 2.4.3 / versionCode 9，PWA 缓存 `serenty-pwa-v2-259154f2`。
- **回归测试**：`verify_shells.ps1` S4/S5 覆盖「GitHub 清单不可达 → Pages 镜像检查成功」与「GitHub 资产下载失败 → 自动切换镜像重试」；S6 静态校验代理与镜像配置。

## 升级说明
- **v2.4.0–v2.4.2 的旧版 Windows 客户端自身没有代理与镜像能力**：如果所在网络直连 GitHub 超时，旧版无法自动检测到 v2.4.3，请从发布页或 Pages 镜像手动下载一次 v2.4.3 安装包覆盖安装（v2.4.0 起为同一固定正式签名链，覆盖安装不丢数据），之后更新中心才具备代理与双源回退能力。
- Android 固定签名 APK 与 iPhone PWA 沿用原升级路径；若旧版检查更新失败，同样可先手动安装一次 v2.4.3。
- 延续 v2.4.2 的空教室实时查询修复与 v2.4.1 的公式排版、整机备份恢复等全部能力。

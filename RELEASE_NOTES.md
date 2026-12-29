# Serenty v2.4.4 · 更新中心直连优化：双源并发竞速 + jsDelivr 高速下载通道

## 本次改进
- **检查更新双源并发竞速**：同时请求 GitHub Release 清单与 GitHub Pages 镜像清单，任一源先返回有效清单即采用，不再先苦等 GitHub 10 秒超时；直连时 Pages 清单通常 1 秒内返回，走代理时 GitHub 优先返回。
- **下载新增国内可直连的高速 CDN 镜像（jsDelivr）**：每次发布时 CI 把安装版、便携版、APK 推送到仓库的 `assets-v<版本>` 资源标签，发布清单的 `mirrors` 字段声明 `gcore.jsdelivr.net` 与 `testingcf.jsdelivr.net` 两个 jsDelivr 端点的下载地址。更新器按「jsDelivr CDN → GitHub Release → GitHub Pages 镜像」顺序尝试，失败自动切换下一源；下载完成后仍由原生端严格校验清单中的 SHA-256（第三方 CDN 无法替换安装包内容）。
- **下载超时与卡死检测**：下载总超时延长至 900 秒，并新增 30 秒单次读取超时（连接停止传输数据即失败并自动切换下一源）；错误信息附带底层原因链（DNS / 连接 / TLS），便于定位。
- **旧版升级路径不变**：手动安装一次 v2.4.4 后，后续版本即可在不开 VPN 的普通网络下检查并下载更新。
- **版本**：Windows v2.4.4，Android versionName 2.4.4 / versionCode 10，PWA 缓存 `serenty-pwa-v2-277f96ed`。
- **回归测试**：`verify_shells.ps1` S4/S5 覆盖「并发竞速选源」「jsDelivr 优先」「CDN + GitHub 均被挡 → 自动回退 Pages 镜像」；S6 静态校验镜像声明、白名单与资源标签发布步骤。

## 升级说明
- v2.4.3 的检查更新仍会先请求 GitHub（最长 10 秒超时）再尝试 Pages，两个源当时都超时就会显示检查失败；v2.4.0–v2.4.3 的用户请从发布页或 Pages 镜像手动安装一次 v2.4.4（同一固定正式签名链，覆盖安装不丢数据），之后即可使用并发竞速与高速下载通道。
- 若所在网络可以直连 GitHub，则检查与下载会直接走 GitHub；若不能，检查由 Pages 清单兜底，下载由 jsDelivr 高速通道兜底。

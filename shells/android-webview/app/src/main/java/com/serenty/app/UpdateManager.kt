package com.serenty.app

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

class UpdateManager(private val context: Context) {

    private val executor = Executors.newCachedThreadPool()
    private val cancelFlag = AtomicBoolean(false)
    private val inProgress = AtomicBoolean(false)
    private val activeConn = AtomicReference<HttpURLConnection?>(null)

    private val updatesDir: File by lazy {
        File(context.cacheDir, "updates").apply { mkdirs() }
    }

    private val readyApkFile: File
        get() = File(updatesDir, "serenty-update.apk")

    private val tempApkFile: File
        get() = File(updatesDir, "serenty-update.apk.tmp")

    private fun isAllowedHost(host: String): Boolean {
        val h = host.lowercase()
        return h == "github.com" ||
            h == "api.github.com" ||
            h == "objects.githubusercontent.com" ||
            h == "release-assets.githubusercontent.com" ||
            h == "github-releases.githubusercontent.com" ||
            h == "raw.githubusercontent.com" ||
            h.endsWith(".githubusercontent.com") ||
            h.endsWith(".github.io") ||
            h.endsWith(".jsdelivr.net")
    }

    private fun validateHttpsUrl(raw: String): URL {
        val url = URL(raw.trim())
        if (!url.protocol.equals("https", ignoreCase = true)) {
            throw IllegalArgumentException("仅允许 HTTPS 更新地址")
        }
        val host = url.host.orEmpty()
        if (!isAllowedHost(host)) {
            throw IllegalArgumentException("已拦截非白名单更新域名: $host")
        }
        return url
    }

    private fun openWithRedirects(initialUrl: String): HttpURLConnection {
        var curUrl = validateHttpsUrl(initialUrl)
        for (hop in 0 until 8) {
            if (cancelFlag.get()) throw InterruptedException("已取消")
            val conn = (curUrl.openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = 15000
                readTimeout = 30000
                requestMethod = "GET"
                useCaches = false
                setRequestProperty("User-Agent", "Serenty-Android/${BuildConfig.VERSION_NAME}")
                setRequestProperty("Cache-Control", "no-cache")
            }
            activeConn.set(conn)
            val code = conn.responseCode
            if (code in listOf(301, 302, 303, 307, 308)) {
                val loc = conn.getHeaderField("Location")
                conn.disconnect()
                activeConn.compareAndSet(conn, null)
                if (loc.isNullOrBlank()) throw IllegalStateException("重定向缺少 Location 头")
                curUrl = validateHttpsUrl(URL(curUrl, loc.trim()).toString())
                continue
            }
            return conn
        }
        throw IllegalStateException("更新链接重定向次数过多")
    }

    private fun getVersionCodeCompat(): Long {
        return try {
            val pi = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                context.packageManager.getPackageInfo(
                    context.packageName,
                    PackageManager.PackageInfoFlags.of(0)
                )
            } else {
                @Suppress("DEPRECATION")
                context.packageManager.getPackageInfo(context.packageName, 0)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) pi.longVersionCode
            else @Suppress("DEPRECATION") pi.versionCode.toLong()
        } catch (_: Exception) {
            BuildConfig.VERSION_CODE.toLong()
        }
    }

    private fun getCertSha256(): String {
        return try {
            val sigBytes: ByteArray? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val flags = PackageManager.GET_SIGNING_CERTIFICATES
                val pi = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    context.packageManager.getPackageInfo(
                        context.packageName,
                        PackageManager.PackageInfoFlags.of(flags.toLong())
                    )
                } else {
                    @Suppress("DEPRECATION")
                    context.packageManager.getPackageInfo(context.packageName, flags)
                }
                val si = pi.signingInfo
                val sigs = if (si != null && si.hasMultipleSigners()) si.apkContentsSigners else si?.signingCertificateHistory
                sigs?.firstOrNull()?.toByteArray()
            } else {
                @Suppress("DEPRECATION")
                val pi = context.packageManager.getPackageInfo(context.packageName, PackageManager.GET_SIGNATURES)
                @Suppress("DEPRECATION")
                pi.signatures?.firstOrNull()?.toByteArray()
            }
            if (sigBytes == null || sigBytes.isEmpty()) return ""
            val digest = MessageDigest.getInstance("SHA-256").digest(sigBytes)
            digest.joinToString("") { "%02X".format(it) }
        } catch (_: Exception) {
            ""
        }
    }

    private fun canInstallPackages(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.packageManager.canRequestPackageInstalls()
        } else {
            true
        }
    }

    fun getUpdateInfoJson(): String {
        return JSONObject().apply {
            put("platform", "android-webview")
            put("currentVersion", BuildConfig.VERSION_NAME)
            put("versionCode", getVersionCodeCompat())
            put("certSha256", getCertSha256())
            put("canInstallPackages", canInstallPackages())
            put("repo", BuildConfig.UPDATE_REPO)
            put("manifestUrl", BuildConfig.UPDATE_MANIFEST_URL)
        }.toString()
    }

    fun fetchManifest(manifestUrl: String?, onDone: (Boolean, String) -> Unit) {
        executor.execute {
            var conn: HttpURLConnection? = null
            try {
                val target = manifestUrl?.trim().takeUnless { it.isNullOrEmpty() }
                    ?: BuildConfig.UPDATE_MANIFEST_URL
                val prevCancel = cancelFlag.getAndSet(false)
                conn = openWithRedirects(target)
                cancelFlag.set(prevCancel)
                val code = conn.responseCode
                if (code !in 200..299) {
                    onDone(false, "检查更新失败（HTTP $code）")
                    return@execute
                }
                val text = conn.inputStream.use { it.readBytes().toString(Charsets.UTF_8) }
                // Validate JSON format before returning to WebView
                val parsed = JSONObject(text)
                onDone(true, parsed.toString())
            } catch (e: Exception) {
                onDone(false, e.message ?: "检查更新失败")
            } finally {
                try { conn?.disconnect() } catch (_: Exception) {}
                activeConn.compareAndSet(conn, null)
            }
        }
    }

    private fun cleanupStaleTemp() {
        try {
            updatesDir.listFiles()?.forEach { f ->
                if (f.isFile && f.name.endsWith(".tmp")) f.delete()
            }
        } catch (_: Exception) {}
    }

    private fun makeProgressJson(stage: String, done: Long, total: Long, message: String): String {
        val pct = if (total > 0L) ((done * 100L) / total).coerceIn(0L, 100L).toInt() else -1
        return JSONObject().apply {
            put("stage", stage)
            put("downloadedBytes", done)
            put("totalBytes", total)
            put("percent", pct)
            put("message", message)
        }.toString()
    }

    private fun launchApkInstaller(apk: File): Boolean {
        val uri: Uri = FileProvider.getUriForFile(
            context,
            "${context.packageName}.fileprovider",
            apk
        )
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(intent)
        return true
    }

    fun downloadAndInstall(
        reqJson: String,
        onProgress: (String) -> Unit,
        onDone: (Boolean, String) -> Unit
    ) {
        if (!inProgress.compareAndSet(false, true)) {
            onDone(false, "已有更新任务正在进行")
            return
        }
        cancelFlag.set(false)
        executor.execute {
            var conn: HttpURLConnection? = null
            try {
                val req = JSONObject(reqJson)
                val urlStr = req.optString("url", "").trim()
                val expectedSha = req.optString("sha256", "").trim().uppercase()
                if (urlStr.isEmpty()) throw IllegalArgumentException("缺少安装包下载地址")
                if (!Regex("^[0-9A-F]{64}$").matches(expectedSha)) {
                    throw IllegalArgumentException("更新清单缺少有效的 SHA-256 校验值")
                }

                cleanupStaleTemp()
                if (readyApkFile.exists()) readyApkFile.delete()
                onProgress(makeProgressJson("downloading", 0L, 0L, "正在连接更新源…"))

                conn = openWithRedirects(urlStr)
                val code = conn.responseCode
                if (code !in 200..299) {
                    throw IllegalStateException("下载更新包失败（HTTP $code）")
                }

                val totalBytes = conn.contentLengthLong.takeIf { it > 0L } ?: 0L
                val md = MessageDigest.getInstance("SHA-256")
                var downloaded = 0L
                var lastEmit = 0L
                val tmp = tempApkFile

                conn.inputStream.use { input ->
                    BufferedOutputStream(FileOutputStream(tmp)).use { out ->
                        val buf = ByteArray(16 * 1024)
                        while (true) {
                            if (cancelFlag.get()) {
                                throw InterruptedException("已取消更新下载")
                            }
                            val n = input.read(buf)
                            if (n < 0) break
                            out.write(buf, 0, n)
                            md.update(buf, 0, n)
                            downloaded += n
                            val now = System.currentTimeMillis()
                            if (now - lastEmit >= 150L) {
                                lastEmit = now
                                onProgress(makeProgressJson("downloading", downloaded, totalBytes, "正在下载安装包…"))
                            }
                        }
                        out.flush()
                    }
                }
                conn.disconnect()
                activeConn.compareAndSet(conn, null)
                conn = null

                onProgress(makeProgressJson("verifying", downloaded, totalBytes.takeIf { it > 0L } ?: downloaded, "正在校验 SHA-256 完整性…"))
                val actualSha = md.digest().joinToString("") { "%02X".format(it) }
                if (actualSha != expectedSha) {
                    tmp.delete()
                    throw SecurityException("安装包 SHA-256 校验不匹配，已删除损坏文件")
                }

                if (readyApkFile.exists()) readyApkFile.delete()
                if (!tmp.renameTo(readyApkFile)) {
                    tmp.copyTo(readyApkFile, overwrite = true)
                    tmp.delete()
                }

                if (!canInstallPackages()) {
                    onProgress(makeProgressJson("need_permission", downloaded, downloaded, "请先授予「安装未知应用」权限"))
                    val res = JSONObject().apply {
                        put("status", "need_permission")
                        put("apkReady", true)
                    }.toString()
                    onDone(true, res)
                    return@execute
                }

                onProgress(makeProgressJson("installing", downloaded, downloaded, "正在唤起系统安装器…"))
                launchApkInstaller(readyApkFile)
                val res = JSONObject().apply {
                    put("status", "installing")
                    put("apkReady", true)
                }.toString()
                onDone(true, res)
            } catch (e: Exception) {
                cleanupStaleTemp()
                val msg = if (cancelFlag.get()) "已取消更新下载" else (e.message ?: "更新失败")
                onProgress(makeProgressJson(if (cancelFlag.get()) "cancelled" else "error", 0L, 0L, msg))
                onDone(false, msg)
            } finally {
                try { conn?.disconnect() } catch (_: Exception) {}
                activeConn.compareAndSet(conn, null)
                inProgress.set(false)
            }
        }
    }

    fun installReadyApk(onDone: (Boolean, String) -> Unit) {
        try {
            if (!readyApkFile.exists() || readyApkFile.length() <= 0L) {
                onDone(false, "未找到已校验的安装包，请重新下载")
                return
            }
            if (!canInstallPackages()) {
                val res = JSONObject().apply {
                    put("status", "need_permission")
                    put("apkReady", true)
                }.toString()
                onDone(true, res)
                return
            }
            launchApkInstaller(readyApkFile)
            val res = JSONObject().apply {
                put("status", "installing")
                put("apkReady", true)
            }.toString()
            onDone(true, res)
        } catch (e: Exception) {
            onDone(false, e.message ?: "无法唤起安装器")
        }
    }

    fun cancelDownload() {
        cancelFlag.set(true)
        val c = activeConn.getAndSet(null)
        if (c != null) {
            executor.execute {
                try { c.disconnect() } catch (_: Exception) {}
                cleanupStaleTemp()
            }
        } else {
            cleanupStaleTemp()
        }
    }

    fun openInstallPermissionSettings() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val intent = Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:${context.packageName}")
            ).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
        }
    }

    fun openExternalUrl(rawUrl: String): Boolean {
        return try {
            val u = URL(rawUrl.trim())
            if (!u.protocol.equals("https", ignoreCase = true)) return false
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(u.toString())).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            true
        } catch (_: Exception) {
            false
        }
    }

    fun shutdown() {
        cancelDownload()
        executor.shutdownNow()
    }
}

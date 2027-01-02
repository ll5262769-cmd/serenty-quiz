package com.serenty.app

import android.content.Context
import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONTokener
import java.io.File
import java.io.FileOutputStream

class QuizBridge(
    private val context: Context,
    private val campusProxy: CampusProxy,
    private val aiProxy: AiProxy,
    private val updateManager: UpdateManager,
    private val onPickJson: (String) -> Unit,
    private val onSaveText: (String, String, String) -> Unit,
    private val onHaptic: (String) -> Unit,
    private val onThemeChange: (Boolean) -> Unit,
    private val onResolveAsync: (String, Boolean, String) -> Unit,
    private val onUpdateProgress: (String) -> Unit,
    private val onAiStreamEvent: (String) -> Unit
) {
    private val rootDir: File by lazy {
        File(context.filesDir, "quiz_data").apply { mkdirs() }
    }

    private fun sanitizeKey(raw: String?): String? {
        val k = (raw ?: "").trim()
        if (k.isEmpty() || k.length > 160) return null
        if (k.startsWith("/") || k.contains("\\") || k.contains("..")) return null
        for (ch in k) {
            val ok = ch.isLetterOrDigit() && ch.code < 128 || ch == '.' || ch == '_' || ch == '-' || ch == '/'
            if (!ok) return null
        }
        val clean = k.removeSuffix(".json")
        if (clean.isEmpty() || clean.endsWith("/") || clean.contains("//")) return null
        return clean
    }

    private fun keyToFile(key: String): File? {
        val clean = sanitizeKey(key) ?: return null
        val target = File(rootDir, "$clean.json")
        val rootCanonical = rootDir.canonicalPath
        val targetCanonical = target.canonicalPath
        if (!targetCanonical.startsWith(rootCanonical + File.separator)) return null
        return target
    }

    private fun isValidJson(raw: String): Boolean {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return false
        return try {
            val parsed = JSONTokener(trimmed).nextValue()
            parsed != null
        } catch (_: Exception) {
            false
        }
    }

    private fun atomicWrite(target: File, value: String) {
        target.parentFile?.mkdirs()
        val isProgress = target.parentFile?.name == "progress"
        if (isProgress && target.exists() && target.length() > 0L) {
            val bak = File(target.parentFile, "${target.name}.bak")
            val shouldRotate = !bak.exists() || (System.currentTimeMillis() - bak.lastModified() >= 600_000L)
            if (shouldRotate) {
                try { target.copyTo(bak, overwrite = true) } catch (_: Exception) {}
            }
        }
        val tmp = File(target.parentFile, "${target.name}.${System.nanoTime()}.tmp")
        val bytes = value.toByteArray(Charsets.UTF_8)
        FileOutputStream(tmp).use { fos ->
            fos.write(bytes)
            fos.flush()
            try { fos.fd.sync() } catch (_: Exception) {}
        }
        if (!tmp.renameTo(target)) {
            tmp.copyTo(target, overwrite = true)
            tmp.delete()
        }
    }

    @JavascriptInterface
    fun getDataDir(): String = rootDir.absolutePath

    @JavascriptInterface
    fun kvGet(key: String): String {
        return try {
            val f = keyToFile(key) ?: return ""
            if (f.exists()) {
                val txt = f.readText(Charsets.UTF_8)
                if (isValidJson(txt)) return txt
            }
            val bak = File(f.parentFile, "${f.name}.bak")
            if (bak.exists()) {
                val btxt = bak.readText(Charsets.UTF_8)
                if (isValidJson(btxt)) {
                    try { atomicWrite(f, btxt) } catch (_: Exception) {}
                    return btxt
                }
            }
            if (f.exists()) f.readText(Charsets.UTF_8) else ""
        } catch (_: Exception) {
            ""
        }
    }

    @JavascriptInterface
    fun kvSet(key: String, value: String): Boolean {
        return try {
            val f = keyToFile(key) ?: return false
            atomicWrite(f, value)
            true
        } catch (_: Exception) { false }
    }

    @JavascriptInterface
    fun kvDelete(key: String): Boolean {
        return try {
            val f = keyToFile(key) ?: return false
            val bak = File(f.parentFile, "${f.name}.bak")
            (!bak.exists() || bak.delete()) && (!f.exists() || f.delete())
        } catch (_: Exception) { false }
    }

    @JavascriptInterface
    fun kvListPrefix(prefix: String): String {
        return try {
            val p = prefix.trim().trimEnd('/')
            if (p.contains("..") || p.contains("\\") || p.startsWith("/")) return "[]"
            val dir = if (p.isEmpty()) rootDir else File(rootDir, p)
            val arr = JSONArray()
            if (dir.exists() && dir.isDirectory) {
                dir.listFiles()
                    ?.filter { it.isFile && it.name.endsWith(".json") }
                    ?.sortedBy { it.name }
                    ?.forEach { f ->
                        val stem = f.name.removeSuffix(".json")
                        arr.put(if (p.isEmpty()) stem else "$p/$stem")
                    }
            }
            arr.toString()
        } catch (_: Exception) {
            "[]"
        }
    }

    @JavascriptInterface
    fun pickJsonFile(reqId: String) {
        onPickJson(reqId)
    }

    @JavascriptInterface
    fun saveTextFile(reqId: String, filename: String, content: String) {
        onSaveText(reqId, filename, content)
    }

    @JavascriptInterface
    fun setTheme(theme: String) {
        onThemeChange(theme == "dark")
    }

    @JavascriptInterface
    fun haptic(kind: String) {
        onHaptic(kind)
    }

    @JavascriptInterface
    fun campusHttp(reqId: String, reqJson: String) {
        campusProxy.httpRequest(reqId, reqJson) { ok, jsonPayload ->
            onResolveAsync(reqId, ok, org.json.JSONObject.quote(jsonPayload))
        }
    }

    @JavascriptInterface
    fun campusCancelHttp(reqId: String) {
        campusProxy.cancelHttp(reqId)
    }

    @JavascriptInterface
    fun campusClearCookies(reqId: String) {
        campusProxy.clearCookies { ok, literal ->
            onResolveAsync(reqId, ok, literal)
        }
    }

    @JavascriptInterface
    fun campusVaultGet(reqId: String) {
        campusProxy.vaultGet { ok, literal ->
            onResolveAsync(reqId, ok, literal)
        }
    }

    @JavascriptInterface
    fun campusVaultSet(reqId: String, payload: String) {
        campusProxy.vaultSet(payload) { ok, literal ->
            onResolveAsync(reqId, ok, literal)
        }
    }

    @JavascriptInterface
    fun campusVaultClear(reqId: String) {
        campusProxy.vaultClear { ok, literal ->
            onResolveAsync(reqId, ok, literal)
        }
    }

    @JavascriptInterface
    fun aiVaultGet(reqId: String) {
        aiProxy.vaultGet { ok, literal ->
            onResolveAsync(reqId, ok, literal)
        }
    }

    @JavascriptInterface
    fun aiVaultSet(reqId: String, payload: String) {
        aiProxy.vaultSet(payload) { ok, literal ->
            onResolveAsync(reqId, ok, literal)
        }
    }

    @JavascriptInterface
    fun aiVaultClear(reqId: String) {
        aiProxy.vaultClear { ok, literal ->
            onResolveAsync(reqId, ok, literal)
        }
    }

    @JavascriptInterface
    fun aiHttpRequest(reqId: String, reqJson: String) {
        aiProxy.httpRequest(reqId, reqJson) { ok, jsonPayload ->
            onResolveAsync(reqId, ok, org.json.JSONObject.quote(jsonPayload))
        }
    }

    @JavascriptInterface
    fun aiStreamStart(reqId: String, reqJson: String) {
        aiProxy.streamStart(
            callbackReqId = reqId,
            reqJson = reqJson,
            onEvent = { eventJson -> onAiStreamEvent(eventJson) },
            onDone = { ok, literal -> onResolveAsync(reqId, ok, literal) }
        )
    }

    @JavascriptInterface
    fun aiStreamCancel(reqId: String) {
        aiProxy.cancel(reqId)
    }

    @JavascriptInterface
    fun updateGetInfo(): String = updateManager.getUpdateInfoJson()

    @JavascriptInterface
    fun updateCheck(reqId: String, manifestUrl: String) {
        updateManager.fetchManifest(manifestUrl) { ok, payload ->
            onResolveAsync(reqId, ok, org.json.JSONObject.quote(payload))
        }
    }

    @JavascriptInterface
    fun updateDownloadAndInstall(reqId: String, reqJson: String) {
        updateManager.downloadAndInstall(
            reqJson = reqJson,
            onProgress = { progressJson -> onUpdateProgress(progressJson) },
            onDone = { ok, payload -> onResolveAsync(reqId, ok, org.json.JSONObject.quote(payload)) }
        )
    }

    @JavascriptInterface
    fun updateInstallReady(reqId: String) {
        updateManager.installReadyApk { ok, payload ->
            onResolveAsync(reqId, ok, org.json.JSONObject.quote(payload))
        }
    }

    @JavascriptInterface
    fun updateCancel() {
        updateManager.cancelDownload()
    }

    @JavascriptInterface
    fun openInstallPermissionSettings() {
        updateManager.openInstallPermissionSettings()
    }

    @JavascriptInterface
    fun openExternalUrl(url: String): Boolean = updateManager.openExternalUrl(url)
}

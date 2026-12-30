package com.serenty.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONObject
import java.io.BufferedReader
import java.io.ByteArrayOutputStream
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.security.KeyStore
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class AiProxy(private val context: Context) {

    private val keyAlias = "serenty_ai_aes_key"
    private val prefsName = "serenty_ai_vault"
    private val prefVaultKey = "ai_vault_enc"
    private val defaultTimeoutMs = 105_000
    private val defaultUa = "Serenty-Android/${BuildConfig.VERSION_NAME}"

    private val executor = Executors.newCachedThreadPool()
    private val activeConns = ConcurrentHashMap<String, HttpURLConnection>()
    private val cancelledIds = ConcurrentHashMap.newKeySet<String>()

    private val prefs by lazy {
        context.getSharedPreferences(prefsName, Context.MODE_PRIVATE)
    }

    private fun getOrCreateKey(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        val existing = ks.getKey(keyAlias, null)
        if (existing is SecretKey) return existing
        val kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        val spec = KeyGenParameterSpec.Builder(
            keyAlias,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build()
        kg.init(spec)
        return kg.generateKey()
    }

    private fun encryptString(plain: String): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
        val iv = cipher.iv
        val enc = cipher.doFinal(plain.toByteArray(Charsets.UTF_8))
        val out = ByteArray(1 + iv.size + enc.size)
        out[0] = iv.size.toByte()
        System.arraycopy(iv, 0, out, 1, iv.size)
        System.arraycopy(enc, 0, out, 1 + iv.size, enc.size)
        return Base64.encodeToString(out, Base64.NO_WRAP)
    }

    private fun decryptString(encoded: String): String? {
        return try {
            val raw = Base64.decode(encoded, Base64.NO_WRAP)
            if (raw.size < 2) return null
            val ivLen = raw[0].toInt() and 0xFF
            if (ivLen <= 0 || raw.size <= 1 + ivLen) return null
            val iv = raw.copyOfRange(1, 1 + ivLen)
            val enc = raw.copyOfRange(1 + ivLen, raw.size)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), GCMParameterSpec(128, iv))
            String(cipher.doFinal(enc), Charsets.UTF_8)
        } catch (_: Exception) {
            null
        }
    }

    // Strict HTTPS enforcement on Android (preserves network_security_config cleartextTrafficPermitted="false")
    private fun validateAiUrl(raw: String): URL {
        val url = URL(raw.trim())
        if (!url.protocol.equals("https", ignoreCase = true)) {
            throw IllegalArgumentException("Android 端仅允许 HTTPS AI 接口地址（安全基线）")
        }
        if (url.host.isNullOrBlank()) {
            throw IllegalArgumentException("AI 接口地址缺少主机名")
        }
        return url
    }

    private fun applyHeaders(conn: HttpURLConnection, headersObj: JSONObject?, isStream: Boolean) {
        conn.setRequestProperty("User-Agent", defaultUa)
        conn.setRequestProperty("Cache-Control", "no-cache")
        conn.setRequestProperty("Accept", if (isStream) "text/event-stream, application/json" else "application/json")
        var hasContentType = false
        if (headersObj != null) {
            val it = headersObj.keys()
            while (it.hasNext()) {
                val k = it.next().trim()
                if (k.isEmpty() || k.equals("host", ignoreCase = true) || k.equals("content-length", ignoreCase = true)) {
                    continue
                }
                val v = headersObj.optString(k, "").trim()
                conn.setRequestProperty(k, v)
                if (k.equals("content-type", ignoreCase = true)) hasContentType = true
            }
        }
        if (!hasContentType) {
            conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8")
        }
    }

    private fun readStreamText(ins: java.io.InputStream?): String {
        if (ins == null) return ""
        return ins.use { stream ->
            val bos = ByteArrayOutputStream()
            val buf = ByteArray(8192)
            while (true) {
                val n = stream.read(buf)
                if (n < 0) break
                bos.write(buf, 0, n)
            }
            bos.toString("UTF-8")
        }
    }

    private fun makeStreamEvent(reqId: String, type: String, data: String = "", status: Int = 0, message: String = ""): String {
        return JSONObject().apply {
            put("reqId", reqId)
            put("type", type)
            put("data", data)
            put("status", status)
            put("message", message)
        }.toString()
    }

    private fun makeErrorResp(startedMs: Long, status: Int, msg: String): String {
        return JSONObject().apply {
            put("ok", false)
            put("status", status)
            put("contentType", "")
            put("body", "")
            put("elapsedMs", System.currentTimeMillis() - startedMs)
            put("error", msg)
        }.toString()
    }

    fun cancel(reqId: String) {
        val clean = reqId.trim()
        if (clean.isEmpty()) return
        if (cancelledIds.size > 128) cancelledIds.clear()
        cancelledIds.add(clean)
        val conn = activeConns[clean]
        if (conn != null) {
            executor.execute {
                try { conn.disconnect() } catch (_: Exception) {}
            }
        }
    }

    fun httpRequest(callbackReqId: String, reqJson: String, onDone: (Boolean, String) -> Unit) {
        executor.execute {
            val started = System.currentTimeMillis()
            var cancelKey = callbackReqId
            try {
                val req = JSONObject(reqJson)
                val customId = req.optString("reqId", "").trim()
                if (customId.isNotEmpty()) cancelKey = customId
                var curUrl = validateAiUrl(req.optString("url", ""))
                var method = req.optString("method", "POST").uppercase()
                if (method != "GET" && method != "POST" && method != "PUT" && method != "DELETE") method = "POST"
                val timeoutMs = req.optInt("timeoutMs", defaultTimeoutMs).coerceIn(5_000, 180_000)
                val headersObj = req.optJSONObject("headers")
                val bodyStr = if (req.isNull("body")) "" else req.optString("body", "")

                for (hop in 0 until 5) {
                    if (cancelledIds.contains(cancelKey)) {
                        onDone(true, makeErrorResp(started, 0, "请求已取消"))
                        return@execute
                    }
                    val conn = (curUrl.openConnection() as HttpURLConnection).apply {
                        instanceFollowRedirects = false
                        connectTimeout = 15_000
                        readTimeout = timeoutMs
                        requestMethod = method
                        useCaches = false
                    }
                    applyHeaders(conn, headersObj, isStream = false)
                    activeConns[cancelKey] = conn

                    if (method != "GET" && bodyStr.isNotEmpty()) {
                        val bytes = bodyStr.toByteArray(Charsets.UTF_8)
                        conn.doOutput = true
                        conn.setFixedLengthStreamingMode(bytes.size)
                        conn.outputStream.use { it.write(bytes) }
                    }

                    val status = conn.responseCode
                    if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                        val loc = conn.getHeaderField("Location")
                        conn.disconnect()
                        if (!loc.isNullOrBlank()) {
                            curUrl = validateAiUrl(URL(curUrl, loc.trim()).toString())
                            if (status == 301 || status == 302 || status == 303) method = "GET"
                            continue
                        }
                    }

                    val contentType = conn.contentType ?: ""
                    val respText = readStreamText(if (status in 200..299) conn.inputStream else conn.errorStream)
                    conn.disconnect()

                    val out = JSONObject().apply {
                        put("ok", status in 200..299)
                        put("status", status)
                        put("contentType", contentType)
                        put("body", respText)
                        put("elapsedMs", System.currentTimeMillis() - started)
                        put("error", JSONObject.NULL)
                    }.toString()
                    onDone(true, out)
                    return@execute
                }
                onDone(true, makeErrorResp(started, 0, "AI 接口重定向次数过多"))
            } catch (e: Exception) {
                val msg = if (cancelledIds.contains(cancelKey)) "请求已取消" else (e.message ?: "AI 网络请求失败")
                onDone(true, makeErrorResp(started, 0, msg))
            } finally {
                activeConns.remove(cancelKey)
                cancelledIds.remove(cancelKey)
            }
        }
    }

    fun streamStart(
        callbackReqId: String,
        reqJson: String,
        onEvent: (String) -> Unit,
        onDone: (Boolean, String) -> Unit
    ) {
        executor.execute {
            var streamKey = callbackReqId
            try {
                val req = JSONObject(reqJson)
                val customId = req.optString("reqId", "").trim()
                if (customId.isNotEmpty()) streamKey = customId
                var curUrl = validateAiUrl(req.optString("url", ""))
                val timeoutMs = req.optInt("timeoutMs", defaultTimeoutMs).coerceIn(5_000, 180_000)
                val headersObj = req.optJSONObject("headers")
                val bodyStr = if (req.isNull("body")) "" else req.optString("body", "")

                for (hop in 0 until 5) {
                    if (cancelledIds.contains(streamKey)) {
                        onEvent(makeStreamEvent(streamKey, "cancelled", message = "已停止生成"))
                        onDone(true, "false")
                        return@execute
                    }
                    val conn = (curUrl.openConnection() as HttpURLConnection).apply {
                        instanceFollowRedirects = false
                        connectTimeout = 15_000
                        readTimeout = timeoutMs
                        requestMethod = "POST"
                        useCaches = false
                    }
                    applyHeaders(conn, headersObj, isStream = true)
                    activeConns[streamKey] = conn

                    if (bodyStr.isNotEmpty()) {
                        val bytes = bodyStr.toByteArray(Charsets.UTF_8)
                        conn.doOutput = true
                        conn.setFixedLengthStreamingMode(bytes.size)
                        conn.outputStream.use { it.write(bytes) }
                    }

                    val status = conn.responseCode
                    if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                        val loc = conn.getHeaderField("Location")
                        conn.disconnect()
                        if (!loc.isNullOrBlank()) {
                            curUrl = validateAiUrl(URL(curUrl, loc.trim()).toString())
                            continue
                        }
                    }

                    if (status !in 200..299) {
                        val errText = readStreamText(conn.errorStream).take(260)
                        conn.disconnect()
                        onEvent(makeStreamEvent(streamKey, "error", data = errText, status = status, message = "AI 服务返回 HTTP $status"))
                        onDone(true, "false")
                        return@execute
                    }

                    val contentType = (conn.contentType ?: "").lowercase()
                    if (!contentType.contains("text/event-stream")) {
                        val rawBody = readStreamText(conn.inputStream)
                        conn.disconnect()
                        onEvent(makeStreamEvent(streamKey, "raw", data = rawBody, status = status))
                        onEvent(makeStreamEvent(streamKey, "done", status = status))
                        onDone(true, "true")
                        return@execute
                    }

                    var sawDone = false
                    BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8)).use { reader ->
                        while (true) {
                            if (cancelledIds.contains(streamKey)) {
                                onEvent(makeStreamEvent(streamKey, "cancelled", status = status, message = "已停止生成"))
                                conn.disconnect()
                                onDone(true, "false")
                                return@execute
                            }
                            val line = reader.readLine() ?: break
                            if (line.isBlank() || line.startsWith(":")) continue
                            if (line.startsWith("data:")) {
                                val payload = line.substring(5).trimStart()
                                if (payload == "[DONE]") {
                                    sawDone = true
                                    break
                                }
                                onEvent(makeStreamEvent(streamKey, "sse", data = payload, status = status))
                            }
                        }
                    }
                    conn.disconnect()
                    if (!cancelledIds.contains(streamKey)) {
                        onEvent(makeStreamEvent(streamKey, "done", status = status))
                    }
                    onDone(true, if (sawDone || !cancelledIds.contains(streamKey)) "true" else "false")
                    return@execute
                }
                onEvent(makeStreamEvent(streamKey, "error", message = "AI 接口重定向次数过多"))
                onDone(true, "false")
            } catch (e: Exception) {
                if (cancelledIds.contains(streamKey)) {
                    onEvent(makeStreamEvent(streamKey, "cancelled", message = "已停止生成"))
                } else {
                    onEvent(makeStreamEvent(streamKey, "error", message = e.message ?: "流式连接中断"))
                }
                onDone(true, "false")
            } finally {
                activeConns.remove(streamKey)
                cancelledIds.remove(streamKey)
            }
        }
    }

    fun vaultGet(onDone: (Boolean, String) -> Unit) {
        executor.execute {
            try {
                val enc = prefs.getString(prefVaultKey, null)
                if (enc.isNullOrEmpty()) {
                    onDone(true, "null")
                    return@execute
                }
                val plain = decryptString(enc)
                if (plain == null) onDone(true, "null")
                else onDone(true, JSONObject.quote(plain))
            } catch (e: Exception) {
                onDone(false, JSONObject.quote(e.message ?: "读取 AI 凭证失败"))
            }
        }
    }

    fun vaultSet(payload: String, onDone: (Boolean, String) -> Unit) {
        executor.execute {
            try {
                val enc = encryptString(payload)
                prefs.edit().putString(prefVaultKey, enc).apply()
                onDone(true, "true")
            } catch (e: Exception) {
                onDone(false, JSONObject.quote(e.message ?: "保存 AI 凭证失败"))
            }
        }
    }

    fun vaultClear(onDone: (Boolean, String) -> Unit) {
        executor.execute {
            try {
                prefs.edit().remove(prefVaultKey).apply()
                onDone(true, "true")
            } catch (e: Exception) {
                onDone(false, JSONObject.quote(e.message ?: "清除 AI 凭证失败"))
            }
        }
    }

    fun shutdown() {
        for ((_, conn) in activeConns) {
            try { conn.disconnect() } catch (_: Exception) {}
        }
        activeConns.clear()
        executor.shutdownNow()
    }
}

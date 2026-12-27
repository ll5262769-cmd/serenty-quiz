package com.serenty.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.security.KeyStore
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class CampusProxy(private val context: Context) {

    private val allowedHost = "jwzx.hrbust.edu.cn"
    private val keyAlias = "serenty_campus_aes_key"
    private val prefsName = "serenty_campus_vault"
    private val prefVaultKey = "vault_enc"
    private val prefCookiesKey = "cookies_enc"
    private val defaultUa = "Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"

    private val executor = Executors.newCachedThreadPool()
    private val activeConns = ConcurrentHashMap<String, HttpURLConnection>()
    private val cancelledIds = ConcurrentHashMap.newKeySet<String>()
    private val cookieLock = Any()
    private val cookieJar = LinkedHashMap<String, String>()
    private var cookiesLoaded = false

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

    private fun ensureCookiesLoaded() {
        synchronized(cookieLock) {
            if (cookiesLoaded) return
            cookiesLoaded = true
            val enc = prefs.getString(prefCookiesKey, null) ?: return
            val jsonStr = decryptString(enc) ?: return
            try {
                val obj = JSONObject(jsonStr)
                val it = obj.keys()
                while (it.hasNext()) {
                    val k = it.next()
                    val v = obj.optString(k, "")
                    if (k.isNotEmpty() && v.isNotEmpty()) {
                        cookieJar[k] = v
                    }
                }
            } catch (_: Exception) {
            }
        }
    }

    private fun persistCookies() {
        val snapshot = synchronized(cookieLock) { LinkedHashMap(cookieJar) }
        try {
            if (snapshot.isEmpty()) {
                prefs.edit().remove(prefCookiesKey).apply()
                return
            }
            val obj = JSONObject()
            for ((k, v) in snapshot) obj.put(k, v)
            val enc = encryptString(obj.toString())
            prefs.edit().putString(prefCookiesKey, enc).apply()
        } catch (_: Exception) {
        }
    }

    private fun cookieHeaderValue(): String {
        return synchronized(cookieLock) {
            cookieJar.entries.joinToString("; ") { "${it.key}=${it.value}" }
        }
    }

    private fun storeSetCookie(headerVal: String) {
        val firstSeg = headerVal.substringBefore(';').trim()
        val eqIdx = firstSeg.indexOf('=')
        if (eqIdx <= 0) return
        val name = firstSeg.substring(0, eqIdx).trim()
        val value = firstSeg.substring(eqIdx + 1).trim()
        if (name.isEmpty()) return
        val lower = headerVal.lowercase()
        val expired = value.isEmpty() ||
            lower.contains("max-age=0") ||
            lower.contains("expires=thu, 01 jan 1970")
        synchronized(cookieLock) {
            if (expired) cookieJar.remove(name) else cookieJar[name] = value
        }
    }

    private fun validateCampusUrl(raw: String): URL {
        val url = URL(raw.trim())
        val proto = url.protocol.lowercase()
        if (proto != "http" && proto != "https") {
            throw IllegalArgumentException("仅允许访问 HTTP/HTTPS 教务地址")
        }
        val host = url.host.lowercase()
        if (host != allowedHost) {
            throw IllegalArgumentException("已拦截非教务白名单域名: $host")
        }
        return url
    }

    private fun encodeFormBody(formArr: JSONArray?, charsetName: String): ByteArray {
        if (formArr == null || formArr.length() == 0) return ByteArray(0)
        val useGbk = charsetName.lowercase().let {
            it.contains("gbk") || it.contains("gb2312") || it.contains("gb18030")
        }
        val encName = if (useGbk) "GBK" else "UTF-8"
        val sb = StringBuilder()
        for (i in 0 until formArr.length()) {
            val pair = formArr.optJSONArray(i) ?: continue
            val k = pair.optString(0, "")
            val v = pair.optString(1, "")
            if (sb.length > 0) sb.append('&')
            sb.append(URLEncoder.encode(k, encName))
            sb.append('=')
            sb.append(URLEncoder.encode(v, encName))
        }
        return sb.toString().toByteArray(Charsets.ISO_8859_1)
    }

    private fun makeErrorResponse(finalUrl: String, status: Int, startedMs: Long, msg: String): String {
        return JSONObject().apply {
            put("ok", false)
            put("status", status)
            put("finalUrl", finalUrl)
            put("contentType", "")
            put("bodyBase64", "")
            put("elapsedMs", System.currentTimeMillis() - startedMs)
            put("error", msg)
        }.toString()
    }

    private fun isKeyCancelled(cancelKey: String): Boolean {
        if (cancelKey.isEmpty()) return false
        if (cancelledIds.contains(cancelKey)) return true
        for (p in cancelledIds) {
            if (cancelKey.startsWith("${p}_")) return true
        }
        return false
    }

    fun cancelHttp(reqId: String) {
        val clean = reqId.trim()
        if (clean.isEmpty()) return
        if (cancelledIds.size > 128) cancelledIds.clear()
        cancelledIds.add(clean)
        val targets = ArrayList<HttpURLConnection>()
        for ((k, conn) in activeConns) {
            if (k == clean || k.startsWith("${clean}_")) {
                targets.add(conn)
            }
        }
        if (targets.isNotEmpty()) {
            executor.execute {
                for (conn in targets) {
                    try { conn.disconnect() } catch (_: Exception) {}
                }
            }
        }
    }

    fun httpRequest(callbackReqId: String, reqJson: String, onDone: (Boolean, String) -> Unit) {
        executor.execute {
            val started = System.currentTimeMillis()
            var cookiesDirty = false
            var curUrlStr = ""
            var cancelKey = callbackReqId
            try {
                ensureCookiesLoaded()
                val req = JSONObject(reqJson)
                val customId = req.optString("reqId", "").trim()
                if (customId.isNotEmpty()) cancelKey = customId
                var curMethod = req.optString("method", "GET").uppercase()
                if (curMethod != "POST") curMethod = "GET"
                curUrlStr = req.optString("url", "")
                var curUrl = validateCampusUrl(curUrlStr)
                var curForm: JSONArray? = req.optJSONArray("form")
                val formCharset = req.optString("formCharset", "UTF-8").ifBlank { "UTF-8" }
                var curReferer = req.optString("referer", "")
                val noCache = if (req.has("noCache")) req.optBoolean("noCache", true) else true

                for (hop in 0 until 8) {
                    if (isKeyCancelled(cancelKey)) {
                        onDone(true, makeErrorResponse(curUrlStr, 0, started, "请求已取消"))
                        return@execute
                    }
                    val conn = (curUrl.openConnection() as HttpURLConnection).apply {
                        instanceFollowRedirects = false
                        connectTimeout = 10000
                        readTimeout = 20000
                        requestMethod = curMethod
                        useCaches = false
                        setRequestProperty("User-Agent", defaultUa)
                        val ck = cookieHeaderValue()
                        if (ck.isNotEmpty()) setRequestProperty("Cookie", ck)
                        if (noCache) {
                            setRequestProperty("Cache-Control", "no-cache, no-store, must-revalidate")
                            setRequestProperty("Pragma", "no-cache")
                        }
                        if (curReferer.isNotBlank()) {
                            setRequestProperty("Referer", curReferer.trim())
                        }
                    }
                    activeConns[cancelKey] = conn

                    if (curMethod == "POST" && curForm != null) {
                        val useGbk = formCharset.lowercase().let {
                            it.contains("gbk") || it.contains("gb2312") || it.contains("gb18030")
                        }
                        val bodyBytes = encodeFormBody(curForm, formCharset)
                        conn.doOutput = true
                        conn.setRequestProperty(
                            "Content-Type",
                            if (useGbk) "application/x-www-form-urlencoded; charset=GBK"
                            else "application/x-www-form-urlencoded; charset=UTF-8"
                        )
                        conn.setFixedLengthStreamingMode(bodyBytes.size)
                        conn.outputStream.use { out -> out.write(bodyBytes) }
                    }

                    val status = conn.responseCode
                    val headers = conn.headerFields
                    if (headers != null) {
                        for ((hk, vals) in headers) {
                            if (hk != null && hk.equals("Set-Cookie", ignoreCase = true) && vals != null) {
                                for (sc in vals) {
                                    if (!sc.isNullOrBlank()) {
                                        storeSetCookie(sc)
                                        cookiesDirty = true
                                    }
                                }
                            }
                        }
                    }

                    if (status == 301 || status == 302 || status == 303 || status == 307 || status == 308) {
                        val loc = conn.getHeaderField("Location")
                        conn.disconnect()
                        if (!loc.isNullOrBlank()) {
                            val nextUrl = URL(curUrl, loc.trim())
                            val validated = validateCampusUrl(nextUrl.toString())
                            curReferer = curUrl.toString()
                            curUrl = validated
                            curUrlStr = validated.toString()
                            if (status == 301 || status == 302 || status == 303) {
                                curMethod = "GET"
                                curForm = null
                            }
                            continue
                        }
                    }

                    val contentType = conn.contentType ?: ""
                    val stream = if (status in 200..399) conn.inputStream else conn.errorStream
                    val bytes = if (stream != null) {
                        stream.use { ins ->
                            val bos = ByteArrayOutputStream()
                            val buf = ByteArray(8192)
                            while (true) {
                                val n = ins.read(buf)
                                if (n < 0) break
                                bos.write(buf, 0, n)
                            }
                            bos.toByteArray()
                        }
                    } else {
                        ByteArray(0)
                    }
                    conn.disconnect()

                    if (cookiesDirty) persistCookies()
                    val respObj = JSONObject().apply {
                        put("ok", status in 200..399)
                        put("status", status)
                        put("finalUrl", curUrl.toString())
                        put("contentType", contentType)
                        put("bodyBase64", Base64.encodeToString(bytes, Base64.NO_WRAP))
                        put("elapsedMs", System.currentTimeMillis() - started)
                        put("error", JSONObject.NULL)
                    }
                    onDone(true, respObj.toString())
                    return@execute
                }

                if (cookiesDirty) persistCookies()
                onDone(true, makeErrorResponse(curUrlStr, 0, started, "重定向次数过多"))
            } catch (e: Exception) {
                if (cookiesDirty) persistCookies()
                val msg = if (isKeyCancelled(cancelKey)) "请求已取消" else (e.message ?: "网络请求失败")
                onDone(true, makeErrorResponse(curUrlStr, 0, started, msg))
            } finally {
                activeConns.remove(cancelKey)
                cancelledIds.remove(cancelKey)
            }
        }
    }

    fun clearCookies(onDone: (Boolean, String) -> Unit) {
        executor.execute {
            synchronized(cookieLock) { cookieJar.clear() }
            prefs.edit().remove(prefCookiesKey).apply()
            onDone(true, "true")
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
                onDone(false, JSONObject.quote(e.message ?: "读取凭证失败"))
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
                onDone(false, JSONObject.quote(e.message ?: "保存凭证失败"))
            }
        }
    }

    fun vaultClear(onDone: (Boolean, String) -> Unit) {
        executor.execute {
            try {
                prefs.edit().remove(prefVaultKey).apply()
                onDone(true, "true")
            } catch (e: Exception) {
                onDone(false, JSONObject.quote(e.message ?: "清除凭证失败"))
            }
        }
    }

    fun shutdown() {
        executor.shutdownNow()
    }
}

package com.serenty.app

import android.annotation.SuppressLint
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.provider.OpenableColumns
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import org.json.JSONObject
import java.io.File
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private val ioExecutor = Executors.newSingleThreadExecutor()

    private var pendingPickReqId: String? = null
    private var pendingSaveReqId: String? = null
    private var pendingSaveContent: String? = null
    private var lastBackMs: Long = 0L

    private val openDocLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        val reqId = pendingPickReqId ?: return@registerForActivityResult
        pendingPickReqId = null
        if (uri == null) {
            resolveJs(reqId, true, "null")
            return@registerForActivityResult
        }
        ioExecutor.execute {
            try {
                val name = queryDisplayName(uri) ?: "file.json"
                val text = contentResolver.openInputStream(uri)?.use { stream ->
                    stream.readBytes().toString(Charsets.UTF_8)
                } ?: throw IllegalStateException("无法读取文件内容")
                val payload = JSONObject().apply {
                    put("name", name)
                    put("text", text)
                }.toString()
                resolveJs(reqId, true, JSONObject.quote(payload))
            } catch (e: Exception) {
                resolveJs(reqId, false, JSONObject.quote(e.message ?: "读取文件失败"))
            }
        }
    }

    private val createDocLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("application/json")
    ) { uri: Uri? ->
        val reqId = pendingSaveReqId ?: return@registerForActivityResult
        val content = pendingSaveContent ?: ""
        pendingSaveReqId = null
        pendingSaveContent = null
        if (uri == null) {
            resolveJs(reqId, true, "false")
            return@registerForActivityResult
        }
        ioExecutor.execute {
            try {
                contentResolver.openOutputStream(uri, "wt")?.use { out ->
                    out.write(content.toByteArray(Charsets.UTF_8))
                } ?: throw IllegalStateException("无法写入目标文件")
                resolveJs(reqId, true, "true")
            } catch (e: Exception) {
                resolveJs(reqId, false, JSONObject.quote(e.message ?: "保存文件失败"))
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#F5F4EF"))
            overScrollMode = WebView.OVER_SCROLL_IF_CONTENT_SCROLLS
        }
        setContentView(webView)

        // Apply safe-area padding for status & navigation bars across Android 10–15
        ViewCompat.setOnApplyWindowInsetsListener(webView) { v, insets ->
            val sys = insets.getInsets(WindowInsetsCompat.Type.systemBars())
            v.setPadding(sys.left, sys.top, sys.right, sys.bottom)
            insets
        }
        applySystemBars(false)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            useWideViewPort = true
            loadWithOverviewMode = true
            textZoom = 100
        }

        val bridge = QuizBridge(
            context = this,
            onPickJson = { reqId ->
                runOnUiThread {
                    pendingPickReqId = reqId
                    // Include text/plain and */* so JSON files downloaded via chat apps stay selectable
                    openDocLauncher.launch(arrayOf("application/json", "text/plain", "*/*"))
                }
            },
            onSaveText = { reqId, filename, content ->
                runOnUiThread {
                    pendingSaveReqId = reqId
                    pendingSaveContent = content
                    val safeName = File(filename).name.ifBlank { "export.json" }
                    createDocLauncher.launch(safeName)
                }
            },
            onThemeChange = { isDark ->
                runOnUiThread { applySystemBars(isDark) }
            }
        )

        webView.addJavascriptInterface(bridge, "AndroidQuizBridge")
        webView.webViewClient = object : WebViewClientCompat() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){ return !!(window.__QUIZ_APP__ && window.__QUIZ_APP__.handleBack && window.__QUIZ_APP__.handleBack()); })()"
                ) { result ->
                    if (result == "true") return@evaluateJavascript
                    val now = System.currentTimeMillis()
                    if (now - lastBackMs < 2000L) {
                        finish()
                    } else {
                        lastBackMs = now
                        Toast.makeText(this@MainActivity, "再按一次退出 Serenty", Toast.LENGTH_SHORT).show()
                    }
                }
            }
        })

        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
    }

    private fun applySystemBars(isDark: Boolean) {
        val bg = Color.parseColor(if (isDark) "#1F1E1D" else "#F5F4EF")
        @Suppress("DEPRECATION")
        window.statusBarColor = bg
        @Suppress("DEPRECATION")
        window.navigationBarColor = bg
        webView.setBackgroundColor(bg)
        val controller = WindowInsetsControllerCompat(window, webView)
        controller.isAppearanceLightStatusBars = !isDark
        controller.isAppearanceLightNavigationBars = !isDark
    }

    private fun queryDisplayName(uri: Uri): String? {
        return try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) c.getString(0) else null
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun resolveJs(reqId: String, ok: Boolean, literalPayload: String) {
        val safeReq = JSONObject.quote(reqId)
        val js = "window.__ANDROID_BRIDGE_CB__ && window.__ANDROID_BRIDGE_CB__($safeReq, $ok, $literalPayload);"
        runOnUiThread {
            webView.evaluateJavascript(js, null)
        }
    }

    override fun onDestroy() {
        ioExecutor.shutdownNow()
        webView.destroy()
        super.onDestroy()
    }
}

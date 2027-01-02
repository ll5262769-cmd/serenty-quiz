package com.serenty.app

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.view.HapticFeedbackConstants
import android.view.ViewGroup
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import org.json.JSONObject
import java.io.File
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var campusProxy: CampusProxy
    private lateinit var aiProxy: AiProxy
    private lateinit var updateManager: UpdateManager
    private val ioExecutor = Executors.newSingleThreadExecutor()

    private val library = LibraryBridge(this,ioExecutor,::resolveJs)
    private var filesCallback: android.webkit.ValueCallback<Array<Uri>>? = null
    private val filesPicker=registerForActivityResult(ActivityResultContracts.OpenMultipleDocuments()){ uris ->
        val safe=uris.filter{it.scheme=="content" && it.authority!=packageName+".fileprovider"}
        filesCallback?.onReceiveValue(if(safe.isEmpty())null else safe.toTypedArray())
        filesCallback=null
    }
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
    ) { uri: Uri? -> handleCreateDocResult(uri) }

    private val createMdDocLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("text/markdown")
    ) { uri: Uri? -> handleCreateDocResult(uri) }

    private val createHtmlDocLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("text/html")
    ) { uri: Uri? -> handleCreateDocResult(uri) }

    private fun handleCreateDocResult(uri: Uri?) {
        val reqId = pendingSaveReqId ?: return
        val content = pendingSaveContent ?: ""
        pendingSaveReqId = null
        pendingSaveContent = null
        if (uri == null) {
            resolveJs(reqId, true, "false")
            return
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
        WindowCompat.setDecorFitsSystemWindows(window, false)

        val prefs = getSharedPreferences("serenty_prefs", Context.MODE_PRIVATE)
        val sysNight = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        val initDark = if (prefs.contains("theme_dark")) prefs.getBoolean("theme_dark", sysNight) else sysNight
        val initBg = Color.parseColor(if (initDark) "#1F1E1D" else "#F5F4EF")

        rootContainer = FrameLayout(this).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(initBg)
        }

        webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(initBg)
            overScrollMode = WebView.OVER_SCROLL_IF_CONTENT_SCROLLS
        }
        rootContainer.addView(webView)
        setContentView(rootContainer)

        // Android WebView ignores its own View.setPadding(); apply insets on the parent FrameLayout
        // so content stays clear of status bar, display cutout / capsule, navigation bar, and IME.
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { v, insets ->
            val sys = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
            v.setPadding(sys.left, sys.top, sys.right, maxOf(sys.bottom, ime.bottom))
            WindowInsetsCompat.CONSUMED
        }
        ViewCompat.requestApplyInsets(rootContainer)
        applySystemBars(initDark)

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

        campusProxy = CampusProxy(this)
        aiProxy = AiProxy(this)
        updateManager = UpdateManager(this)

        val bridge = QuizBridge(
            context = this,
            campusProxy = campusProxy,
            aiProxy = aiProxy,
            updateManager = updateManager,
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
                    val lc = safeName.lowercase()
                    when {
                        lc.endsWith(".html") || lc.endsWith(".htm") -> createHtmlDocLauncher.launch(safeName)
                        lc.endsWith(".md") -> createMdDocLauncher.launch(safeName)
                        else -> createDocLauncher.launch(safeName)
                    }
                }
            },
            onHaptic = { kind ->
                runOnUiThread {
                    val code = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        when (kind) {
                            "bad" -> HapticFeedbackConstants.REJECT
                            "ok" -> HapticFeedbackConstants.CONFIRM
                            "jelly" -> HapticFeedbackConstants.CLOCK_TICK
                            else -> HapticFeedbackConstants.CLOCK_TICK
                        }
                    } else {
                        when (kind) {
                            "bad" -> HapticFeedbackConstants.LONG_PRESS
                            "jelly" -> HapticFeedbackConstants.VIRTUAL_KEY
                            else -> HapticFeedbackConstants.KEYBOARD_TAP
                        }
                    }
                    webView.performHapticFeedback(code)
                }
            },
            onThemeChange = { isDark ->
                prefs.edit().putBoolean("theme_dark", isDark).apply()
                runOnUiThread { applySystemBars(isDark) }
            },
            onResolveAsync = { reqId, ok, literalPayload ->
                resolveJs(reqId, ok, literalPayload)
            },
            onUpdateProgress = { progressJson ->
                emitUpdateProgress(progressJson)
            },
            onAiStreamEvent = { eventJson ->
                emitAiStreamEvent(eventJson)
            }
        )

        webView.webChromeClient=object:android.webkit.WebChromeClient(){
            override fun onShowFileChooser(view:WebView,cb:android.webkit.ValueCallback<Array<Uri>>,params:android.webkit.WebChromeClient.FileChooserParams):Boolean{
                if(view.url?.startsWith("https://appassets.androidplatform.net/assets/www/")!=true)return false
                filesCallback?.onReceiveValue(null)
                filesCallback=cb
                filesPicker.launch(arrayOf("*/*"))
                return true
            }
        }
        webView.addJavascriptInterface(library,"SerentyFiles")
        webView.addJavascriptInterface(bridge, "AndroidQuizBridge")
        webView.webViewClient = object : WebViewClientCompat() {
            override fun shouldOverrideUrlLoading(view:WebView,request:WebResourceRequest):Boolean {
                return !request.url.toString().startsWith("https://appassets.androidplatform.net/assets/www/")
            }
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
        window.statusBarColor = Color.TRANSPARENT
        @Suppress("DEPRECATION")
        window.navigationBarColor = Color.TRANSPARENT
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            window.isNavigationBarContrastEnforced = false
        }
        window.decorView.setBackgroundColor(bg)
        rootContainer.setBackgroundColor(bg)
        webView.setBackgroundColor(bg)
        val controller = WindowInsetsControllerCompat(window, rootContainer)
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

    private fun emitUpdateProgress(progressJson: String) {
        val js = "window.__SERENTY_UPDATE_PROGRESS__ && window.__SERENTY_UPDATE_PROGRESS__($progressJson);"
        runOnUiThread {
            webView.evaluateJavascript(js, null)
        }
    }

    private fun emitAiStreamEvent(eventJson: String) {
        val quoted = JSONObject.quote(eventJson)
        val js = "window.__SERENTY_AI_STREAM__ && window.__SERENTY_AI_STREAM__(JSON.parse($quoted));"
        runOnUiThread {
            webView.evaluateJavascript(js, null)
        }
    }

    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) {
            webView.evaluateJavascript(
                "window.__SERENTY_ON_RESUME__ && window.__SERENTY_ON_RESUME__();",
                null
            )
        }
    }

    override fun onDestroy() {
        if (::updateManager.isInitialized) updateManager.shutdown()
        if (::aiProxy.isInitialized) aiProxy.shutdown()
        if (::campusProxy.isInitialized) campusProxy.shutdown()
        ioExecutor.shutdownNow()
        webView.destroy()
        super.onDestroy()
    }
}

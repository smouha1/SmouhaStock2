package com.smouha.stock

import android.Manifest
import android.animation.ObjectAnimator
import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.hardware.camera2.CaptureRequest
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.MediaStore
import android.provider.Settings
import android.util.Range
import android.util.Size
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.animation.LinearInterpolator
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.camera.camera2.interop.applyCamera2InteropAsync
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.FocusMeteringAction
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import com.google.mlkit.vision.barcode.BarcodeScanner
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.ZoomSuggestionOptions
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.File
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.URL
import java.security.MessageDigest
import java.util.Locale
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import javax.net.ssl.HttpsURLConnection

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var nativeScannerContainer: FrameLayout
    private lateinit var previewView: PreviewView
    private lateinit var scannerStatusBadge: TextView
    private lateinit var btnNativeZoom: TextView
    private lateinit var btnNativeAutoZoom: TextView
    private lateinit var btnNativeTorch: TextView
    private lateinit var btnNativeClose: TextView
    private lateinit var reticleBox: FrameLayout
    private lateinit var reticleDrawable: GradientDrawable
    private lateinit var laserLine: View
    private lateinit var flashOverlay: View
    private var laserAnimator: ObjectAnimator? = null

    // Native CameraX 1.7.0 + ML Kit Engine (Stable Camera2Interop V2, Adaptive ROI, Hybrid Consensus)
    private val cameraExecutor: ExecutorService = Executors.newSingleThreadExecutor()
    private var cameraProvider: ProcessCameraProvider? = null
    private var activeCamera: Camera? = null
    @Volatile
    private var barcodeScanner: BarcodeScanner? = null
    private var scannerConfigKey: String = ""
    private val roiBufferHolder = BarcodeUtils.RoiBufferHolder()

    @Volatile
    private var scannerFormatProfile: String = "PRODUCT"
    @Volatile
    private var scannerResolutionProfile: String = "FAST"
    @Volatile
    private var isAutoZoomEnabled: Boolean = false
    @Volatile
    private var isFast1dConsensusEnabled: Boolean = true
    @Volatile
    private var lastAutoZoomAtMs: Long = 0L
    @Volatile
    private var emptyRoiFramesCount: Int = 0

    @Volatile
    private var isScannerRunning: Boolean = false

    @Volatile
    private var isTorchOn: Boolean = false

    @Volatile
    private var currentZoomRatio: Float = 1.0f

    @Volatile
    private var lastNativeHitCode: String = ""

    @Volatile
    private var lastNativeHitAtMs: Long = 0L

    private var pendingConsensusCode: String = ""
    private var pendingConsensusCount: Int = 0
    private var pendingConsensusAtMs: Long = 0L

    private var pendingScannerStartOptions: String? = null

    // Volatile RAM-only DMart JWT Vault (Never persisted to disk, wiped in onDestroy — RT58-03)
    @Volatile
    private var ramDmartJwt: String? = null

    @Volatile
    private var ramWarehouseId: String = "d24a9f96-f6bc-43b0-af78-b7067f0c901c"

    // Lock-free volatile page origin tracker updated on UI thread in onPageStarted/onPageFinished
    @Volatile
    private var activeTrustedPageUrl: String = ""

    companion object {
        private const val CAMERA_PERMISSION_REQ_CODE = 101
        private const val TRUSTED_ASSET_URL = "file:///android_asset/index.html"
        private const val NATIVE_HIT_DEBOUNCE_MS = 350L
        private const val CONSENSUS_REQUIRED_FRAMES = 2
        private const val CONSENSUS_WINDOW_MS = 650L
        private val UUID_REGEX = Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun isTrustedLocalAssetOrigin(): Boolean {
        return activeTrustedPageUrl.startsWith(TRUSTED_ASSET_URL)
    }

    private fun hasCameraPermission(): Boolean {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED
    }

    /**
     * Notifies the WebView UI whenever Android system camera permission changes (RT58-02).
     */
    private fun notifyWebViewCameraPermission(granted: Boolean) {
        if (!::webView.isInitialized) return
        val boolLiteral = if (granted) "true" else "false"
        webView.post {
            try {
                if (isTrustedLocalAssetOrigin()) {
                    webView.evaluateJavascript(
                        "if(window.__onNativeCameraPermissionResult){window.__onNativeCameraPermissionResult($boolLiteral);}",
                        null
                    )
                }
            } catch (_: Exception) {}
        }
    }

    private fun makePillDrawable(bgColor: Int, radiusDp: Int = 8, strokeColor: Int = Color.TRANSPARENT, strokeDp: Int = 0): GradientDrawable {
        return GradientDrawable().apply {
            setColor(bgColor)
            cornerRadius = dp(radiusDp).toFloat()
            if (strokeDp > 0) {
                setStroke(dp(strokeDp), strokeColor)
            }
        }
    }

    private fun buildNativeScannerOverlay(): FrameLayout {
        nativeScannerContainer = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(236)
            )
            setBackgroundColor(Color.parseColor("#0F0E0D"))
            visibility = View.GONE
        }

        previewView = PreviewView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            implementationMode = PreviewView.ImplementationMode.PERFORMANCE
            scaleType = PreviewView.ScaleType.FILL_CENTER
        }
        nativeScannerContainer.addView(previewView)

        // Tap-to-focus directly on the hardware CameraX lens
        previewView.setOnTouchListener { v, event ->
            if (event.action == MotionEvent.ACTION_UP && isScannerRunning) {
                val cam = activeCamera
                if (cam != null) {
                    try {
                        val point = previewView.meteringPointFactory.createPoint(event.x, event.y)
                        val action = FocusMeteringAction.Builder(point, FocusMeteringAction.FLAG_AF or FocusMeteringAction.FLAG_AE)
                            .setAutoCancelDuration(3, TimeUnit.SECONDS)
                            .build()
                        cam.cameraControl.startFocusAndMetering(action)
                    } catch (_: Exception) {}
                }
                v.performClick()
            }
            true
        }

        flashOverlay = View(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#3D22C55E"))
            alpha = 0f
            isClickable = false
        }
        nativeScannerContainer.addView(flashOverlay)

        // Center Laser Reticle (matches Center-ROI crop zone)
        reticleDrawable = GradientDrawable().apply {
            setColor(Color.TRANSPARENT)
            cornerRadius = dp(12).toFloat()
            setStroke(dp(2), Color.parseColor("#CCFB923C"))
        }
        reticleBox = FrameLayout(this).apply {
            layoutParams = FrameLayout.LayoutParams(dp(248), dp(132), Gravity.CENTER)
            background = reticleDrawable
            clipChildren = true
        }
        laserLine = View(this).apply {
            layoutParams = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(2), Gravity.TOP).apply {
                topMargin = dp(12)
                leftMargin = dp(8)
                rightMargin = dp(8)
            }
            setBackgroundColor(Color.parseColor("#F97316"))
        }
        reticleBox.addView(laserLine)
        nativeScannerContainer.addView(reticleBox)

        // Top HUD Controls
        val hudRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.TOP
            ).apply {
                setMargins(dp(10), dp(10), dp(10), 0)
            }
        }

        scannerStatusBadge = TextView(this).apply {
            text = "ML Kit Stable · Point at barcode"
            textSize = 11f
            typeface = Typeface.MONOSPACE
            setTextColor(Color.WHITE)
            background = makePillDrawable(Color.parseColor("#B3000000"), 8)
            setPadding(dp(10), dp(5), dp(10), dp(5))
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                marginEnd = dp(8)
            }
            maxLines = 1
        }
        hudRow.addView(scannerStatusBadge)

        val btnRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }

        btnNativeZoom = TextView(this).apply {
            text = "1.0x"
            textSize = 11f
            typeface = Typeface.MONOSPACE
            setTextColor(Color.WHITE)
            background = makePillDrawable(Color.parseColor("#B3000000"), 8)
            setPadding(dp(10), dp(5), dp(10), dp(5))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                marginEnd = dp(6)
            }
            setOnClickListener {
                val next = when {
                    currentZoomRatio < 1.35f -> 1.5f
                    currentZoomRatio < 1.85f -> 2.0f
                    else -> 1.0f
                }
                setScannerZoomInternal(next)
            }
        }
        btnRow.addView(btnNativeZoom)

        btnNativeAutoZoom = TextView(this).apply {
            text = "AZ:Off"
            textSize = 11f
            typeface = Typeface.MONOSPACE
            setTextColor(Color.WHITE)
            background = makePillDrawable(Color.parseColor("#B3000000"), 8)
            setPadding(dp(8), dp(5), dp(8), dp(5))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                marginEnd = dp(6)
            }
            setOnClickListener {
                setAutoZoomInternal(!isAutoZoomEnabled, notifyWebView = true)
            }
        }
        btnRow.addView(btnNativeAutoZoom)

        btnNativeTorch = TextView(this).apply {
            text = "Torch"
            textSize = 11f
            setTextColor(Color.WHITE)
            background = makePillDrawable(Color.parseColor("#B3000000"), 8)
            setPadding(dp(10), dp(5), dp(10), dp(5))
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                marginEnd = dp(6)
            }
            setOnClickListener {
                setScannerTorchInternal(!isTorchOn)
            }
        }
        btnRow.addView(btnNativeTorch)

        btnNativeClose = TextView(this).apply {
            text = "✕"
            textSize = 12f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(Color.WHITE)
            background = makePillDrawable(Color.parseColor("#B3DC2626"), 8)
            setPadding(dp(10), dp(4), dp(10), dp(4))
            setOnClickListener {
                stopNativeScannerInternal(notifyWebView = true)
            }
        }
        btnRow.addView(btnNativeClose)

        hudRow.addView(btnRow)
        nativeScannerContainer.addView(hudRow)

        return nativeScannerContainer
    }

    @Synchronized
    private fun ensureBarcodeScanner(maxSupportedZoomRatio: Float = 4.0f): BarcodeScanner {
        val clampedMaxZoom = maxSupportedZoomRatio.coerceIn(1.0f, 4.0f)
        val desiredKey = "${scannerFormatProfile}|${isAutoZoomEnabled}|${String.format(Locale.US, "%.2f", clampedMaxZoom)}"
        val existing = barcodeScanner
        if (existing != null && scannerConfigKey == desiredKey) {
            return existing
        }
        try { existing?.close() } catch (_: Exception) {}

        val builder = BarcodeScannerOptions.Builder()
        if (scannerFormatProfile == "UNIVERSAL") {
            builder.setBarcodeFormats(
                Barcode.FORMAT_EAN_13,
                Barcode.FORMAT_EAN_8,
                Barcode.FORMAT_UPC_A,
                Barcode.FORMAT_UPC_E,
                Barcode.FORMAT_CODE_128,
                Barcode.FORMAT_CODE_39,
                Barcode.FORMAT_ITF,
                Barcode.FORMAT_QR_CODE,
                Barcode.FORMAT_DATA_MATRIX
            )
        } else {
            // PRODUCT profile: 7 retail 1D formats for faster ML Kit decoding
            builder.setBarcodeFormats(
                Barcode.FORMAT_EAN_13,
                Barcode.FORMAT_EAN_8,
                Barcode.FORMAT_UPC_A,
                Barcode.FORMAT_UPC_E,
                Barcode.FORMAT_CODE_128,
                Barcode.FORMAT_CODE_39,
                Barcode.FORMAT_ITF
            )
        }

        if (isAutoZoomEnabled && clampedMaxZoom > 1.05f) {
            val zoomOptions = ZoomSuggestionOptions.Builder { suggestedZoom ->
                if (!isScannerRunning || !isAutoZoomEnabled) return@Builder false
                val now = SystemClock.elapsedRealtime()
                val liveMax = (activeCamera?.cameraInfo?.zoomState?.value?.maxZoomRatio ?: clampedMaxZoom).coerceAtMost(4.0f)
                val target = suggestedZoom.coerceIn(1.0f, liveMax)
                if (kotlin.math.abs(target - currentZoomRatio) < 0.25f) return@Builder false
                if ((now - lastAutoZoomAtMs) < 900L) return@Builder false
                lastAutoZoomAtMs = now
                setScannerZoomInternal(target)
            }
                .setMaxSupportedZoomRatio(clampedMaxZoom)
                .build()
            builder.setZoomSuggestionOptions(zoomOptions)
        }

        scannerConfigKey = desiredKey
        return BarcodeScanning.getClient(builder.build()).also { barcodeScanner = it }
    }

    private fun startLaserAnimation() {
        laserAnimator?.cancel()
        laserAnimator = ObjectAnimator.ofFloat(laserLine, "translationY", 0f, dp(106).toFloat()).apply {
            duration = 1100L
            repeatMode = ValueAnimator.REVERSE
            repeatCount = ValueAnimator.INFINITE
            interpolator = LinearInterpolator()
            start()
        }
    }

    private fun stopLaserAnimation() {
        laserAnimator?.cancel()
        laserAnimator = null
    }

    private fun updateAutoZoomBadgeUi() {
        btnNativeAutoZoom.text = if (isAutoZoomEnabled) "AZ:On" else "AZ:Off"
        btnNativeAutoZoom.background = makePillDrawable(
            Color.parseColor(if (isAutoZoomEnabled) "#EA580C" else "#B3000000"),
            8
        )
    }

    private fun setAutoZoomInternal(enabled: Boolean, notifyWebView: Boolean = false): Boolean {
        isAutoZoomEnabled = enabled
        lastAutoZoomAtMs = 0L
        runOnUiThread {
            updateAutoZoomBadgeUi()
            if (notifyWebView && ::webView.isInitialized && isTrustedLocalAssetOrigin()) {
                val boolLit = if (enabled) "true" else "false"
                webView.evaluateJavascript(
                    "if(window.__onNativeAutoZoomChanged){window.__onNativeAutoZoomChanged($boolLit);}",
                    null
                )
            }
        }
        return true
    }

    private fun startNativeScannerInternal(optionsJson: String) {
        if (!hasCameraPermission()) {
            pendingScannerStartOptions = optionsJson
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.CAMERA), CAMERA_PERMISSION_REQ_CODE)
            return
        }

        val parsed = try { JSONObject(optionsJson) } catch (_: Exception) { JSONObject() }
        val requestedZoom = parsed.optDouble("zoom", 1.0).toFloat().coerceIn(1.0f, 4.0f)
        val autoTorch = parsed.optBoolean("autoTorch", false)
        val reqFormat = parsed.optString("formatProfile", "PRODUCT").uppercase(Locale.US)
        val reqRes = parsed.optString("resolutionProfile", "FAST").uppercase(Locale.US)
        val reqAutoZoom = parsed.optBoolean("autoZoom", false)
        val reqFast1d = parsed.optBoolean("fast1d", true)

        scannerFormatProfile = if (reqFormat == "UNIVERSAL") "UNIVERSAL" else "PRODUCT"
        scannerResolutionProfile = if (reqRes == "LONG_RANGE") "LONG_RANGE" else "FAST"
        isAutoZoomEnabled = reqAutoZoom
        isFast1dConsensusEnabled = reqFast1d
        emptyRoiFramesCount = 0
        lastAutoZoomAtMs = 0L

        val targetSize = if (scannerResolutionProfile == "LONG_RANGE") Size(1920, 1080) else Size(1280, 720)
        val idleBadgeText = if (scannerResolutionProfile == "LONG_RANGE") {
            "CameraX 1.7 · 1080p Long-Range"
        } else {
            "CameraX 1.7 · 720p Fast"
        }

        runOnUiThread {
            isScannerRunning = true
            lastNativeHitCode = ""
            lastNativeHitAtMs = 0L
            pendingConsensusCode = ""
            pendingConsensusCount = 0
            pendingConsensusAtMs = 0L
            currentZoomRatio = requestedZoom
            btnNativeZoom.text = String.format(Locale.US, "%.1fx", requestedZoom)
            updateAutoZoomBadgeUi()
            scannerStatusBadge.text = idleBadgeText
            reticleDrawable.setStroke(dp(2), Color.parseColor("#CCFB923C"))
            flashOverlay.alpha = 0f
            nativeScannerContainer.visibility = View.VISIBLE
            startLaserAnimation()

            val cameraProviderFuture = ProcessCameraProvider.getInstance(this)
            cameraProviderFuture.addListener({
                if (!isScannerRunning || isFinishing || isDestroyed) return@addListener
                try {
                    val provider = cameraProviderFuture.get()
                    cameraProvider = provider

                    val preview = Preview.Builder().build().also {
                        it.setSurfaceProvider(previewView.surfaceProvider)
                    }

                    val resolutionSelector = ResolutionSelector.Builder()
                        .setResolutionStrategy(
                            ResolutionStrategy(
                                targetSize,
                                ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER
                            )
                        )
                        .build()

                    val imageAnalysis = ImageAnalysis.Builder()
                        .setResolutionSelector(resolutionSelector)
                        .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                        .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_YUV_420_888)
                        .build()

                    provider.unbindAll()
                    val camera = provider.bindToLifecycle(
                        this@MainActivity,
                        CameraSelector.DEFAULT_BACK_CAMERA,
                        preview,
                        imageAnalysis
                    )
                    activeCamera = camera

                    // CameraX 1.7.0: capture request keys go through CameraControl (not Preview.Builder)
                    val fps30 = Range(30, 30)
                    if (fps30 in camera.cameraInfo.supportedFrameRateRanges) {
                        camera.cameraControl.applyCamera2InteropAsync {
                            setCaptureRequestOption(CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE, fps30)
                        }
                    }
                    val hardwareMaxZoom = (camera.cameraInfo.zoomState.value?.maxZoomRatio ?: 4.0f).coerceIn(1.0f, 4.0f)
                    ensureBarcodeScanner(hardwareMaxZoom)

                    // 1-time center AF/AE lock on scanner start
                    previewView.post {
                        if (!isScannerRunning) return@post
                        try {
                            val cx = previewView.width / 2f
                            val cy = previewView.height / 2f
                            if (cx > 0f && cy > 0f) {
                                val pt = previewView.meteringPointFactory.createPoint(cx, cy)
                                val action = FocusMeteringAction.Builder(
                                    pt,
                                    FocusMeteringAction.FLAG_AF or FocusMeteringAction.FLAG_AE
                                )
                                    .setAutoCancelDuration(3, TimeUnit.SECONDS)
                                    .build()
                                camera.cameraControl.startFocusAndMetering(action)
                            }
                        } catch (_: Exception) {}
                    }

                    imageAnalysis.setAnalyzer(cameraExecutor) { imageProxy ->
                        if (!isScannerRunning) {
                            imageProxy.close()
                            return@setAnalyzer
                        }
                        val frameStartMs = SystemClock.elapsedRealtime()
                        val deliveredW = imageProxy.width
                        val deliveredH = imageProxy.height
                        val useWideFallback = emptyRoiFramesCount >= 7
                        val inputImage = try {
                            roiBufferHolder.buildCenterRoiInputImage(imageProxy, wideFallback = useWideFallback)
                        } catch (_: Exception) {
                            null
                        }
                        if (inputImage == null) {
                            imageProxy.close()
                            return@setAnalyzer
                        }
                        val activeScanner = ensureBarcodeScanner(hardwareMaxZoom)
                        activeScanner.process(inputImage)
                            .addOnSuccessListener { barcodes ->
                                if (!isScannerRunning) return@addOnSuccessListener
                                val hit = barcodes.firstOrNull {
                                    val rv = it.rawValue?.trim() ?: ""
                                    rv.isNotEmpty() && BarcodeUtils.isValidBarcodeCheckDigit(it.format, rv)
                                }
                                if (hit == null) {
                                    emptyRoiFramesCount = if (useWideFallback) 0 else (emptyRoiFramesCount + 1)
                                    return@addOnSuccessListener
                                }
                                emptyRoiFramesCount = 0
                                val rawValue = hit.rawValue?.trim() ?: return@addOnSuccessListener
                                val now = SystemClock.elapsedRealtime()
                                val decodeMs = (now - frameStartMs).coerceAtLeast(0L)

                                val fastPath = isFast1dConsensusEnabled && BarcodeUtils.isFastCheckDigit1dFormat(hit.format)
                                if (!fastPath) {
                                    // 2-Frame Consensus within 650ms for non-check-digit formats (Code128/Code39/ITF/QR)
                                    if (rawValue == pendingConsensusCode && (now - pendingConsensusAtMs) <= CONSENSUS_WINDOW_MS) {
                                        pendingConsensusCount += 1
                                    } else {
                                        pendingConsensusCode = rawValue
                                        pendingConsensusCount = 1
                                    }
                                    pendingConsensusAtMs = now
                                    if (pendingConsensusCount < CONSENSUS_REQUIRED_FRAMES) {
                                        return@addOnSuccessListener
                                    }
                                }

                                if (rawValue == lastNativeHitCode && (now - lastNativeHitAtMs) < NATIVE_HIT_DEBOUNCE_MS) {
                                    return@addOnSuccessListener
                                }
                                lastNativeHitCode = rawValue
                                lastNativeHitAtMs = now
                                pendingConsensusCount = 0
                                val metaJson = JSONObject()
                                    .put("decodeMs", decodeMs)
                                    .put("frameW", deliveredW)
                                    .put("frameH", deliveredH)
                                    .put("roi", if (useWideFallback) "WIDE" else "CENTER")
                                    .put("fastPath", fastPath)
                                    .put("profile", scannerFormatProfile)
                                    .toString()
                                handleNativeBarcodeHit(rawValue, metaJson, idleBadgeText)
                            }
                            .addOnCompleteListener {
                                imageProxy.close()
                            }
                    }

                    setScannerZoomInternal(requestedZoom)
                    setScannerTorchInternal(autoTorch)
                } catch (e: Exception) {
                    scannerStatusBadge.text = "Camera error: ${e.message ?: "init failed"}"
                }
            }, ContextCompat.getMainExecutor(this))
        }
    }

    private fun handleNativeBarcodeHit(rawValue: String, metaJson: String = "{}", idleBadgeText: String = "CameraX 1.7 · Ready") {
        val quoted = JSONObject.quote(rawValue)
        runOnUiThread {
            if (!isScannerRunning) return@runOnUiThread
            reticleDrawable.setStroke(dp(2), Color.parseColor("#22C55E"))
            flashOverlay.alpha = 1f
            scannerStatusBadge.text = "Locked: $rawValue"
            flashOverlay.animate().alpha(0f).setDuration(180L).withEndAction {
                if (isScannerRunning) {
                    reticleDrawable.setStroke(dp(2), Color.parseColor("#CCFB923C"))
                    scannerStatusBadge.text = idleBadgeText
                }
            }.start()

            if (::webView.isInitialized && isTrustedLocalAssetOrigin()) {
                webView.evaluateJavascript(
                    "if(window.__onNativeBarcodeDetected){window.__onNativeBarcodeDetected($quoted,$metaJson);}",
                    null
                )
            }
        }
    }

    private fun stopNativeScannerInternal(notifyWebView: Boolean) {
        isScannerRunning = false
        runOnUiThread {
            stopLaserAnimation()
            try {
                activeCamera?.cameraControl?.enableTorch(false)
            } catch (_: Exception) {}
            isTorchOn = false
            btnNativeTorch.background = makePillDrawable(Color.parseColor("#B3000000"), 8)
            try {
                cameraProvider?.unbindAll()
            } catch (_: Exception) {}
            activeCamera = null
            nativeScannerContainer.visibility = View.GONE
            if (notifyWebView && ::webView.isInitialized && isTrustedLocalAssetOrigin()) {
                webView.evaluateJavascript(
                    "if(window.__onNativeScannerClosed){window.__onNativeScannerClosed();}",
                    null
                )
            }
        }
    }

    private fun setScannerTorchInternal(enabled: Boolean): Boolean {
        val cam = activeCamera ?: return false
        isTorchOn = enabled
        runOnUiThread {
            try {
                cam.cameraControl.enableTorch(enabled)
            } catch (_: Exception) {}
            btnNativeTorch.background = makePillDrawable(
                Color.parseColor(if (enabled) "#EA580C" else "#B3000000"),
                8
            )
            if (::webView.isInitialized && isTrustedLocalAssetOrigin()) {
                val lit = if (enabled) "true" else "false"
                webView.evaluateJavascript(
                    "if(window.__onNativeTorchChanged){window.__onNativeTorchChanged($lit);}",
                    null
                )
            }
        }
        return true
    }

    private fun setScannerZoomInternal(zoomRatio: Float): Boolean {
        val cam = activeCamera ?: return false
        runOnUiThread {
            try {
                val maxZoom = (cam.cameraInfo.zoomState.value?.maxZoomRatio ?: 4.0f).coerceAtMost(4.0f)
                val clamped = zoomRatio.coerceIn(1.0f, maxZoom)
                cam.cameraControl.setZoomRatio(clamped)
                currentZoomRatio = clamped
                btnNativeZoom.text = String.format(Locale.US, "%.1fx", clamped)
            } catch (_: Exception) {}
        }
        return true
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WebView.setWebContentsDebuggingEnabled(false)

        if (!hasCameraPermission()) {
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.CAMERA), CAMERA_PERMISSION_REQ_CODE)
        }

        val rootLayout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#0F0E0D"))
        }

        rootLayout.addView(buildNativeScannerOverlay())

        webView = WebView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        }
        rootLayout.addView(webView)
        setContentView(rootLayout)

        val settings: WebSettings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.loadsImagesAutomatically = true
        settings.blockNetworkImage = false
        settings.blockNetworkLoads = false
        settings.mediaPlaybackRequiresUserGesture = false
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        @Suppress("DEPRECATION")
        settings.allowFileAccessFromFileURLs = false
        @Suppress("DEPRECATION")
        settings.allowUniversalAccessFromFileURLs = false
        settings.javaScriptCanOpenWindowsAutomatically = false
        settings.setSupportMultipleWindows(false)
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            settings.safeBrowsingEnabled = true
        }
        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)

        webView.webViewClient = object : WebViewClient() {
            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                activeTrustedPageUrl = url ?: ""
                super.onPageStarted(view, url, favicon)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                activeTrustedPageUrl = url ?: ""
                super.onPageFinished(view, url)
                notifyWebViewCameraPermission(hasCameraPermission())
            }

            override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                val targetUri = request?.url ?: return true
                return handleNavigationUri(targetUri)
            }

            @Deprecated("Deprecated in Java")
            override fun shouldOverrideUrlLoading(view: WebView?, url: String?): Boolean {
                val targetUri = url?.let { Uri.parse(it) } ?: return true
                return handleNavigationUri(targetUri)
            }

            private fun handleNavigationUri(uri: Uri): Boolean {
                val urlStr = uri.toString()
                if (urlStr.startsWith(TRUSTED_ASSET_URL)) {
                    return false
                }
                if (uri.scheme == "https" && uri.userInfo == null && (uri.host == "wa.me" || uri.host == "api.whatsapp.com")) {
                    try {
                        val extIntent = Intent(Intent.ACTION_VIEW, uri).apply {
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        }
                        startActivity(extIntent)
                    } catch (_: Exception) {}
                }
                return true
            }
        }

        // RT58-02: Verify both file:// origin AND OS camera permission before granting WebChromeClient request
        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) {
                runOnUiThread {
                    val originStr = request.origin?.toString() ?: ""
                    val isLocalAsset = originStr.startsWith("file://")
                    val videoOnly = request.resources.filter { it == PermissionRequest.RESOURCE_VIDEO_CAPTURE }.toTypedArray()
                    if (isLocalAsset && isTrustedLocalAssetOrigin() && videoOnly.isNotEmpty()) {
                        if (hasCameraPermission()) {
                            request.grant(videoOnly)
                        } else {
                            request.deny()
                            ActivityCompat.requestPermissions(
                                this@MainActivity,
                                arrayOf(Manifest.permission.CAMERA),
                                CAMERA_PERMISSION_REQ_CODE
                            )
                        }
                    } else {
                        request.deny()
                    }
                }
            }
        }

        activeTrustedPageUrl = TRUSTED_ASSET_URL
        webView.addJavascriptInterface(SmouhaNativeBridge(this), "SmouhaNative")
        webView.loadUrl(TRUSTED_ASSET_URL)
    }

    /**
     * RT58-02: Handle runtime camera permission callback and notify WebView immediately.
     */
    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == CAMERA_PERMISSION_REQ_CODE) {
            val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
            notifyWebViewCameraPermission(granted)
            val pending = pendingScannerStartOptions
            pendingScannerStartOptions = null
            if (granted && pending != null) {
                startNativeScannerInternal(pending)
            }
        }
    }

    /**
     * RT58-02: Synchronize camera permission state when user returns from Android App Settings.
     */
    override fun onResume() {
        super.onResume()
        notifyWebViewCameraPermission(hasCameraPermission())
    }

    /**
     * RT58-03: Zeroize RAM JWT vault, release CameraX/ML Kit, and purge WebView caches upon destruction.
     */
    override fun onDestroy() {
        isScannerRunning = false
        stopLaserAnimation()
        roiBufferHolder.reset()
        try { cameraProvider?.unbindAll() } catch (_: Exception) {}
        try { barcodeScanner?.close() } catch (_: Exception) {}
        try { cameraExecutor.shutdownNow() } catch (_: Exception) {}
        ramDmartJwt = null
        activeTrustedPageUrl = ""
        try {
            webView.clearCache(true)
            webView.clearHistory()
            webView.removeJavascriptInterface("SmouhaNative")
            webView.destroy()
        } catch (_: Exception) {}
        super.onDestroy()
    }

    inner class SmouhaNativeBridge(private val ctx: Context) {

        @JavascriptInterface
        fun isNativeScannerSupported(): Boolean {
            if (!isTrustedLocalAssetOrigin()) return false
            return true
        }

        @JavascriptInterface
        fun startNativeScanner(optionsJson: String): Boolean {
            if (!isTrustedLocalAssetOrigin()) return false
            startNativeScannerInternal(optionsJson)
            return true
        }

        @JavascriptInterface
        fun stopNativeScanner(): Boolean {
            if (!isTrustedLocalAssetOrigin()) return false
            stopNativeScannerInternal(notifyWebView = false)
            return true
        }

        @JavascriptInterface
        fun setScannerTorch(enabled: Boolean): Boolean {
            if (!isTrustedLocalAssetOrigin()) return false
            return setScannerTorchInternal(enabled)
        }

        @JavascriptInterface
        fun setScannerZoom(zoomRatio: Float): Boolean {
            if (!isTrustedLocalAssetOrigin()) return false
            return setScannerZoomInternal(zoomRatio)
        }

        @JavascriptInterface
        fun getDeviceId(): String {
            if (!isTrustedLocalAssetOrigin()) return "UNAUTHORIZED"
            val rawId = Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ANDROID_ID) ?: "SMOUHA"
            val digest = MessageDigest.getInstance("SHA-256").digest(rawId.toByteArray())
            val hex = digest.joinToString("") { "%02X".format(it) }
            return "SMP-MOB-${hex.substring(0, 4)}-${hex.substring(4, 8)}"
        }

        @JavascriptInterface
        fun ensureCameraPermission(): Boolean {
            if (!isTrustedLocalAssetOrigin()) return false
            if (hasCameraPermission()) return true
            ActivityCompat.requestPermissions(
                this@MainActivity,
                arrayOf(Manifest.permission.CAMERA),
                CAMERA_PERMISSION_REQ_CODE
            )
            return false
        }

        @JavascriptInterface
        fun saveEncryptedLicenseKey(key: String): Boolean {
            if (!isTrustedLocalAssetOrigin()) return false
            return try {
                SecureVault.writeEncryptedLicense(this@MainActivity, key)
                true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun getEncryptedLicenseKey(): String {
            if (!isTrustedLocalAssetOrigin()) return ""
            return SecureVault.readEncryptedLicense(this@MainActivity)
        }

        @JavascriptInterface
        fun shareWhatsAppText(text: String): Boolean {
            if (!isTrustedLocalAssetOrigin()) return false
            val cleanText = text.trim()
            if (cleanText.isEmpty()) return false
            return try {
                val encoded = Uri.encode(cleanText)
                val waIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://wa.me/?text=$encoded")).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                try {
                    ctx.startActivity(waIntent)
                } catch (_: Exception) {
                    val fallbackIntent = Intent(Intent.ACTION_SEND).apply {
                        type = "text/plain"
                        putExtra(Intent.EXTRA_TEXT, cleanText)
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    val chooser = Intent.createChooser(fallbackIntent, "Share Shift Summary").apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    ctx.startActivity(chooser)
                }
                true
            } catch (_: Exception) {
                false
            }
        }

        /**
         * V511-SEC-01: Idempotently strips any leading "Bearer " prefixes (even if duplicated by upstream)
         * before enforcing strict 8192-char length and zero internal whitespace/CRLF header-injection bounds.
         */
        @JavascriptInterface
        fun setRamToken(jwt: String, warehouseId: String) {
            if (!isTrustedLocalAssetOrigin()) return
            var cleanJwt = jwt.trim()
            while (cleanJwt.startsWith("Bearer ", ignoreCase = true) || cleanJwt.startsWith("Bearer\t", ignoreCase = true)) {
                cleanJwt = cleanJwt.substring(7).trim()
            }
            if (cleanJwt.isNotEmpty() &&
                cleanJwt.length <= 8192 &&
                !cleanJwt.contains(' ') &&
                !cleanJwt.contains('\t') &&
                !cleanJwt.contains('\n') &&
                !cleanJwt.contains('\r')
            ) {
                ramDmartJwt = cleanJwt
            } else if (cleanJwt.isEmpty()) {
                ramDmartJwt = null
            }
            val cleanWh = warehouseId.trim()
            if (UUID_REGEX.matches(cleanWh)) {
                ramWarehouseId = cleanWh
            }
        }

        @JavascriptInterface
        fun wipeRamToken() {
            if (!isTrustedLocalAssetOrigin()) return
            ramDmartJwt = null
        }

        @JavascriptInterface
        fun hasRamToken(): Boolean {
            if (!isTrustedLocalAssetOrigin()) return false
            return !ramDmartJwt.isNullOrBlank()
        }

        @JavascriptInterface
        fun getWarehouseId(): String {
            if (!isTrustedLocalAssetOrigin()) return ""
            return ramWarehouseId
        }

        @JavascriptInterface
        fun vibrate(patternJson: String) {
            if (!isTrustedLocalAssetOrigin()) return
            try {
                val arr = JSONArray(patternJson)
                val len = arr.length().coerceAtMost(8)
                val timings = LongArray(len) { i -> arr.getLong(i).coerceIn(0L, 500L) }
                val vibrator: Vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    val vm = ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager
                    vm.defaultVibrator
                } else {
                    @Suppress("DEPRECATION")
                    ctx.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
                }

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    if (timings.size == 1) {
                        vibrator.vibrate(VibrationEffect.createOneShot(timings[0], VibrationEffect.DEFAULT_AMPLITUDE))
                    } else if (timings.isNotEmpty()) {
                        val padded = LongArray(timings.size + 1)
                        padded[0] = 0L
                        System.arraycopy(timings, 0, padded, 1, timings.size)
                        vibrator.vibrate(VibrationEffect.createWaveform(padded, -1))
                    }
                } else if (timings.isNotEmpty()) {
                    @Suppress("DEPRECATION")
                    vibrator.vibrate(timings[0])
                }
            } catch (_: Exception) {}
        }

        @JavascriptInterface
        fun saveAndShareCsv(fileName: String, csvContent: String): String {
            if (!isTrustedLocalAssetOrigin()) {
                return JSONObject().put("ok", false).put("error", "UNAUTHORIZED_ORIGIN").toString()
            }
            return try {
                val baseOnly = File(fileName).name.replace(Regex("[^a-zA-Z0-9._-]"), "_")
                    .trimStart('.')
                    .ifBlank { "Smouha-Shift.csv" }
                val safeName = if (baseOnly.endsWith(".csv", ignoreCase = true)) baseOnly else "$baseOnly.csv"
                var savedPath = "Downloads/$safeName"

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val values = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                        put(MediaStore.Downloads.MIME_TYPE, "text/csv")
                        put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    }
                    val uri = ctx.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                    if (uri != null) {
                        ctx.contentResolver.openOutputStream(uri)?.use { os ->
                            os.write(csvContent.toByteArray(Charsets.UTF_8))
                            os.flush()
                        }
                    }
                } else {
                    @Suppress("DEPRECATION")
                    val dlDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                    dlDir.mkdirs()
                    val outFile = File(dlDir, safeName)
                    if (!outFile.canonicalPath.startsWith(dlDir.canonicalPath)) {
                        throw SecurityException("PATH_TRAVERSAL_BLOCKED")
                    }
                    outFile.writeText(csvContent, Charsets.UTF_8)
                    savedPath = outFile.absolutePath
                }

                val sendIntent = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_SUBJECT, safeName)
                    putExtra(Intent.EXTRA_TEXT, csvContent)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                val chooser = Intent.createChooser(sendIntent, "Share Shift CSV ($safeName)").apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                ctx.startActivity(chooser)

                JSONObject()
                    .put("ok", true)
                    .put("savedPath", savedPath)
                    .toString()
            } catch (e: Exception) {
                JSONObject()
                    .put("ok", false)
                    .put("error", e.message ?: "SHARE_ERROR")
                    .toString()
            }
        }

        /**
         * RT58-04: Pre-URL character rejection (`@`, `\`, `..`, `\r`, `\n`) before constructing URL(...)
         * to defeat any userInfo or backslash host-confusion attack.
         */
        @JavascriptInterface
        fun dmartRequest(method: String, path: String, bodyJson: String): String {
            if (!isTrustedLocalAssetOrigin()) {
                return JSONObject().put("ok", false).put("status", 403).put("error", "UNAUTHORIZED_ORIGIN").toString()
            }
            val token = ramDmartJwt ?: return JSONObject().put("ok", false).put("status", 401).put("error", "NO_RAM_TOKEN").toString()
            val validation = BarcodeUtils.validateDmartRequestUrl(method, path)
            if (!validation.ok) {
                return JSONObject()
                    .put("ok", false)
                    .put("status", validation.status)
                    .put("error", validation.error)
                    .toString()
            }
            val cleanMethod = validation.cleanMethod

            return try {
                val parsedUrl = URL(validation.fullUrl)

                val conn = (parsedUrl.openConnection() as HttpsURLConnection).apply {
                    instanceFollowRedirects = false
                    requestMethod = cleanMethod
                    connectTimeout = 8000
                    readTimeout = 8000
                    setRequestProperty("Authorization", "Bearer $token")
                    setRequestProperty("Accept", "application/json, text/plain, */*")
                    setRequestProperty("Content-Type", "application/json")
                    setRequestProperty("Origin", "https://portal.talabat.com")
                    setRequestProperty("Referer", "https://portal.talabat.com/")
                    setRequestProperty("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36")
                }

                if (cleanMethod == "POST" || cleanMethod == "PUT") {
                    conn.doOutput = true
                    OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                        writer.write(bodyJson)
                        writer.flush()
                    }
                }

                val status = conn.responseCode
                val stream = (if (status in 200..299) conn.inputStream else conn.errorStream) ?: conn.inputStream
                val text = BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
                JSONObject()
                    .put("ok", status in 200..299)
                    .put("status", status)
                    .put("data", text)
                    .toString()
            } catch (e: Exception) {
                JSONObject()
                    .put("ok", false)
                    .put("status", 0)
                    .put("error", e.message ?: "NETWORK_ERROR")
                    .toString()
            }
        }
    }
}

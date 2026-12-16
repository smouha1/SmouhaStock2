package com.smouha.stock

import androidx.camera.core.ImageProxy
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import java.net.URL

/**
 * Pure barcode check-digit math, DMart URL/host validation, and zero-allocation Center-ROI NV21 extractor.
 */
object BarcodeUtils {

    val ALLOWED_DMART_HOSTS: Set<String> = setOf(
        "im-bff-live-me.deliveryhero.io",
        "opd-live-me.deliveryhero.io"
    )

    val ALLOWED_HTTP_METHODS: Set<String> = setOf("GET", "POST", "PUT")

    data class DmartValidationResult(
        val ok: Boolean,
        val status: Int = 200,
        val error: String = "",
        val cleanMethod: String = "",
        val fullUrl: String = ""
    )

    fun isFastCheckDigit1dFormat(format: Int): Boolean {
        return format == Barcode.FORMAT_EAN_13 ||
            format == Barcode.FORMAT_EAN_8 ||
            format == Barcode.FORMAT_UPC_A
    }

    fun isValidBarcodeCheckDigit(format: Int, rawValue: String): Boolean {
        if (!isFastCheckDigit1dFormat(format)) return true
        if (!rawValue.all { it in '0'..'9' }) return false
        val expectedLen = when (format) {
            Barcode.FORMAT_EAN_13 -> 13
            Barcode.FORMAT_EAN_8 -> 8
            Barcode.FORMAT_UPC_A -> 12
            else -> return true
        }
        if (rawValue.length != expectedLen) return false
        var sum = 0
        val dataLen = expectedLen - 1
        for (i in 0 until dataLen) {
            val digit = rawValue[i] - '0'
            val weight = if ((dataLen - i) % 2 == 1) 3 else 1
            sum += digit * weight
        }
        val check = (10 - (sum % 10)) % 10
        return check == (rawValue[dataLen] - '0')
    }

    /**
     * RT58-04: Pre-URL character rejection (`@`, `\`, `..`, `\r`, `\n`) before constructing URL(...)
     * to defeat any userInfo or backslash host-confusion attack.
     */
    fun validateDmartRequestUrl(method: String, path: String): DmartValidationResult {
        val cleanMethod = method.uppercase().trim()
        if (cleanMethod !in ALLOWED_HTTP_METHODS) {
            return DmartValidationResult(ok = false, status = 405, error = "METHOD_NOT_ALLOWED")
        }

        val rawPath = path.trim()
        if (rawPath.isEmpty() ||
            rawPath.contains("@") ||
            rawPath.contains("\\") ||
            rawPath.contains("..") ||
            rawPath.contains("\r") ||
            rawPath.contains("\n")
        ) {
            return DmartValidationResult(
                ok = false,
                status = 400,
                error = "MALFORMED_OR_HOST_CONFUSION_PATH_BLOCKED"
            )
        }

        val fullUrl = when {
            rawPath.startsWith("https://") -> rawPath
            rawPath.startsWith("/") && !rawPath.startsWith("//") -> "https://im-bff-live-me.deliveryhero.io$rawPath"
            else -> return DmartValidationResult(ok = false, status = 400, error = "INVALID_PATH")
        }

        return try {
            val parsedUrl = URL(fullUrl)
            if (parsedUrl.protocol != "https" || parsedUrl.host !in ALLOWED_DMART_HOSTS || parsedUrl.userInfo != null) {
                DmartValidationResult(ok = false, status = 403, error = "UNTRUSTED_DMART_HOST_BLOCKED")
            } else {
                DmartValidationResult(
                    ok = true,
                    status = 200,
                    cleanMethod = cleanMethod,
                    fullUrl = fullUrl
                )
            }
        } catch (_: Exception) {
            DmartValidationResult(ok = false, status = 400, error = "INVALID_PATH")
        }
    }

    /**
     * Zero-allocation Center-ROI Luminance (Y-plane) extractor into reusable NV21 buffer.
     * Cuts ML Kit pixel workload by >3x and blocks accidental reads from adjacent shelf products.
     */
    class RoiBufferHolder {
        private var roiNv21Buffer: ByteArray? = null
        private var roiBufferSize: Int = 0

        fun reset() {
            roiNv21Buffer = null
            roiBufferSize = 0
        }

        fun buildCenterRoiInputImage(imageProxy: ImageProxy, wideFallback: Boolean = false): InputImage? {
            val width = imageProxy.width
            val height = imageProxy.height
            val rotation = imageProxy.imageInfo.rotationDegrees
            val yPlane = imageProxy.planes.firstOrNull() ?: return null

            val isPortrait = rotation == 90 || rotation == 270
            val baseW = if (wideFallback) 0.94f else 0.72f
            val baseH = if (wideFallback) 0.88f else 0.62f
            val fracX = if (isPortrait) baseH else baseW
            val fracY = if (isPortrait) baseW else baseH

            val roiW = ((width * fracX).toInt() and 1.inv()).coerceIn(160, width and 1.inv())
            val roiH = ((height * fracY).toInt() and 1.inv()).coerceIn(120, height and 1.inv())
            val startX = ((width - roiW) / 2) and 1.inv()
            val startY = ((height - roiH) / 2) and 1.inv()

            val ySize = roiW * roiH
            val totalSize = ySize + (ySize / 2)
            var buf = roiNv21Buffer
            if (buf == null || roiBufferSize != totalSize) {
                buf = ByteArray(totalSize)
                java.util.Arrays.fill(buf, ySize, totalSize, 0x80.toByte())
                roiNv21Buffer = buf
                roiBufferSize = totalSize
            }

            val yBuffer = yPlane.buffer
            val rowStride = yPlane.rowStride
            val pixelStride = yPlane.pixelStride

            if (pixelStride == 1) {
                for (row in 0 until roiH) {
                    yBuffer.position((startY + row) * rowStride + startX)
                    yBuffer.get(buf, row * roiW, roiW)
                }
            } else {
                var dstIdx = 0
                for (row in 0 until roiH) {
                    val rowBase = (startY + row) * rowStride + startX * pixelStride
                    for (col in 0 until roiW) {
                        buf[dstIdx++] = yBuffer.get(rowBase + col * pixelStride)
                    }
                }
            }

            return InputImage.fromByteArray(buf, roiW, roiH, rotation, InputImage.IMAGE_FORMAT_NV21)
        }
    }
}

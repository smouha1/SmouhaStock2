package com.smouha.stock

import com.google.mlkit.vision.barcode.common.Barcode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class BarcodeUtilsTest {

    @Test
    fun `isFastCheckDigit1dFormat matches EAN13 EAN8 UPCA only`() {
        assertTrue(BarcodeUtils.isFastCheckDigit1dFormat(Barcode.FORMAT_EAN_13))
        assertTrue(BarcodeUtils.isFastCheckDigit1dFormat(Barcode.FORMAT_EAN_8))
        assertTrue(BarcodeUtils.isFastCheckDigit1dFormat(Barcode.FORMAT_UPC_A))
        assertFalse(BarcodeUtils.isFastCheckDigit1dFormat(Barcode.FORMAT_CODE_128))
        assertFalse(BarcodeUtils.isFastCheckDigit1dFormat(Barcode.FORMAT_QR_CODE))
    }

    @Test
    fun `isValidBarcodeCheckDigit validates EAN13 EAN8 and UPCA accurately`() {
        assertTrue(BarcodeUtils.isValidBarcodeCheckDigit(Barcode.FORMAT_EAN_13, "6221031001239"))
        assertFalse(BarcodeUtils.isValidBarcodeCheckDigit(Barcode.FORMAT_EAN_13, "6221031001230"))
        assertFalse(BarcodeUtils.isValidBarcodeCheckDigit(Barcode.FORMAT_EAN_13, "62210310012A9"))
        assertFalse(BarcodeUtils.isValidBarcodeCheckDigit(Barcode.FORMAT_EAN_13, "622103"))

        assertTrue(BarcodeUtils.isValidBarcodeCheckDigit(Barcode.FORMAT_EAN_8, "96385074"))
        assertFalse(BarcodeUtils.isValidBarcodeCheckDigit(Barcode.FORMAT_EAN_8, "96385075"))

        assertTrue(BarcodeUtils.isValidBarcodeCheckDigit(Barcode.FORMAT_UPC_A, "036000291452"))
        assertFalse(BarcodeUtils.isValidBarcodeCheckDigit(Barcode.FORMAT_UPC_A, "036000291453"))

        // Non-check-digit 1D/2D formats pass through
        assertTrue(BarcodeUtils.isValidBarcodeCheckDigit(Barcode.FORMAT_CODE_128, "SMOUHA-SKU-123"))
    }

    @Test
    fun `validateDmartRequestUrl accepts allowlisted hosts and relative paths`() {
        val rel = BarcodeUtils.validateDmartRequestUrl("get", "/api/v1/items?sku=123")
        assertTrue(rel.ok)
        assertEquals("GET", rel.cleanMethod)
        assertEquals("https://im-bff-live-me.deliveryhero.io/api/v1/items?sku=123", rel.fullUrl)

        val opd = BarcodeUtils.validateDmartRequestUrl("POST", "https://opd-live-me.deliveryhero.io/v2/stock")
        assertTrue(opd.ok)
        assertEquals("POST", opd.cleanMethod)
    }

    @Test
    fun `validateDmartRequestUrl blocks host confusion traversal and disallowed methods`() {
        assertFalse(BarcodeUtils.validateDmartRequestUrl("DELETE", "/api/v1/items").ok)
        assertEquals(405, BarcodeUtils.validateDmartRequestUrl("DELETE", "/api/v1/items").status)

        assertFalse(BarcodeUtils.validateDmartRequestUrl("GET", "https://im-bff-live-me.deliveryhero.io@evil.com/x").ok)
        assertFalse(BarcodeUtils.validateDmartRequestUrl("GET", "https://im-bff-live-me.deliveryhero.io\\@evil.com").ok)
        assertFalse(BarcodeUtils.validateDmartRequestUrl("GET", "/api/../admin").ok)
        assertFalse(BarcodeUtils.validateDmartRequestUrl("GET", "//evil.com/leak").ok)
        assertFalse(BarcodeUtils.validateDmartRequestUrl("GET", "https://evil.com/steal").ok)
        assertFalse(BarcodeUtils.validateDmartRequestUrl("GET", "/api/v1\r\nX-Injected: 1").ok)
    }
}

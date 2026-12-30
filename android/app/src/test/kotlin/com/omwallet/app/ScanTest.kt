package com.omwallet.app

import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import com.omwallet.core.ui.Scanned
import com.omwallet.core.ui.decodeQr
import com.omwallet.core.ui.scanned
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/* 16.0.1 — the QR reader: the same rules as the site (js/features/qr-scan.js). */
class ScanTest {
    @Test fun what_a_code_says() {
        assertEquals(Scanned.Receipt("OMT09671517"), scanned("https://y.amvora.workers.dev/#/receipt/OMT09671517"))
        assertEquals(Scanned.Page("https://y.amvora.workers.dev/r/Ab12Cd34"), scanned("https://y.amvora.workers.dev/r/Ab12Cd34"))
        assertEquals(Scanned.Address("TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE"), scanned("tron:TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE?amount=5"))
        /* another site is only a text, even when it imitates ours */
        for (s in listOf("https://exemple.invalid/#/receipt/OMT00000001", "https://y.amvora.workers.dev.exemple.invalid/r/Ab12Cd34", "http://y.amvora.workers.dev/r/Ab12Cd34", "bonjour"))
            assertEquals(Scanned.Words(s), scanned(s))
    }

    @Test fun a_picture_of_a_code_is_read() {
        val text = "https://y.amvora.workers.dev/#/receipt/OMT09671517"; val m = QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, 240, 240)
        /* the camera gives lines that can be longer than the picture */
        val row = 256; val y = ByteArray(row * 240) { i -> val x = i % row; val j = i / row; if (x < 240 && m.get(x, j)) 0 else -1 }
        assertEquals(text, decodeQr(y, 240, 240, row))
        assertNull(decodeQr(ByteArray(row * 240) { -1 }, 240, 240, row))
    }
}

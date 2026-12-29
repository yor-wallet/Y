package com.omwallet.core.ui

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.common.BitMatrix
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel

/* Real QR code (ZXing encoder, error correction M), drawn as squares on a white quiet zone. */
fun qrMatrix(text: String): BitMatrix = QRCodeWriter().encode(text, BarcodeFormat.QR_CODE, 0, 0, mapOf(EncodeHintType.ERROR_CORRECTION to ErrorCorrectionLevel.M, EncodeHintType.MARGIN to 2))

/* 14.5.2 — the modules are ALWAYS dark on white, whatever the app theme: a scanner needs that contrast. (14.5.0 drew them with
   the theme's text colour, which became white with the glass look: the code was invisible.) */
val QR_DARK = Color(0xFF14110A)

@Composable
fun QrCode(m: BitMatrix, modifier: Modifier) {
    Canvas(modifier) {
        drawRect(Color.White)
        val cell = size.minDimension / m.width
        for (y in 0 until m.height) for (x in 0 until m.width) if (m[x, y]) drawRect(QR_DARK, Offset(x * cell, y * cell), Size(cell + 0.5f, cell + 0.5f))
    }
}

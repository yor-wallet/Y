package com.omwallet.core.ui

import android.Manifest
import android.content.pm.PackageManager
import android.util.Size
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.google.zxing.BinaryBitmap
import com.google.zxing.PlanarYUVLuminanceSource
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import java.util.concurrent.Executors

/* 16.0.1 — the QR reader (the owner, 30/12/2026), with the rules of the site (js/features/qr-scan.js): what is read is only a text.
   A receipt of Amvora opens, an address fills a field, anything else is shown with « Copy ». Another site is never opened and nothing is
   ever sent; the picture of the camera stays in the phone. */
sealed interface Scanned {
    data class Receipt(val reference: String) : Scanned
    data class Page(val url: String) : Scanned
    data class Address(val address: String) : Scanned
    data class Words(val text: String) : Scanned
}
private val RECEIPT = Regex("^https://y\\.amvora\\.workers\\.dev/?#/receipt/([A-Za-z0-9._-]{4,60})$")
private val PAGE = Regex("^https://y\\.amvora\\.workers\\.dev/r/[A-Za-z0-9_-]{6,64}$")
private val SCHEME = Regex("^(bitcoin|litecoin|dogecoin|ethereum|tron|solana|ton|ripple):(//)?", RegexOption.IGNORE_CASE)
private val ADDRESS = Regex("^(0x[0-9a-fA-F]{40}|T[1-9A-HJ-NP-Za-km-z]{33}|(bc1|ltc1)[0-9a-z]{25,70}|[13LMD9rXA][1-9A-HJ-NP-Za-km-z]{25,45}|addr1[0-9a-z]{50,110}|[1-9A-HJ-NP-Za-km-z]{32,44}|[EU]Q[A-Za-z0-9_-]{46})$")

fun scanned(raw: String): Scanned {
    val text = raw.trim().take(600)
    RECEIPT.find(text)?.let { return Scanned.Receipt(it.groupValues[1]) }
    if (PAGE.matches(text)) return Scanned.Page(text)
    val a = text.replace(SCHEME, "").substringBefore('?').substringBefore('@')
    return if (ADDRESS.matches(a)) Scanned.Address(a) else Scanned.Words(text)
}

/* the QR code in the luminance of a picture, or nothing; [row] is the length of a line in [y] */
fun decodeQr(y: ByteArray, width: Int, height: Int, row: Int): String? =
    try { QRCodeReader().decode(BinaryBitmap(HybridBinarizer(PlanarYUVLuminanceSource(y, row, height, 0, 0, width, height, false)))).text } catch (_: Exception) { null }

/* [take]: true when the page has a use for what was read (the reader closes); otherwise the text stays on the screen, to be copied */
@Composable
fun ScanDialog(onClose: () -> Unit, take: (Scanned) -> Boolean) {
    val ctx = LocalContext.current; val owner = LocalLifecycleOwner.current
    var allowed by remember { mutableStateOf(ContextCompat.checkSelfPermission(ctx, Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) }
    var refused by remember { mutableStateOf(false) }
    var words by remember { mutableStateOf<String?>(null) }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { allowed = it; refused = !it }
    LaunchedEffect(Unit) { if (!allowed) ask.launch(Manifest.permission.CAMERA) }
    Dialog(onDismissRequest = onClose, properties = DialogProperties(usePlatformDefaultWidth = false)) {
        Column(Modifier.fillMaxSize().background(Color(0xFF05070F)).safeDrawingPadding().padding(16.dp).testTag("scan"), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Text(stringResource(R.string.scan_t), color = Color.White, style = MaterialTheme.typography.titleMedium)
            Text(stringResource(if (refused) R.string.scan_denied else if (words != null) R.string.scan_result else R.string.scan_hint), color = Color(0xFFB8C1DD), textAlign = TextAlign.Center)
            Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                val read = words
                if (read != null) Text(ltr(read), Modifier.testTag("scan_text"), color = Color.White)
                else if (allowed) {
                    val view = remember { PreviewView(ctx).apply { implementationMode = PreviewView.ImplementationMode.COMPATIBLE; scaleType = PreviewView.ScaleType.FILL_CENTER } }
                    val found by rememberUpdatedState { text: String -> if (words == null) { if (take(scanned(text))) onClose() else words = text.trim().take(600) } }
                    DisposableEffect(owner) {
                        val main = ContextCompat.getMainExecutor(ctx); val work = Executors.newSingleThreadExecutor(); var gone = false; var done = false; var provider: ProcessCameraProvider? = null
                        val asked = runCatching { ProcessCameraProvider.getInstance(ctx) }.getOrNull()
                        asked?.addListener({
                            if (!gone) runCatching {
                                val p = asked.get().also { provider = it }
                                val preview = Preview.Builder().build().also { it.surfaceProvider = view.surfaceProvider }
                                val look = ImageAnalysis.Builder().setResolutionSelector(ResolutionSelector.Builder().setResolutionStrategy(ResolutionStrategy(Size(1280, 720), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER)).build())
                                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build()
                                look.setAnalyzer(work) { image -> image.use {
                                    if (done) return@use
                                    val plane = it.planes[0]; val y = ByteArray(plane.rowStride * it.height); val b = plane.buffer; b.get(y, 0, minOf(b.remaining(), y.size))
                                    decodeQr(y, it.width, it.height, plane.rowStride)?.let { text -> done = true; main.execute { if (!gone) found(text) } }
                                } }
                                p.unbindAll(); p.bindToLifecycle(owner, CameraSelector.DEFAULT_BACK_CAMERA, preview, look)
                            }
                        }, main)
                        onDispose { gone = true; provider?.unbindAll(); work.shutdown() }
                    }
                    AndroidView({ view }, Modifier.fillMaxSize())
                    Box(Modifier.size(240.dp).border(3.dp, Color.White, RoundedCornerShape(22.dp)))
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                words?.let { w -> SoftAction(stringResource(R.string.scan_copy), Modifier.testTag("scan_copy")) { copyText(ctx, w) } }
                SoftAction(stringResource(R.string.scan_close), Modifier.testTag("scan_close"), onClick = onClose)
            }
        }
    }
}

/* beside an address: read it from a code instead of typing it */
@Composable
fun ScanAction(modifier: Modifier = Modifier, onAddress: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    SoftAction(stringResource(R.string.scan_short), modifier.testTag("scan_address")) { open = true }
    if (open) ScanDialog({ open = false }) { r -> (r as? Scanned.Address)?.let { onAddress(it.address) } != null }
}

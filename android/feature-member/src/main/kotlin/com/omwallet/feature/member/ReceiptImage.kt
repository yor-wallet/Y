package com.omwallet.feature.member

import android.content.ContentValues
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.text.Layout
import android.text.StaticLayout
import android.text.TextDirectionHeuristics
import android.text.TextPaint
import android.text.TextUtils
import androidx.annotation.RequiresApi
import androidx.core.content.res.ResourcesCompat
import androidx.core.graphics.PathParser
import androidx.core.graphics.withTranslation
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.ReceiptState
import com.omwallet.core.design.R
import com.omwallet.core.ui.qrMatrix
import java.io.File
import java.io.OutputStream
import kotlin.math.ceil

/* 16.0.0 — the receipt as a picture, 1080 pixels wide, drawn by hand on a canvas (not a photograph of the screen): the same words in the same order as the page,
   its code included, for whoever receives it. */
object ReceiptImage {
    private const val W = 1080; private const val M = 40f; private const val PAD = 104f; private const val ROW = 96f
    private class Ink(val page: Int, val card: Int, val text: Int, val quiet: Int, val faint: Int, val line: Int, val tile: Int, val mark: Int, val edge: Int, val up: Int)
    private val DAY = Ink(0xFFF2F5FB.toInt(), 0xFFFFFFFF.toInt(), 0xFF0B1226.toInt(), 0xFF4A5573.toInt(), 0xFF6B7794.toInt(), 0x1A0B1226, 0x1A1148D8, 0xFF1148D8.toInt(), 0x1F0B1226, 0xFF0A6B4B.toInt())
    private val NIGHT = Ink(0xFF070A13.toInt(), 0xFF0E1426.toInt(), 0xFFF4F7FF.toInt(), 0xFFAAB6CF.toInt(), 0xFF7D89A6.toInt(), 0x1FF4F7FF, 0x422F6CF6, 0xFF93BEFF.toInt(), 0x26F4F7FF, 0xFF4BE3A8.toInt())

    private enum class Side { Start, Middle, End }
    /* a pen that knows the reading direction: positions are counted from the side where one begins to read */
    private class Pen(val c: Canvas, val rtl: Boolean) {
        fun x(v: Float) = if (rtl) W - v else v
        /* [figures]: always left to right, whatever surrounds them; shrinks until it fits [max], then is cut with « … » */
        fun write(text: String, p: TextPaint, base: Float, side: Side, at: Float, max: Float, figures: Boolean = false, least: Float = p.textSize * .55f, lines: Int = 1): Float {
            val way = if (figures) TextDirectionHeuristics.LTR else if (rtl) TextDirectionHeuristics.FIRSTSTRONG_RTL else TextDirectionHeuristics.FIRSTSTRONG_LTR
            if (lines == 1) while (p.textSize > least && Layout.getDesiredWidth(text, p) > max) p.textSize -= 1f
            val w = ceil(minOf(Layout.getDesiredWidth(text, p), max)).toInt() + 1
            val l = StaticLayout.Builder.obtain(text, 0, text.length, p, w).setTextDirection(way).setMaxLines(lines).setEllipsize(TextUtils.TruncateAt.END).setIncludePad(false).build()
            val left = when (side) { Side.Middle -> (W - w) / 2f; Side.Start -> if (rtl) W - at - w else at; Side.End -> if (rtl) at else W - at - w }
            c.withTranslation(left, base - l.getLineBaseline(0)) { l.draw(this) }
            return w.toFloat()
        }
    }
    private fun words(face: Typeface, size: Float, color: Int) = TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply { typeface = face; textSize = size; this.color = color }
    private fun fill(color: Int) = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color }
    private fun line(color: Int, width: Float) = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.color = color; style = Paint.Style.STROKE; strokeWidth = width; strokeCap = Paint.Cap.ROUND; strokeJoin = Paint.Join.ROUND }

    fun draw(ctx: Context, f: ReceiptFace, dark: Boolean): Bitmap {
        val ink = if (dark) NIGHT else DAY
        fun font(ar: Int, la: Int) = ResourcesCompat.getFont(ctx, if (f.rtl) ar else la)!!
        val bold = font(R.font.plex_arabic_bold, R.font.inter_bold); val medium = font(R.font.plex_arabic_medium, R.font.inter_medium); val mono = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
        /* what the page says in its two boxes (paid, received) comes first among the lines of the picture */
        val rows = listOfNotNull(f.pay?.let { FaceLine(com.omwallet.core.data.ReceiptLine.Total, f.payLabel, it) }) + f.lines
        val seam1 = if (f.usd != null) 612f else 556f; val top = seam1 + 66f; val seam2 = top + rows.size * ROW + 34f; val height = (seam2 + 318f + M).toInt()
        val b = Bitmap.createBitmap(W, height, Bitmap.Config.ARGB_8888); val c = Canvas(b); val pen = Pen(c, f.rtl)
        c.drawColor(ink.page)

        /* the paper: one card, bitten on both sides at each seam */
        val card = RectF(M, M, W - M, height - M); val paper = Path().apply { addRoundRect(card, 56f, 56f, Path.Direction.CW) }
        val bites = Path().apply { for (y in floatArrayOf(seam1, seam2)) { addCircle(M, y, 28f, Path.Direction.CW); addCircle(W - M, y, 28f, Path.Direction.CW) } }
        paper.op(bites, Path.Op.DIFFERENCE); c.drawPath(paper, fill(ink.card)); c.drawPath(paper, line(ink.edge, 2f))
        val cut = line(ink.edge, 3f).apply { pathEffect = DashPathEffect(floatArrayOf(14f, 13f), 0f) }
        for (y in floatArrayOf(seam1, seam2)) c.drawPath(Path().apply { moveTo(M + 50f, y); lineTo(W - M - 50f, y) }, cut)

        /* the result */
        val tone = when (f.state) { ReceiptState.Done -> 0xFF2F6CF6.toInt(); ReceiptState.Wait -> 0xFFF5C451.toInt(); ReceiptState.No -> 0xFFFF6B6B.toInt() }; val cx = W / 2f; val cy = 200f
        c.drawCircle(cx, cy, 80f, fill(tone)); val white = line(if (f.state == ReceiptState.Wait) 0xFF0B1226.toInt() else 0xFFFFFFFF.toInt(), 13f)
        c.drawPath(Path().apply { when (f.state) {
            ReceiptState.Done -> { moveTo(cx - 32f, cy + 3f); lineTo(cx - 9f, cy + 26f); lineTo(cx + 34f, cy - 22f) }
            ReceiptState.Wait -> { moveTo(cx, cy - 32f); lineTo(cx, cy + 2f); lineTo(cx + 24f, cy + 18f) }
            ReceiptState.No -> { moveTo(cx - 25f, cy - 25f); lineTo(cx + 25f, cy + 25f); moveTo(cx + 25f, cy - 25f); lineTo(cx - 25f, cy + 25f) }
        } }, white)
        pen.write(f.title, words(bold, 38f, ink.quiet), 350f, Side.Middle, 0f, W - 2 * PAD)
        /* the sign, the figure and its unit: one line, left to right in every language */
        val no = f.state == ReceiptState.No; val figure = words(bold, 104f, if (no) ink.faint else ink.text).apply { letterSpacing = -.02f }; val unit = words(bold, 46f, ink.quiet); val amount = f.sign + f.figure
        while (figure.textSize > 40f && figure.measureText(amount) + 22f + unit.measureText(f.asset) > W - 2 * PAD) { figure.textSize -= 2f; unit.textSize = maxOf(30f, figure.textSize * .44f) }
        val wide = figure.measureText(amount); val from = (W - wide - 22f - unit.measureText(f.asset)) / 2f
        val sign = TextPaint(figure).apply { if (f.sign == "+" && !no) color = ink.up }; val step = wide - figure.measureText(f.figure); if (no) figure.flags = figure.flags or Paint.STRIKE_THRU_TEXT_FLAG
        c.drawText(f.sign, from, 470f, sign); c.drawText(f.figure, from + step, 470f, figure); c.drawText(f.asset, from + wide + 22f, 470f, unit)
        f.usd?.let { pen.write("≈ $it", words(medium, 36f, ink.quiet), 536f, Side.Middle, 0f, W - 2 * PAD, figures = true) }

        /* the lines */
        rows.forEachIndexed { i, l ->
            val y = top + i * ROW; val mid = y + ROW / 2f; val x = pen.x(PAD)
            if (i > 0) c.drawLine(PAD, y, W - PAD, y, line(ink.line, 2f))
            val box = if (f.rtl) RectF(x - 58f, mid - 29f, x, mid + 29f) else RectF(x, mid - 29f, x + 58f, mid + 29f)
            c.drawRoundRect(box, 19f, 19f, fill(ink.tile)); c.save(); c.translate(box.left + 14f, box.top + 14f); c.scale(30f / 24f, 30f / 24f); c.drawPath(PathParser.createPathFromPathData(ReceiptIcons.of(l.line))!!, line(ink.mark, 1.9f)); c.restore()
            val label = pen.write(l.label, words(medium, 34f, ink.quiet), mid + 12f, Side.Start, PAD + 80f, 400f)
            val room = W - 2 * PAD - 80f - label - 28f
            pen.write(if (l.sub != null) l.value + "  " + l.sub else l.value, if (l.proof) words(mono, 31f, ink.text) else words(bold, 34f, ink.text), mid + 12f, Side.End, PAD, room, figures = l.proof, least = 20f)
        }

        /* the code: whole pixels per square, dark on white, so that it is read again after an application has squeezed the picture */
        val qr = qrMatrix(f.link); val cell = 6; val span = qr.width * cell + 16f; val qy = seam2 + 48f; val qx = if (f.rtl) W - PAD - span else PAD
        c.drawRoundRect(RectF(qx, qy, qx + span, qy + span), 24f, 24f, fill(0xFFFFFFFF.toInt())); val black = Paint().apply { color = 0xFF14110A.toInt() }
        for (j in 0 until qr.height) for (i in 0 until qr.width) if (qr[i, j]) c.drawRect(qx + 8f + i * cell, qy + 8f + j * cell, qx + 8f + (i + 1) * cell, qy + 8f + (j + 1) * cell, black)
        val at = PAD + span + 34f; val room = W - PAD - at
        pen.write(f.seal, words(bold, 36f, ink.text), qy + 78f, Side.Start, at, room)
        pen.write("Amvora · " + f.reference, words(medium, 30f, ink.quiet), qy + 128f, Side.Start, at, room, figures = true)
        pen.write(f.date, words(medium, 28f, ink.faint), qy + 172f, Side.Start, at, room)
        return b
    }

    private fun png(b: Bitmap, out: OutputStream) = out.use { b.compress(Bitmap.CompressFormat.PNG, 100, it).also { _ -> it.flush() } }

    /* for another application: one picture waits at a time, the one before is gone */
    fun toShare(ctx: Context, f: ReceiptFace, dark: Boolean): File? = try {
        val dir = OmGraph.receipts(ctx).apply { mkdirs() }; val draft = File(dir, "draft"); val file = File(dir, f.file)
        if (!png(draw(ctx, f, dark), draft.outputStream())) null else { dir.listFiles()?.forEach { if (it != draft && it != file) it.delete() }; if (draft.renameTo(file)) file else null }
    } catch (_: java.io.IOException) { null }

    /* among the photos of the phone: Android lets an application add its own pictures without any permission; it shows only once it is whole */
    @RequiresApi(Build.VERSION_CODES.Q)
    fun toPhotos(ctx: Context, f: ReceiptFace, dark: Boolean): Boolean {
        val v = ContentValues().apply { put(MediaStore.Images.Media.DISPLAY_NAME, f.file); put(MediaStore.Images.Media.MIME_TYPE, "image/png"); put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Amvora"); put(MediaStore.Images.Media.IS_PENDING, 1) }
        val to = runCatching { ctx.contentResolver.insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v) }.getOrNull() ?: return false
        val ok = write(ctx, to, draw(ctx, f, dark)) && runCatching { ctx.contentResolver.update(to, ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }, null, null) > 0 }.getOrDefault(false)
        if (!ok) runCatching { ctx.contentResolver.delete(to, null, null) }
        return ok
    }

    /* « wt »: over an older and longer file, nothing of the old one is left behind */
    fun write(ctx: Context, to: Uri, b: Bitmap): Boolean = runCatching { ctx.contentResolver.openOutputStream(to, "wt")?.let { png(b, it) } ?: false }.getOrDefault(false)
}

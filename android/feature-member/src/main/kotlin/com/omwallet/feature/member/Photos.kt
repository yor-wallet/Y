package com.omwallet.feature.member

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import com.omwallet.core.data.IdPhoto
import java.io.ByteArrayOutputStream
import java.io.File

/* A photo made ready to leave the phone: upright, at most 1600 px, drawn again as a new JPEG, so that nothing else of the original goes with it (no place, no date, no device). */
object Photos {
    private const val SIDE = 1600
    fun lighter(ctx: Context, uri: Uri): ByteArray? = try {
        val b = if (Build.VERSION.SDK_INT >= 28) decode(ctx, uri) else decodeOld(ctx, uri)
        b?.let { ByteArrayOutputStream().also { o -> it.compress(Bitmap.CompressFormat.JPEG, 85, o); it.recycle() }.toByteArray() }
    } catch (_: java.io.IOException) { null } catch (_: SecurityException) { null } catch (_: OutOfMemoryError) { null }

    /* the system reads the photo at the right size, already turned */
    @androidx.annotation.RequiresApi(28)
    private fun decode(ctx: Context, uri: Uri): Bitmap = ImageDecoder.decodeBitmap(ImageDecoder.createSource(ctx.contentResolver, uri)) { d, info, _ ->
        d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE; val big = maxOf(info.size.width, info.size.height)
        if (big > SIDE) d.setTargetSize((info.size.width.toLong() * SIDE / big).toInt().coerceAtLeast(1), (info.size.height.toLong() * SIDE / big).toInt().coerceAtLeast(1))
    }
    private fun decodeOld(ctx: Context, uri: Uri): Bitmap? {
        fun <T> read(use: (java.io.InputStream) -> T): T? = ctx.contentResolver.openInputStream(uri)?.use(use)
        val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }; read { BitmapFactory.decodeStream(it, null, size) }
        val big = maxOf(size.outWidth, size.outHeight); if (big <= 0) return null
        val b = read { BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = Integer.highestOneBit((big / SIDE).coerceAtLeast(1)) }) } ?: return null
        val turn = when (read { ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, 0) }) { ExifInterface.ORIENTATION_ROTATE_90 -> 90f; ExifInterface.ORIENTATION_ROTATE_180 -> 180f; ExifInterface.ORIENTATION_ROTATE_270 -> 270f; else -> 0f }
        val k = minOf(1f, SIDE.toFloat() / maxOf(b.width, b.height)); if (k == 1f && turn == 0f) return b
        return Bitmap.createBitmap(b, 0, 0, b.width, b.height, Matrix().apply { postScale(k, k); postRotate(turn) }, true)
    }
}

/* The two photos and the film, ready to go, in a private corner of the application: there while the page is open (even if Android closes the application meanwhile), wiped when the
   page is left or once they are sent. */
internal class IdShelf(private val ctx: Context) {
    private val dir get() = File(ctx.cacheDir, "identity").apply { mkdirs() }
    /* where the camera writes; a photo is then read, made lighter and that file goes */
    val shot: File get() = File(dir, "shot.tmp")
    fun found(): Map<IdPhoto, File> {
        val old = System.currentTimeMillis() - 30 * 60_000; dir.listFiles().orEmpty().forEach { if (it.lastModified() < old) it.delete() }
        return IdPhoto.entries.mapNotNull { k -> dir.listFiles().orEmpty().firstOrNull { it.name.startsWith(k.id + "-") }?.let { k to it } }.toMap()
    }
    fun put(photo: IdPhoto): File? {
        if (photo == IdPhoto.Selfie) { if (shot.length() == 0L) return null; drop(photo); return File(dir, "${photo.id}-${System.nanoTime()}.mp4").takeIf { shot.renameTo(it) } }
        val jpeg = Photos.lighter(ctx, Uri.fromFile(shot)); shot.delete(); if (jpeg == null) return null
        drop(photo); return File(dir, "${photo.id}-${System.nanoTime()}.jpg").apply { writeBytes(jpeg) }
    }
    private fun drop(photo: IdPhoto) = dir.listFiles().orEmpty().filter { it.name.startsWith(photo.id + "-") }.forEach { it.delete() }
    fun clear() { dir.listFiles().orEmpty().forEach { it.delete() } }
}

package com.omwallet.feature.usbkey

import android.content.Context
import android.content.Intent
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.storage.StorageManager
import android.os.storage.StorageVolume
import android.provider.DocumentsContract
import android.system.Os
import com.omwallet.core.security.UsbKeyFile
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.withContext
import java.io.ByteArrayOutputStream
import java.io.FileOutputStream
import java.io.IOException

/* ============================================================
   16.0.0 — THE USB PORT. The app writes and reads its key file straight on the USB stick plugged into the phone.
   No storage permission: Android asks the person, once per stick, to let Amvora use it (its own dialog), and the app sees nothing else.
   ============================================================ */
data class Drive(val id: String, val name: String, val writable: Boolean, val usb: Boolean, val tree: Uri?) {
    /* the person has already let Amvora use this stick */
    val open: Boolean get() = tree != null
}
sealed interface Port {
    data object Empty : Port
    data object Reading : Port                    // plugged in, Android is still checking it
    data object Unreadable : Port                 // plugged in, but its format is not one the phone can read
    data class Ready(val drive: Drive) : Port
}
/* a removable storage as Android describes it: a memory card or a USB stick (Android does not say which) */
data class Volume(val id: String, val name: String, val mounted: Boolean, val writable: Boolean = true)
/* Which one is the USB stick. The USB port says whether a stick is plugged in at all; next to a memory card, the stick is the one that was not there before, or that says « USB »,
   and never one that says « SD ». For a second or two after it is plugged in, only the card is there: null then, never the card. */
internal fun pickStick(volumes: List<Volume>, usbHost: Boolean, plugged: Boolean, cards: Set<String>): Volume? {
    val ready = volumes.filter { it.mounted && it.id.isNotEmpty() }; val named = ready.firstOrNull { USB.containsMatchIn(it.name) }
    if (!usbHost) return named
    return if (!plugged) null else named ?: ready.firstOrNull { it.id !in cards && !SD.containsMatchIn(it.name) }
}
private val USB = Regex("usb", RegexOption.IGNORE_CASE); private val SD = Regex("\\bSD\\b")
/* the memory cards of this phone: [known], what stays there for several seconds while nothing is plugged into the USB port (remembered, forgotten once it is gone as long); [all], with what was there the instant before a stick was plugged in */
internal class Cards(known: Set<String> = emptySet()) {
    var known: Set<String> = known; private set
    private var before: Set<String> = emptySet(); private val there = HashMap<String, Int>(); private val gone = HashMap<String, Int>()
    val all: Set<String> get() = known + before
    /* true: what is remembered has changed */
    fun seen(volumes: List<Volume>, plugged: Boolean): Boolean {
        val here = volumes.filter { it.mounted && it.id.isNotEmpty() && !USB.containsMatchIn(it.name) }.map { it.id }.toSet()
        if (plugged) { there.clear(); gone.clear(); before = before intersect here; return false }
        before = here; there.keys.retainAll(here); gone.keys.retainAll(known - here)
        val new = here.filter { it !in known && there.merge(it, 1, Int::plus)!! >= 10 }; val old = (known - here).filter { gone.merge(it, 1, Int::plus)!! >= 10 }
        if (new.isEmpty() && old.isEmpty()) return false
        known = known + new - old.toSet(); return true
    }
}
class FoundKey(val uri: Uri, val name: String, val file: UsbKeyFile)
class Written(val uri: Uri, val name: String, val freeBytes: Long)
/* not_found: the stick was pulled out · no_access: Android refused · full: no room · mismatch: what is read back is not what was written */
class DriveError(val code: String, cause: Throwable? = null) : IOException(code, cause)

interface KeyStorage {
    val port: Flow<Port>
    fun accessIntent(d: Drive): Intent?
    /* the answer of Android's dialog; false when the person chose another place than the stick */
    fun accessGiven(d: Drive, uri: Uri): Boolean
    suspend fun keysOn(d: Drive): List<FoundKey>
    suspend fun write(d: Drive, name: String, text: String, onProgress: (Float) -> Unit = {}): Written
    /* a place chosen by the person (any storage), when the stick cannot be opened directly */
    suspend fun writeTo(uri: Uri, text: String, onProgress: (Float) -> Unit = {}): Written
    suspend fun read(uri: Uri): UsbKeyFile?
}

class AndroidKeyStorage(context: Context) : KeyStorage {
    private val ctx = context.applicationContext
    private val sm = ctx.getSystemService(StorageManager::class.java)
    private val usb = ctx.getSystemService(Context.USB_SERVICE) as? UsbManager
    private val cr = ctx.contentResolver

    private val host = usb != null && ctx.packageManager.hasSystemFeature(android.content.pm.PackageManager.FEATURE_USB_HOST)
    private val memory = ctx.getSharedPreferences("om_usb", Context.MODE_PRIVATE)
    private val cards = Cards(memory.getStringSet("cards", null).orEmpty())

    /* looked at twice a second, only while a USB screen is on screen (the flow is collected with the screen's life cycle) */
    override val port: Flow<Port> = flow { while (true) { emit(look()); delay(500) } }.distinctUntilChanged().flowOn(Dispatchers.IO)

    private fun removable(): List<StorageVolume> = runCatching { sm.storageVolumes.filter { it.isRemovable && !it.isPrimary } }.getOrDefault(emptyList())
    private fun stickPlugged(): Boolean = runCatching { usb?.deviceList?.values.orEmpty().any { d -> (0 until d.interfaceCount).any { d.getInterface(it).interfaceClass == UsbConstants.USB_CLASS_MASS_STORAGE } } }.getOrDefault(false)

    internal fun look(): Port {
        val plugged = stickPlugged(); val states = removable().map { v -> v to v.state }
        val volumes = states.map { (v, s) -> Volume(v.uuid.orEmpty(), v.getDescription(ctx).orEmpty().trim(), s == Environment.MEDIA_MOUNTED || s == Environment.MEDIA_MOUNTED_READ_ONLY, s == Environment.MEDIA_MOUNTED) }
        if (host && cards.seen(volumes, plugged)) memory.edit().putStringSet("cards", cards.known).apply()
        pickStick(volumes, host, plugged, cards.all)?.let { return Port.Ready(Drive(it.id, it.name.ifEmpty { "USB" }, it.writable, true, treeOf(it.id))) }
        if (host && !plugged) return Port.Empty
        val other = states.filter { (v, _) -> v.uuid.orEmpty() !in cards.all }.map { it.second }
        return when {
            other.any { it == Environment.MEDIA_UNMOUNTABLE || it == Environment.MEDIA_NOFS } -> Port.Unreadable
            plugged || other.any { it == Environment.MEDIA_CHECKING } -> Port.Reading
            else -> Port.Empty
        }
    }

    private fun onDrive(uri: Uri, id: String) = runCatching { uri.authority == EXTERNAL && DocumentsContract.getTreeDocumentId(uri).substringBefore(':').equals(id, ignoreCase = true) }.getOrDefault(false)
    private fun treeOf(id: String): Uri? = cr.persistedUriPermissions.firstOrNull { it.isReadPermission && it.isWritePermission && onDrive(it.uri, id) }?.uri

    override fun accessIntent(d: Drive): Intent? {
        val v = removable().firstOrNull { it.uuid.equals(d.id, ignoreCase = true) } ?: return null
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) v.createOpenDocumentTreeIntent() else @Suppress("DEPRECATION") v.createAccessIntent(null)
    }
    override fun accessGiven(d: Drive, uri: Uri): Boolean {
        if (!onDrive(uri, d.id)) return false
        cr.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
        return true
    }

    override suspend fun keysOn(d: Drive): List<FoundKey> = withContext(Dispatchers.IO) {
        val tree = d.tree ?: return@withContext emptyList()
        val dir = DocumentsContract.getTreeDocumentId(tree); val out = ArrayList<FoundKey>()
        guarded {
            cr.query(DocumentsContract.buildChildDocumentsUriUsingTree(tree, dir), arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME, DocumentsContract.Document.COLUMN_SIZE), null, null, null)?.use { c ->
                while (c.moveToNext() && out.size < 20) {
                    val name = c.getString(1).orEmpty(); val size = c.getLong(2)
                    if (!name.startsWith(PREFIX) || !name.endsWith(".html") || size !in 1..UsbKeyFile.MAX_BYTES.toLong()) continue
                    val uri = DocumentsContract.buildDocumentUriUsingTree(tree, c.getString(0))
                    readText(uri)?.let(UsbKeyFile::read)?.let { out += FoundKey(uri, name, it) }
                }
            }
        }
        out.sortedByDescending { it.file.created }
    }

    override suspend fun write(d: Drive, name: String, text: String, onProgress: (Float) -> Unit): Written = withContext(Dispatchers.IO) {
        val tree = d.tree ?: throw DriveError("no_access")
        /* a file of the same name is never replaced: Android adds « (1) » */
        val doc = guarded { DocumentsContract.createDocument(cr, DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree)), "text/html", name) } ?: throw DriveError("no_access")
        try { writeTo(doc, text, onProgress) } catch (e: DriveError) { runCatching { DocumentsContract.deleteDocument(cr, doc) }; throw e }      /* only the file just created here, when it could not be written whole */
    }

    override suspend fun writeTo(uri: Uri, text: String, onProgress: (Float) -> Unit): Written = withContext(Dispatchers.IO) {
        val bytes = text.toByteArray(); var free = -1L
        guarded {
            (cr.openFileDescriptor(uri, "rwt") ?: throw DriveError("no_access")).use { fd ->
                FileOutputStream(fd.fileDescriptor).use { o ->
                    var at = 0
                    while (at < bytes.size) { val n = minOf(1024, bytes.size - at); o.write(bytes, at, n); at += n; onProgress(at * 0.6f / bytes.size) }
                    o.flush(); runCatching { fd.fileDescriptor.sync() }                    /* really on the stick, not only in the phone's memory */
                    free = runCatching { Os.fstatvfs(fd.fileDescriptor).let { it.f_bavail * it.f_frsize } }.getOrDefault(-1L)
                }
            }
        }
        onProgress(0.8f)
        if (readText(uri) != text) throw DriveError("mismatch")                               /* read back from the stick and compared, byte for byte */
        onProgress(1f)
        Written(uri, nameOf(uri), free)
    }

    override suspend fun read(uri: Uri): UsbKeyFile? = withContext(Dispatchers.IO) { readText(uri)?.let(UsbKeyFile::read) }

    private fun readText(uri: Uri): String? = guarded {
        cr.openInputStream(uri)?.use { i ->
            val out = ByteArrayOutputStream(); val buf = ByteArray(8192)
            while (true) { val n = i.read(buf); if (n < 0) break; out.write(buf, 0, n); if (out.size() > UsbKeyFile.MAX_BYTES) return@use null }
            out.toString("UTF-8")
        }
    }
    private fun nameOf(uri: Uri): String = runCatching { cr.query(uri, arrayOf(DocumentsContract.Document.COLUMN_DISPLAY_NAME), null, null, null)?.use { if (it.moveToFirst()) it.getString(0) else null } }.getOrNull().orEmpty()
    private fun <T> guarded(work: () -> T): T = try { work() } catch (e: DriveError) { throw e }
        catch (e: SecurityException) { throw DriveError("no_access", e) }
        catch (e: java.io.FileNotFoundException) { throw DriveError("not_found", e) }
        catch (e: IOException) { throw DriveError(if (e.message.orEmpty().contains("ENOSPC")) "full" else "not_found", e) }
        catch (e: IllegalArgumentException) { throw DriveError("not_found", e) }
        catch (e: IllegalStateException) { throw DriveError("not_found", e) }

    private companion object { const val EXTERNAL = "com.android.externalstorage.documents"; const val PREFIX = "amvora-cle-" }
}

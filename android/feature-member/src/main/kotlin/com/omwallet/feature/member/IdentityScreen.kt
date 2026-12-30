package com.omwallet.feature.member

import android.content.Context
import android.graphics.BitmapFactory
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.IdPhoto
import com.omwallet.core.data.IdentityState
import com.omwallet.core.data.OmGraph
import com.omwallet.core.design.ErrorState
import com.omwallet.core.design.FieldError
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OmSpinner
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.pressable
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.CardRows
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.R
import com.omwallet.core.ui.SoftBand
import com.omwallet.core.ui.dateTime
import com.omwallet.core.ui.loadError
import com.omwallet.core.ui.omViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

data class IdentityUiState(val failed: String? = null, val photos: Map<IdPhoto, File> = emptyMap(), val reading: IdPhoto? = null, val busy: Boolean = false, val problem: String? = null, val sent: Boolean = false)

class IdentityViewModel(private val g: OmGraph, ctx: Context) : ViewModel() {
    private val shelf = IdShelf(ctx.applicationContext)
    private val _s = MutableStateFlow(IdentityUiState(photos = shelf.found()))
    val state: StateFlow<IdentityUiState> = _s.asStateFlow()
    private val arrived = HashMap<IdPhoto, String>()                          /* the photos already at the server: a second try sends only what is missing */
    val shot: File get() = shelf.shot
    val standing = g.standing.state                                          /* what the server says, followed by whoever closed the application until this is done */
    init { if (standing.value.let { it.locked != true || it.identity == null }) load() }

    fun load() = viewModelScope.launch { _s.update { it.copy(failed = null) }; try { g.standing.identity() } catch (e: ApiException) { _s.update { it.copy(failed = e.code) } } }

    /* what the camera has just written becomes that photo, or that film */
    fun add(photo: IdPhoto) {
        _s.update { it.copy(reading = photo, problem = null) }
        viewModelScope.launch {
            val f = withContext(Dispatchers.IO) { shelf.put(photo) }
            if (f != null) arrived.remove(photo)
            _s.update { it.copy(reading = null, photos = if (f == null) it.photos else it.photos + (photo to f), problem = if (f == null) "invalid_media" else null) }
        }
    }
    fun send() {
        val s = _s.value; if (s.busy) return
        if (s.photos.size < IdPhoto.entries.size) { _s.update { it.copy(problem = "photos") }; return }
        _s.update { it.copy(busy = true, problem = null) }
        viewModelScope.launch {
            val no = try {
                for ((photo, file) in s.photos.toSortedMap()) if (photo !in arrived) try { arrived[photo] = g.kyc.upload(photo, withContext(Dispatchers.IO) { file.readBytes() }) } catch (e: ApiException) { throw ApiException("upload", e.message, e.http) }
                g.kyc.submit(arrived.getValue(IdPhoto.Front), arrived.getValue(IdPhoto.Back), arrived.getValue(IdPhoto.Selfie)); null
            } catch (e: ApiException) { e.code }
            /* after a refusal or a lost answer the server is asked again: it alone says whether the request exists */
            if (no != "upload") runCatching { g.standing.identity() }
            val done = standing.value.identity !is IdentityState.Open
            if (done) { arrived.clear(); withContext(Dispatchers.IO) { shelf.clear() }; runCatching { g.auth.reloadProfile() } }
            _s.update { it.copy(busy = false, sent = done, problem = if (done) null else no ?: "generic", photos = if (done) emptyMap() else it.photos) }
        }
    }
    fun seen() { _s.update { it.copy(sent = false) } }
    override fun onCleared() { shelf.clear() }
}

/* 16.0.0 — « Identity verification », the site's page: what the server says of this person; when it is time to send them: the document scanned on both sides, the face filmed, one button.
   [onLeave]: the account is closed until this is done; the page says so, and signing out is the only other thing to do. */
@Composable
fun IdentityScreen(onBack: (() -> Unit)?, onLeave: (() -> Unit)? = null) {
    val ctx = LocalContext.current; val vm = omViewModel { IdentityViewModel(it, ctx) }
    val s by vm.state.collectAsStateWithLifecycle(); val standing by vm.standing.collectAsStateWithLifecycle()
    var asking by rememberSaveable { mutableStateOf<IdPhoto?>(null) }             /* the camera is open for this one */
    val notices = LocalNotices.current; val haptics = rememberOmHaptics(); val sent = stringResource(R.string.id_sent_toast)
    LaunchedEffect(s.sent) { if (s.sent) { haptics.confirm(); notices.say(sent); vm.seen() } }

    OmPage(stringResource(R.string.id_t), onBack, tag = "identity") {
        if (onLeave != null) item(key = "lock") { SoftBand(OmIcons.Lock, stringResource(if (standing.identity is IdentityState.InReview) R.string.id_lock_wait else R.string.id_lock_do), Modifier.padding(horizontal = 16.dp)) }
        when (val st = standing.identity) {
            null -> item { if (s.failed != null) ErrorState(loadError(s.failed), stringResource(R.string.retry), Modifier.padding(16.dp)) { vm.load() } else FormCard { SkeletonRows(3) } }
            IdentityState.Verified -> item { StateCard(OmIcons.Shield, stringResource(R.string.id_ok_t), stringResource(R.string.id_ok_d)) }
            is IdentityState.InReview -> item { StateCard(OmIcons.Activity, stringResource(R.string.id_sent_t), stringResource(R.string.id_sent_d), st.answerFrom?.let { stringResource(R.string.id_sent_at, dateTime(it)) }) }
            is IdentityState.Waiting -> item { StateCard(OmIcons.Activity, stringResource(R.string.id_wait_t), stringResource(R.string.id_wait_d, dateTime(st.opensAt))) }
            is IdentityState.Open -> {
                if (st.refused) item(key = "no") { SoftBand(OmIcons.Warn, stringResource(R.string.id_rej_t) + ". " + stringResource(R.string.id_rej_d) + (st.reason?.let { "\n" + stringResource(R.string.id_reason) + " : " + it } ?: ""), Modifier.padding(horizontal = 16.dp), warn = true) }
                item(key = "lead") { Column(Modifier.padding(horizontal = 20.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(stringResource(R.string.id_scan_t), style = MaterialTheme.typography.titleMedium, color = OmColors.Ink); Text(stringResource(R.string.id_scan_d), style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
                } }
                item(key = "photos") {
                    FormCard {
                        CardRows(IdPhoto.entries, { it.id }) { p -> Slot(p, s.photos[p], s.reading == p, enabled = !s.busy) { asking = p } }
                        FieldError(when (s.problem) { null -> null; "photos" -> stringResource(R.string.e_id_photos); "invalid_media" -> stringResource(R.string.e_id_media); "upload", "network" -> stringResource(R.string.e_id_upload); else -> stringResource(R.string.e_id_generic) })
                    }
                }
                item(key = "go") { OmPrimaryButton(stringResource(R.string.id_send), Modifier.padding(horizontal = 16.dp).testTag("id_send"), loading = s.busy, icon = OmIcons.Shield) { vm.send() } }
            }
        }
        if (onLeave != null) item(key = "leave") { OmSecondaryButton(stringResource(R.string.acc_logout), Modifier.padding(horizontal = 16.dp).fillMaxWidth().testTag("id_leave"), onClick = onLeave) }
    }
    asking?.let { p -> Capture(name(p), face = p == IdPhoto.Selfie, vm.shot, onDone = { asking = null; vm.add(p) }) { asking = null } }
}

@Composable
private fun name(p: IdPhoto) = stringResource(when (p) { IdPhoto.Front -> R.string.id_front; IdPhoto.Back -> R.string.id_back; IdPhoto.Selfie -> R.string.id_selfie })

/* one of the three: its frame (dotted while it is empty, the photo once it is there), its name, what a touch does */
@Composable
private fun Slot(p: IdPhoto, file: File?, reading: Boolean, enabled: Boolean, onClick: () -> Unit) {
    val shape = RoundedCornerShape(14.dp); val line = OmColors.Edge
    val view by produceState<ImageBitmap?>(null, file) { value = file?.takeIf { p != IdPhoto.Selfie }?.let { f -> withContext(Dispatchers.IO) { BitmapFactory.decodeFile(f.path, BitmapFactory.Options().apply { inSampleSize = 4 })?.asImageBitmap() } } }
    Row(Modifier.fillMaxWidth().testTag("photo_" + p.id).pressable(enabled = enabled, role = Role.Button, onClick = onClick).padding(vertical = 12.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
        Box(Modifier.width(88.dp).height(58.dp).clip(shape).background(OmColors.Track).then(if (file != null) (if (p == IdPhoto.Selfie) Modifier.background(OmColors.AccentSoft) else Modifier) else Modifier.drawBehind {
            val w = 1.5.dp.toPx(); drawRoundRect(line, style = Stroke(w * 2, pathEffect = PathEffect.dashPathEffect(floatArrayOf(6.dp.toPx(), 5.dp.toPx()))), cornerRadius = CornerRadius(14.dp.toPx())) }), contentAlignment = Alignment.Center) {
            val v = view
            if (file != null && v != null) Image(v, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) else OmIcon(if (p == IdPhoto.Selfie) OmIcons.User else OmIcons.IdCard, null, tint = OmColors.Blue600, size = 26.dp)
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(name(p), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink)
            Text(stringResource(if (p == IdPhoto.Selfie) (if (file != null) R.string.id_film_again else R.string.id_film) else if (file != null) R.string.id_scan_again else R.string.id_scan), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
        }
        if (reading) OmSpinner(22.dp) else if (file != null) OmIcon(OmIcons.Check, null, Modifier.testTag("photo_${p.id}_ok"), tint = OmColors.Success, size = 24.dp) else OmIcon(OmIcons.Camera, null, tint = OmColors.InkSecondary, size = 22.dp)
    }
}

/* what the server says, as a mark, a title and one sentence */
@Composable
private fun StateCard(icon: Int, title: String, body: String, more: String? = null) = FormCard {
    Column(Modifier.fillMaxWidth().padding(vertical = 16.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Mark(icon, 72)
        Text(title, style = MaterialTheme.typography.titleLarge, color = OmColors.Ink, textAlign = TextAlign.Center)
        Text(body, style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, textAlign = TextAlign.Center)
        if (more != null) Text(more, style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, textAlign = TextAlign.Center)
    }
}

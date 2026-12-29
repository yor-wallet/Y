package com.omwallet.feature.member

import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentResolver
import android.content.Context
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.Fmt
import com.omwallet.core.data.NetCheck
import com.omwallet.core.data.NetDetail
import com.omwallet.core.data.NetEntry
import com.omwallet.core.data.NetState
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.Tx
import com.omwallet.core.design.EmptyState
import com.omwallet.core.design.GlassCard
import com.omwallet.core.design.LocalOmMotion
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmPrimaryButton
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OmSheet
import com.omwallet.core.design.SkeletonRows
import com.omwallet.core.design.pressable
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.network.ApiException
import com.omwallet.core.ui.CardRows
import com.omwallet.core.ui.FormCard
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.NetCube
import com.omwallet.core.ui.NetWaiting
import com.omwallet.core.ui.OmPage
import com.omwallet.core.ui.R
import com.omwallet.core.ui.chained
import com.omwallet.core.ui.dateTime
import com.omwallet.core.ui.ltr
import com.omwallet.core.ui.omGraph
import com.omwallet.core.ui.omViewModel
import com.omwallet.core.ui.openUrl
import com.omwallet.core.ui.rememberChainLink
import com.omwallet.core.ui.rememberNetMotion
import com.omwallet.core.ui.sealedAgo
import com.omwallet.core.ui.signedQty
import com.omwallet.core.ui.txTitle
import com.omwallet.core.ui.typeTitle
import com.omwallet.core.data.Direction
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.long
import kotlinx.serialization.json.put
import java.time.LocalDate
import java.time.ZoneOffset

const val TARTAROS = "https://y.amvora.workers.dev/tartaros/"

/* [check]: the last answer of the owner's check; [copy]: the ledger read and ready to be written where the person chooses */
data class NetLocal(val checking: Boolean = false, val check: NetCheck? = null, val checkFailed: Boolean = false, val copying: Boolean = false, val copy: JsonObject? = null, val saved: Boolean? = null)
data class NetUiState(val net: NetState = NetState(), val mine: List<Pair<NetEntry, Tx>>? = null, val hidden: Boolean = false, val local: NetLocal = NetLocal())

class NetworkViewModel(private val g: OmGraph) : ViewModel() {
    private val local = MutableStateFlow(NetLocal()); private var follow: Job? = null
    val state: StateFlow<NetUiState> = combine(g.net.state, g.wallet.state, g.prefs.prefs, local) { n, w, p, l ->
        NetUiState(n, n.mine?.mapNotNull { m -> w.transactions.firstOrNull { it.id == m.tx }?.let { m to it } }, p.hideBalance, l)
    }.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), NetUiState())

    fun watch(on: Boolean) { follow?.cancel(); follow = if (on) viewModelScope.launch { g.net.follow() } else null }
    fun retry() = viewModelScope.launch { g.net.read(force = true) }
    fun older() = viewModelScope.launch { g.net.older() }

    fun verify() { if (local.value.checking) return
        local.update { it.copy(checking = true) }
        viewModelScope.launch {
            val c = try { g.net.verify() } catch (_: ApiException) { null }
            local.update { it.copy(checking = false, check = c, checkFailed = c == null) }
        }
    }
    /* read first, then the person chooses where: a lost network never leaves an empty file on their key */
    fun prepare() { if (local.value.copying) return
        local.update { it.copy(copying = true, saved = null) }
        viewModelScope.launch {
            val d = try { g.net.export() } catch (_: ApiException) { null }
            local.update { it.copy(copying = d != null, copy = d, check = if (d == null) null else it.check, checkFailed = d == null) }
        }
    }
    fun write(cr: ContentResolver, to: Uri?, words: NetWords) { val d = local.value.copy; if (to == null || d == null) { local.update { it.copy(copying = false, copy = null) }; return }
        viewModelScope.launch {
            val ok = withContext(Dispatchers.IO) { runCatching { cr.openOutputStream(to, "wt")!!.use { it.write(NetCopy.page(d, words).toByteArray()) } }.isSuccess }
            local.update { it.copy(copying = false, copy = null, saved = ok) }
        }
    }
    fun said() { local.update { it.copy(saved = null) } }
}

/* the words written in the copy of the ledger, in the language of the app */
data class NetWords(val lang: String, val title: String, val date: String, val blocks: String, val last: String, val bad: String, val ok: String, val tip: String)

/* The copy of the ledger for a USB key: ONE file that opens in any browser, without a network, and computes the whole chain again by itself (the very program of the site's copy). */
object NetCopy {
    private const val CHECK = "(async()=>{const d=JSON.parse(document.getElementById('d').textContent),H=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');" +
        "let prev='0'.repeat(64),bad=null,i=0;const ul=document.getElementById('ops');for(const b of d.blocks){let ok=b.h===i&&b.prev===prev&&b.n===b.ops.length;for(const o of b.ops){if(await H(o[1])!==o[0])ok=false;const li=document.createElement('li'),f=o[1].split('|');li.textContent=[b.h,o[2]||f[0],f[2],f[7],f[5],f[11]].join(' · ');ul.appendChild(li)}" +
        "if(await H(b.ops.map(o=>o[0]).join(''))!==b.root||await H(['AMVORA',b.h,b.prev,b.root,b.n,b.at].join('|'))!==b.hash)ok=false;if(!ok&&bad===null)bad=b.h;prev=b.hash;i++}" +
        "const r=document.getElementById('res');r.textContent=bad===null?d.ok:d.bad.replace('{n}',bad);r.dataset.ok=bad===null?'1':'0'})()"
    private fun e(s: String) = s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;")
    fun name(): String = "amvora-registre-${LocalDate.now(ZoneOffset.UTC)}.html"
    fun page(d: JsonObject, w: NetWords): String {
        val blocks = d["blocks"]!!.jsonArray; val last = blocks.last().jsonObject["hash"]!!.jsonPrimitive.content
        val data = buildJsonObject { put("blocks", blocks); put("bad", w.bad); put("ok", w.ok) }.toString().replace("<", "\\u003c")
        return "<!doctype html><html lang=\"${w.lang}\" dir=\"${if (w.lang == "ar") "rtl" else "ltr"}\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>${e(w.title)}</title>" +
            "<style>body{font:16px/1.5 system-ui,sans-serif;margin:24px auto;max-width:760px;padding:0 16px}#res{font-size:22px;font-weight:700}#res[data-ok=\"1\"]{color:#0a7a50}#res[data-ok=\"0\"]{color:#b3261e}code,li{font:13px/1.6 ui-monospace,monospace;word-break:break-all;direction:ltr}</style>" +
            "<h1>${e(w.title)}</h1><p>${e(w.date)} · ${e(w.blocks)} ${blocks.size}</p><p id=\"res\" role=\"status\">…</p><p>${e(w.last)}<br><code>$last</code></p><p>${e(w.tip)}</p><ul id=\"ops\"></ul>" +
            "<script type=\"application/json\" id=\"d\">$data</script><script>$CHECK</script></html>"
    }
}

fun copyText(ctx: Context, text: String) { ctx.getSystemService(ClipboardManager::class.java)?.setPrimaryClip(ClipData.newPlainText("", text)) }
internal fun shortHash(h: String) = if (h.length > 14) h.take(6) + "…" + h.takeLast(6) else h
private val Settle = CubicBezierEasing(.22f, 1f, .36f, 1f)

/* 16.0.0 — « Amvora Network », the site's page: the private ledger of Amvora, block after block; the person's own operations with the block that sealed each; for the owner, the
   check of the whole chain and its copy. */
@Composable
fun NetworkScreen(onBack: () -> Unit, onUsb: () -> Unit, onOperation: (String) -> Unit) {
    val vm = omViewModel { NetworkViewModel(it) }
    val s by vm.state.collectAsStateWithLifecycle(); val net = s.net
    val ctx = LocalContext.current; val haptics = rememberOmHaptics(); val notices = LocalNotices.current
    var open by remember { mutableStateOf<Long?>(null) }
    LifecycleStartEffect(Unit) { vm.watch(true); onStopOrDispose { vm.watch(false) } }

    val words = NetWords(LocalConfiguration.current.locales[0].language, stringResource(R.string.an_t), dateTime(System.currentTimeMillis() + net.skew), stringResource(R.string.an_blocks), stringResource(R.string.an_f_last), stringResource(R.string.an_f_bad, "{n}"), stringResource(R.string.an_ok), stringResource(R.string.an_f_tip))
    val place = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/html")) { vm.write(ctx.contentResolver, it, words) }
    LaunchedEffect(s.local.copy) { if (s.local.copy != null) place.launch(NetCopy.name()) }
    val done = stringResource(R.string.an_saved); val lost = stringResource(R.string.an_save_no)
    LaunchedEffect(s.local.saved) { s.local.saved?.let { ok -> if (ok) haptics.confirm(); notices.say(if (ok) done else lost, bad = !ok); vm.said() } }

    val still = LocalOmMotion.current.reduced; val scan = remember { Animatable(-1f) }
    LaunchedEffect(s.local.check) { val c = s.local.check ?: return@LaunchedEffect; if (c.ok) haptics.confirm() else haptics.warn(); if (c.ok && !still) { scan.snapTo(0f); scan.animateTo(1000f, tween(1000, easing = LinearEasing)); scan.snapTo(-1f) } }

    OmPage(stringResource(R.string.an_t), onBack, tag = "network") {
        item(key = "chain") { Hero(net, { scan.value }, vm::older, vm::retry) { open = it } }
        item(key = "doors") {
            Column(Modifier.padding(horizontal = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Door(OmIcons.Search, "Tartaros", stringResource(R.string.an_x_b), "net_site") { openUrl(ctx, TARTAROS) }
                Door(OmIcons.Key, stringResource(R.string.uk_t), stringResource(R.string.uk_short), "net_usb", onUsb)
            }
        }
        if (net.owner) item(key = "owner") { OwnerCard(net, s.local, vm::verify, vm::prepare) }
        if (s.mine != null || !net.failed) item(key = "mine") {
            FormCard(stringResource(R.string.an_mine)) {
                val l = s.mine
                if (l == null) SkeletonRows(2)
                else if (l.isEmpty()) EmptyState(stringResource(R.string.an_none), "", Modifier)
                else CardRows(l, { it.second.id }, inset = 52.dp) { (m, t) ->
                    Row(Modifier.fillMaxWidth().testTag("net_op_${t.id}").pressable { onOperation(t.id) }.padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        val into = t.direction == Direction.IN
                        Mark(if (into) OmIcons.Deposit else OmIcons.Withdraw, 40, if (into) OmColors.Success else OmColors.Blue600)
                        Column(Modifier.weight(1f)) {
                            Text(txTitle(t), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Text(stringResource(R.string.an_block, m.block.toString()), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1)
                        }
                        Text(if (s.hidden) "••••" else signedQty(t), style = MaterialTheme.typography.titleSmall.copy(textDirection = TextDirection.Ltr), color = OmColors.Ink, maxLines = 1)
                    }
                }
            }
        }
    }
    open?.let { BlockSheet(it, net.head?.height, { h -> open = h }) { open = null } }
}

@Composable
private fun Hero(net: NetState, scan: () -> Float, onOlder: () -> Unit, onRetry: () -> Unit, onBlock: (Long) -> Unit) = GlassCard(Modifier.padding(horizontal = 16.dp), padding = 0.dp) {
    Text(stringResource(R.string.an_private), Modifier.padding(start = 16.dp, top = 16.dp, bottom = 12.dp).clip(RoundedCornerShape(13.dp)).background(OmColors.AccentSoft).padding(horizontal = 11.dp, vertical = 5.dp),
        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold), color = OmColors.Ink)
    val head = net.head
    if (head == null) { Box(Modifier.fillMaxWidth().heightIn(min = 188.dp).padding(start = 16.dp, end = 16.dp, bottom = 16.dp), contentAlignment = Alignment.Center) { NetWaiting(net.failed, onRetry) }; return@GlassCard }
    Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp), verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(Modifier.weight(1f)) {
            Text(stringResource(R.string.an_bl), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
            Text(head.height.toString(), Modifier.testTag("net_height"), style = MaterialTheme.typography.displaySmall.copy(fontWeight = FontWeight.Bold, fontSize = 34.sp, lineHeight = 38.sp, letterSpacing = (-.6).sp), color = OmColors.Ink)
        }
        Text(sealedAgo(net, head.at), Modifier.padding(bottom = 4.dp), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, textAlign = TextAlign.End)
    }
    val list = rememberLazyListState(); val motion = rememberNetMotion(head.height, step = false); val link = rememberChainLink(); val still = LocalOmMotion.current.reduced
    val cell = 88.dp; val step = with(LocalDensity.current) { cell.toPx() }
    /* a block arrived: the row steps back to it, unless the person is looking further back */
    var top by remember { mutableStateOf(head.height) }
    LaunchedEffect(head.height) { val n = (head.height - top).toInt(); top = head.height; if (n > 0 && list.firstVisibleItemIndex <= n) { if (still) list.scrollToItem(0) else { list.animateScrollBy(-step * n, tween(550, easing = Settle)); list.scrollToItem(0) } } }
    /* two cells before the end, the blocks before are asked */
    LaunchedEffect(net.blocks.size) { snapshotFlow { list.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0 }.collect { if (it >= net.blocks.size - 2) onOlder() } }
    LazyRow(Modifier.fillMaxWidth().padding(top = 14.dp, bottom = 14.dp).testTag("net_row"), list, contentPadding = PaddingValues(horizontal = 8.dp)) {
        itemsIndexed(net.blocks, key = { _, b -> b.height }) { i, b ->
            val name = stringResource(R.string.an_block, b.height.toString())
            Column(
                (if (b.height > 0) Modifier.chained(link, 32.dp, 26.dp, 14.dp) else Modifier).width(cell).heightIn(min = 112.dp).testTag("block_${b.height}").semantics { contentDescription = name }.pressable { onBlock(b.height) }.padding(vertical = 2.dp),
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                NetCube(i == 0, 70.dp, (if (i == 0) motion.landing(Modifier) else Modifier).graphicsLayer { val p = (scan() - i * 70f) / 500f; if (scan() >= 0 && p in 0f..1f) { val k = 1f + .13f * (if (p < .4f) p / .4f else (1f - p) / .6f); scaleX = k; scaleY = k } })
                Text(b.height.toString(), style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold), color = OmColors.Ink, maxLines = 1)
                b.count?.let { Text(stringResource(R.string.an_n, it.toString()), style = MaterialTheme.typography.labelSmall, color = OmColors.InkSecondary, maxLines = 1) }
            }
        }
    }
}

/* another place, one touch away */
@Composable
private fun Door(icon: Int, title: String, sub: String, tag: String, onClick: () -> Unit) = GlassCard(Modifier.testTag(tag).pressable(onClick = onClick), padding = 14.dp) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Mark(icon, 44, square = true)
        Column(Modifier.weight(1f)) { Text(title, style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink); Text(sub, style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary) }
        OmIcon(OmIcons.Chevron, null, tint = OmColors.InkTertiary, size = 16.dp)
    }
}

@Composable
private fun OwnerCard(net: NetState, l: NetLocal, onVerify: () -> Unit, onCopy: () -> Unit) = FormCard {
    Row(Modifier.fillMaxWidth()) {
        listOf(Triple(R.string.an_blocks, ((net.head?.height ?: -1) + 1).toString(), "net_blocks"), Triple(R.string.an_ops, net.entries.toString(), "net_entries")).forEach { (name, n, tag) ->
            Column(Modifier.weight(1f)) {
                Text(stringResource(name), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
                Text(n, Modifier.testTag(tag), style = MaterialTheme.typography.headlineSmall.copy(fontWeight = FontWeight.Bold), color = OmColors.Ink)
            }
        }
    }
    val c = l.check
    if (c != null || l.checkFailed) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        val good = c?.ok == true
        OmIcon(if (good) OmIcons.Check else OmIcons.Warn, null, tint = if (good) OmColors.Success else OmColors.Error, size = 18.dp)
        Column {
            Text(when { c == null -> stringResource(R.string.an_err); good -> stringResource(R.string.an_ok); c.badBlock != null -> stringResource(R.string.an_bad, c.badBlock.toString()); else -> stringResource(R.string.an_alt, ltr(c.altered.orEmpty())) },
                style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.Bold), color = if (good) OmColors.Ink else OmColors.Error)
            if (good) Text(stringResource(R.string.an_ok_b, c!!.blocks.toString(), c.entries.toString()), style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary)
        }
    }
    OmPrimaryButton(stringResource(R.string.an_verify), Modifier.testTag("net_verify"), loading = l.checking, icon = OmIcons.Shield, onClick = onVerify)
    OmSecondaryButton(stringResource(R.string.an_usb), Modifier.testTag("net_copy"), enabled = !l.copying, icon = OmIcons.Download, onClick = onCopy)
}

/* one block: what the server says of it, and the person's own operations in it. [newest]: the last height known, whose cube is gold */
@Composable
fun BlockSheet(height: Long, newest: Long?, onBlock: (Long) -> Unit, onClose: () -> Unit) {
    val g = omGraph(); val ctx = LocalContext.current; val notices = LocalNotices.current; val copied = stringResource(R.string.an_copied)
    var d by remember { mutableStateOf<NetDetail?>(null) }; var failed by remember { mutableStateOf(false) }; var turn by remember { mutableStateOf(0) }
    LaunchedEffect(height, turn) { failed = false; if (d?.height != height) d = null; try { d = g.net.block(height) } catch (_: ApiException) { failed = d == null } }
    val mono = MaterialTheme.typography.labelMedium.copy(fontFamily = FontFamily.Monospace, textDirection = TextDirection.Ltr)
    OmSheet(stringResource(R.string.an_block, height.toString()), onClose, note = d?.let { dateTime(it.at) } ?: "", mark = { NetCube(height == newest, 84.dp) }) {
        val b = d
        if (b == null) { NetWaiting(failed) { turn++ }; return@OmSheet }
        Column {
            Fact(stringResource(R.string.an_fp), { copyText(ctx, b.hash); notices.say(copied) }, OmIcons.Copy) { Text(b.hash, Modifier.weight(1f, fill = false).testTag("block_hash"), style = mono.copy(fontSize = 12.sp), color = OmColors.Ink, textAlign = if (LocalLayoutDirection.current == LayoutDirection.Rtl) TextAlign.Left else TextAlign.Right) }
            if (b.height > 0) { Hair(); Fact(stringResource(R.string.an_prev), { onBlock(b.height - 1) }, OmIcons.Chevron, Modifier.testTag("block_prev")) { Text(shortHash(b.prev), style = mono, color = OmColors.Ink) } }
            b.count?.let { Hair(); Fact(stringResource(R.string.an_ops), null, null) { Text(it.toString(), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink) } }
        }
        if (b.items.isNotEmpty()) Column(Modifier.heightIn(max = (LocalConfiguration.current.screenHeightDp * .38f).dp).verticalScroll(rememberScrollState())) {
            b.items.forEach { x ->
                Hair()
                Row(Modifier.fillMaxWidth().heightIn(min = 56.dp).padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Column(Modifier.weight(1f)) {
                        Text(typeTitle(x.type), style = MaterialTheme.typography.titleSmall, color = OmColors.Ink, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        x.reference?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = OmColors.InkSecondary, maxLines = 1) }
                    }
                    Text(Fmt.qty(x.amount, x.asset), style = MaterialTheme.typography.titleSmall.copy(textDirection = TextDirection.Ltr), color = OmColors.Ink, maxLines = 1)
                    OmIcon(if (x.intact) OmIcons.Check else OmIcons.Warn, null, Modifier.testTag((if (x.intact) "intact_" else "changed_") + x.id), tint = if (x.intact) OmColors.Success else OmColors.Error, size = 16.dp)
                }
            }
        }
    }
}

@Composable internal fun Hair() = Box(Modifier.fillMaxWidth().height(1.dp).background(OmColors.Hairline))
@Composable
internal fun Fact(label: String, onClick: (() -> Unit)?, icon: Int?, modifier: Modifier = Modifier, value: @Composable androidx.compose.foundation.layout.RowScope.() -> Unit) = Row(modifier.fillMaxWidth().then(if (onClick != null) Modifier.pressable(onClick = onClick) else Modifier).heightIn(min = 48.dp).padding(vertical = 8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(16.dp)) {
    Text(label, style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary)
    Row(Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End)) { value(); if (icon != null) OmIcon(icon, null, tint = OmColors.InkSecondary, size = 16.dp) }
}

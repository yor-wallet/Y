package com.omwallet.feature.usbkey

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.KeyInfo
import com.omwallet.core.data.KeyMove
import com.omwallet.core.data.KeyMoved
import com.omwallet.core.data.KeyRefused
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.Recipient
import com.omwallet.core.data.UsbKeyItem
import com.omwallet.core.data.UsbKeyList
import com.omwallet.core.data.UsbKeySession
import com.omwallet.core.data.UsbKeysRepository
import com.omwallet.core.network.ApiException
import com.omwallet.core.security.UsbKey
import com.omwallet.core.security.UsbKeyFile
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.math.BigDecimal
import java.math.RoundingMode
import java.security.SecureRandom

const val MIN_PASSWORD = 8
private const val IDLE_MS = 3 * 60 * 1000L

/* the short code of a failure; the screen turns it into words */
internal fun codeOf(e: Throwable): String = when (e) { is KeyRefused -> e.code; is ApiException -> e.code; is DriveError -> e.code; else -> "unknown" }

/* ---------- my keys ---------- */
data class HubState(val list: UsbKeyList? = null, val error: String? = null)
class HubViewModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(HubState()); val state: StateFlow<HubState> = _s.asStateFlow()
    fun load() = viewModelScope.launch {
        try { val l = g.usbKeys.list(); _s.value = HubState(l) } catch (e: ApiException) { _s.update { it.copy(error = e.code) } }
    }
}

/* ---------- create (owner): words → paper → code → USB stick → read back ---------- */
enum class CreateStep { Form, Words, Check, Write, Done }
data class CreateState(val step: CreateStep = CreateStep.Form, val label: String = "", val words: List<String> = emptyList(), val ask: List<Int> = emptyList(), val busy: Boolean = false,
                       val error: String? = null, val wrongWord: Int? = null, val progress: Float = 0f, val keyId: String? = null, val written: Written? = null, val askCode: Boolean = false)

class CreateViewModel(private val g: OmGraph, private val storage: KeyStorage, private val work: CoroutineDispatcher = Dispatchers.Default) : ViewModel() {
    private val _s = MutableStateFlow(CreateState()); val state: StateFlow<CreateState> = _s.asStateFlow()
    private var password = ""                    // kept until the stick has been read back, then forgotten
    private var publicKey = ""
    private var file: UsbKeyFile? = null

    fun make(label: String, pw: String, pw2: String) {
        val name = label.trim().take(40)
        val bad = when { name.isEmpty() -> "label_required"; pw.length < MIN_PASSWORD -> "pw_short"; pw != pw2 -> "pw_diff"; else -> null }
        if (bad != null || _s.value.busy) { _s.update { it.copy(error = bad ?: it.error) }; return }
        _s.update { it.copy(busy = true, error = null, label = name) }
        viewModelScope.launch {
            val words = withContext(work) { UsbKey.newWords() }
            publicKey = withContext(work) { UsbKey.fromWords(words).run { close(); publicKey } }
            password = pw
            _s.update { it.copy(busy = false, words = words, step = CreateStep.Words) }
        }
    }
    fun noted() {
        val r = SecureRandom(); val ask = (0 until 24).toMutableList().apply { shuffle(r) }.take(3).sorted()
        _s.update { it.copy(step = CreateStep.Check, ask = ask, error = null, wrongWord = null) }
    }
    fun check(answers: Map<Int, String>) {
        val s = _s.value; val bad = s.ask.firstOrNull { answers[it].orEmpty().trim().lowercase() != s.words[it] }
        _s.update { if (bad != null) it.copy(error = "check", wrongWord = bad + 1) else it.copy(error = null, wrongWord = null, askCode = true) }
    }
    fun codeCancelled() { _s.update { it.copy(askCode = false) } }

    fun register(grant: String) {
        val s = _s.value; if (s.busy) return
        _s.update { it.copy(busy = true, askCode = false, error = null) }
        viewModelScope.launch {
            try {
                val sealed = file ?: withContext(work) { UsbKeyFile.seal(s.words, password, publicKey, s.label) }.also { file = it }
                val id = try { g.usbKeys.create(publicKey, s.label, grant) } catch (e: ApiException) {
                    /* the answer was lost: the key may well be registered */
                    g.usbKeys.list().keys.firstOrNull { it.publicKey == publicKey }?.id ?: throw e
                }
                check(sealed.publicKey == publicKey)
                _s.update { it.copy(busy = false, keyId = id, words = emptyList(), step = CreateStep.Write) }      // the words are not shown again
            } catch (e: Exception) { _s.update { it.copy(busy = false, error = codeOf(e)) } }
        }
    }

    fun texts(t: UsbKeyFile.Texts) { fileTexts = t }
    private var fileTexts = UsbKeyFile.Texts.EMPTY
    val fileName: String get() = file?.fileName ?: "amvora-cle.html"

    fun write(d: Drive) = put { p -> storage.write(d, fileName, file!!.html(fileTexts), p) }
    fun writeTo(uri: android.net.Uri) = put { p -> storage.writeTo(uri, file!!.html(fileTexts), p) }
    private fun put(place: suspend ((Float) -> Unit) -> Written) {
        if (_s.value.busy || file == null) return
        _s.update { it.copy(busy = true, error = null, progress = 0.02f) }
        viewModelScope.launch {
            try {
                val w = _s.value.written ?: place { p -> _s.update { it.copy(progress = p * 0.7f) } }
                _s.update { it.copy(written = w) }
                /* the proof: the key is opened again FROM THE STICK with its password, and signs a request the server checks. Loading is possible only after that. */
                val back = storage.read(w.uri) ?: throw DriveError("mismatch")
                val o = withContext(work) { back.open(password) } ?: throw DriveError("mismatch")
                _s.update { it.copy(progress = 0.9f) }
                val session = try { g.usbKeys.open(o.key) } finally { o.key.close() }
                password = ""; file = null
                _s.update { it.copy(busy = false, progress = 1f, keyId = session.info.id, step = CreateStep.Done) }
            } catch (e: Exception) { _s.update { it.copy(busy = false, progress = 0f, error = codeOf(e), written = if (e is DriveError) null else it.written) } }
        }
    }
    fun back(): Boolean {
        val to = when (_s.value.step) { CreateStep.Words -> CreateStep.Form; CreateStep.Check -> CreateStep.Words; else -> return false }
        _s.update { it.copy(step = to, error = null, wrongWord = null, words = if (to == CreateStep.Form) emptyList() else it.words) }; return true
    }
    override fun onCleared() { password = ""; file = null; _s.value = CreateState() }
}

/* ---------- load (owner): from the wallet to the key ---------- */
data class Coin(val asset: String, val max: BigDecimal)
data class LoadState(val item: UsbKeyItem? = null, val coins: List<Coin>? = null, val asset: String? = null, val amount: String = "", val busy: Boolean = false, val error: String? = null, val askCode: Boolean = false, val done: KeyMoved? = null)
class LoadViewModel(private val g: OmGraph, private val keyId: String) : ViewModel() {
    private val _s = MutableStateFlow(LoadState()); val state: StateFlow<LoadState> = _s.asStateFlow()
    private val idem = HashMap<String, String>()             // the same loading asked again = the same idempotency key, until the server has answered
    private var signature = ""
    init {
        viewModelScope.launch { g.wallet.state.collect { w ->
            val c = w.positions.filter { it.available > 0 }.map { Coin(it.asset, BigDecimal.valueOf(it.available).setScale(8, RoundingMode.FLOOR).stripTrailingZeros()) }.filter { it.max.signum() > 0 }
            _s.update { it.copy(coins = c.takeIf { _ -> !w.loading || c.isNotEmpty() }, asset = it.asset ?: c.firstOrNull()?.asset) }
        } }
        viewModelScope.launch { try { val k = g.usbKeys.list().keys.firstOrNull { it.id == keyId }; _s.update { it.copy(item = k, error = if (k == null) "key_unknown" else null) } } catch (e: ApiException) { _s.update { it.copy(error = e.code) } } }
    }
    fun asset(a: String) { _s.update { it.copy(asset = a, amount = "", error = null) } }
    fun amount(v: String) { _s.update { it.copy(amount = v, error = null) } }
    fun check(): Boolean {
        val s = _s.value; val c = s.coins.orEmpty().firstOrNull { it.asset == s.asset }; val a = UsbKey.amount(s.amount)
        val bad = if (a.isEmpty()) "invalid_amount" else if (c == null || BigDecimal(a) > c.max) "insufficient_balance" else null
        _s.update { it.copy(error = bad, askCode = bad == null) }; signature = "$keyId|${s.asset}|$a"; return bad == null
    }
    fun codeCancelled() { _s.update { it.copy(askCode = false) } }
    fun load(grant: String) {
        val s = _s.value; if (s.busy) return
        _s.update { it.copy(busy = true, askCode = false, error = null) }
        viewModelScope.launch {
            try {
                val a = UsbKey.amount(s.amount); val key = idem.getOrPut(signature) { g.money.newIdempotencyKey() }
                val m = g.usbKeys.load(keyId, s.asset!!, a, key, grant)
                idem.remove(signature); _s.update { it.copy(busy = false, done = m) }
                g.auth.userId?.let { g.wallet.refresh(it) }
            } catch (e: ApiException) { _s.update { it.copy(busy = false, error = e.code) } }
        }
    }
}

/* ---------- use a key: restore, send, withdraw elsewhere ---------- */
enum class UseStep { Open, Home, Form, Confirm, Done }
enum class UseOp { Restore, Send, Out }
data class Who(val typed: String = "", val searching: Boolean = false, val found: Recipient? = null, val error: String? = null)
data class UseState(val step: UseStep = UseStep.Open, val byWords: Boolean = false, val picked: String? = null, val pickedFile: UsbKeyFile? = null, val info: KeyInfo? = null, val op: UseOp = UseOp.Restore,
                    val asset: String = "", val amount: String = "", val who: Who = Who(), val busy: Boolean = false, val error: String? = null, val moved: KeyMoved? = null, val notice: String? = null)

/* what a withdrawal to another platform can send (same list as the site) */
val OUT_COINS = listOf("BTC", "ETH", "BNB", "SOL", "XRP", "LTC", "USDT", "USDC")

class UseViewModel(private val g: OmGraph, private val storage: KeyStorage, private val work: CoroutineDispatcher = Dispatchers.Default, private val now: () -> Long = System::currentTimeMillis) : ViewModel() {
    private val _s = MutableStateFlow(UseState()); val state: StateFlow<UseState> = _s.asStateFlow()
    private var session: UsbKeySession? = null
    private var drive: String? = null                       // the stick the open key was read from
    private var idle: Job? = null; private var last = 0L; private var lookup: Job? = null

    /* 3 minutes without a touch, or the stick pulled out: the private key is forgotten */
    fun touch() { last = now() }
    private fun watch() { touch(); idle?.cancel(); idle = viewModelScope.launch { while (true) { val left = last + IDLE_MS - now(); if (left <= 0 && !_s.value.busy) { lock("locked"); return@launch }; delay(left.coerceAtLeast(500)) } } }
    fun portChanged(p: Port) { val id = (p as? Port.Ready)?.drive?.id; val d = drive; if (session != null && d != null && id != d && !_s.value.busy) lock("pulled") }
    fun lock(notice: String? = null) { idle?.cancel(); session?.close(); session = null; drive = null; _s.value = UseState(notice = notice) }
    fun noticeShown() { _s.update { it.copy(notice = null) } }

    fun byWords(on: Boolean) { _s.update { it.copy(byWords = on, picked = null, pickedFile = null, error = null) } }
    fun pick(k: FoundKey, d: Drive) { drive = d.id; _s.update { it.copy(picked = k.name, pickedFile = k.file, error = null) } }
    fun pickUri(uri: android.net.Uri) = viewModelScope.launch {
        drive = null
        val f = try { storage.read(uri) } catch (e: DriveError) { _s.update { it.copy(error = e.code) }; return@launch }
        _s.update { it.copy(picked = f?.fileName, pickedFile = f, error = if (f == null) "file" else null) }
    }

    fun openFile(password: String) = open { val f = _s.value.pickedFile ?: throw DriveError("file"); withContext(work) { f.open(password) }?.key ?: throw DriveError("pass") }
    fun openWords(text: String) = open {
        drive = null; val w = UsbKey.split(text)
        withContext(work) { if (UsbKey.validWords(w)) UsbKey.fromWords(w) else null } ?: throw DriveError("words")
    }
    private fun open(key: suspend () -> UsbKey.Key) {
        if (_s.value.busy) return
        _s.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            var k: UsbKey.Key? = null
            try {
                k = key(); val s = g.usbKeys.open(k, now); session = s
                _s.value = UseState(step = UseStep.Home, info = s.info); watch()
            } catch (e: Exception) { k?.close(); _s.update { it.copy(busy = false, error = codeOf(e)) } }
        }
    }

    fun held(): List<Coin> = _s.value.info?.balances.orEmpty().map { Coin(it.asset, it.amount.stripTrailingZeros()) }
    fun choices(): List<Coin> = held().filter { _s.value.op != UseOp.Out || it.asset in OUT_COINS }
    fun start(op: UseOp) {
        touch(); _s.update { it.copy(op = op, step = UseStep.Form, who = Who(), error = null) }
        val first = choices().firstOrNull() ?: return back().let { }
        _s.update { it.copy(asset = first.asset, amount = if (op == UseOp.Send) "" else first.max.toPlainString()) }
    }
    fun asset(a: String) { touch(); _s.update { it.copy(asset = a, amount = if (it.op == UseOp.Send) "" else held().firstOrNull { c -> c.asset == a }?.max?.toPlainString().orEmpty(), error = null) } }
    fun amount(v: String) { touch(); _s.update { it.copy(amount = v, error = null) } }
    fun to(v: String) {
        touch(); lookup?.cancel(); _s.update { it.copy(who = Who(v.uppercase()), error = null) }
        if (UsbKeysRepository.memberId(v).length < 8) return
        lookup = viewModelScope.launch { delay(350); find(v) }
    }
    private suspend fun find(v: String) {
        _s.update { it.copy(who = it.who.copy(searching = true)) }
        val w = try { val r = g.usbKeys.recipient(v); when { r == null -> Who(v, error = "recipient_not_found"); r.self || r.yorId == mine() -> Who(v, error = "self_transfer"); else -> Who(v, found = r) } }
            catch (e: ApiException) { Who(v, error = if (e.uncertain) "network" else "recipient_not_found") }
        if (_s.value.who.typed.equals(v, ignoreCase = true)) _s.update { it.copy(who = w) }
    }
    private fun mine() = (g.auth.state.value as? com.omwallet.core.data.AuthState.SignedIn)?.profile?.yorId

    fun next() {
        touch(); val s = _s.value; val c = choices().firstOrNull { it.asset == s.asset }; val a = UsbKey.amount(s.amount)
        val bad = when { s.op == UseOp.Send && s.who.found == null -> s.who.error ?: "recipient_not_found"; a.isEmpty() -> "invalid_amount"; c == null || BigDecimal(a) > c.max -> "insufficient_balance"; else -> null }
        _s.update { if (bad != null) it.copy(error = bad) else it.copy(error = null, amount = a, step = UseStep.Confirm) }
    }
    fun submit() {
        val s = _s.value; val k = session ?: return; if (s.busy) return
        touch(); _s.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            val r = k.move(if (s.op == UseOp.Send) "spend" else "restore", s.asset, s.amount, if (s.op == UseOp.Send) s.who.found!!.yorId else "-")
            when (r) {
                is KeyMove.Done -> _s.update { it.copy(busy = false, step = UseStep.Done, moved = r.moved, info = k.info) }
                is KeyMove.Changed -> _s.update { it.copy(busy = false, step = UseStep.Home, info = r.info, notice = "checkHist") }
                is KeyMove.Failed -> _s.update { it.copy(busy = false, error = r.code) }
            }
            if (r !is KeyMove.Failed) g.auth.userId?.let { g.wallet.refresh(it) }
        }
    }
    fun home() {
        touch(); _s.update { it.copy(step = UseStep.Home, moved = null, error = null) }
        viewModelScope.launch { try { val i = session?.refresh() ?: return@launch; _s.update { it.copy(info = i) } } catch (_: KeyRefused) { } }
    }
    fun back(): Boolean {
        val s = _s.value; if (s.busy) return true
        when (s.step) {
            UseStep.Confirm -> _s.update { it.copy(step = UseStep.Form, error = null) }
            UseStep.Form -> _s.update { it.copy(step = UseStep.Home, error = null) }
            UseStep.Done -> home()
            else -> return false
        }
        return true
    }
    override fun onCleared() { session?.close(); session = null }
}

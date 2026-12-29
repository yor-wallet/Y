package com.omwallet.core.data

import com.omwallet.core.network.ApiException
import com.omwallet.core.network.SupabaseApi
import com.omwallet.core.security.UsbKey
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.math.BigDecimal

/* ============================================================
   16.0.0 — USB KEY, the server side of it (same contract as the website: usb_key_list / usb_key_create / usb_key_load and the Edge function « usb-key »).
   Balances, history and rights are always the server's. The phone signs; the server decides and moves.
   ============================================================ */
data class KeyBalance(val asset: String, val amount: BigDecimal)
data class KeyOp(val op: String, val asset: String, val amount: BigDecimal, val reference: String?, val createdAt: Long)
data class UsbKeyItem(val id: String, val label: String, val publicKey: String, val active: Boolean, val proven: Boolean, val createdAt: Long, val balances: List<KeyBalance>, val ops: List<KeyOp>)
data class UsbKeyList(val enabled: Boolean, val owner: Boolean, val keys: List<UsbKeyItem>)
data class KeyInfo(val id: String, val label: String, val lastNonce: Long, val balances: List<KeyBalance>, val ops: List<KeyOp>)
data class KeyMoved(val transactionId: String?, val reference: String?, val asset: String, val amount: BigDecimal, val balances: List<KeyBalance>)

/* [sure]: the server clearly said no, nothing moved. Otherwise the outcome is unknown. */
class KeyRefused(val code: String, val sure: Boolean) : Exception(code)

private fun JsonObject.dec(k: String): BigDecimal = str(k)?.toBigDecimalOrNull() ?: BigDecimal.ZERO
private fun balancesOf(o: JsonObject) = o["balances"].arr().mapNotNull { it.obj() }.map { KeyBalance(it.str("asset") ?: "", it.dec("amount")) }.filter { it.amount.signum() > 0 }
private fun opsOf(o: JsonObject) = o["ops"].arr().mapNotNull { it.obj() }.map { KeyOp(it.str("op") ?: "", it.str("asset") ?: "", it.dec("amount"), it.str("reference"), it.time("created_at")) }

class UsbKeysRepository(private val api: SupabaseApi) {
    suspend fun list(): UsbKeyList {
        val o = api.rpc("usb_key_list").obj() ?: throw ApiException("unknown", "empty answer")
        return UsbKeyList((o["enabled"] as? JsonPrimitive)?.booleanOrNull != false, o.bool("owner"), o["keys"].arr().mapNotNull { it.obj() }.map {
            UsbKeyItem(it.str("id") ?: "", it.str("label") ?: "", it.str("public_key") ?: "", it.str("status") == "ACTIVE", it.bool("proven"), it.time("created_at"), balancesOf(it), opsOf(it))
        })
    }
    /* only the PUBLIC key goes to the server */
    suspend fun create(publicKey: String, label: String, grant: String): String =
        accepted(api.rpc("usb_key_create", buildJsonObject { put("p_public_key", publicKey); put("p_label", label); put("p_pin_grant", grant) }).obj()).str("id") ?: throw ApiException("unknown", "no id")

    suspend fun load(keyId: String, asset: String, amount: String, idempotencyKey: String, grant: String): KeyMoved =
        moved(accepted(api.rpc("usb_key_load", buildJsonObject { put("p_key_id", keyId); put("p_asset", asset); put("p_amount", amount); put("p_idempotency_key", idempotencyKey); put("p_pin_grant", grant) }).obj()))

    /* a member is found by their code only; the name of another person is masked before it is shown */
    suspend fun recipient(typed: String): Recipient? {
        val id = memberId(typed); if (id.length < 8) return null
        val a = api.rpc("find_user_by_yor_id", buildJsonObject { put("p_yor_id", id) })
        val o = a.arr().firstOrNull().obj() ?: a.obj() ?: return null
        val yor = o.str("yor_id") ?: return null
        val name = o.str("display_name")?.takeIf { it != yor }?.let(Names::mask) ?: Names.shownId(yor)
        return Recipient(yor, name, o.bool("self"))
    }

    /* reads the key on the server; the answer proves the key can sign */
    suspend fun open(key: UsbKey.Key, now: () -> Long = System::currentTimeMillis): UsbKeySession = UsbKeySession(this, key, uid(), read(key, now), now)

    private fun uid(): String = api.session?.userId ?: throw KeyRefused("unauthenticated", true)
    internal suspend fun read(key: UsbKey.Key, now: () -> Long): KeyInfo {
        val o = call(key.request("info", uid(), nowSec = now() / 1000))
        return KeyInfo(o.str("id") ?: "", o.str("label") ?: "", o.str("last_nonce")?.toLongOrNull() ?: 0, balancesOf(o), opsOf(o))
    }
    internal suspend fun run(r: UsbKey.Request): KeyMoved = moved(call(r))

    private suspend fun call(r: UsbKey.Request): JsonObject {
        val o = try {
            api.function("usb-key", buildJsonObject {
                put("public_key", r.publicKey); put("op", r.op); put("asset", r.asset); put("amount", r.amount); put("to", r.to); put("nonce", r.nonce); put("exp", r.exp); put("signature", r.signature)
            }).obj()
        } catch (e: ApiException) { throw KeyRefused(e.code, sure = false) }
        if (o?.str("error") != null || (o?.get("ok") as? JsonPrimitive)?.booleanOrNull != true) throw KeyRefused(o?.str("error") ?: "unknown", sure = (o?.get("ok") as? JsonPrimitive)?.booleanOrNull == false)
        return o
    }
    private fun moved(o: JsonObject) = KeyMoved(o.str("transaction_id"), o.str("reference"), o.str("asset") ?: "", o.dec("amount"), balancesOf(o))
    private fun accepted(o: JsonObject?): JsonObject {
        if (o == null || (o["ok"] as? JsonPrimitive)?.booleanOrNull != true) throw ApiException(o?.str("error") ?: "unknown", o?.str("error") ?: "empty")
        return o
    }

    companion object {
        /* the server keeps YOR-XXXXXX, the app shows FRD-XXXXXX, a bare code is accepted */
        fun memberId(typed: String): String {
            val s = typed.uppercase().filterNot { it.isWhitespace() }; if (s.isEmpty()) return ""
            return "YOR-" + s.replace(Regex("^(FRD|FRIENDLY|YOR)-*"), "").trimStart('-')
        }
    }
}

sealed interface KeyMove {
    data class Done(val moved: KeyMoved) : KeyMove
    /* a request left without an answer had in fact gone through: nothing new was signed, the person must look at the history */
    data class Changed(val info: KeyInfo) : KeyMove
    data class Failed(val code: String, val sure: Boolean) : KeyMove
}

/* An open key. One movement at a time; after a cut the SAME signed request is sent again (the server replays its answer), and a different
   one is signed only after the key has been read again — with the same number, so the server can run at most one of the two. */
class UsbKeySession internal constructor(private val repo: UsbKeysRepository, private val key: UsbKey.Key, private val uid: String, info: KeyInfo, private val now: () -> Long) {
    @Volatile var info: KeyInfo = info; private set
    private var request: UsbKey.Request? = null
    private var pending = 0L
    private val lock = kotlinx.coroutines.sync.Mutex()
    val publicKey: String get() = key.publicKey
    val closed: Boolean get() = key.closed

    suspend fun refresh(): KeyInfo = repo.read(key, now).also { info = it }

    suspend fun move(op: String, asset: String, amount: String, to: String = "-"): KeyMove {
        if (!lock.tryLock()) return KeyMove.Failed("busy", true)
        try {
            if (closed) return KeyMove.Failed("closed", true)
            request?.let { if (it.op != op || it.asset != asset || it.amount != amount || it.to != to || it.exp < now() / 1000 + 5) request = null }
            if (request == null) {
                if (pending != 0L) {
                    val seen = try { refresh() } catch (e: KeyRefused) { return KeyMove.Failed(e.code, false) }
                    if (seen.lastNonce >= pending) { pending = 0; return KeyMove.Changed(seen) }
                }
                request = key.request(op, uid, asset, amount, to, nonce = if (pending != 0L) pending else maxOf(now(), info.lastNonce + 1), nowSec = now() / 1000)
            }
            val r = request!!
            return try {
                val m = repo.run(r)
                info = info.copy(lastNonce = r.nonce, balances = m.balances); request = null; pending = 0
                KeyMove.Done(m)
            } catch (e: KeyRefused) {
                pending = if (!e.sure || e.code == "nonce_used") r.nonce else 0
                if (e.code != "network") request = null
                KeyMove.Failed(e.code, e.sure)
            }
        } finally { lock.unlock() }
    }
    fun close() { key.close(); request = null }
}

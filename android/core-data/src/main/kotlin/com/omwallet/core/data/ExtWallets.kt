package com.omwallet.core.data

import com.omwallet.core.network.ApiException
import com.omwallet.core.network.SupabaseApi
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/* 16.0.0 — WALLETS OUTSIDE AMVORA (ext_wallet_*, vault_rules and the Edge function « wallet-proof », same contract as the site). Saved with the 6-digit code, usable after
   the wait the owner chose, proved with a signature. Every way out is checked by the server. */
data class ExtWallet(val id: String, val network: String, val address: String, val memo: String?, val label: String, val opensAt: Long, val provenAt: Long?) {
    fun ready(now: Long = System.currentTimeMillis()) = opensAt <= now
    val short: String get() = if (address.length > 16) address.take(8) + "…" + address.takeLast(6) else address
    /* the XRP Ledger has no signed text the server can check */
    val provable: Boolean get() = provenAt == null && network != "xrp"
}
/* the rules in force for this person, never a fixed sentence */
data class VaultRules(val memberOnly: Boolean, val waitHours: Int, val free: Boolean)
/* whose wallet an address is. [open]: no rule applies to this person or now, so nothing is said and nothing is blocked */
data class AddressVerdict(val status: String, val mine: Boolean, val open: Boolean, val opensAt: Long) {
    /* a withdrawal can go there now */
    val passes get() = open || status == "READY"
}

class ExtWalletsRepository(private val api: SupabaseApi) {
    suspend fun list(): List<ExtWallet> = api.rpc("ext_wallet_list").arr().mapNotNull { it.obj() }.map {
        ExtWallet(it.str("id") ?: "", it.str("network") ?: "", it.str("address") ?: "", it.str("memo"), it.str("label") ?: "", it.time("opens_at"), it.time("proven_at").takeIf { t -> t > 0 })
    }
    suspend fun rules(): VaultRules? = api.rpc("vault_rules").obj()?.let { VaultRules((it["member_only"] as? JsonPrimitive)?.booleanOrNull != false, it.num("wait_hours").toInt(), it.bool("free")) }

    suspend fun add(network: String, address: String, label: String, memo: String?, grant: String) {
        accepted(api.rpc("ext_wallet_add", buildJsonObject { put("p_network", network); put("p_address", address.trim()); put("p_label", label.trim()); put("p_memo", memo?.ifBlank { null }); put("p_pin_grant", grant) }).obj())
    }
    suspend fun remove(id: String) { accepted(api.rpc("ext_wallet_remove", buildJsonObject { put("p_id", id) }).obj()) }

    /* the text to sign, good for one hour and one proof */
    suspend fun challenge(id: String): String = api.rpc("ext_wallet_challenge", buildJsonObject { put("p_id", id) }).obj()?.str("message") ?: throw ApiException("unknown", "no text")
    /* the server compares the signature with the address; null: it is the right one */
    suspend fun prove(id: String, signature: String): String? {
        val o = api.function("wallet-proof", buildJsonObject { put("id", id); put("signature", signature.trim()) }).obj()
        return if ((o?.get("ok") as? JsonPrimitive)?.booleanOrNull == true) null else o?.str("error") ?: "unknown"
    }
    suspend fun check(network: String, address: String): AddressVerdict? = api.rpc("ext_wallet_check", buildJsonObject { put("p_network", network); put("p_address", address.trim()) }).obj()
        ?.let { AddressVerdict(it.str("status") ?: "", it.bool("mine"), it.bool("open"), it.time("opens_at")) }

    private fun accepted(o: kotlinx.serialization.json.JsonObject?) { if ((o?.get("ok") as? JsonPrimitive)?.booleanOrNull != true) throw ApiException(o?.str("error") ?: "unknown", "refused") }
}

package com.omwallet.core.data

import com.omwallet.core.network.ApiException
import com.omwallet.core.network.SupabaseApi
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.math.BigDecimal

/* 16.0.0 — THE CRYPTO VAULT (crypto_vault_list / crypto_vault_move, same contract as the site): a part of a wallet set aside, then taken back. The server keeps the figures. */
data class VaultItem(val asset: String, val network: String, val amount: BigDecimal)
data class VaultMove(val asset: String, val network: String, val into: Boolean, val amount: BigDecimal, val reference: String?, val createdAt: Long)
data class VaultContent(val enabled: Boolean, val items: List<VaultItem>, val log: List<VaultMove>)

class VaultRepository(private val api: SupabaseApi) {
    suspend fun list(): VaultContent {
        val o = api.rpc("crypto_vault_list").obj() ?: throw ApiException("unknown", "empty answer")
        return VaultContent((o["enabled"] as? JsonPrimitive)?.booleanOrNull != false,
            o["items"].arr().mapNotNull { it.obj() }.map { VaultItem(it.str("asset") ?: "", it.str("network") ?: "", it.dec("amount")) },
            o["log"].arr().mapNotNull { it.obj() }.map { VaultMove(it.str("asset") ?: "", it.str("network") ?: "", it.str("direction") == "in", it.dec("amount"), it.str("reference"), it.time("created_at")) })
    }
    /* [key]: the same for the same operation, so a request sent again after a cut is counted once */
    suspend fun move(asset: String, network: String, amount: BigDecimal, into: Boolean, key: String) {
        val o = api.rpc("crypto_vault_move", buildJsonObject {
            put("p_asset", asset); put("p_network", network); put("p_amount", JsonPrimitive(amount)); put("p_direction", if (into) "in" else "out"); put("p_idempotency_key", key)
        }).obj()
        if ((o?.get("ok") as? JsonPrimitive)?.booleanOrNull != true) throw ApiException(o?.str("error") ?: "unknown", "refused")
    }
}

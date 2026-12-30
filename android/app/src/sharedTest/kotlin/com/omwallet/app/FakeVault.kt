package com.omwallet.app

import com.omwallet.core.network.OmJson
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.concurrent.CopyOnWriteArrayList

/* TEST FIXTURE ONLY: the crypto vault and the external wallets, answering as the real functions do (crypto_vault_*, ext_wallet_*, vault_rules and the Edge function
   « wallet-proof », read in the migrations on 29/12/2026). It keeps real balances and replays an operation already seen, like the server. */
class FakeVault {
    class Wallet(val id: String, val network: String, val address: String, val memo: String?, val label: String, val opensAt: Instant, @Volatile var provenAt: Instant? = null, @Volatile var text: String? = null)
    val start = java.util.concurrent.ConcurrentHashMap(mapOf("BTC" to "bitcoin" to "0.0123", "USDT" to "tron" to "137.75", "USDT" to "bsc" to "50", "ETH" to "ethereum" to "0.4").mapValues { BigDecimal(it.value) })
    /* what an exchange takes away or brings, once and for all */
    fun shift(asset: String, network: String, by: BigDecimal) { start.compute(asset to network) { _, was -> (was ?: BigDecimal.ZERO) + by } }
    val held = java.util.concurrent.ConcurrentHashMap<Pair<String, String>, BigDecimal>()
    val moves: MutableList<String> = CopyOnWriteArrayList()                  /* « in 40.00000000 USDT », in the order the server did them */
    private val log = CopyOnWriteArrayList<String>()
    private val answers = java.util.concurrent.ConcurrentHashMap<String, String>()
    val wallets = CopyOnWriteArrayList<Wallet>()
    val members = CopyOnWriteArrayList<Pair<String, String>>()                /* network and address of other members' wallets, ready */
    @Volatile var enabled = true
    @Volatile var loseAnswers = 0                                             /* the server works, its answer never comes back */
    @Volatile var memberOnly = true
    @Volatile var waitHours = 24
    @Volatile var free = false                                                /* the owner's exemption */
    @Volatile var texts = 0

    private fun f(body: String, k: String) = OmJson.parseToJsonElement(body).jsonObject[k]?.jsonPrimitive?.contentOrNull
    /* what is left available in the wallet once a part of it is in the vault */
    fun left(asset: String, network: String): String = (start.getValue(asset to network) - (held[asset to network] ?: BigDecimal.ZERO)).toPlainString()

    private fun list() = """{"enabled":$enabled,"items":[${held.filterValues { it.signum() > 0 }.map { (k, v) -> """{"asset":"${k.first}","network":"${k.second}","amount":$v,"updated_at":"${Instant.now()}"}""" }.joinToString(",")}],"log":[${log.take(20).joinToString(",")}]}"""
    private fun move(b: String): Pair<Int, String> {
        val key = f(b, "p_idempotency_key").orEmpty(); if (key.length < 8) return refuse("idempotency_key_required")
        val k = f(b, "p_asset")!!.uppercase() to f(b, "p_network")!!; val into = f(b, "p_direction") == "in"; val a = BigDecimal(f(b, "p_amount")).setScale(8, RoundingMode.HALF_UP)
        if (a.signum() <= 0) return refuse("invalid_amount")
        if (!enabled) return refuse("vault_disabled")
        answers[key]?.let { return 200 to it }
        if (!start.containsKey(k)) return refuse("wallet_missing")
        val now = held[k] ?: BigDecimal.ZERO
        if (into && start.getValue(k) - now < a) return refuse("insufficient_balance")
        if (!into && now < a) return refuse("insufficient_vault")
        held[k] = if (into) now + a else now - a; moves += "${if (into) "in" else "out"} ${a.stripTrailingZeros().toPlainString()} ${k.first}"
        log.add(0, """{"asset":"${k.first}","network":"${k.second}","direction":"${if (into) "in" else "out"}","amount":$a,"reference":"OMW-V${moves.size}","created_at":"${Instant.now()}"}""")
        return 200 to """{"ok":true,"reference":"OMW-V${moves.size}","direction":"${if (into) "in" else "out"}","asset":"${k.first}","network":"${k.second}","amount":$a,"vault":${held[k]},"available":${start.getValue(k) - held.getValue(k)}}""".also { answers[key] = it }
    }

    fun save(network: String, address: String, label: String, readyInHours: Long, id: String = "w-${wallets.size + 1}", proven: Boolean = false) = Wallet(id, network, address, null, label, Instant.now().plus(readyInHours, ChronoUnit.HOURS), if (proven) Instant.now() else null).also { wallets.add(0, it) }
    private fun json(w: Wallet) = """{"id":"${w.id}","network":"${w.network}","address":"${w.address}","memo":${w.memo?.let { "\"$it\"" }},"label":"${w.label}","created_at":"${Instant.now()}","opens_at":"${w.opensAt}","ready":${w.opensAt <= Instant.now()},"proven_at":${w.provenAt?.let { "\"$it\"" }}}"""
    private fun add(b: String): Pair<Int, String> {
        val net = f(b, "p_network")!!; val a = f(b, "p_address")!!.trim(); val label = f(b, "p_label").orEmpty().trim()
        if (label.length < 2) return refuse("invalid_label")
        if (a.endsWith("Amvora")) return refuse("internal_address_not_allowed")
        if (f(b, "p_pin_grant").isNullOrEmpty()) return refuse("pin_required")
        if (wallets.any { it.network == net && it.address == a }) return refuse("wallet_exists")
        val w = Wallet("w-${wallets.size + 1}", net, a, f(b, "p_memo"), label, Instant.now().plus(if (free) 0L else waitHours.toLong(), ChronoUnit.HOURS)); wallets.add(0, w)
        return 200 to """{"ok":true,"id":"${w.id}","opens_at":"${w.opensAt}"}"""
    }
    private fun check(b: String): String {
        val net = f(b, "p_network"); val a = f(b, "p_address"); val w = wallets.firstOrNull { it.network == net && it.address == a }
        val status = if (w != null) (if (w.opensAt <= Instant.now()) "READY" else "WAITING") else if (members.any { it.first == net && it.second == a }) "READY" else "UNKNOWN"
        return if (status != "READY" && (free || !memberOnly)) """{"status":"READY","mine":${w != null},"open":true}""" else """{"status":"$status","mine":${w != null}${w?.let { ""","opens_at":"${it.opensAt}"""" }.orEmpty()}}"""
    }
    private fun challenge(b: String): Pair<Int, String> {
        val w = wallets.firstOrNull { it.id == f(b, "p_id") } ?: return refuse("not_found"); if (w.network == "xrp") return refuse("proof_unsupported")
        if (w.text == null) { texts++; w.text = "Amvora OM7731 owns ${w.address} code ${"%032x".format(texts)}" }
        return 200 to """{"message":"${w.text}","until":"${Instant.now().plus(60, ChronoUnit.MINUTES)}"}"""
    }
    /* the Edge function: « good » is the signature of the right wallet, « late » one that comes after the hour */
    private fun proof(b: String): String {
        val w = wallets.firstOrNull { it.id == f(b, "id") } ?: return """{"error":"not_found"}"""
        return when (f(b, "signature")) { "good" -> { w.provenAt = Instant.now(); w.text = null; """{"ok":true}""" }; "late" -> { w.text = null; """{"ok":false,"error":"proof_expired"}""" }; else -> """{"ok":false,"error":"proof_invalid"}""" }
    }
    private fun refuse(code: String) = 400 to """{"code":"P0001","message":"$code"}"""

    /* null: not a question about the vault or the external wallets */
    fun answer(path: String, fn: String, body: String): Pair<Int, String>? = when {
        fn == "crypto_vault_list" -> 200 to list()
        fn == "crypto_vault_move" -> move(body)
        fn == "vault_rules" -> 200 to """{"enabled":true,"member_only":$memberOnly,"wait_hours":$waitHours,"max_open":3,"owner":$free,"free":$free}"""
        fn == "ext_wallet_list" -> 200 to wallets.joinToString(",", "[", "]") { json(it) }
        fn == "ext_wallet_add" -> add(body)
        fn == "ext_wallet_remove" -> if (wallets.removeIf { it.id == f(body, "p_id") }) 200 to """{"ok":true}""" else refuse("not_found")
        fn == "ext_wallet_check" -> 200 to check(body)
        fn == "ext_wallet_challenge" -> challenge(body)
        path.startsWith("/functions/v1/wallet-proof") -> 200 to proof(body)
        else -> null
    }
}

package com.omwallet.app

import com.omwallet.core.network.OmJson
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import java.security.MessageDigest
import java.util.Locale
import java.util.concurrent.CopyOnWriteArrayList

/* TEST FIXTURE ONLY: the private ledger, sealed exactly like the real one (migrations 20261228: amvora_chain, amvora_list, amvora_block, amvora_proof, amvora_verify,
   amvora_export, read on 29/12/2026): every fingerprint is a real one, so a copy of the ledger can be checked by computing the whole chain again. */
class FakeNet {
    class Op(val id: String, val reference: String, val kind: String, val asset: String, val network: String, val amount: String, val mine: Boolean = false, val flow: String? = null) {
        val text = listOf(id, reference, kind, "u-9", "u-8", asset, network, amount, "0", amount, "1798500000.250000", "CONFIRMED").joinToString("|"); val digest = sha(text)
    }
    class Block(val height: Long, val prev: String, val root: String, val hash: String, val micros: Long, val ops: List<Op>) { val at get() = micros / 1000 }
    @Volatile var owner = false                              /* the owner, their two steps passed */
    @Volatile var down = false                               /* no answer */
    @Volatile var skew = 0L                                  /* the server's clock, ahead of the phone's */
    @Volatile var broken: Long? = null                       /* a block that no longer matches */
    @Volatile var altered: String? = null                    /* an operation changed after it was sealed */
    val blocks = CopyOnWriteArrayList<Block>(); private val waiting = CopyOnWriteArrayList<Op>()
    private fun now() = System.currentTimeMillis() + skew
    private fun other(n: Long) = Op("o-$n", "OMW-X$n", "CRYPTO_TRANSFER", "USDT", "tron", "$n.5")

    init {
        for (h in 0L..40L) add(when (h) { 0L -> emptyList(); 37L -> listOf(Op("tx-in", "OMW-23F0", "CRYPTO_TRANSFER", "BTC", "bitcoin", "0.002", mine = true), other(h)); else -> if (h % 5 == 0L) listOf(other(h), other(1000 + h)) else listOf(other(h)) }, (40 - h) * 95 + 7)
    }
    private fun add(ops: List<Op>, minutesAgo: Long = 0) {
        val prev = blocks.lastOrNull()?.hash ?: "0".repeat(64); val h = blocks.size.toLong(); val micros = (now() - minutesAgo * 60_000) * 1000 + 345; val root = sha(ops.joinToString("") { it.digest })
        blocks += Block(h, prev, root, sha(listOf("AMVORA", h, prev, root, ops.size, seconds(micros)).joinToString("|")), micros, ops)
    }
    private fun seconds(micros: Long) = String.format(Locale.US, "%d.%06d", micros / 1_000_000, micros % 1_000_000)
    /* confirmed, not sealed yet: the next question about the chain seals it, as the server does */
    fun confirm(op: Op) { waiting += op }
    fun someone() = confirm(other(5000L + blocks.size))
    private fun seal() { if (waiting.isNotEmpty()) { add(waiting.toList()); waiting.clear() } }

    private fun row(b: Block) = """{"height":${b.height},"hash":"${b.hash}","at":${b.at}${if (owner) ""","n":${b.ops.size}""" else ""}}"""
    private fun refuse(http: Int, state: String, code: String) = http to """{"code":"$state","message":"$code","details":null,"hint":null}"""
    private val entries get() = blocks.sumOf { it.ops.size }
    fun answer(fn: String, body: String): Pair<Int, String>? {
        if (!fn.startsWith("amvora_")) return null
        if (down) return 503 to """{"message":"unavailable"}"""
        val a = runCatching { OmJson.parseToJsonElement(body).jsonObject }.getOrDefault(JsonObject(emptyMap())); fun num(k: String) = a[k]?.jsonPrimitive?.longOrNull
        return when (fn) {
            "amvora_chain" -> { seal(); val b = blocks.last(); 200 to """{"height":${b.height},"hash":"${b.hash}","at":${b.at},"now":${now()}${if (owner) ""","entries":$entries""" else ""}}""" }
            "amvora_list" -> {
                val before = num("p_before"); if (before == null) seal(); val n = (num("p_limit") ?: 12).coerceIn(1, 50).toInt()
                val mine = if (before != null) "null" else blocks.reversed().flatMap { b -> b.ops.filter { it.mine }.map { """{"id":"${it.id}","block":${b.height}}""" } }.take(6).joinToString(",", "[", "]")
                200 to """{"owner":$owner,"now":${now()},"blocks":[${blocks.reversed().filter { before == null || it.height < before }.take(n).joinToString(",", transform = ::row)}],"mine":$mine${if (owner) ""","entries":$entries""" else ""}}"""
            }
            "amvora_block" -> {
                val b = blocks.firstOrNull { it.height == num("p_height") } ?: return refuse(500, "P0002", "not_found")
                200 to """{"height":${b.height},"hash":"${b.hash}","prev":"${b.prev}","at":${b.at},"owner":$owner,"items":[${b.ops.filter { owner || it.mine }.joinToString(",") { o ->
                    """{"id":"${o.id}","reference":"${o.reference}","kind":"${o.kind}","flow":${o.flow?.let { "\"$it\"" }},"serviceKind":null,"billReference":null,"asset":"${o.asset}","amount":${o.amount},"intact":${o.reference != altered}}"""
                }}]${if (owner) ""","n":${b.ops.size}""" else ""}}"""
            }
            "amvora_proof" -> {
                seal(); val id = a["p_tx"]?.jsonPrimitive?.content; val b = blocks.lastOrNull { x -> x.ops.any { it.id == id } } ?: return 200 to "null"; val o = b.ops.first { it.id == id }
                200 to """{"block":${b.height},"hash":"${b.hash}","digest":"${o.digest}","at":${b.at},"intact":${o.reference != altered}}"""
            }
            "amvora_verify" -> if (!owner) refuse(403, "42501", "forbidden") else 200 to """{"ok":${broken == null && altered == null},"blocks":${broken ?: blocks.size},"entries":$entries,"bad_block":$broken,"altered":[${altered?.let { "\"$it\"" }.orEmpty()}]}"""
            "amvora_export" -> if (!owner) refuse(403, "42501", "forbidden") else 200 to """{"now":${now()},"blocks":[${blocks.joinToString(",") { b ->
                """{"h":${b.height},"prev":"${b.prev}","hash":"${b.hash}","root":"${b.root}","n":${b.ops.size},"at":"${seconds(b.micros)}","ops":[${b.ops.joinToString(",") { """["${it.digest}","${it.text}","${it.reference}"]""" }}]}"""
            }}]}"""
            else -> null
        }
    }
    companion object { fun sha(s: String) = MessageDigest.getInstance("SHA-256").digest(s.toByteArray()).joinToString("") { "%02x".format(it) } }
}

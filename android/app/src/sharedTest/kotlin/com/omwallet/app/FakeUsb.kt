package com.omwallet.app

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import org.bouncycastle.crypto.params.Ed25519PublicKeyParameters
import org.bouncycastle.crypto.signers.Ed25519Signer
import java.math.BigDecimal
import java.security.KeyFactory
import java.security.Signature
import java.security.spec.X509EncodedKeySpec

/* TEST FIXTURE ONLY: the server side of the USB keys. It checks the REAL Ed25519 signature over the real signed text, keeps balances and numbers,
   and can lose an answer AFTER having done the work (the case where money could move twice). */
class FakeUsb {
    class K(val id: String, val label: String, val pub: String) {
        var proven = false; var nonce = 0L; var last: Pair<String, String>? = null
        val bal = linkedMapOf<String, BigDecimal>(); val ops = mutableListOf<String>()
    }
    @Volatile var owner = true
    @Volatile var enabled = true
    @Volatile var loseAnswers = 0                        /* that many answers never reach the phone */
    val keys = mutableListOf<K>()
    var moves = 0
    private fun JsonObject.s(k: String) = (this[k] as? JsonPrimitive)?.content.orEmpty()
    private fun K.balances() = bal.filterValues { it.signum() > 0 }.entries.joinToString(",", "[", "]") { """{"asset":"${it.key}","amount":${it.value.toPlainString()}}""" }
    private fun refuse(c: String) = """{"ok":false,"error":"$c"}"""

    fun list() = """{"enabled":$enabled,"owner":$owner,"keys":${keys.joinToString(",", "[", "]") { """{"id":"${it.id}","label":"${it.label}","public_key":"${it.pub}","status":"ACTIVE","proven":${it.proven},"created_at":"2026-12-29T09:00:00+00:00","last_used_at":null,"balances":${it.balances()},"ops":[]}""" }}}"""
    fun create(body: String): String {
        val b = Json.parseToJsonElement(body) as JsonObject
        if (!owner) return refuse("forbidden")
        val k = K("k-${keys.size + 1}", b.s("p_label"), b.s("p_public_key")); keys += k
        return """{"ok":true,"id":"${k.id}","label":"${k.label}"}"""
    }
    fun load(body: String): String {
        val b = Json.parseToJsonElement(body) as JsonObject
        val k = keys.first { it.id == b.s("p_key_id") }; if (!k.proven) return refuse("key_not_proven")
        val a = BigDecimal(b.s("p_amount")); k.bal.merge(b.s("p_asset"), a, BigDecimal::add); k.ops += op("LOAD", b.s("p_asset"), a)
        return """{"ok":true,"transaction_id":"t-load","reference":"YOR-LOAD1","asset":"${b.s("p_asset")}","amount":${a.toPlainString()},"balances":${k.balances()}}"""
    }
    private fun op(op: String, asset: String, a: BigDecimal) = """{"op":"$op","asset":"$asset","amount":${a.toPlainString()},"reference":"YOR-$op","created_at":"2026-12-29T09:30:00+00:00"}"""

    fun edge(body: String): String {
        val b = Json.parseToJsonElement(body) as JsonObject
        val text = listOf("AMVORA-CLE", "1", b.s("op"), b.s("public_key"), "u-1", b.s("asset"), b.s("amount"), b.s("to"), b.s("nonce"), b.s("exp")).joinToString("|")
        if (!valid(b.s("public_key"), text, b.s("signature"))) return refuse("bad_signature")
        val k = keys.firstOrNull { it.pub == b.s("public_key") } ?: return refuse("key_unknown")
        if (b.s("op") == "info") { k.proven = true; return """{"ok":true,"id":"${k.id}","label":"${k.label}","created_at":"2026-12-29T09:00:00+00:00","last_nonce":${k.nonce},"balances":${k.balances()},"ops":${k.ops.reversed().joinToString(",", "[", "]")}}""" }
        k.last?.let { (sig, answer) -> if (sig == b.s("signature")) return answer }                    /* the very same request: the same answer, nothing is done again */
        val n = b.s("nonce").toLong(); if (n == k.nonce) return refuse("nonce_used"); if (n < k.nonce) return refuse("nonce_old")
        val a = BigDecimal(b.s("amount")); if ((k.bal[b.s("asset")] ?: BigDecimal.ZERO) < a) return refuse("insufficient_balance")
        k.nonce = n; k.bal[b.s("asset")] = k.bal.getValue(b.s("asset")) - a; moves++
        val name = if (b.s("op") == "spend") "SPEND" else "RESTORE"; k.ops += op(name, b.s("asset"), a)
        return """{"ok":true,"transaction_id":"t-$moves","reference":"YOR-MOVE$moves","op":"$name","asset":"${b.s("asset")}","amount":${a.toPlainString()},"to":null,"balances":${k.balances()},"confirmed_at":"2026-12-29T10:00:00+00:00"}""".also { k.last = b.s("signature") to it }
    }
    /* with the JDK's own Ed25519 when it exists (independent from the app's library), otherwise — on Android — with BouncyCastle */
    private fun valid(pub: String, text: String, sig: String): Boolean {
        val s = java.util.Base64.getDecoder().decode(sig)
        val jdk = runCatching { KeyFactory.getInstance("Ed25519").generatePublic(X509EncodedKeySpec(hex("302a300506032b6570032100") + hex(pub))) }.getOrNull()
        if (jdk != null) return Signature.getInstance("Ed25519").run { initVerify(jdk); update(text.toByteArray()); verify(s) }
        return Ed25519Signer().run { init(false, Ed25519PublicKeyParameters(hex(pub), 0)); val t = text.toByteArray(); update(t, 0, t.size); verifySignature(s) }
    }
    private fun hex(s: String) = ByteArray(s.length / 2) { s.substring(it * 2, it * 2 + 2).toInt(16).toByte() }
}

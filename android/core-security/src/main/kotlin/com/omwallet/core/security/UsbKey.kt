package com.omwallet.core.security

import org.bouncycastle.math.ec.rfc8032.Ed25519
import java.security.MessageDigest
import java.security.SecureRandom
import java.text.Normalizer
import java.util.Base64
import javax.crypto.Mac
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/* ============================================================
   16.0.0 — THE USB KEY, on the phone. The same key as the website's (js/features/usb-key.js), byte for byte:
   24 words (BIP39) -> seed -> Ed25519 master key (SLIP-0010) -> signature of each request (Edge function « usb-key »).
   Everything secret happens here, in memory: nothing of it is stored on the phone, and the private key is never sent.
   The funds are figures of the Amvora ledger: without the server, a key moves nothing.
   ============================================================ */
object UsbKey {
    private val words: List<String> by lazy {
        UsbKey::class.java.getResourceAsStream("/amvora/bip39-english.txt")!!.bufferedReader().readLines().filter { it.isNotEmpty() }.also { require(it.size == 2048) }
    }
    private val rank: Map<String, Int> by lazy { words.withIndex().associate { it.value to it.index } }
    private fun sha256(b: ByteArray) = MessageDigest.getInstance("SHA-256").digest(b)
    internal fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }

    /* 256 bits of chance + the first 8 bits of their SHA-256, read 11 bits at a time */
    fun wordsOf(entropy: ByteArray): List<String> {
        require(entropy.size == 32)
        val all = entropy + sha256(entropy)[0]
        return List(24) { w -> var v = 0; for (b in w * 11 until w * 11 + 11) v = (v shl 1) or ((all[b / 8].toInt() shr (7 - b % 8)) and 1); words[v] }
    }
    fun newWords(): List<String> { val e = ByteArray(32); SecureRandom().nextBytes(e); return wordsOf(e).also { e.fill(0) } }

    fun validWords(list: List<String>): Boolean {
        if (list.size != 24) return false
        val all = ByteArray(33)
        list.forEachIndexed { w, s -> val v = rank[s] ?: return false; for (b in 0 until 11) if ((v shr (10 - b)) and 1 == 1) { val i = w * 11 + b; all[i / 8] = (all[i / 8].toInt() or (1 shl (7 - i % 8))).toByte() } }
        return sha256(all.copyOf(32))[0] == all[32]
    }
    /* what a person typed or pasted -> words */
    fun split(text: String): List<String> = Normalizer.normalize(text, Normalizer.Form.NFKD).lowercase().split(Regex("[^a-z]+")).filter { it.isNotEmpty() }
    /* the words of the list that start like [typed] (to finish a word for the person) */
    fun suggest(typed: String, max: Int = 4): List<String> { val t = typed.trim().lowercase(); return if (t.length < 2) emptyList() else words.asSequence().filter { it.startsWith(t) }.take(max).toList() }

    private fun hmac512(key: ByteArray, data: ByteArray) = Mac.getInstance("HmacSHA512").run { init(SecretKeySpec(key, "HmacSHA512")); doFinal(data) }
    internal fun masterOf(seed: ByteArray): Pair<ByteArray, String> {
        val i = hmac512("ed25519 seed".toByteArray(), seed); val sk = i.copyOf(32); i.fill(0)
        val pk = ByteArray(32); Ed25519.generatePublicKey(sk, 0, pk, 0)
        return sk to hex(pk)
    }
    fun fromWords(list: List<String>): Key {
        val spec = PBEKeySpec(list.joinToString(" ").toCharArray(), "mnemonic".toByteArray(), 2048, 512)
        val seed = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA512").generateSecret(spec).encoded; spec.clearPassword()
        val (sk, pub) = masterOf(seed); seed.fill(0)
        return Key(pub, sk)
    }

    /* « 12,50 » -> « 12.5 » ; "" when it is not a positive amount (8 decimals at most). Arabic digits are read too. */
    fun amount(typed: String): String {
        val t = typed.map { if (it in '٠'..'٩') '0' + (it - '٠') else if (it == ',' || it == '٫') '.' else it }.filterNot { it.isWhitespace() || it == '\u00a0' || it == '\u202f' }.joinToString("")
        val m = Regex("^(\\d{1,12})(?:\\.(\\d{0,8}))?$").matchEntire(t) ?: return ""
        val whole = m.groupValues[1].trimStart('0').ifEmpty { "0" }; val dec = m.groupValues[2].trimEnd('0')
        val out = if (dec.isEmpty()) whole else "$whole.$dec"
        return if (java.math.BigDecimal(out).signum() > 0) out else ""
    }

    /* A request signed by the key. [message] is rebuilt by the server from the fields and the signed-in account: it is never sent. */
    class Request(val publicKey: String, val op: String, val asset: String, val amount: String, val to: String, val nonce: Long, val exp: Long, val message: String, val signature: String)

    class Key internal constructor(val publicKey: String, private var secret: ByteArray?) {
        val closed: Boolean get() = secret == null
        fun sign(message: String): String {
            val sk = checkNotNull(secret) { "key closed" }
            val pk = ByteArray(32); Ed25519.generatePublicKey(sk, 0, pk, 0)
            val m = message.toByteArray(); val sig = ByteArray(64)
            Ed25519.sign(sk, 0, pk, 0, m, 0, m.size, sig, 0)
            return Base64.getEncoder().encodeToString(sig)
        }
        fun request(op: String, uid: String, asset: String = "-", amount: String = "0", to: String = "-", nonce: Long = 0, nowSec: Long = System.currentTimeMillis() / 1000): Request {
            val exp = nowSec + 300
            val m = listOf("AMVORA-CLE", "1", op, publicKey, uid, asset, amount, to, nonce.toString(), exp.toString()).joinToString("|")
            return Request(publicKey, op, asset, amount, to, nonce, exp, m, sign(m))
        }
        /* the private key is wiped from memory; the object is then useless */
        fun close() { secret?.fill(0); secret = null }
        override fun toString() = "UsbKey(${publicKey.take(8)}…)"
    }
}

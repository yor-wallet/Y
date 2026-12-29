package com.omwallet.core.security

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonObject
import java.security.SecureRandom
import java.text.Normalizer
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/* The file written on the USB key: the website's page (usb-key-page.html is taken from its code) with one data block — the 24 words encrypted by the
   password (PBKDF2-SHA256, 600 000 rounds, then AES-256-GCM bound to the public key), and the site's Windows tool. No balance in it. Only the data block is read back:
   the page itself is never run by the app. */
class UsbKeyFile private constructor(val label: String, val created: String, val publicKey: String, val iterations: Int, val salt: String, val iv: String, val data: String) {
    class Texts(val lang: String, val dir: String, val title: String, val intro: String, val offline: String, val pass: String, val show: String, val bad: String) {
        companion object { val EMPTY = Texts("en", "ltr", "", "", "", "", "", "") }
    }
    class Opened(val words: List<String>, val key: UsbKey.Key)

    private fun json(): String = buildJsonObject {
        put("v", 1); put("app", "amvora"); put("label", label); put("created", created); put("pub", publicKey)
        putJsonObject("kdf") { put("name", "PBKDF2"); put("hash", "SHA-256"); put("iterations", iterations); put("salt", salt) }
        putJsonObject("cipher") { put("name", "AES-GCM"); put("iv", iv); put("data", data) }
    }.toString().replace("<", "\\u003c")

    fun html(t: Texts): String {
        val values = mapOf("LANG" to esc(t.lang), "DIR" to esc(t.dir), "TITLE" to esc(t.title), "INTRO" to esc(t.intro), "OFFLINE" to esc(t.offline), "PASS" to esc(t.pass), "SHOW" to esc(t.show), "BAD" to esc(t.bad),
            "LABEL" to esc(label), "PUB" to publicKey, "DATA" to json(), "TOOL" to tool(t.lang))
        return Regex("@@([A-Z]+)@@").replace(page) { values.getValue(it.groupValues[1]) }      /* one pass: a value is never read again as a mark */
    }
    val fileName: String get() = "amvora-cle-" + Normalizer.normalize(label, Normalizer.Form.NFKD).replace(Regex("[^A-Za-z0-9]+"), "-").trim('-').lowercase().ifEmpty { "usb" } + "-" + created + ".html"

    /* null: wrong password, or a damaged file */
    fun open(password: String): Opened? = runCatching {
        val dec = Base64.getDecoder()
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.DECRYPT_MODE, passKey(password, dec.decode(salt), iterations), GCMParameterSpec(128, dec.decode(iv))); c.updateAAD(publicKey.toByteArray())
        val clear = c.doFinal(dec.decode(data))
        val words = UsbKey.split(String(clear, Charsets.UTF_8)); clear.fill(0)
        if (!UsbKey.validWords(words)) return null
        val key = UsbKey.fromWords(words)
        if (key.publicKey == publicKey) Opened(words, key) else { key.close(); null }
    }.getOrNull()

    companion object {
        const val ITERATIONS = 600_000
        const val MAX_BYTES = 200_000
        private fun text(name: String) = UsbKeyFile::class.java.getResourceAsStream("/amvora/$name.html")!!.bufferedReader().use { it.readText() }
        private val page: String by lazy { text("usb-key-page") }
        /* the Windows tool of the website travels in the page (it reads the encrypted exports of the withdrawals), in the language of the page */
        private fun tool(lang: String) = text("usb-key-tool-" + if (lang in setOf("fr", "ar")) lang else "en")
        private val block = Regex("<script type=\"application/json\" id=\"amvora-key\">([\\s\\S]*?)</script>")
        private fun esc(s: String) = buildString { s.forEach { append(when (it) { '&' -> "&amp;"; '<' -> "&lt;"; '>' -> "&gt;"; '"' -> "&quot;"; '\'' -> "&#39;"; else -> it }) } }

        private fun passKey(password: String, salt: ByteArray, iterations: Int): SecretKeySpec {
            val p = Normalizer.normalize(password, Normalizer.Form.NFKC).toByteArray()
            val raw = Pbkdf2.sha256(p, salt, iterations); p.fill(0)
            return SecretKeySpec(raw, "AES").also { raw.fill(0) }
        }

        fun seal(words: List<String>, password: String, publicKey: String, label: String, iterations: Int = ITERATIONS, today: LocalDate = LocalDate.now(ZoneOffset.UTC)): UsbKeyFile {
            val rnd = SecureRandom(); val salt = ByteArray(16).also(rnd::nextBytes); val iv = ByteArray(12).also(rnd::nextBytes); val enc = Base64.getEncoder()
            val c = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, passKey(password, salt, iterations), GCMParameterSpec(128, iv)); updateAAD(publicKey.toByteArray()) }
            val clear = words.joinToString(" ").toByteArray(); val out = c.doFinal(clear); clear.fill(0)
            return UsbKeyFile(label, today.toString(), publicKey, iterations, enc.encodeToString(salt), enc.encodeToString(iv), enc.encodeToString(out))
        }

        /* null when the text is not an Amvora key, or asks for a derivation too weak or endless */
        fun read(text: String): UsbKeyFile? = runCatching {
            val o = Json.parseToJsonElement(block.find(text)?.groupValues?.get(1) ?: return null) as JsonObject
            fun JsonObject.s(k: String) = (this[k] as JsonPrimitive).content
            val kdf = o["kdf"] as JsonObject; val cipher = o["cipher"] as JsonObject; val n = kdf.s("iterations").toInt()
            if (o.s("v") != "1" || o.s("app") != "amvora" || !Regex("^[0-9a-f]{64}$").matches(o.s("pub")) || n !in 100_000..5_000_000) return null
            UsbKeyFile(o.s("label"), o.s("created"), o.s("pub"), n, kdf.s("salt"), cipher.s("iv"), cipher.s("data"))
        }.getOrNull()
    }
}

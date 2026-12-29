package com.omwallet.core.security

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/* The phone and the website must read and write the SAME key. usb-key-site.json is made by the website's own code (tools/usb-key-android.mjs). */
class UsbKeyTest {
    private val site = plain(kotlinx.serialization.json.Json.parseToJsonElement(javaClass.getResource("/usb-key-site.json")!!.readText())) as Map<*, *>
    @Suppress("UNCHECKED_CAST") private val cases = site["cases"] as List<Map<String, String>>
    private fun plain(e: kotlinx.serialization.json.JsonElement): Any? = when (e) {
        is kotlinx.serialization.json.JsonObject -> e.mapValues { plain(it.value) }
        is kotlinx.serialization.json.JsonArray -> e.map(::plain)
        is kotlinx.serialization.json.JsonPrimitive -> e.content
    }
    private fun unhex(s: String) = s.chunked(2).map { it.toInt(16).toByte() }.toByteArray()

    @Test fun `the same entropy gives the site's 24 words`() {
        cases.forEach { c -> assertEquals(c["words"], UsbKey.wordsOf(unhex(c["entropy"]!!)).joinToString(" ")) }
    }
    @Test fun `official BIP39 vector - all zeros`() {
        assertEquals("abandon ".repeat(23) + "art", UsbKey.wordsOf(ByteArray(32)).joinToString(" "))
    }
    @Test fun `the same words give the site's public key and signature`() {
        cases.forEach { c ->
            val k = UsbKey.fromWords(c["words"]!!.split(" "))
            assertEquals(c["pub"], k.publicKey)
            assertEquals(c["signature"], k.sign(c["message"]!!))
        }
    }
    @Test fun `SLIP-0010 master key, official ed25519 vector 1`() {
        val (priv, pub) = UsbKey.masterOf(unhex("000102030405060708090a0b0c0d0e0f"))
        assertArrayEquals(unhex("2b4be7f19ee27bbf30c667b642d5f4aa69fd169872f8fc3059c08ebae2eb19e7"), priv)
        assertEquals("a4b2856bfec510abab89753fac1ac0e1112364e7d250545963f135f2a33188ed", pub)
    }
    @Test fun `a key file made by the site opens with its password only`() {
        val f = UsbKeyFile.read(site["html"] as String)!!
        assertEquals(site["label"], f.label)
        val o = f.open(site["pass"] as String)!!
        assertEquals(cases[2]["words"], o.words.joinToString(" "))
        assertEquals(cases[2]["pub"], o.key.publicKey)
        assertNull(f.open("mauvais mot de passe"))
    }
    @Test fun `a file made here is the site's page, character for character`() {
        val f = UsbKeyFile.read(site["html"] as String)!!
        @Suppress("UNCHECKED_CAST") val t = site["texts"] as Map<String, String>
        assertEquals(site["html"], f.html(UsbKeyFile.Texts(t["lang"]!!, t["dir"]!!, t["title"]!!, t["intro"]!!, t["offline"]!!, t["pass"]!!, t["show"]!!, t["bad"]!!)))
        assertEquals(site["fileName"], f.fileName)
        /* the Windows tool that travels in the page speaks the language of the page */
        @Suppress("UNCHECKED_CAST") val other = site["other"] as Map<String, String>
        for ((lang, html) in other) assertEquals(lang, html, f.html(UsbKeyFile.Texts(lang, if (lang == "ar") "rtl" else "ltr", t["title"]!!, t["intro"]!!, t["offline"]!!, t["pass"]!!, t["show"]!!, t["bad"]!!)))
    }
    @Test fun `sealing then opening gives the key back, with a new salt each time`() {
        val words = UsbKey.newWords(); val k = UsbKey.fromWords(words)
        val a = UsbKeyFile.seal(words, "un mot de passe", k.publicKey, "Coffre", iterations = 100_000)
        val b = UsbKeyFile.seal(words, "un mot de passe", k.publicKey, "Coffre", iterations = 100_000)
        assertNotEquals(a.salt, b.salt); assertNotEquals(a.data, b.data)
        assertEquals(words, UsbKeyFile.read(a.html(UsbKeyFile.Texts.EMPTY))!!.open("un mot de passe")!!.words)
    }
    @Test fun `the default strength is the site's`() { assertEquals(600_000, UsbKeyFile.ITERATIONS) }
    @Test fun `a changed public key or a damaged file is refused`() {
        val html = site["html"] as String
        assertNull(UsbKeyFile.read(html.replace(cases[2]["pub"]!!, cases[0]["pub"]!!))!!.open(site["pass"] as String))
        assertNull(UsbKeyFile.read("<html>rien</html>"))
        assertNull(UsbKeyFile.read(html.replace("\"app\":\"amvora\"", "\"app\":\"autre\"")))
        assertNull("a file asking for a trivial or an endless derivation is refused", UsbKeyFile.read(html.replace("\"iterations\":600000", "\"iterations\":1")))
        assertNull(UsbKeyFile.read(html.replace("\"iterations\":600000", "\"iterations\":900000000")))
    }
    @Test fun `words are checked like the site`() {
        val w = cases[2]["words"]!!.split(" ")
        assertTrue(UsbKey.validWords(w)); assertFalse(UsbKey.validWords(w.reversed())); assertFalse(UsbKey.validWords(w.drop(1))); assertFalse(UsbKey.validWords(w.dropLast(1) + "amvora"))
        assertEquals(site["split"], UsbKey.split("  Abandon,  ABILITY\nable 1. about"))
    }
    @Test fun `new words are random and valid`() {
        val a = UsbKey.newWords(); val b = UsbKey.newWords()
        assertEquals(24, a.size); assertTrue(UsbKey.validWords(a)); assertNotEquals(a, b)
    }
    @Test fun `amounts are written like the site`() {
        (site["amounts"] as Map<*, *>).forEach { (typed, wanted) -> assertEquals("« $typed »", wanted, UsbKey.amount(typed as String)) }
    }
    @Test fun `the signed request is the text the server rebuilds`() {
        val k = UsbKey.fromWords(cases[2]["words"]!!.split(" "))
        val r = k.request("spend", "u-1", asset = "USDT", amount = "12.5", to = "YOR-ABC123", nonce = 7, nowSec = 1_798_000_000)
        assertEquals("AMVORA-CLE|1|spend|${k.publicKey}|u-1|USDT|12.5|YOR-ABC123|7|1798000300", r.message)
        assertEquals(k.sign(r.message), r.signature); assertEquals(88, r.signature.length); assertTrue(r.signature.endsWith("=="))
        val i = k.request("info", "u-1", nowSec = 1_798_000_000)
        assertEquals("AMVORA-CLE|1|info|${k.publicKey}|u-1|-|0|-|0|1798000300", i.message)
    }
    @Test fun `a closed key signs nothing`() {
        val k = UsbKey.fromWords(cases[0]["words"]!!.split(" ")); k.close()
        assertTrue(k.closed); assertNotNull(runCatching { k.sign("x") }.exceptionOrNull())
    }
}

package com.omwallet.core.security

import org.junit.Assert.assertEquals
import org.junit.Test
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import kotlin.random.Random

/* The app's own PBKDF2-SHA256 must give, to the bit, what everybody else gives (the site opens the files made here, and the other way round). */
class Pbkdf2Test {
    private fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }
    private fun mine(p: String, s: String, n: Int) = hex(Pbkdf2.sha256(p.toByteArray(), s.toByteArray(), n))

    @Test fun the_published_vectors() {
        assertEquals("120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b", mine("password", "salt", 1))
        assertEquals("ae4d0c95af6b46d32d0adff928f06dd02a303f8ef3c251dfd6e2d85a95474c43", mine("password", "salt", 2))
        assertEquals("c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a", mine("password", "salt", 4096))
        assertEquals("348c89dbcbd32b2f32d814b8116e84cf2b17347ebc1800181c4e2a1fb8dd53e1", mine("passwordPASSWORDpassword", "saltSALTsaltSALTsaltSALTsaltSALTsalt", 4096))
    }
    @Test fun the_same_as_java_for_any_password_and_salt() {
        val r = Random(7)
        repeat(60) { i ->
            val p = CharArray(1 + r.nextInt(if (i % 3 == 0) 150 else 40)) { "aZ09 éàالعر漢-_!".random(r) }.concatToString(); val s = r.nextBytes(1 + r.nextInt(80)); val n = 1 + r.nextInt(300)
            val java = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(PBEKeySpec(p.toCharArray(), s, n, 256)).encoded
            assertEquals("« $p » $n", hex(java), hex(Pbkdf2.sha256(p.toByteArray(), s, n)))
        }
    }
}

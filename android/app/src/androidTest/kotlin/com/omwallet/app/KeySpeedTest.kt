package com.omwallet.app

import android.util.Log
import com.omwallet.core.security.Pbkdf2
import org.junit.Assert.assertArrayEquals
import org.junit.Test
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

/* how long the password of a USB key takes on this phone, with Android's own function and with ours (same result) */
class KeySpeedTest {
    @Test fun our_derivation_is_faster_than_the_phone_s() {
        val salt = ByteArray(16) { it.toByte() }; val n = 6_000
        fun ours(k: Int) = Pbkdf2.sha256("coffre-de-test".toByteArray(), salt, k)
        fun theirs(k: Int) = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(PBEKeySpec("coffre-de-test".toCharArray(), salt, k, 256)).encoded
        ours(n); theirs(500)
        var t = System.nanoTime(); val a = ours(n); val mine = System.nanoTime() - t; t = System.nanoTime(); val b = theirs(n); val phone = System.nanoTime() - t
        assertArrayEquals(b, a)
        Log.i("STEP", "PBKDF2 $n rounds: ours ${mine / 1_000_000} ms, Android ${phone / 1_000_000} ms, x${"%.1f".format(phone.toDouble() / mine)}")
        assert(mine < phone)
    }
}

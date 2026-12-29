package com.omwallet.core.security

import java.security.MessageDigest
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/* ============================================================
   16.0.0 — PBKDF2-HMAC-SHA256 (256 bits), written for the phone.
   Android's own version crosses into native code several times for each of the 600 000 rounds, which makes opening a USB key take many seconds.
   Here the two halves of the HMAC that never change are computed once, and each round is two passes of SHA-256 on whole numbers, without any allocation.
   Same result to the bit (checked against the published vectors and against Java in Pbkdf2Test).
   ============================================================ */
object Pbkdf2 {
    fun sha256(password: ByteArray, salt: ByteArray, iterations: Int): ByteArray {
        require(iterations > 0)
        val key = (if (password.size > 64) MessageDigest.getInstance("SHA-256").digest(password) else password).copyOf(64)
        val w = IntArray(64); val inner = IV.copyOf(); val outer = IV.copyOf()
        for (i in 0 until 16) w[i] = word(key, i) xor 0x36363636; compress(inner, inner, w)
        for (i in 0 until 16) w[i] = word(key, i) xor 0x5c5c5c5c; compress(outer, outer, w)

        val first = Mac.getInstance("HmacSHA256").run { init(SecretKeySpec(key, "HmacSHA256")); update(salt); doFinal(byteArrayOf(0, 0, 0, 1)) }
        val u = IntArray(8) { word(first, it) }; val out = u.copyOf()
        w[8] = 1 shl 31; for (i in 9 until 15) w[i] = 0; w[15] = (64 + 32) * 8
        for (n in 1 until iterations) {
            System.arraycopy(u, 0, w, 0, 8); compress(inner, u, w)
            System.arraycopy(u, 0, w, 0, 8); compress(outer, u, w)
            for (i in 0 until 8) out[i] = out[i] xor u[i]
        }
        key.fill(0); w.fill(0); inner.fill(0); outer.fill(0); first.fill(0); u.fill(0)
        return ByteArray(32) { (out[it shr 2] ushr (24 - 8 * (it and 3))).toByte() }.also { out.fill(0) }
    }

    private fun word(b: ByteArray, i: Int) = (b[4 * i].toInt() and 255 shl 24) or (b[4 * i + 1].toInt() and 255 shl 16) or (b[4 * i + 2].toInt() and 255 shl 8) or (b[4 * i + 3].toInt() and 255)

    /* one pass of SHA-256 on the 16 numbers at the start of [w], from the state [from] into [to] (the same array is allowed); w[8..15] are left as they were */
    private fun compress(from: IntArray, to: IntArray, w: IntArray) {
        for (i in 16 until 64) {
            val x = w[i - 15]; val y = w[i - 2]
            w[i] = w[i - 16] + ((x ushr 7 or (x shl 25)) xor (x ushr 18 or (x shl 14)) xor (x ushr 3)) + w[i - 7] + ((y ushr 17 or (y shl 15)) xor (y ushr 19 or (y shl 13)) xor (y ushr 10))
        }
        var a = from[0]; var b = from[1]; var c = from[2]; var d = from[3]; var e = from[4]; var f = from[5]; var g = from[6]; var h = from[7]
        var i = 0
        while (i < 64) {
            /* eight rounds at a time: the letters turn by themselves, nothing is moved */
            h += ((e ushr 6 or (e shl 26)) xor (e ushr 11 or (e shl 21)) xor (e ushr 25 or (e shl 7))) + (g xor (e and (f xor g))) + K[i] + w[i]; d += h; h += ((a ushr 2 or (a shl 30)) xor (a ushr 13 or (a shl 19)) xor (a ushr 22 or (a shl 10))) + ((a and b) or (c and (a or b)))
            g += ((d ushr 6 or (d shl 26)) xor (d ushr 11 or (d shl 21)) xor (d ushr 25 or (d shl 7))) + (f xor (d and (e xor f))) + K[i + 1] + w[i + 1]; c += g; g += ((h ushr 2 or (h shl 30)) xor (h ushr 13 or (h shl 19)) xor (h ushr 22 or (h shl 10))) + ((h and a) or (b and (h or a)))
            f += ((c ushr 6 or (c shl 26)) xor (c ushr 11 or (c shl 21)) xor (c ushr 25 or (c shl 7))) + (e xor (c and (d xor e))) + K[i + 2] + w[i + 2]; b += f; f += ((g ushr 2 or (g shl 30)) xor (g ushr 13 or (g shl 19)) xor (g ushr 22 or (g shl 10))) + ((g and h) or (a and (g or h)))
            e += ((b ushr 6 or (b shl 26)) xor (b ushr 11 or (b shl 21)) xor (b ushr 25 or (b shl 7))) + (d xor (b and (c xor d))) + K[i + 3] + w[i + 3]; a += e; e += ((f ushr 2 or (f shl 30)) xor (f ushr 13 or (f shl 19)) xor (f ushr 22 or (f shl 10))) + ((f and g) or (h and (f or g)))
            d += ((a ushr 6 or (a shl 26)) xor (a ushr 11 or (a shl 21)) xor (a ushr 25 or (a shl 7))) + (c xor (a and (b xor c))) + K[i + 4] + w[i + 4]; h += d; d += ((e ushr 2 or (e shl 30)) xor (e ushr 13 or (e shl 19)) xor (e ushr 22 or (e shl 10))) + ((e and f) or (g and (e or f)))
            c += ((h ushr 6 or (h shl 26)) xor (h ushr 11 or (h shl 21)) xor (h ushr 25 or (h shl 7))) + (b xor (h and (a xor b))) + K[i + 5] + w[i + 5]; g += c; c += ((d ushr 2 or (d shl 30)) xor (d ushr 13 or (d shl 19)) xor (d ushr 22 or (d shl 10))) + ((d and e) or (f and (d or e)))
            b += ((g ushr 6 or (g shl 26)) xor (g ushr 11 or (g shl 21)) xor (g ushr 25 or (g shl 7))) + (a xor (g and (h xor a))) + K[i + 6] + w[i + 6]; f += b; b += ((c ushr 2 or (c shl 30)) xor (c ushr 13 or (c shl 19)) xor (c ushr 22 or (c shl 10))) + ((c and d) or (e and (c or d)))
            a += ((f ushr 6 or (f shl 26)) xor (f ushr 11 or (f shl 21)) xor (f ushr 25 or (f shl 7))) + (h xor (f and (g xor h))) + K[i + 7] + w[i + 7]; e += a; a += ((b ushr 2 or (b shl 30)) xor (b ushr 13 or (b shl 19)) xor (b ushr 22 or (b shl 10))) + ((b and c) or (d and (b or c)))
            i += 8
        }
        to[0] = from[0] + a; to[1] = from[1] + b; to[2] = from[2] + c; to[3] = from[3] + d; to[4] = from[4] + e; to[5] = from[5] + f; to[6] = from[6] + g; to[7] = from[7] + h
    }

    private val IV = intArrayOf(0x6a09e667, 0xbb67ae85.toInt(), 0x3c6ef372, 0xa54ff53a.toInt(), 0x510e527f, 0x9b05688c.toInt(), 0x1f83d9ab, 0x5be0cd19)
    private val K = longArrayOf(
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ).let { l -> IntArray(64) { l[it].toInt() } }
}

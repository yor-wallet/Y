package com.omwallet.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PhoneFeaturesTest {
    @Test fun google_nonce_is_the_sha256_hex_of_the_raw_value() {
        /* known SHA-256 of "abc" */
        assertEquals("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", GoogleSignIn.hashNonce("abc"))
    }

    @Test fun the_lock_closes_again_only_after_30_seconds_away_and_only_when_enabled() {
        assertFalse(AppLock.mustRelock(true, 5_000))
        assertTrue(AppLock.mustRelock(true, 31_000))
        assertFalse(AppLock.mustRelock(false, 600_000))
    }

    @Test fun without_a_google_client_id_the_button_is_not_offered() {
        assertEquals(BuildConfig.GOOGLE_WEB_CLIENT_ID.isNotBlank(), GoogleSignIn.available)
    }
}

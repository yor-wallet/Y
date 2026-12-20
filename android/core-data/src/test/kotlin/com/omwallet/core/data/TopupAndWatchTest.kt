package com.omwallet.core.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class TopupAndWatchTest {
    private fun tx(id: String, status: String, flow: String? = null) =
        Tx(id, null, "CRYPTO_TRANSFER", Direction.OUT, "USDT", "tron", 12.5, 0.0, 12.5, status, null, null, null, 0L, false, flow, null)

    @Test fun oman_phone_numbers_are_checked_like_the_web() {
        assertEquals("99887766", TopupRules.phone("99887766"))
        assertEquals("79123456", TopupRules.phone("+968 7912 3456"))
        assertNull(TopupRules.phone("12345678"))            /* an Omani mobile starts with 7 or 9 */
        assertNull(TopupRules.phone("9988776"))
        assertNull(TopupRules.phone(""))
    }

    @Test fun amounts_have_at_most_three_decimals_and_are_positive() {
        assertEquals(5.0, TopupRules.amount("5")!!, 0.0)
        assertEquals(1.25, TopupRules.amount("1,25")!!, 0.0)
        assertEquals(0.001, TopupRules.amount("0.001")!!, 0.0)
        assertNull(TopupRules.amount("0")); assertNull(TopupRules.amount("1.2345")); assertNull(TopupRules.amount("-3")); assertNull(TopupRules.amount("1e3")); assertNull(TopupRules.amount(""))
    }

    @Test fun the_optional_tid_is_4_to_32_safe_characters() {
        assertTrue(TopupRules.tid("")); assertTrue(TopupRules.tid("AB12.cd_3-4"))
        assertFalse(TopupRules.tid("abc")); assertFalse(TopupRules.tid("with space")); assertFalse(TopupRules.tid("x".repeat(33)))
    }

    @Test fun the_first_look_only_records_nothing_is_told() {
        assertTrue(TxChanges.finished(emptyMap(), listOf(tx("a", "CONFIRMED"))).isEmpty())
    }

    @Test fun a_pending_operation_that_finishes_is_told_once() {
        val seen = mapOf("a" to "PENDING", "b" to "CONFIRMED")
        val now = listOf(tx("a", "CONFIRMED"), tx("b", "CONFIRMED"))
        assertEquals(listOf("a"), TxChanges.finished(seen, now).map { it.id })
        assertTrue(TxChanges.finished(TxChanges.snapshot(now), now).isEmpty())          /* after recording, nothing repeats */
    }

    @Test fun a_refusal_is_told_and_a_still_pending_operation_is_not() {
        val seen = mapOf("a" to "PENDING", "b" to "PENDING")
        val now = listOf(tx("a", "REJECTED"), tx("b", "PENDING"))
        assertEquals(listOf("a"), TxChanges.finished(seen, now).map { it.id })
    }

    @Test fun a_new_operation_already_final_is_told_for_example_a_credit_posted_by_the_administrator() {
        assertEquals(listOf("new"), TxChanges.finished(mapOf("a" to "CONFIRMED"), listOf(tx("new", "CONFIRMED"), tx("a", "CONFIRMED"))).map { it.id })
    }
}

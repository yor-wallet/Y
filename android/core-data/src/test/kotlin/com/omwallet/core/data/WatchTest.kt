package com.omwallet.core.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class WatchTest {
    private fun tx(id: String, status: String, flow: String? = null) =
        Tx(id, null, "CRYPTO_TRANSFER", Direction.OUT, "USDT", "tron", 12.5, 0.0, 12.5, status, null, null, null, 0L, false, flow, null)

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

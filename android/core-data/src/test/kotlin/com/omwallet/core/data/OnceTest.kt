package com.omwallet.core.data

import com.omwallet.core.network.ApiException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

/* 16.0.0 — something asked again after a cut is the same thing: the server must recognise it */
class OnceTest {
    private val once = Once()
    private val seen = mutableListOf<String>()
    private fun ask(vararg order: Any?, end: ApiException? = null) = runBlocking { try { once.run(*order) { k -> seen += k; end?.let { throw it } } } catch (_: ApiException) {} }
    private val lost = ApiException("network", "cut", uncertain = true)

    @Test fun `asked again after a lost answer, it keeps its key`() { ask("a", 5, end = lost); ask("a", 5, end = lost); ask("a", 5); assertEquals(1, seen.toSet().size) }
    @Test fun `an answer ends it, the next one is another`() { ask("a", 5); ask("a", 5); assertNotEquals(seen[0], seen[1]) }
    @Test fun `a refusal ends it too`() { ask("a", 5, end = ApiException("invalid_amount", "no", 400)); ask("a", 5); assertNotEquals(seen[0], seen[1]) }
    @Test fun `a change makes another one, the first is still known`() { ask("a", 5, end = lost); ask("a", 6, end = lost); ask("a", 5); ask("a", 6); assertEquals(seen[0], seen[2]); assertEquals(seen[1], seen[3]); assertNotEquals(seen[0], seen[1]) }
    @Test fun `left before the answer, it is still the same`() = runBlocking {
        val there = CompletableDeferred<Unit>(); val job = launch { once.run("a", 5) { k -> seen += k; there.complete(Unit); CompletableDeferred<Unit>().await() } }
        there.await(); job.cancelAndJoin(); ask("a", 5); assertEquals(seen[0], seen[1])
    }
    @Test fun `nothing is kept for the next person`() { ask("a", 5, end = lost); once.clear(); ask("a", 5); assertNotEquals(seen[0], seen[1]) }
}

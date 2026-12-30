package com.omwallet.core.data

import com.omwallet.core.network.ApiException
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

/* 16.0.0 — the key of a request that records money belongs to that exact order. Asked again after a lost answer it is the same key: the server answers for the first, it never writes a second.
   Any change is another order; an answer, or a refusal, ends this one. It outlives the page that asked: leaving it after a cut, then coming back, cannot make a second one. */
class Once {
    private val open = ConcurrentHashMap<List<Any?>, String>()
    suspend fun <T> run(vararg order: Any?, work: suspend (key: String) -> T): T {
        val what = order.toList(); val key = open.getOrPut(what) { "and-" + UUID.randomUUID() }
        return try { work(key).also { open.remove(what) } } catch (e: ApiException) { if (!e.uncertain) open.remove(what); throw e }
    }
    fun clear() = open.clear()
}

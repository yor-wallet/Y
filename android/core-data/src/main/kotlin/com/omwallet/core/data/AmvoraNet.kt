package com.omwallet.core.data

import com.omwallet.core.network.ApiException
import com.omwallet.core.network.SupabaseApi
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.sync.Mutex
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.util.concurrent.ConcurrentHashMap

/* 16.0.0 — THE AMVORA NETWORK (amvora_chain, amvora_list, amvora_block, amvora_proof, amvora_verify, amvora_export, same contract as the site). The PRIVATE ledger of Amvora:
   the server seals every confirmed operation in a block tied to the one before by its fingerprint. Heights, fingerprints and dates all come from the server: nothing is computed
   nor invented here. How many operations there are, and the check of the whole chain: the owner only (the server decides). */
data class NetBlock(val height: Long, val hash: String, val at: Long, val count: Int?)
data class NetEntry(val tx: String, val block: Long)
data class NetItem(val id: String, val reference: String?, val type: OpType, val asset: String, val amount: Double, val intact: Boolean)
data class NetDetail(val height: Long, val hash: String, val prev: String, val at: Long, val count: Int?, val items: List<NetItem>)
data class NetProof(val block: Long, val digest: String, val intact: Boolean)
data class NetCheck(val ok: Boolean, val blocks: Long, val entries: Long, val badBlock: Long?, val altered: String?)

/* [skew]: how far the server's clock is ahead of the phone's; [mine]: the person's own operations, null until the first answer */
data class NetState(val blocks: List<NetBlock> = emptyList(), val mine: List<NetEntry>? = null, val owner: Boolean = false, val entries: Long = 0, val skew: Long = 0, val failed: Boolean = false) {
    val head: NetBlock? get() = blocks.firstOrNull()
    fun age(at: Long, now: Long = System.currentTimeMillis()) = maxOf(0, now + skew - at)
}

class NetRepository(private val api: SupabaseApi) {
    private val _s = MutableStateFlow(NetState()); val state: StateFlow<NetState> = _s.asStateFlow()
    private val reading = Mutex(); private val paging = Mutex()
    private val proofs = ConcurrentHashMap<String, NetProof>()
    @Volatile private var person = 0                                         /* an answer still on its way when the person signs out is not theirs any more */

    /* the head of the chain alone is asked; the list is read again only when a block has arrived */
    suspend fun read(force: Boolean = false) {
        if (!reading.tryLock()) return
        val who = person; val was = _s.value.head?.height
        try {
            if (!force && was != null) {
                val o = ask("amvora_chain"); if (who != person) return
                _s.update { it.copy(skew = o.num("now").toLong() - System.currentTimeMillis()) }
                if (o.num("height").toLong() <= was) return
            }
            val o = ask("amvora_list", buildJsonObject { put("p_before", null as String?); put("p_limit", PAGE) }); if (who != person) return
            val fresh = blocksOf(o); val low = fresh.lastOrNull()?.height ?: 0
            _s.update { s ->
                val rest = s.blocks.filter { it.height < low }                /* what was already read further back is kept, when nothing is missing in between */
                NetState(fresh + if (rest.firstOrNull()?.height == low - 1) rest else emptyList(), o["mine"].arr().mapNotNull { it.obj() }.map { NetEntry(it.str("id") ?: "", it.num("block").toLong()) },
                    o.bool("owner"), o.num("entries").toLong(), o.num("now").toLong() - System.currentTimeMillis())
            }
        } catch (e: ApiException) { if (who == person) _s.update { it.copy(failed = it.head == null) } } finally { reading.unlock() }
    }
    /* while a page that shows the chain is on screen */
    suspend fun follow() { while (true) { read(); delay(EVERY) } }
    /* the blocks before the last one shown */
    suspend fun older() {
        val last = _s.value.blocks.lastOrNull()?.height ?: return; if (last <= 0 || !paging.tryLock()) return
        val who = person
        try { val o = ask("amvora_list", buildJsonObject { put("p_before", last); put("p_limit", BACK) }); if (who == person) _s.update { s -> s.copy(blocks = s.blocks + blocksOf(o).filter { it.height < (s.blocks.lastOrNull()?.height ?: 0) }) } }
        catch (_: ApiException) {} finally { paging.unlock() }
    }
    private fun blocksOf(o: JsonObject) = o["blocks"].arr().mapNotNull { it.obj() }.map { NetBlock(it.num("height").toLong(), it.str("hash") ?: "", it.num("at").toLong(), it.str("n")?.toIntOrNull()) }

    suspend fun block(height: Long): NetDetail {
        val o = ask("amvora_block", buildJsonObject { put("p_height", height) })
        return NetDetail(o.num("height").toLong(), o.str("hash") ?: "", o.str("prev") ?: "", o.num("at").toLong(), o.str("n")?.toIntOrNull(), o["items"].arr().mapNotNull { it.obj() }.map {
            NetItem(it.str("id") ?: "", it.str("reference"), OpType.of(it.str("kind") ?: "", null, it.str("flow"), it.str("serviceKind"), it.str("billReference")), it.str("asset") ?: "", it.num("amount"), it.bool("intact"))
        })
    }
    /* the block that sealed an operation; null: not sealed (yet), or no answer */
    suspend fun proof(tx: String): NetProof? = proofs[tx] ?: try {
        val who = person; val o = api.rpc("amvora_proof", buildJsonObject { put("p_tx", tx) }).obj()
        o?.str("block")?.toLongOrNull()?.let { NetProof(it, o.str("digest") ?: "", o.bool("intact")) }?.also { if (who == person) proofs[tx] = it }
    } catch (_: ApiException) { null }

    suspend fun verify(): NetCheck { val o = ask("amvora_verify"); return NetCheck(o.bool("ok"), o.num("blocks").toLong(), o.num("entries").toLong(), o.str("bad_block")?.toLongOrNull(), o["altered"].arr().firstOrNull()?.let { (it as? kotlinx.serialization.json.JsonPrimitive)?.content }) }
    /* the whole ledger as the server writes it, for the copy that checks itself */
    suspend fun export(): JsonObject = ask("amvora_export")

    private suspend fun ask(fn: String, args: JsonObject = JsonObject(emptyMap())) = api.rpc(fn, args).obj() ?: throw ApiException("unknown", "empty answer")
    fun clear() { person++; _s.value = NetState(); proofs.clear() }
    private companion object { const val PAGE = 12; const val BACK = 24; const val EVERY = 20_000L }
}

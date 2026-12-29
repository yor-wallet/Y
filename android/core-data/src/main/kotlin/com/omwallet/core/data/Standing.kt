package com.omwallet.core.data

import com.omwallet.core.network.ApiException
import com.omwallet.core.network.SupabaseApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.sync.Mutex
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull

/* 16.0.0 — HOW THE ACCOUNT STANDS, as the server says it: an account opened since the 29/12/2026 proves its identity before any money moves (kyc_status.required), an account can be
   restricted or closed (my_account_status), the transfers can be in pause until a given hour (transfers_paused_until). The server refuses by itself in each case: this only lets the
   pages say it before. [identity]: what is left to prove, null when nothing is. */
data class Standing(val identity: IdentityState? = null, val restricted: Boolean = false)

class StandingRepository(private val api: SupabaseApi, private val kyc: KycRepository, private val now: () -> Long = System::currentTimeMillis) {
    private val _s = MutableStateFlow(Standing()); val state: StateFlow<Standing> = _s.asStateFlow()
    @Volatile private var person = 0                                         /* an answer still on its way when the person signs out is not theirs any more */
    @Volatile private var read = 0L; @Volatile private var asked = 0L; @Volatile private var until = 0L; @Volatile private var known = false
    private val one = Mutex()

    /* when a page opens (every thirty seconds at most) and each time the application comes back; true: the account is closed. A question that got no answer is asked again at the next page. */
    suspend fun look(force: Boolean = false): Boolean {
        if (!one.tryLock()) return false
        try {
            if (!force && now() - read < 30_000) return false
            val who = person; var closed = false
            try {
                val s = word("my_account_status")?.uppercase()
                if (who == person) { closed = s == "SUSPENDED"; _s.update { it.copy(restricted = s == "RESTRICTED") } }
                if (!closed && (!known || _s.value.identity != null)) identity()
                if (who == person) read = now()
            } catch (e: ApiException) { if (who == person && e.code == "user_banned") closed = true }
            return closed
        } finally { one.unlock() }
    }
    /* where the identity check stands; what it changes for the rest of the application is known at once */
    suspend fun identity(): IdentityState {
        val who = person; val i = kyc.status()
        if (who == person) { known = true; _s.update { it.copy(identity = i.state.takeIf { _ -> i.required }) } }
        return i.state
    }
    /* the moment the pause of the transfers ends, 0 when there is none; asked every twenty seconds at most, and each time a transfer is about to leave ([force]) */
    suspend fun pause(force: Boolean = false): Long {
        if (force || now() - asked >= 20_000) { asked = now(); val who = person; try { val t = word("transfers_paused_until")?.let(::moment) ?: 0; if (who == person) until = t } catch (_: ApiException) {} }
        return until.takeIf { it > now() } ?: 0
    }
    private suspend fun word(fn: String) = (api.rpc(fn) as? JsonPrimitive)?.contentOrNull
    fun clear() { person++; read = 0; asked = 0; until = 0; known = false; _s.value = Standing() }
}

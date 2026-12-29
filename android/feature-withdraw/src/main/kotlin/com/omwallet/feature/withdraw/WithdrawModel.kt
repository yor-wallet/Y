package com.omwallet.feature.withdraw

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.AuthState
import com.omwallet.core.data.BankOverview
import com.omwallet.core.data.CodeRule
import com.omwallet.core.data.CryptoOverview
import com.omwallet.core.data.OmGraph
import com.omwallet.core.network.ApiException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.math.BigDecimal

data class Review(val bank: Boolean, val key: String, val amount: BigDecimal, val title: String, val lines: List<Pair<Int, String>>,
                  val bankArgs: List<String> = emptyList(), val asset: String = "", val network: String = "", val address: String = "", val memo: String? = null) {
    /* owner's rule: the code only above 500 dollars; crypto leaving Amvora has no price fixed by the server, so it always asks */
    val asksCode: Boolean get() = CodeRule.asked(if (bank) CodeRule.usdOfOmr(amount.toDouble()) else null)
}
data class Outcome(val ok: Boolean, val reference: String?, val error: String?, val uncertain: Boolean, val bank: Boolean = false)

data class WithdrawUiState(
    val loading: Boolean = true, val loadError: String? = null, val bank: BankOverview? = null, val crypto: CryptoOverview? = null,
    val review: Review? = null, val submitting: Boolean = false, val outcome: Outcome? = null, val busyId: String? = null,
)

class WithdrawViewModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(WithdrawUiState())
    val state: StateFlow<WithdrawUiState> = _s.asStateFlow()
    init { load() }

    /* 20.1.1.68 — a normal person's bank withdrawal is validated within 24 to 48 hours (nothing for the administrator) */
    val normalPerson get() = (g.auth.state.value as? AuthState.SignedIn)?.isAdmin != true

    fun load() = viewModelScope.launch {
        _s.update { it.copy(loading = it.bank == null, loadError = null) }
        try {
            val b = g.money.bankOverview(); val c = g.money.cryptoOverview()
            _s.update { it.copy(loading = false, bank = b, crypto = c) }
        } catch (e: ApiException) { _s.update { it.copy(loading = false, loadError = e.code) } }
    }

    /* One idempotency key per reviewed operation, reused if the person retries after an uncertain network failure. */
    fun review(r: Review) { _s.update { it.copy(review = r, outcome = null) } }
    fun closeReview() { _s.update { it.copy(review = null) } }
    fun newKey() = g.money.newIdempotencyKey()

    fun submit(grant: String?) {
        val r = _s.value.review ?: return
        if (_s.value.submitting) return
        _s.update { it.copy(submitting = true) }
        viewModelScope.launch {
            val out = try {
                val res = if (r.bank) g.money.requestBankWithdrawal(r.amount, r.bankArgs[0], r.bankArgs[1], r.bankArgs[2], r.bankArgs.getOrNull(3), r.key)
                else g.money.requestCryptoWithdrawal(r.asset, r.network, r.address, r.memo, r.amount, r.key, grant ?: "")
                Outcome(true, res.reference, null, false, r.bank)
            } catch (e: ApiException) { Outcome(false, null, e.code, e.uncertain) }
            _s.update { it.copy(submitting = false, outcome = out, review = if (out.ok || !out.uncertain) null else it.review) }
            if (out.ok) { load(); g.auth.userId?.let { g.wallet.refresh(it) } }
        }
    }

    fun cancel(id: String, bank: Boolean) = viewModelScope.launch {
        _s.update { it.copy(busyId = id) }
        runCatching { if (bank) g.money.cancelBank(id) else g.money.cancelCrypto(id) }
        _s.update { it.copy(busyId = null) }
        load(); g.auth.userId?.let { g.wallet.refresh(it) }
    }
    fun dismissOutcome() { _s.update { it.copy(outcome = null) } }
}

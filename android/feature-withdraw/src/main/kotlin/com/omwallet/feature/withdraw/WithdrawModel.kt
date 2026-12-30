package com.omwallet.feature.withdraw

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.AddressVerdict
import com.omwallet.core.data.AuthState
import com.omwallet.core.data.BankOverview
import com.omwallet.core.data.CodeRule
import com.omwallet.core.data.CryptoOverview
import com.omwallet.core.data.ExtWallet
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.Validation
import com.omwallet.core.network.ApiException
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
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
    val wallets: List<ExtWallet> = emptyList(), val who: Who? = null, val checking: Boolean = false,
)
/* whose wallet the address [address] of [network] is, as the server said it */
data class Who(val network: String, val address: String, val verdict: AddressVerdict)

/* where a crypto goes, when one comes from a saved wallet */
data class Destination(val network: String, val address: String, val memo: String?)

class WithdrawViewModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(WithdrawUiState())
    val state: StateFlow<WithdrawUiState> = _s.asStateFlow()
    init { load(); loadWallets() }

    /* 20.1.1.68 — a normal person's bank withdrawal is validated within 24 to 48 hours (nothing for the administrator) */
    val normalPerson get() = (g.auth.state.value as? AuthState.SignedIn)?.isAdmin != true

    fun load() = viewModelScope.launch {
        _s.update { it.copy(loading = it.bank == null, loadError = null) }
        try {
            val b = g.money.bankOverview(); val c = g.money.cryptoOverview()
            _s.update { it.copy(loading = false, bank = b, crypto = c) }
        } catch (e: ApiException) { _s.update { it.copy(loading = false, loadError = e.code) } }
    }
    /* back from another page: the identity may be verified, a wallet may have been saved */
    fun back() { load(); loadWallets() }
    fun loadWallets() = viewModelScope.launch { runCatching { g.extWallets.list() }.getOrNull()?.let { l -> _s.update { it.copy(wallets = l) } } }

    /* the wallets saved outside Amvora, and the question asked to the server about the address being typed (once the typing pauses). No answer: nothing is said, the
       server judges the request itself. */
    private var asking: Job? = null
    private suspend fun ask(network: String, address: String): AddressVerdict? {
        /* only a favourable answer is kept: the others can change at any moment (a member joins, a wallet is saved, its time comes) */
        _s.value.who?.takeIf { it.network == network && it.address == address && it.verdict.passes }?.let { return it.verdict }
        val v = try { g.extWallets.check(network, address) } catch (e: ApiException) { null } ?: return null
        _s.update { it.copy(who = Who(network, address, v)) }; return v
    }
    fun look(network: String?, address: String) { asking?.cancel(); if (network != null && Validation.addressOk(network, address)) asking = viewModelScope.launch { delay(350); ask(network, address) } }
    /* a wallet the rules do not let receive yet stops here, before the code is asked */
    private var leaving: Job? = null
    fun reviewCrypto(r: Review) { if (_s.value.checking) return; asking?.cancel(); _s.update { it.copy(checking = true) }
        leaving = viewModelScope.launch { val v = ask(r.network, r.address); _s.update { it.copy(checking = false) }; if (v == null || v.passes) review(r) } }
    /* something was changed in the form meanwhile: what was on its way is dropped, the review only ever shows what is written now */
    fun edited() { leaving?.cancel(); leaving = null; _s.update { it.copy(checking = false) } }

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

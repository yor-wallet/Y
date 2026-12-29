package com.omwallet.feature.security

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.TwoSteps
import com.omwallet.core.network.ApiException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

/* what the server says of the account's protections; null: not known yet (or no network) */
data class SecurityState(val pin: Boolean? = null, val two: Boolean? = null, val othersBusy: Boolean = false, val othersDone: Boolean = false, val error: String? = null)

class SecurityModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(SecurityState()); val state = _s.asStateFlow()
    fun refresh() { viewModelScope.launch {
        val pin = async { runCatching { g.money.hasPin() }.getOrNull() }; val two = async { runCatching { g.security.twoStepsOn() }.getOrNull() }
        val p = pin.await(); val t = two.await(); _s.update { it.copy(pin = p ?: it.pin, two = t ?: it.two) }
    } }
    fun signOutOthers() { if (_s.value.othersBusy) return; _s.update { it.copy(othersBusy = true, error = null) }; viewModelScope.launch {
        try { g.security.signOutOthers(); _s.update { it.copy(othersBusy = false, othersDone = true) } } catch (e: ApiException) { _s.update { it.copy(othersBusy = false, error = e.code) } }
    } }
}

data class TwoState(val loading: Boolean = true, val on: Boolean = false, val setup: TwoSteps? = null, val code: String = "", val busy: Boolean = false, val wrong: Boolean = false, val done: Boolean = false, val off: Boolean = false, val error: String? = null)

/* the secret lives only in this page: it is dropped (and the unfinished link removed from the server) when the page is left */
class TwoStepsModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(TwoState()); val state = _s.asStateFlow()
    init { load() }
    fun load() { _s.value = TwoState(); viewModelScope.launch {
        try {
            if (g.security.twoStepsOn()) _s.value = TwoState(loading = false, on = true)
            else _s.value = TwoState(loading = false, setup = g.security.startTwoSteps())
        } catch (e: ApiException) { _s.value = TwoState(loading = false, error = e.code) }
    } }
    fun code(v: String) { _s.update { it.copy(code = v, wrong = false, error = null) }; if (v.length == 6) finish() }
    fun finish() { val s = _s.value; val set = s.setup ?: return; if (s.busy || s.code.length != 6) return
        _s.update { it.copy(busy = true, wrong = false, error = null) }
        viewModelScope.launch {
            try { if (g.security.finishTwoSteps(set, s.code)) _s.value = TwoState(loading = false, on = true, done = true) else _s.update { it.copy(busy = false, code = "", wrong = true) } }
            catch (e: ApiException) { _s.update { it.copy(busy = false, error = e.code) } }
        }
    }
    fun turnOff() { if (_s.value.busy) return; _s.update { it.copy(busy = true, error = null) }; viewModelScope.launch {
        try { g.security.stopTwoSteps(); _s.value = TwoState(off = true) } catch (e: ApiException) { _s.update { it.copy(busy = false, error = e.code) } }
    } }
    override fun onCleared() { _s.value.setup?.let { s -> CoroutineScope(Dispatchers.IO).launch { g.security.dropTwoSteps(s) } } }
}

data class PasswordState(val now: String = "", val new: String = "", val again: String = "", val busy: Boolean = false, val done: Boolean = false, val error: String? = null)
class PasswordModel(private val g: OmGraph) : ViewModel() {
    private val _s = MutableStateFlow(PasswordState()); val state = _s.asStateFlow()
    fun edit(f: (PasswordState) -> PasswordState) { _s.update { f(it).copy(error = null) } }
    fun save() { val s = _s.value; if (s.busy) return
        val e = when { s.now.isEmpty() -> "now"; s.new.length < 8 -> "short"; s.new == s.now -> "same"; s.new != s.again -> "diff"; else -> null }
        if (e != null) { _s.update { it.copy(error = e) }; return }
        _s.update { it.copy(busy = true, error = null) }
        viewModelScope.launch {
            try { _s.value = if (g.security.changePassword(s.now, s.new)) PasswordState(done = true) else s.copy(now = "", error = "now") }
            catch (x: ApiException) { _s.value = s.copy(error = when (x.code) { "same_password" -> "same"; "weak_password" -> "weak"; else -> x.code }) }
        }
    }
    override fun onCleared() { _s.value = PasswordState() }
}

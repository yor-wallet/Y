package com.omwallet.core.data

import com.omwallet.core.network.ApiException
import com.omwallet.core.network.SupabaseApi

/* The codes the server refuses (set_pin / change_pin), told before sending: null when the code can be used. */
object PinRules {
    const val Format = "invalid_pin_format"; const val Weak = "weak_pin"; const val Same = "same_pin"
    private val simple = setOf("012345", "123456", "234567", "345678", "456789", "567890", "987654", "876543", "765432", "654321", "543210", "432109")
    fun check(pin: String, old: String? = null): String? = when {
        pin.length != 6 || pin.any { it !in '0'..'9' } -> Format
        pin.toSet().size == 1 || pin in simple -> Weak
        pin == old -> Same
        else -> null
    }
}

/* the link with an authenticator app, before it is confirmed with a code: [secret] to type, [uri] for the QR code */
data class TwoSteps(val id: String, val secret: String, val uri: String)

/* ============================================================
   16.0.0 — ACCOUNT SECURITY: two-step verification, password, other devices. Everything is decided by the server.
   ============================================================ */
class SecurityRepository(private val api: SupabaseApi) {
    suspend fun twoStepsOn(): Boolean = api.factors().any { it.verified }

    suspend fun startTwoSteps(): TwoSteps {
        api.factors().filterNot { it.verified }.forEach { runCatching { api.removeFactor(it.id) } }        /* leftovers of a set-up that was not finished */
        val (id, secret, uri) = api.enrollTotp("Amvora " + java.time.LocalDate.now())
        return TwoSteps(id, secret, uri)
    }
    /* active only from here; false: wrong or expired code */
    suspend fun finishTwoSteps(s: TwoSteps, code: String): Boolean =
        try { api.verifyFactor(s.id, code); true } catch (e: ApiException) { if (e.code.startsWith("mfa_")) false else throw e }
    /* the person closed the page before the code: the unfinished link is removed */
    suspend fun dropTwoSteps(s: TwoSteps) { runCatching { api.removeFactor(s.id) } }
    suspend fun stopTwoSteps() {
        api.factors().filter { it.verified }.forEach { api.removeFactor(it.id) }
        api.session?.let { api.refresh(it.refreshToken) }
    }

    /* false: the present password is wrong (nothing changed) */
    suspend fun changePassword(present: String, new: String): Boolean { if (!api.passwordIsRight(present)) return false; api.setPassword(new); return true }
    /* the e-mail link opens the site, where the new password is chosen */
    suspend fun sendPasswordLink(email: String) = api.sendPasswordLink(email.trim(), SITE)
    suspend fun signOutOthers() = api.signOutOthers()

    companion object { const val SITE = "https://y.amvora.workers.dev/" }
}

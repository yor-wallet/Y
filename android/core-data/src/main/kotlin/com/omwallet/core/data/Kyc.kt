package com.omwallet.core.data

import com.omwallet.core.network.ApiException
import com.omwallet.core.network.SupabaseApi
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/* 16.0.0 — IDENTITY (kyc_status, kyc_submit and the private storage « kyc-docs », same contract as the site). The server alone says who is verified, when one can send, and when
   the answer comes. */
enum class IdPhoto(val id: String) { Front("front"), Back("back"), Selfie("selfie") }
sealed interface IdentityState {
    data object Verified : IdentityState
    data class InReview(val answerFrom: Long?) : IdentityState
    data class Waiting(val opensAt: Long) : IdentityState
    /* the photos can be sent; [refused]: the last ones were not accepted, [reason] when one was given */
    data class Open(val refused: Boolean, val reason: String?) : IdentityState
}

/* [required]: nothing that moves money is accepted before it is done */
data class Identity(val state: IdentityState, val required: Boolean)

class KycRepository(private val api: SupabaseApi) {
    suspend fun status(): Identity {
        val o = api.rpc("kyc_status").obj() ?: throw ApiException("unknown", "empty answer"); val last = o["last"].obj(); val hold = o["hold"].obj()
        val state = when {
            o.str("status").equals("VERIFIED", true) -> IdentityState.Verified
            last?.str("status") == "PENDING" -> IdentityState.InReview(o.time("verdict_not_before").takeIf { it > 0 })
            (hold?.get("can_submit") as? JsonPrimitive)?.booleanOrNull == false -> IdentityState.Waiting(hold.time("opens_at"))
            else -> IdentityState.Open(last?.str("status") == "REJECTED", last?.str("reason"))
        }
        return Identity(state, o.bool("required"))
    }
    /* a photo, or the film of the face, into the person's own folder, which only they and the administrator can read; gives back its place */
    suspend fun upload(photo: IdPhoto, bytes: ByteArray): String {
        val uid = api.session?.userId ?: throw ApiException("unauthenticated", "not signed in", 401); val film = photo == IdPhoto.Selfie
        return "$uid/${photo.id}-${System.currentTimeMillis()}.${if (film) "mp4" else "jpg"}".also { api.upload("kyc-docs", it, bytes, if (film) "video/mp4" else "image/jpeg") }
    }
    suspend fun submit(front: String, back: String, selfie: String) {
        val o = api.rpc("kyc_submit", buildJsonObject { put("p_front", front); put("p_back", back); put("p_selfie", selfie) }).obj()
        if ((o?.get("ok") as? JsonPrimitive)?.booleanOrNull != true) throw ApiException(o?.str("error") ?: "unknown", "refused")
    }
}

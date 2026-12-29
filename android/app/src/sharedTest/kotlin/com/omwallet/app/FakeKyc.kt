package com.omwallet.app

import com.omwallet.core.network.OmJson
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.time.Instant
import java.util.concurrent.CopyOnWriteArrayList

/* TEST FIXTURE ONLY: the identity check, answering as kyc_status / kyc_submit and the private storage « kyc-docs » do (migration 20261129, bucket read on 29/12/2026). */
class FakeKyc {
    class Photo(val path: String, val type: String?, val bytes: ByteArray)
    @Volatile var status = "UNVERIFIED"
    @Volatile var last: String? = null                       /* PENDING, REJECTED */
    @Volatile var required = false                           /* an account opened since the 29/12/2026: nothing moves before it is verified (migration 20261230_kyc_gate) */
    @Volatile var reason: String? = null
    @Volatile var opensAt: Instant? = null                   /* the wait after a first crypto withdrawal was held */
    @Volatile var answerFrom: Instant? = null
    @Volatile var lose: String? = null                       /* « back »: that photo does not get through, once */
    val photos = CopyOnWriteArrayList<Photo>()
    val sent = CopyOnWriteArrayList<List<String>>()

    private fun json(s: String?) = s?.let { "\"$it\"" } ?: "null"
    private fun status() = """{"status":"$status","required":${required && status != "VERIFIED"},"last":${last?.let { """{"id":"k-1","status":"$it","reason":${json(reason)},"created_at":"${Instant.now()}","decided_at":null}""" }},"hold":${opensAt?.let { """{"started_at":"${Instant.now()}","opens_at":"$it","can_submit":${it <= Instant.now()}}""" }},"verdict_not_before":${json(answerFrom?.toString())}}"""
    private fun refuse(code: String) = 400 to """{"code":"22023","message":"$code"}"""
    fun answer(path: String, method: String?, type: String?, fn: String, body: ByteArray): Pair<Int, String>? = when {
        fn == "kyc_status" -> 200 to status()
        fn == "kyc_submit" -> {
            val o = OmJson.parseToJsonElement(String(body)).jsonObject; val p = listOf("p_front", "p_back", "p_selfie").map { o[it]!!.jsonPrimitive.content }
            when {
                status == "VERIFIED" -> refuse("already_verified")
                last == "PENDING" -> refuse("request_pending")
                /* the folder is the person's own id, the three files are there */
                p.toSet().size < 3 || p.any { x -> !Regex("^u-1/[A-Za-z0-9._-]{1,120}$").matches(x) || photos.none { it.path == x } } -> refuse("invalid_media")
                else -> { sent += p; last = "PENDING"; status = "PENDING"; 200 to """{"ok":true,"id":"k-1"}""" }
            }
        }
        path.startsWith("/storage/v1/object/kyc-docs/") && method == "POST" -> {
            val name = path.removePrefix("/storage/v1/object/kyc-docs/")
            if (lose?.let { "/$it-" in name } == true) { lose = null; 503 to """{"statusCode":"503","error":"unavailable","message":"unavailable"}""" }
            else if (photos.any { it.path == name }) 400 to """{"statusCode":"409","error":"Duplicate","message":"The resource already exists"}"""
            else { photos += Photo(name, type, body); 200 to """{"Id":"o-${photos.size}","Key":"kyc-docs/$name"}""" }
        }
        else -> null
    }
}

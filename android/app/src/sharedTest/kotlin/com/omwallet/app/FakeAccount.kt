package com.omwallet.app

import com.omwallet.core.network.OmJson
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.time.Instant
import java.util.Base64

/* TEST FIXTURE ONLY: the protections of the account as the real server answers them (GoTrue for two steps / password / devices, the database for the 6-digit code). */
class FakeAccount {
    class Factor(val id: String, @Volatile var verified: Boolean)
    @Volatile var pin: String? = "123456"
    @Volatile var left = 5
    @Volatile var password: String? = null            /* null: any password that does not contain « wrong » opens the account */
    @Volatile var totp = "246810"
    @Volatile var others = 0
    @Volatile var down = false
    val factors: MutableList<Factor> = java.util.Collections.synchronizedList(mutableListOf())
    val links: MutableList<String> = java.util.Collections.synchronizedList(mutableListOf())
    val secret = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP"
    val uri = "otpauth://totp/Amvora:amina%40example.com?algorithm=SHA1&digits=6&issuer=Amvora&period=30&secret=$secret"

    private fun field(body: String, name: String) = runCatching { OmJson.parseToJsonElement(body).jsonObject[name]?.jsonPrimitive?.content }.getOrNull()
    private fun jwt(aal: String) = listOf("""{"alg":"HS256"}""", """{"sub":"u-1","aal":"$aal"}""").joinToString(".") { Base64.getUrlEncoder().withoutPadding().encodeToString(it.toByteArray()) } + ".sig"
    private fun user() = """{"id":"u-1","email":"amina@example.com","factors":[${factors.joinToString(",") { """{"id":"${it.id}","factor_type":"totp","status":"${if (it.verified) "verified" else "unverified"}"}""" }}]}"""
    private fun session(aal: String) = 200 to """{"access_token":"${jwt(aal)}","refresh_token":"t-refresh","expires_at":${Instant.now().epochSecond + 3600},"user":${user()}}"""
    private fun tries(good: () -> Pair<Int, String>): Pair<Int, String> { left--; return if (left <= 0) 200 to """{"ok":false,"error":"pin_locked","locked_until":"2027-01-01T00:00:00Z"}""" else 200 to """{"ok":false,"error":"wrong_pin","remaining":$left}""" }

    /* null: not a question about the account's protections */
    fun answer(method: String, path: String, fn: String, body: String): Pair<Int, String>? {
        if (down && (path.startsWith("/auth/v1/") || fn.contains("pin"))) return 503 to "{}"
        when (fn) {
            "pin_status" -> return 200 to """{"has_pin":${pin != null},"locked_until":null}"""
            "verify_pin" -> return if (pin == null) 200 to """{"ok":false,"error":"no_pin"}""" else if (field(body, "p_pin") == pin) { left = 5; 200 to """{"ok":true,"grant":"7d0e0c1e-0000-4000-8000-000000000001"}""" } else tries { 200 to "" }
            "set_pin" -> return if (pin != null) 400 to """{"code":"P0001","message":"pin_exists"}""" else { pin = field(body, "p_pin"); 200 to """{"ok":true}""" }
            "change_pin" -> return if (field(body, "p_old") != pin) tries { 200 to "" } else { pin = field(body, "p_new"); left = 5; 200 to """{"ok":true}""" }
        }
        val a = path.substringAfter("/auth/v1/", "")
        return when {
            a.startsWith("token") && body.contains("\"password\"") -> if (body.contains("wrong") || (password != null && field(body, "password") != password)) 400 to """{"code":400,"error_code":"invalid_credentials","msg":"Invalid login credentials"}""" else session("aal1")
            a.startsWith("token") -> session(if (factors.any { it.verified }) "aal2" else "aal1")
            a == "user" && method == "PUT" -> field(body, "password")!!.let { if (it == "password") 422 to """{"code":422,"error_code":"weak_password","msg":"Password is known to be weak"}""" else { password = it; 200 to user() } }
            a == "user" -> 200 to user()
            a == "factors" -> { factors += Factor("f-${factors.size + 1}", false); 200 to """{"id":"${factors.last().id}","type":"totp","totp":{"qr_code":"","secret":"$secret","uri":"$uri"}}""" }
            a.endsWith("/challenge") -> 200 to """{"id":"ch-1","type":"totp","expires_at":9999999999}"""
            a.endsWith("/verify") -> if (field(body, "code") != totp) 422 to """{"code":422,"error_code":"mfa_verification_failed","msg":"Invalid TOTP code entered"}""" else { factors.first { a.contains(it.id) }.verified = true; session("aal2") }
            a.startsWith("factors/") && method == "DELETE" -> { factors.removeAll { a.endsWith(it.id) }; 200 to "{}" }
            a.startsWith("recover") -> { links += field(body, "email").orEmpty(); 200 to "{}" }
            a == "logout?scope=others" -> { others++; 204 to "" }
            else -> null
        }
    }
}

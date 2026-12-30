package com.omwallet.core.network

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.put
import okhttp3.Call
import okhttp3.Callback
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

val OmJson = Json { ignoreUnknownKeys = true; explicitNulls = false; isLenient = true; coerceInputValues = true }

/* A server refusal carries the database's error code (e.g. insufficient_balance, pin_required): the UI translates it.
   A network failure is "uncertain": the request may have reached the server, so the same idempotency key is reused on retry. */
class ApiException(val code: String, override val message: String, val http: Int = 0, val uncertain: Boolean = false) : Exception(message)

/* [factor]: the account's two-step verification (its id at the server), null when the account has none. */
@Serializable data class Session(val accessToken: String, val refreshToken: String, val userId: String, val email: String? = null, val expiresAt: Long = 0, val factor: String? = null) {
    val mfa: Boolean get() = factor != null
    /* « aal2 » once the two-step code was given for this session. Read from the server's signed token; the server checks it again at every call. */
    val aal: String get() = runCatching { OmJson.parseToJsonElement(String(java.util.Base64.getUrlDecoder().decode(accessToken.split('.')[1]))).jsonObject["aal"]!!.jsonPrimitive.content }.getOrDefault("")
    val needsCode: Boolean get() = mfa && aal != "aal2"
}

/* The backend is the source of authority for every balance and status. This client only calls it (auth, PostgREST tables, RPC functions). */
class SupabaseApi(
    private val baseUrl: String = BuildConfig.SUPABASE_URL,
    private val anonKey: String = BuildConfig.SUPABASE_ANON_KEY,
    val http: OkHttpClient = defaultClient(),
) {
    @Volatile var session: Session? = null
    var onSessionChanged: (Session?) -> Unit = {}

    companion object {
        private val JSON = "application/json".toMediaType()
        fun defaultClient(): OkHttpClient = OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS).readTimeout(30, TimeUnit.SECONDS).writeTimeout(30, TimeUnit.SECONDS)
            .retryOnConnectionFailure(false)              /* never replay a financial POST silently */
            .build()
    }

    private suspend fun execute(req: Request): Response = suspendCancellableCoroutine { cont ->
        val call = http.newCall(req)
        cont.invokeOnCancellation { call.cancel() }
        call.enqueue(object : Callback {
            override fun onFailure(call: Call, e: IOException) { cont.resumeWithException(ApiException("network", e.message ?: "network", uncertain = true)) }
            override fun onResponse(call: Call, response: Response) { response.headers.getDate("Date")?.let { ahead = it.time - System.currentTimeMillis() }; cont.resume(response) }
        })
    }
    /* how far the clock of the server is ahead of the phone's (to the second), read from its latest answer: a time limit it gives is counted with it, never with a phone set to the wrong hour */
    @Volatile var ahead = 0L; private set

    /* 14.5.2 — the reply body is read after the headers: a connection that drops in between throws an IOException there.
       It becomes the same « network, outcome uncertain » error as a failed call (never an uncaught crash, never a guessed result). */
    private fun Response.text(): String = try { body?.string().orEmpty() } catch (e: IOException) { throw ApiException("network", e.message ?: "network", uncertain = true) }

    private fun parseError(code: Int, body: String, auth: Boolean = false): ApiException {
        val obj = runCatching { OmJson.parseToJsonElement(body).jsonObject }.getOrNull()
        val msg = obj?.get("message")?.jsonPrimitive?.content ?: obj?.get("msg")?.jsonPrimitive?.content
            ?: obj?.get("error_description")?.jsonPrimitive?.content ?: obj?.get("error")?.jsonPrimitive?.content ?: body.take(200)
        val explicit = (obj?.get("error_code") as? kotlinx.serialization.json.JsonPrimitive)?.content?.takeIf { it.contains('_') }
        val key = explicit ?: Regex("[a-z]+(?:_[a-z]+)+").find(msg)?.value ?: when (code) { 400 -> if (auth) "invalid_credentials" else "bad_request"; 401 -> "unauthenticated"; 403 -> "forbidden"; else -> "server_error" }
        return ApiException(key, msg, code, unsure(code, obj))
    }
    /* The database and our functions say why they refuse, and then nothing was done. Anything else (a gateway that gave up, a server that stopped on the way) does not tell whether the order went through. */
    private fun unsure(http: Int, o: JsonObject?): Boolean {
        fun said(k: String) = (o?.get(k) as? kotlinx.serialization.json.JsonPrimitive)?.content.orEmpty()
        val sql = said("code"); val own = said("error")
        return http >= 500 && when {
            sql.startsWith("PGRST") -> false
            Regex("^[0-9A-Z]{5}$").matches(sql) -> sql.startsWith("08") || sql.startsWith("57P")          /* the connection was cut, the database was stopped */
            else -> !own.contains('_') || own == "server_error"
        }
    }
    /* a page instead of an answer (the sign-in of a public Wi-Fi): it proves nothing either */
    private fun read(text: String): JsonElement = when {
        text.isBlank() -> JsonNull
        text.trimStart().startsWith('<') -> throw ApiException("network", "not an answer", uncertain = true)
        else -> try { OmJson.parseToJsonElement(text) } catch (e: kotlinx.serialization.SerializationException) { throw ApiException("network", "unreadable answer", uncertain = true) }
    }

    /* ---------- auth (GoTrue) ---------- */
    suspend fun signIn(email: String, password: String): Session = auth("password", buildJsonObject { put("email", email); put("password", password) })
    suspend fun refresh(refreshToken: String): Session = auth("refresh_token", buildJsonObject { put("refresh_token", refreshToken) })
    /* Google sign-in: the ID token comes from the phone (Credential Manager); the server checks it and opens the account. [nonce] is the raw value whose SHA-256 was given to Google. */
    suspend fun signInWithGoogle(idToken: String, nonce: String?): Session = auth("id_token", buildJsonObject { put("provider", "google"); put("id_token", idToken); if (nonce != null) put("nonce", nonce) })

    /* Account creation (GoTrue /signup), same data as the web app. The server trigger handle_new_user creates the profile, the OMR
       account and the crypto wallets, and refuses a sign-up without a valid phone. Returns the session when the project signs the
       person in at once, or null when an e-mail confirmation is required first. */
    suspend fun signUp(email: String, password: String, data: JsonObject): Session? = withContext(Dispatchers.IO) {
        val body = buildJsonObject { put("email", email); put("password", password); put("data", data) }
        val req = Request.Builder().url("$baseUrl/auth/v1/signup").header("apikey", anonKey).post(body.toString().toRequestBody(JSON)).build()
        execute(req).use { r ->
            val text = r.text()
            if (!r.isSuccessful) throw parseError(r.code, text)
            val o = OmJson.parseToJsonElement(text).jsonObject
            if (o["access_token"] == null) return@use null
            sessionOf(o).also { session = it; onSessionChanged(it) }
        }
    }

    private fun sessionOf(o: JsonObject): Session {
        val user = o["user"] as? JsonObject
        return Session(
            accessToken = o["access_token"]!!.jsonPrimitive.content, refreshToken = o["refresh_token"]!!.jsonPrimitive.content,
            userId = user?.get("id")?.jsonPrimitive?.content.orEmpty(), email = user?.get("email")?.jsonPrimitive?.content,
            expiresAt = (o["expires_at"]?.jsonPrimitive?.content?.toLongOrNull() ?: 0L),
            factor = factorsOf(user).firstOrNull { it.verified }?.id,
        )
    }
    private suspend fun auth(grant: String, body: JsonObject): Session = grant(grant, body).also { session = it; onSessionChanged(it) }
    private suspend fun grant(grant: String, body: JsonObject): Session = withContext(Dispatchers.IO) {
        val req = Request.Builder().url("$baseUrl/auth/v1/token?grant_type=$grant").header("apikey", anonKey)
            .post(body.toString().toRequestBody(JSON)).build()
        execute(req).use { r ->
            val text = r.text()
            if (!r.isSuccessful) throw parseError(r.code, text, auth = true)
            sessionOf(OmJson.parseToJsonElement(text).jsonObject)
        }
    }

    /* ---------- account security (GoTrue): two-step verification, password, other devices ---------- */
    data class Factor(val id: String, val type: String, val verified: Boolean)
    private fun factorsOf(user: JsonObject?): List<Factor> = (user?.get("factors") as? JsonArray).orEmpty().mapNotNull { f ->
        val o = f as? JsonObject ?: return@mapNotNull null
        Factor(o["id"]?.jsonPrimitive?.content ?: return@mapNotNull null, o["factor_type"]?.jsonPrimitive?.content.orEmpty(), o["status"]?.jsonPrimitive?.content == "verified")
    }.filter { it.type == "totp" }

    private suspend fun account(method: String, path: String, body: JsonObject? = null, token: String? = null): JsonObject = withContext(Dispatchers.IO) {
        if (token == null) ensureFresh()
        val b = Request.Builder().url("$baseUrl/auth/v1/$path").header("apikey", anonKey).header("Authorization", "Bearer ${token ?: session?.accessToken ?: anonKey}")
        execute(b.method(method, if (method == "GET") null else (body ?: JsonObject(emptyMap())).toString().toRequestBody(JSON)).build()).use { r ->
            val text = r.text()
            if (!r.isSuccessful) throw parseError(r.code, text)
            runCatching { OmJson.parseToJsonElement(text).jsonObject }.getOrDefault(JsonObject(emptyMap()))
        }
    }
    suspend fun factors(): List<Factor> = factorsOf(account("GET", "user"))
    /* a new authenticator link: its id, the secret to type and the address the authenticator app reads (QR code). Nothing is active before [verifyFactor]. */
    suspend fun enrollTotp(name: String): Triple<String, String, String> {
        val o = account("POST", "factors", buildJsonObject { put("factor_type", "totp"); put("friendly_name", name); put("issuer", "Amvora") })
        val t = o["totp"]!!.jsonObject
        return Triple(o["id"]!!.jsonPrimitive.content, t["secret"]!!.jsonPrimitive.content, t["uri"]!!.jsonPrimitive.content)
    }
    /* the 6-digit code of the authenticator app: on success the server gives a stronger session (« aal2 ») */
    suspend fun verifyFactor(id: String, code: String): Session {
        val ch = account("POST", "factors/$id/challenge")["id"]!!.jsonPrimitive.content
        val o = account("POST", "factors/$id/verify", buildJsonObject { put("challenge_id", ch); put("code", code) })
        return sessionOf(o).let { if (it.factor == null) it.copy(factor = id) else it }.also { session = it; onSessionChanged(it) }
    }
    suspend fun removeFactor(id: String) { account("DELETE", "factors/$id") }
    /* the present password, checked by the server on a separate session that is closed at once: the session in use is not touched */
    suspend fun passwordIsRight(password: String): Boolean {
        val email = session?.email ?: throw ApiException("unauthenticated", "not signed in", 401)
        val check = try { grant("password", buildJsonObject { put("email", email); put("password", password) }) } catch (e: ApiException) { if (e.code == "invalid_credentials" || e.http == 400) return false; throw e }
        runCatching { account("POST", "logout?scope=local", token = check.accessToken) }
        return true
    }
    suspend fun setPassword(password: String) { account("PUT", "user", buildJsonObject { put("password", password) }) }
    suspend fun sendPasswordLink(email: String, site: String) { account("POST", "recover?redirect_to=" + java.net.URLEncoder.encode(site, "UTF-8"), buildJsonObject { put("email", email) }, token = anonKey) }
    suspend fun signOutOthers() { account("POST", "logout?scope=others") }

    suspend fun signOut(here: Boolean = false) {
        val s = session ?: return
        runCatching {
            withContext(Dispatchers.IO) {
                execute(Request.Builder().url("$baseUrl/auth/v1/logout" + if (here) "?scope=local" else "").header("apikey", anonKey).header("Authorization", "Bearer ${s.accessToken}")
                    .post("{}".toRequestBody(JSON)).build()).close()
            }
        }
        session = null; onSessionChanged(null)
    }

    /* Supabase rotates refresh tokens: two refreshes with the same token would make the second fail (or revoke the session). One refresh at a time,
       and the expiry is checked again inside the lock — whoever waited finds the new token already in place. */
    private val refreshLock = kotlinx.coroutines.sync.Mutex()
    private suspend fun refreshIfStale(stale: Session?) {
        refreshLock.withLock {
            val cur = session ?: throw ApiException("unauthenticated", "not signed in", 401)
            if (stale != null && cur.accessToken != stale.accessToken) return            /* somebody else already refreshed */
            if (stale == null && !(cur.expiresAt > 0 && cur.expiresAt - System.currentTimeMillis() / 1000 < 60)) return
            refresh(cur.refreshToken)
        }
    }
    private suspend fun ensureFresh() { refreshIfStale(null) }

    private fun authed(path: String): Request.Builder = Request.Builder().url("$baseUrl$path").header("apikey", anonKey)
        .header("Authorization", "Bearer ${session?.accessToken ?: anonKey}")

    /* ---------- RPC (database functions) ---------- */
    suspend fun rpc(fn: String, args: JsonObject = JsonObject(emptyMap())): JsonElement = withContext(Dispatchers.IO) {
        ensureFresh()
        suspend fun once(): Response = execute(authed("/rest/v1/rpc/$fn").post(args.toString().toRequestBody(JSON)).build())
        var r = once()
        if (r.code == 401) { val used = session; r.close(); refreshIfStale(used ?: Session("", "", "")); r = once() }    /* expired token: refresh once, shared with concurrent calls */
        r.use {
            val text = it.text()
            if (!it.isSuccessful) throw parseError(it.code, text)
            read(text)
        }
    }

    /* Asks the server to create THIS account's deposit addresses (idempotent; the server never returns a key). */
    suspend fun ensureWalletAddresses() = withContext(Dispatchers.IO) {
        ensureFresh()
        execute(authed("/functions/v1/wallet-addresses").post("{}".toRequestBody(JSON)).build()).use {
            val text = it.text()
            if (!it.isSuccessful) throw ApiException("address_creation_failed", text.take(200), it.code)
        }
    }

    /* Edge function call with the user's session (14.5: crypto-swap fixes the price on the server). A refusal carries { error: "code" }. */
    suspend fun function(name: String, body: JsonObject): JsonElement = withContext(Dispatchers.IO) {
        ensureFresh()
        execute(authed("/functions/v1/$name").post(body.toString().toRequestBody(JSON)).build()).use {
            val text = it.text()
            if (!it.isSuccessful) {
                if (it.code == 404 && !text.contains("\"error\"")) throw ApiException("server_off", "function $name not deployed", 404)
                throw parseError(it.code, text)
            }
            read(text)
        }
    }

    /* ---------- private files (storage): a new file in the person's own folder, never over another one ---------- */
    suspend fun upload(bucket: String, path: String, bytes: ByteArray, type: String) = withContext(Dispatchers.IO) {
        ensureFresh()
        execute(authed("/storage/v1/object/$bucket/$path").header("x-upsert", "false").post(bytes.toRequestBody(type.toMediaType())).build()).use { if (!it.isSuccessful) throw parseError(it.code, it.text()) }
    }

    /* a private file, read with the session of the person: no address that opens by itself is ever made */
    suspend fun download(bucket: String, path: String): ByteArray = withContext(Dispatchers.IO) {
        ensureFresh()
        execute(authed("/storage/v1/object/authenticated/$bucket/$path").get().build()).use {
            if (!it.isSuccessful) { val text = it.text(); throw if (text.contains("not_found")) ApiException("not_found", path, it.code) else parseError(it.code, text) }
            try { it.body?.bytes() ?: ByteArray(0) } catch (e: IOException) { throw ApiException("network", e.message ?: "network", uncertain = true) }
        }
    }

    /* ---------- tables (row-level security: each user reads only their own rows) ---------- */
    suspend fun select(table: String, query: String): JsonArray = withContext(Dispatchers.IO) {
        ensureFresh()
        execute(authed("/rest/v1/$table?$query").get().build()).use {
            val text = it.text()
            if (!it.isSuccessful) throw parseError(it.code, text)
            read(text) as? JsonArray ?: JsonArray(emptyList())
        }
    }
    /* one row of the person, written over the one with the same key when there is one */
    suspend fun upsert(table: String, conflict: String, row: JsonObject) = withContext(Dispatchers.IO) {
        ensureFresh()
        execute(authed("/rest/v1/$table?on_conflict=$conflict").header("Prefer", "resolution=merge-duplicates,return=minimal").post(row.toString().toRequestBody(JSON)).build()).use { if (!it.isSuccessful) throw parseError(it.code, it.text()) }
    }
}

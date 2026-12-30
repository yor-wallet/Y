package com.omwallet.app

import okhttp3.mockwebserver.Dispatcher
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.RecordedRequest
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.Collections
import kotlin.math.sin

/* TEST FIXTURE ONLY: a local HTTP server answering like Supabase (PostgREST / GoTrue) and Binance REST, so screens can be
   exercised end-to-end on the JVM. None of these values is ever shipped in the app or shown to a real user. */
class FakeBackend : Dispatcher() {
    /* candles as the exchange gives them: any duration, any number, and the ones before a given moment */
    @Volatile var chartOff = false
    private val barMs = mapOf("1m" to 60_000L, "15m" to 900_000L, "1h" to 3_600_000L, "4h" to 14_400_000L, "1d" to 86_400_000L, "1w" to 604_800_000L)
    fun close(i: Long) = 90000 + 900 * sin(i / 9.0) + 300 * sin(i / 2.0)
    private fun klines(path: String): String {
        fun q(k: String) = Regex("[?&]$k=([^&]+)").find(path)?.groupValues?.get(1)
        val step = barMs[q("interval")] ?: 900_000L; val end = minOf(q("endTime")?.toLong() ?: Long.MAX_VALUE, NOW) / step; val n = q("limit")?.toInt() ?: 500
        return (end - n + 1..end).joinToString(",", "[", "]") { i ->
            val o = close(i - 1); val c = close(i); fun f(v: Double) = "%.2f".format(java.util.Locale.US, v)
            "[${i * step},\"${f(o)}\",\"${f(maxOf(o, c) + 60)}\",\"${f(minOf(o, c) - 60)}\",\"${f(c)}\",\"${5 + i % 7}\"]"
        }
    }
    val calls: MutableList<Pair<String, String>> = Collections.synchronizedList(mutableListOf())
    @Volatile var admin = true
    @Volatile var sentNow = false                             /* 20.1.1.68: an internal send is confirmed at once by the server */
    @Volatile var manyWallets = false                     /* the same crypto held on two networks */
    @Volatile var omr = 20.5                              /* rials available for a withdrawal to a bank */
    @Volatile var quoteUsd = 50.0                         /* what the server says an exchange is worth, in dollars */
    @Volatile var swapOff = false
    @Volatile var signup = "confirm"                          /* "confirm" · "session" · "exists" */
    /* deposit address: "unavailable" (server has none) · "pending" (created on first request) · "ok" */
    @Volatile var addr = "unavailable"
    @Volatile var addrCreated = false
    val usb = FakeUsb()
    val account = FakeAccount()                               /* 16.0.0: code, two steps, password, other devices */
    val vault = FakeVault()                                   /* 16.0.0: the crypto vault and the external wallets */
    val kyc = FakeKyc()                                       /* 16.0.0: the identity check and its private photos */
    val net = FakeNet()                                       /* 16.0.0: the private ledger, really sealed */
    val console = FakeConsole(vault)                               /* 16.0.0: the administration */
    @Volatile var kycRequired = false
    /* how the account stands: my_account_status, the hour a pause of the transfers ends (transfers_paused_until), a closed account at sign-in, what the guards of the table answer to a send */
    @Volatile var standing = "ACTIVE"
    @Volatile var pausedUntil: Instant? = null
    @Volatile var banned = false
    @Volatile var silent: Set<String> = emptySet()            /* functions that get no answer: the line drops */
    @Volatile var refuseSend: Pair<Int, String>? = null
    private fun ago(minutes: Long) = Instant.now().minus(minutes, ChronoUnit.MINUTES).toString()
    private fun ok(body: String) = MockResponse().setHeader("Content-Type", "application/json").setBody(body)
    private fun err(code: Int, msg: String) = MockResponse().setResponseCode(code).setHeader("Content-Type", "application/json").setBody("""{"code":"P0001","message":"$msg"}""")

    /* the operations of the person, the newest first; [more] = the ones the list no longer carries */
    @Volatile var sendStatus = "PENDING"
    @Volatile var refusal: String? = null                 /* why the last one was refused, as the server wrote it in the notification */
    @Volatile var detailOff = false
    val more: MutableList<String> = java.util.concurrent.CopyOnWriteArrayList()
    /* what the administrator credited before, the newest first */
    val credits: MutableList<String> = java.util.concurrent.CopyOnWriteArrayList()
    private fun rows(): List<String> = credits + listOfNotNull(
        if (sentNow) """{"id":"tx-new","reference":"OMW-25B7","kind":"CRYPTO_TRANSFER","direction":"OUT","asset":"USDT","network":"tron","amount":"5","fee":"0","total":"5","status":"CONFIRMED","meta":{"confirm":"AUTO"},"counterparty_yor_id":"OM2210","counterparty_name":"Sara K.","created_at":"${ago(0)}"}""" else null,
        """{"id":"tx-send","reference":"OMW-24A1","kind":"CRYPTO_TRANSFER","direction":"OUT","asset":"USDT","network":"tron","amount":"12.5","fee":"0","total":"12.5","status":"$sendStatus","meta":{"confirm":"ADMIN"},"counterparty_yor_id":"OM2210","counterparty_name":"Sara K.","created_at":"${ago(12)}"}""",
        """{"id":"tx-in","reference":"OMW-23F0","kind":"CRYPTO_TRANSFER","direction":"IN","asset":"BTC","network":"bitcoin","amount":"0.002","fee":"0","total":"0.002","status":"CONFIRMED","meta":{"confirm":"ADMIN"},"counterparty_name":"Yusuf R.","created_at":"${ago(60 * 26)}"}""",
        """{"id":"tx-wd","reference":"OMW-22C9","kind":"CRYPTO_SEND","direction":"OUT","asset":"ETH","network":"ethereum","amount":"0.1","fee":"0.002","total":"0.102","status":"PROCESSING","meta":{"flow":"CRYPTO_WITHDRAWAL","address":"0x52908400098527886E0F7030069857D2E4169EE7"},"created_at":"${ago(60 * 30)}"}""",
        """{"id":"tx-cfa","reference":"FP-0009","kind":"FIAT_TRANSFER","direction":"IN","asset":"XOF","amount":"50000","fee":"0","total":"50000","status":"CONFIRMED","meta":{},"created_at":"2025-03-02T09:00:00+00:00"}""",
    )

    @Volatile var slow: Map<String, Long> = emptyMap()        /* a slow network: these functions (or tables, by the end of the path) answer after so many milliseconds */
    override fun dispatch(request: RecordedRequest): MockResponse = reply(request).also { r -> slow[request.path.orEmpty().substringBefore('?').substringAfterLast('/')]?.let { r.setHeadersDelay(it, java.util.concurrent.TimeUnit.MILLISECONDS) } }
    private fun reply(request: RecordedRequest): MockResponse {
        val path = request.path ?: ""
        val bytes = request.body.readByteArray(); val body = String(bytes)
        calls += path to body
        val fn = path.substringAfter("/rest/v1/rpc/", "").substringBefore('?')
        /* a call that loses its answer: a function by its name, a table or an Edge function by the end of its path */
        if (fn in silent || path.substringBefore('?').substringAfterLast('/') in silent) return MockResponse().setSocketPolicy(okhttp3.mockwebserver.SocketPolicy.DISCONNECT_AFTER_REQUEST)
        if (banned && path.startsWith("/auth/v1/token")) return MockResponse().setResponseCode(400).setHeader("Content-Type", "application/json").setBody("""{"code":400,"error_code":"user_banned","msg":"User is banned"}""")
        account.answer(request.method.orEmpty(), path, fn, body)?.let { (code, text) -> return MockResponse().setResponseCode(code).setHeader("Content-Type", "application/json").setBody(text) }
        kyc.answer(path, request.method, request.getHeader("Content-Type"), fn, bytes)?.let { (code, text) -> return MockResponse().setResponseCode(code).setHeader("Content-Type", "application/json").setBody(text) }
        if (path.startsWith("/storage/v1/object/authenticated/kyc-docs/")) return if (!admin) err(400, "not_found") else console.document(path.removePrefix("/storage/v1/object/authenticated/kyc-docs/"))?.let { MockResponse().setBody(okio.Buffer().write(it)) } ?: MockResponse().setResponseCode(400).setBody("""{"statusCode":"404","error":"not_found","message":"Object not found"}""")
        console.answer(path, request.method, fn, body)?.let { (code, text) -> return if (!admin && fn.startsWith("admin_")) err(403, "forbidden") else MockResponse().setResponseCode(code).setHeader("Content-Type", "application/json").setBody(text) }
        net.answer(fn, body)?.let { (code, text) -> return MockResponse().setResponseCode(code).setHeader("Content-Type", "application/json").setBody(text) }
        vault.answer(path, fn, body)?.let { (code, text) ->
            if (vault.loseAnswers > 0 && fn == "crypto_vault_move") { vault.loseAnswers--; return MockResponse().setSocketPolicy(okhttp3.mockwebserver.SocketPolicy.DISCONNECT_AFTER_REQUEST) }
            return MockResponse().setResponseCode(code).setHeader("Content-Type", "application/json").setBody(text)
        }
        return when {
            path.startsWith("/auth/v1/token") ->
                if (body.contains("wrong")) MockResponse().setResponseCode(400).setBody("""{"error":"invalid_grant","error_description":"Invalid login credentials"}""")
                else ok("""{"access_token":"t-access","refresh_token":"t-refresh","expires_at":${Instant.now().epochSecond + 3600},"user":{"id":"u-1","email":"amina@example.com"}}""")
            path.startsWith("/auth/v1/logout") -> MockResponse().setResponseCode(204)
            /* sign-up, as GoTrue answers it: e-mail confirmation required (user, no session) · signed in at once · e-mail already used */
            path.startsWith("/auth/v1/signup") -> when (signup) {
                "exists" -> MockResponse().setResponseCode(422).setHeader("Content-Type", "application/json").setBody("""{"code":422,"error_code":"user_already_exists","msg":"User already registered"}""")
                "session" -> ok("""{"access_token":"t-access","refresh_token":"t-refresh","expires_at":${Instant.now().epochSecond + 3600},"user":{"id":"u-1","email":"amina@example.com"}}""")
                else -> ok("""{"id":"u-new","aud":"authenticated","email":"nadia@example.com","confirmation_sent_at":"${ago(0)}","user_metadata":{}}""")
            }
            path.startsWith("/rest/v1/profiles") -> ok("""[{"id":"u-1","yor_id":"OM7731","email":"amina@example.com","role":"user","first_name":"Amina","last_name":"Al Balushi","status":"ACTIVE"}]""")
            path.startsWith("/rest/v1/accounts") -> ok("""[{"currency":"OMR","balance":"${console.rials + java.math.BigDecimal(5)}","available_balance":"${console.rials}","reserved_balance":"5.000"},{"currency":"XOF","balance":"120000","available_balance":"120000","reserved_balance":"0"}]""")
            path.startsWith("/rest/v1/crypto_wallets") -> ok("""[{"asset":"BTC","network":"bitcoin","balance":"0.0123","available_balance":"${vault.left("BTC", "bitcoin")}","locked_balance":"0"},
                {"asset":"USDT","network":"tron","balance":"150.25","available_balance":"${vault.left("USDT", "tron")}","locked_balance":"12.5"},
                {"asset":"ETH","network":"ethereum","balance":"0.5","available_balance":"${vault.left("ETH", "ethereum")}","locked_balance":"0.1"}${if (manyWallets) """,{"asset":"USDT","network":"bsc","balance":"${vault.left("USDT", "bsc")}","available_balance":"${vault.left("USDT", "bsc")}","locked_balance":"0"}""" else ""}]""")
            fn == "is_admin" -> ok(admin.toString())
            fn == "my_account_status" -> ok("\"$standing\"")
            fn == "transfers_paused_until" -> ok(pausedUntil?.takeIf { it > Instant.now() }?.let { "\"$it\"" } ?: "null")
            fn == "my_transactions" -> ok(rows().joinToString(",", "[", "]"))
            /* one operation by itself, also one too old for the list: the same line, with the moment it was confirmed; nothing for the operation of somebody else */
            fn == "my_transaction_detail" -> if (detailOff) MockResponse().setResponseCode(503).setBody("{}") else ok((rows() + more).filter { it.contains("\"id\":\"" + Regex("\"p_id\":\"([^\"]+)\"").find(body)?.groupValues?.get(1) + "\"") }
                .joinToString(",", "[", "]") { it.dropLast(1) + ",\"confirmed_at\":" + (if (it.contains("\"CONFIRMED\"") || it.contains("\"COMPLETED\"")) "\"$CONFIRMED_AT\"" else "null") + "}" })
            path.startsWith("/rest/v1/notifications") -> ok(refusal?.let { """[{"data":{"status":"REJECTED"}},{"data":{"status":"REJECTED","reason":"$it"}}]""" } ?: "[]")
            path.startsWith("/functions/v1/usb-key") -> { val a = usb.edge(body); if (usb.loseAnswers > 0 && !body.contains("\"info\"")) { usb.loseAnswers--; MockResponse().setSocketPolicy(okhttp3.mockwebserver.SocketPolicy.DISCONNECT_AFTER_REQUEST) } else ok(a) }
            fn == "usb_key_list" -> ok(usb.list())
            fn == "usb_key_create" -> ok(usb.create(body))
            fn == "usb_key_load" -> ok(usb.load(body))
            fn == "find_user_by_yor_id" -> if (body.contains("YOR-ABC123")) ok("""[{"yor_id":"YOR-ABC123","display_name":"Sara Khalfan","self":false}]""") else ok("[]")
            path.startsWith("/functions/v1/wallet-addresses") -> { addrCreated = true; ok("""{"ok":true,"addresses":[]}""") }
            fn == "get_receive_address" -> when {
                addr == "ok" || (addr == "pending" && addrCreated) -> ok("\"TZ2nw5y4azp1wkY89kPTBqUPtRhCguWhjY\"")
                addr == "pending" -> err(400, "address_pending")
                else -> err(400, "deposit_address_unavailable")
            }
            fn == "crypto_withdraw_overview" -> ok("""{"enabled":${console.withdrawals},"kyc_required":$kycRequired,
                "networks":[{"asset":"USDT","network":"tron","fee":1},{"asset":"USDT","network":"ethereum","fee":4},{"asset":"BTC","network":"bitcoin","fee":0.0002},{"asset":"ETH","network":"ethereum","fee":0.002}],
                "balances":{"USDT":137.75,"BTC":0.0123,"ETH":0.4},
                "items":[{"id":"cw-1","reference":"OMW-22C9","asset":"ETH","network":"ethereum","address":"0x52908400098527886E0F7030069857D2E4169EE7","amount":0.1,"fee":0.002,"status":"PROCESSING","created_at":"${ago(60 * 30)}","processing_at":"${ago(60 * 29)}"}]}""")
            fn == "withdraw_overview" -> ok("""{"enabled":true,"min":10,"available":$omr,"reserved":5,"banks":[{"code":"BMUS","en":"Bank Muscat","fr":"Bank Muscat","ar":"بنك مسقط"},{"code":"NBOB","en":"National Bank of Oman","fr":"National Bank of Oman","ar":"البنك الوطني العماني"}],
                "items":[{"id":"bw-1","reference":"WD-1001","amount":5,"holder":"Amina Al Balushi","bank_name":"Bank Muscat","account_number":"0123456789","status":"PENDING","created_at":"${ago(90)}"}]}""")
            /* exactly what the real functions return (read on the server, 29/12/2026) */
            fn == "withdraw_request" -> ok("""{"ok":true,"id":"bw-2","reference":"WD-1002"}""")
            fn == "crypto_withdraw_request" -> ok("""{"ok":true,"id":"cw-2","reference":"OMW-27D4","status":"PENDING","transaction_id":"tx-cw","amount":20,"fee":1,"total":21,"asset":"USDT","network":"tron"}""")
            fn == "find_user_by_email" -> if (body.contains("sara@example.com")) ok("""[{"yor_id":"OM2210","display_name":"Sara K.","self":false}]""") else ok("[]")
            fn == "transfer_crypto" && refuseSend != null -> refuseSend!!.let { (code, why) -> err(code, why) }
            fn == "transfer_crypto" -> { sentNow = true; net.confirm(FakeNet.Op("tx-new", "OMW-25B7", "CRYPTO_TRANSFER", "USDT", "tron", "5", mine = true)); ok("""{"ok":true,"transaction_id":"tx-new","reference":"OMW-25B7","status":"CONFIRMED","amount":5,"asset":"USDT","network":"tron","receiver":{"yor_id":"OM2210","name":"Sara K."}}""") }
            path.startsWith("/api/v3/ticker/24hr") -> ok("""[
                {"symbol":"BTCUSDT","lastPrice":"91234.50","openPrice":"90000.00","highPrice":"92000","lowPrice":"89500","volume":"1","quoteVolume":"1500000000"},
                {"symbol":"ETHUSDT","lastPrice":"3050.10","openPrice":"3120.00","highPrice":"3150","lowPrice":"3010","volume":"1","quoteVolume":"800000000"},
                {"symbol":"USDCUSDT","lastPrice":"0.9998","openPrice":"0.9999","highPrice":"1","lowPrice":"0.999","volume":"1","quoteVolume":"900000000"},
                {"symbol":"SOLUSDT","lastPrice":"142.30","openPrice":"138.00","highPrice":"145","lowPrice":"137","volume":"1","quoteVolume":"300000000"},
                {"symbol":"BNBUSDT","lastPrice":"610.00","openPrice":"615.00","highPrice":"620","lowPrice":"605","volume":"1","quoteVolume":"100000000"}]""")
            path.startsWith("/api/v3/depth") -> ok("""{"lastUpdateId":1,"bids":[${(1..10).joinToString(",") { "[\"${91234.5 - it * 9}\",\"${0.1 * (it % 4 + 1)}\"]" }}],"asks":[${(1..10).joinToString(",") { "[\"${91234.5 + it * 9}\",\"${0.12 * (it % 3 + 1)}\"]" }}]}""")
            path.startsWith("/api/v3/trades") -> ok((0 until 16).joinToString(",", "[", "]") { i -> """{"id":$i,"price":"${91234.5 + (i % 5) * 3}","qty":"0.0${i % 9 + 1}","time":${1_790_000_000_000L + i * 1500},"isBuyerMaker":${i % 3 == 0}}""" })
            /* 14.5 — server-fixed quote (the Edge function), then swap_execute: PENDING, nothing credited */
            path.startsWith("/functions/v1/crypto-swap") -> if (swapOff) MockResponse().setResponseCode(404).setBody("Requested function was not found") else ok("""{"ok":true,"fee":0,"ttl_s":30,"quote":{"id":"q-1","from_asset":"USDT","from_network":"tron","to_asset":"BTC","to_network":"bitcoin","from_amount":"50","to_amount":"0.00054803","price":"0.0000109607","source":"binance:data-api.binance.vision","side":null,"usd_value":$quoteUsd,"created_at":"${ago(0)}","expires_at":"${java.time.OffsetDateTime.now().plusSeconds(30)}"}}""")
            fn == "swap_execute" -> ok("""{"ok":true,"transaction_id":"tx-swap","reference":"OMW-26C1","status":"PENDING","from_asset":"USDT","from_amount":50,"to_asset":"BTC","to_amount":0.00054803}""")
            path.startsWith("/api/v3/klines") -> if (chartOff) MockResponse().setResponseCode(503).setBody("{}") else ok(klines(path))
            else -> MockResponse().setResponseCode(404)
        }
    }
    /* the server thread appends while the test thread reads: always read a snapshot taken under the list's lock */
    fun snapshot(): List<Pair<String, String>> = synchronized(calls) { calls.toList() }
    fun called(fn: String) = snapshot().count { it.first.startsWith("/rest/v1/rpc/$fn") }
    fun bodyOf(fn: String) = snapshot().lastOrNull { it.first.startsWith("/rest/v1/rpc/$fn") }?.second
}

/** when the fake server confirmed what is confirmed */
const val CONFIRMED_AT = "2026-12-28T10:42:07+00:00"
/** the moment the fake market lives in */
const val NOW = 1_790_085_600_000L

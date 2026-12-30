package com.omwallet.core.data

import com.omwallet.core.network.OmJson
import kotlinx.serialization.json.JsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class RulesTest {
    @Test fun addresses_follow_the_server_formats() {
        assertTrue(Validation.addressOk("tron", "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t"))
        assertFalse(Validation.addressOk("tron", "0xdAC17F958D2ee523a2206206994597C13D831ec7"))
        assertTrue(Validation.addressOk("ethereum", "0xdAC17F958D2ee523a2206206994597C13D831ec7"))
        assertFalse(Validation.addressOk("ethereum", "0xdAC17F958D2ee523a2206206994597C13D831ec"))      /* 39 hex */
        assertTrue(Validation.addressOk("bitcoin", "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq"))
        assertFalse(Validation.addressOk("bitcoin", "bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdO"))      /* O is not bech32 */
        assertTrue(Validation.addressOk("solana", "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"))
        assertTrue(Validation.addressOk("xrp", "rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh"))
        assertFalse(Validation.addressOk("unknown-net", "anything"))
    }

    @Test fun amounts_are_checked_like_the_server() {
        assertEquals("1.5", Validation.parseAmount("1,5", 6)!!.toPlainString())
        assertNull(Validation.parseAmount("0", 6))
        assertNull(Validation.parseAmount("-1", 6))
        assertNull(Validation.parseAmount("1e3", 6))
        assertNull(Validation.parseAmount("1.1234567", 6))
        assertEquals(Validation.AmountError.TooManyDecimals, Validation.checkAmount("1.1234567", 6, 10.0))
        assertEquals(Validation.AmountError.Insufficient, Validation.checkAmount("9.5", 6, 10.0, fee = 1.0))
        assertEquals(Validation.AmountError.BelowMinimum, Validation.checkAmount("5", 3, 100.0, minimum = 10.0))
        assertNull(Validation.checkAmount("9", 6, 10.0, fee = 1.0))
        assertTrue(Validation.emailOk("person@example.com"))
        assertFalse(Validation.emailOk("person@example"))
    }

    /* same results as the web app's signupPhone(); every accepted value matches the server rule ^\+[0-9]{8,15}$ */
    @Test fun sign_up_phone_like_the_web_and_the_server() {
        assertEquals("+96891234567", Validation.signupPhone("+968", "9123 4567"))
        assertEquals("+96891234567", Validation.signupPhone("+968", "+968 9123 4567"))
        assertEquals("+96891234567", Validation.signupPhone("+968", "00968 91234567"))
        assertEquals("+225708091011", Validation.signupPhone("+225", "07 08 09 10 11"))      /* the leading 0 is dropped */
        assertEquals("+33612345678", Validation.signupPhone("+33", "06-12-34-56-78"))
        assertNull(Validation.signupPhone("+968", ""))
        assertNull(Validation.signupPhone("+968", "1234"))                                  /* too short */
        assertNull(Validation.signupPhone("+968", "+971 50 123 4567"))                      /* another country's code */
        assertNull(Validation.signupPhone("+968", "9123abc"))
        assertNull(Validation.signupPhone("+1", "1234567890123456"))                         /* too long */
        listOf("9123 4567", "+33 6 12 34 56 78").forEach { v ->
            listOf("+968", "+33").forEach { d -> Validation.signupPhone(d, v)?.let { assertTrue(it, Regex("^\\+[0-9]{8,15}$").matches(it)) } }
        }
        assertEquals("OM", Countries.all.first().iso); assertEquals(15, Countries.all.size)
    }

    @Test fun honest_status_wording() {
        assertEquals(Stage.Pending, Status.internal("PENDING"))
        assertEquals(Stage.Done, Status.internal("CONFIRMED"))
        assertEquals(Stage.Failed, Status.internal("REJECTED"))
        assertEquals(Stage.Approved, Status.cryptoWithdrawal("PROCESSING"))
        assertEquals(Stage.Done, Status.cryptoWithdrawal("COMPLETED"))
        assertEquals(Stage.Approved, Status.bankWithdrawal("APPROVED"))
        assertEquals(Stage.Done, Status.bankWithdrawal("PAID"))
    }

    @Test fun formats_always_show_the_sign_and_never_invent() {
        assertEquals("+1.25%", Fmt.pct(1.25))
        assertEquals("−0.50%", Fmt.pct(-0.5))
        assertEquals("—", Fmt.pct(null))
        assertEquals("—", Fmt.money(null))
        assertEquals("$64,000.50", Fmt.money(64000.5)); assertEquals("nothing is $0.00, as on the site", "$0.00", Fmt.money(0.0)); assertEquals("$0.0123", Fmt.money(0.0123)); assertEquals("$0.000045", Fmt.money(0.000045))
        assertEquals("1.000 OMR", Fmt.money(2.6008, DisplayCurrency.OMR))
        assertEquals("0.5 BTC", Fmt.qty(0.5, "BTC"))
        /* a decimal that a computer keeps a hair below itself is still written as it is */
        assertEquals("0.29 BTC", Fmt.qty(0.29, "BTC")); assertEquals("0.07 ETH", Fmt.qty(0.07, "ETH")); assertEquals("1,005.55 USDT", Fmt.qty(1005.55, "USDT"))
        /* an exact figure is written whole, without the zeros the server keeps */
        assertEquals("1,234.00000001 BTC", Fmt.exact(java.math.BigDecimal("1234.00000001"), "BTC")); assertEquals("40 USDT", Fmt.exact(java.math.BigDecimal("40.00000000"), "USDT")); assertEquals("0 USDT", Fmt.exact(java.math.BigDecimal("0E-8"), "USDT"))
        assertEquals("••••••", Fmt.masked("$1.00", true))
    }

    @Test fun explorer_links_only_for_real_hashes() {
        assertEquals("https://tronscan.org/#/transaction/" + "a".repeat(64), Catalog.explorerUrl("tron", "a".repeat(64)))
        assertNull(Catalog.explorerUrl("tron", "not a hash"))
        assertNull(Catalog.explorerUrl("nope", "a".repeat(64)))
    }

    @Test fun parse_my_transactions_row() {
        val row = OmJson.parseToJsonElement(
            """{"id":"7b0c","reference":"OMW-1","kind":"CRYPTO_TRANSFER","direction":"OUT","asset":"USDT","network":"tron","amount":"12.5","fee":"0","total":"12.5",
               "status":"PENDING","note":null,"meta":{"confirm":"ADMIN"},"counterparty_yor_id":"OM123","counterparty_name":"Sara K.","created_at":"2026-11-22T10:15:00.123+00:00"}""",
        ) as JsonObject
        val t = Parse.tx(row)
        assertEquals(Direction.OUT, t.direction)
        assertTrue(t.adminConfirm)
        assertEquals(12.5, t.amount, 0.0)
        assertEquals(Stage.Pending, Status.tx(t))
        assertEquals(1795342500123L, t.createdAt)
        val cfa = Parse.tx(OmJson.parseToJsonElement("""{"id":"x","kind":"FIAT_TRANSFER","asset":"XOF","amount":"5000","status":"CONFIRMED","created_at":"2025-01-01 10:00:00+00"}""") as JsonObject)
        assertTrue(cfa.isLegacyCfa)
        assertTrue(cfa.createdAt > 0)
    }

    @Test fun parse_admin_list_item() {
        val o = OmJson.parseToJsonElement(
            """{"id":"t1","reference":"OMW-9","kind":"CRYPTO_TRANSFER","asset":"BTC","network":"bitcoin","amount":0.01,"status":"PENDING","created_at":"2026-11-22T10:00:00+00:00",
               "sender":{"name":"A B","yor_id":"OM1"},"receiver":{"name":"C D","yor_id":"OM2","has_email":true},"email":null}""",
        ) as JsonObject
        val a = Parse.adminTx(o)
        assertEquals("A B", a.senderName); assertEquals("C D", a.receiverName); assertTrue(a.receiverHasEmail); assertNull(a.emailStatus)
    }

    /* 16.0.0 — whatever the keyboard writes becomes one plain amount: Arabic digits and separators, a comma for a point, never two points, never a letter */
    @Test fun what_is_typed_becomes_a_plain_amount() {
        listOf("12.5" to "12.5", "1,5" to "1.5", "\u0661\u0662\u066B\u0665" to "12.5", "1.2." to "1.2", "1.2.3" to "1.23", "." to "0.", "007" to "7", "0.5" to "0.5", "abc" to "", "5 USDT" to "5",
            "0.123456789" to "0.12345678", "1,234.56" to "1234.56", "1.234,56" to "1234.56", "1,234,567" to "1234567", "-3" to "3").forEach { (typed, amount) -> assertEquals(typed, amount, Validation.typed(typed)) }
    }

    /* « Max » writes everything there is, never a crumb more than the balance, and never a figure the field would refuse */
    @Test fun the_whole_balance_is_written_as_it_can_be_sent() {
        listOf(Triple(137.75, 6, "137.75"), Triple(0.0123, 8, "0.0123"), Triple(0.1 + 0.2, 6, "0.3"), Triple(1234567.5, 2, "1234567.5"), Triple(0.00000001, 8, "0.00000001"), Triple(100.0, 6, "100"), Triple(1.23456789, 6, "1.234567"), Triple(0.0, 6, "")).forEach { (v, dp, t) ->
            assertEquals(t, Fmt.whole(v, dp)); if (t.isNotEmpty()) assertNull("$t is refused", Validation.checkAmount(t, dp, v))
        }
    }

    /* owner's rule (16.4.0): the 6-digit code only above 500 dollars, with a margin of 2 % under it for the rate; a value nobody knows always asks */
    @Test fun the_code_is_only_asked_above_500_dollars() {
        assertTrue(CodeRule.asked(null)); assertTrue(CodeRule.asked(Double.NaN)); assertTrue(CodeRule.asked(490.01)); assertTrue(CodeRule.asked(5000.0))
        assertFalse(CodeRule.asked(490.0)); assertFalse(CodeRule.asked(50.0))
        assertEquals(260.08, CodeRule.usdOfOmr(100.0), 1e-6)
    }
}

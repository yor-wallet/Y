package com.omwallet.core.data

import com.omwallet.core.network.OmJson
import kotlinx.serialization.json.JsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/* 16.0.0 — a receipt says what the server recorded and nothing else: a line without data is not drawn, a figure is never rounded, a name of somebody else is hidden.
   Every row below has the exact shape of a real one (read on the server on 29/12/2026); names, numbers and amounts are invented. */
class ReceiptTest {
    private val now = 1_798_545_600_000L                                  /* 29/12/2026 12:00 UTC */
    private fun row(kind: String, meta: String = "{}", dir: String = "OUT", asset: String = "OMR", amount: String = "10", fee: String = "0", total: String = amount, status: String = "CONFIRMED", net: String? = null, who: String? = null, id: String? = null, at: String = "2026-12-29T09:00:00+00:00") =
        Parse.tx(OmJson.parseToJsonElement("""{"id":"t-1","reference":"YOR-TX100001","kind":"$kind","direction":"$dir","asset":"$asset","network":${net?.let { "\"$it\"" }},"amount":$amount,"fee":$fee,"total":$total,"status":"$status","note":null,"meta":$meta,"counterparty_yor_id":${id?.let { "\"$it\"" }},"counterparty_name":${who?.let { "\"$it\"" }},"created_at":"$at"}""") as JsonObject)
    private fun receipt(t: Tx, price: Double? = null, reason: String? = null) = Receipt.of(t, now, reason) { price }
    private fun Receipt.says(l: ReceiptLine) = rows.firstOrNull { it.line == l }?.value
    private fun Receipt.lines() = rows.map { it.line }

    @Test fun a_send_between_members_names_the_hidden_recipient_and_its_free_fee() {
        val r = receipt(row("CRYPTO_TRANSFER", """{"confirm":"AUTO","confirmedAt":"2026-12-29T09:00:01Z"}""", asset = "USDT", amount = "12.5", net = "tron", who = "Sara Khalfan", id = "YOR-ABC123"))
        assertEquals(ReceiptKind.Send, r.kind); assertEquals(ReceiptState.Done, r.state); assertFalse(r.incoming)
        assertEquals("12.50", r.amount); assertEquals("USDT", r.asset); assertEquals("$12.50", r.usd); assertEquals("FRD-TX100001", r.reference)
        assertEquals(listOf(ReceiptLine.Type, ReceiptLine.Date, ReceiptLine.Recipient, ReceiptLine.Fee), r.lines())
        assertEquals("Sar###lfan", r.says(ReceiptLine.Recipient)); assertEquals("FRD-ABC123", r.rows[2].sub); assertNull("free: the words are the screen's", r.says(ReceiptLine.Fee))
    }

    @Test fun what_comes_in_says_from_whom_and_never_invents_a_value_in_dollars() {
        val old = "2026-12-20T09:00:00+00:00"
        val r = receipt(row("CRYPTO_TRANSFER", """{"confirm":"AUTO"}""", dir = "IN", asset = "BTC", amount = "0.002", net = "bitcoin", who = "Yusuf Rahman", id = "YOR-YR1", at = old), price = 90000.0)
        assertEquals(ReceiptKind.In, r.kind); assertTrue(r.incoming); assertEquals("0.00200", r.amount); assertNull("today's price says nothing of a nine days old operation", r.usd)
        assertEquals("Yus###hman", r.says(ReceiptLine.Source)); assertEquals("FRD-YR1", r.rows.last().sub)
        val today = receipt(row("CRYPTO_TRANSFER", dir = "IN", asset = "BTC", amount = "0.002"), price = 90000.0); assertEquals("$180.00", today.usd)
        assertNull("no price, no value", receipt(row("CRYPTO_TRANSFER", dir = "IN", asset = "BTC", amount = "0.002")).usd)
    }

    @Test fun a_deposit_or_a_welcome_gift_comes_from_amvora_not_from_a_person() {
        val d = receipt(row("ADMIN_DEPOSIT", "null", dir = "IN", amount = "100", who = "Live X Digitale"))
        assertEquals("100.000", d.amount); assertNull("a rial receipt has no value in dollars", d.usd); assertEquals("Amvora", d.says(ReceiptLine.Source))
        assertEquals("Amvora", receipt(row("SIGNUP_BONUS", """{"reward":1,"source":"x"}""", dir = "IN", who = "Live X Digitale")).says(ReceiptLine.Source))
    }

    @Test fun an_exchange_shows_both_sides_and_the_price_it_was_made_at() {
        val r = receipt(row("CRYPTO_SWAP", """{"confirm":"AUTO","swap":{"from_asset":"USDT","from_amount":2384.1,"to_asset":"BTC","to_amount":0.02512,"price":0.00001053648756,"usd_value":2384.1}}""", asset = "USDT", amount = "2384.1"))
        assertEquals(ReceiptKind.Swap, r.kind); assertTrue("what one receives", r.incoming); assertEquals("0.02512", r.amount); assertEquals("BTC", r.asset)
        assertEquals("2,384.10 USDT", r.pay); assertEquals("$2,384.10", r.usd)
        assertEquals("1 BTC = 94,908.29 USDT", r.says(ReceiptLine.Price)); assertEquals(listOf(ReceiptLine.Type, ReceiptLine.Date, ReceiptLine.Price, ReceiptLine.Fee), r.lines())
    }

    @Test fun the_first_exchanges_purchases_and_sales_keep_their_own_figures() {
        val rial = receipt(row("CRYPTO_SWAP", """{"flow":"ADMIN_DIRECT","confirm":"ADMIN","from":"OMR","fromNetwork":null,"to":"USDT","toAmount":260.08,"toNetwork":"tron","rate":2.6008}""", asset = "OMR", amount = "100"))
        assertEquals("260.08", rial.amount); assertEquals("USDT", rial.asset); assertEquals("100.000 OMR", rial.pay); assertEquals("1 OMR = 2.60 USDT", rial.says(ReceiptLine.Price))
        /* before the fee: what is received = (amount - fee) x rate */
        val first = receipt(row("CRYPTO_SWAP", """{"toAsset":"USDT","destinationAmount":94.248,"rate":1904,"feeCurrency":"ETH"}""", asset = "ETH", amount = "0.05", fee = "0.0005", total = "0.05"))
        assertEquals("94.248", first.amount); assertEquals("0.0500 ETH", first.pay); assertEquals("0.0005 ETH", first.says(ReceiptLine.Fee)); assertEquals("1 ETH = 1,904.00 USDT", first.says(ReceiptLine.Price))
        /* a purchase: rials paid = amount x rate + fee ; a sale: rials received = amount x rate - fee */
        val buy = receipt(row("CRYPTO_BUY", """{"fiatAmount":40.4,"fiatCurrency":"OMR","rate":0.4,"feeCurrency":"OMR"}""", dir = "IN", asset = "USDT", amount = "100", fee = "0.4", total = "40.4", net = "tron"))
        assertEquals(ReceiptKind.Swap, buy.kind); assertEquals("100.00", buy.amount); assertEquals("40.400 OMR", buy.pay); assertEquals("the fee was taken in rials", "0.400 OMR", buy.says(ReceiptLine.Fee)); assertEquals("1 OMR = 2.50 USDT", buy.says(ReceiptLine.Price))
        val sell = receipt(row("CRYPTO_SELL", """{"fiatReceived":39.64,"fiatCurrency":"OMR","rate":0.4,"feeCurrency":"OMR"}""", asset = "USDT", amount = "100", fee = "0.36", total = "39.64"))
        assertEquals("39.640", sell.amount); assertEquals("OMR", sell.asset); assertEquals("100.00 USDT", sell.pay); assertEquals("1 OMR = 2.50 USDT", sell.says(ReceiptLine.Price))
    }

    @Test fun a_withdrawal_to_an_address_shows_the_address_the_network_fee_and_the_proof_when_there_is_one() {
        val hash = "9f2c4a7e1b3d5f60718293a4b5c6d7e8f9012a3b4c5d6e7f8091a2b3c4d5e6f7"; val to = "TKpaFAEHfUHxSuU3o6zVBaJzWnsEgLxVnb"
        fun w(status: String, more: String = "") = receipt(row("CRYPTO_SEND", """{"flow":"CRYPTO_WITHDRAWAL","payout":"MANUAL","address":"$to","networkFee":1$more}""", asset = "USDT", amount = "20", fee = "1", total = "21", net = "tron", status = status))
        val r = w("COMPLETED", ""","tx_hash":"$hash"""")
        assertEquals(ReceiptKind.Out, r.kind); assertEquals(ReceiptState.Done, r.state)
        assertEquals(listOf(ReceiptLine.Type, ReceiptLine.Date, ReceiptLine.Network, ReceiptLine.To, ReceiptLine.NetFee, ReceiptLine.Total, ReceiptLine.Hash), r.lines())
        assertEquals("TRON (TRC20)", r.says(ReceiptLine.Network)); assertEquals("TKpaFA…xVnb", r.says(ReceiptLine.To)); assertEquals(to, r.rows.first { it.line == ReceiptLine.To }.copy)
        assertEquals("1.00 USDT", r.says(ReceiptLine.NetFee)); assertEquals("21.00 USDT", r.says(ReceiptLine.Total)); assertEquals(hash, r.rows.last().copy)
        assertEquals(ReceiptState.Wait, w("PROCESSING").state); assertFalse("no proof yet, no line", ReceiptLine.Hash in w("PROCESSING").lines())
    }

    @Test fun credit_a_bill_a_card_and_a_transfer_have_their_own_lines() {
        val t = receipt(row("CREDIT_TOPUP", """{"confirm":"ADMIN","topup":{"operator":"OMANTEL","operatorName":"Omantel","phone":"+96891234567","tid":"872607981207311333"}}""", amount = "0.1"))
        assertEquals(ReceiptKind.Topup, t.kind); assertEquals("0.100", t.amount); assertEquals("Omantel", t.says(ReceiptLine.Operator)); assertEquals("+968 9123 4567", t.says(ReceiptLine.Number)); assertEquals("872607981207311333", t.says(ReceiptLine.Tid))
        assertNull("no copy button on the number of the operation", t.rows.first { it.line == ReceiptLine.Tid }.copy)
        val b = receipt(row("FIAT_EXTERNAL", """{"flow":"ADMIN_BILL","operator":"AWASR","accountRef":"10012345","recipientName":"Salim Al Harthy","billType":"FIBRE"}""", amount = "25"))
        assertEquals(ReceiptKind.Bill, b.kind); assertEquals("Awasr", b.says(ReceiptLine.Operator)); assertEquals("10012345", b.says(ReceiptLine.Number)); assertEquals(4, b.rows.size)
        val g = receipt(row("FIAT_EXTERNAL", """{"flow":"SERVICE","serviceKind":"GIFT_CARD","serviceName":"Likecard","detail":"iTunes 10"}"""))
        assertEquals(ReceiptKind.Gift, g.kind); assertEquals("Likecard", g.says(ReceiptLine.Service)); assertEquals("iTunes 10", g.says(ReceiptLine.Card))
        val m = receipt(row("FIAT_EXTERNAL", """{"flow":"ADMIN_DIRECT","channel":"NUMBER","phone":"96892345678","recipientName":"Salim Al Harthy","bankName":"Bank Muscat","tid":"5512"}""", amount = "25.5"))
        assertEquals(ReceiptKind.Transfer, m.kind); assertEquals("25.500", m.amount); assertEquals("Sal###rthy", m.says(ReceiptLine.Beneficiary)); assertEquals("+968 9234 5678", m.says(ReceiptLine.Number)); assertEquals("Bank Muscat", m.says(ReceiptLine.Service))
    }

    @Test fun an_old_transfer_hides_the_name_and_shows_its_total_with_the_fee() {
        val r = receipt(row("FIAT_EXTERNAL", """{"beneficiary":{"name":"Moussa Traore","firstName":"Moussa","lastName":"Traore","country":"CI","phone":"+2250708091011"},"provider":"Wave","rate":1450,"vat":0.05}""", amount = "20", fee = "0.5", total = "20.55"))
        assertEquals(ReceiptKind.Transfer, r.kind); assertEquals("Mou###aore", r.says(ReceiptLine.Beneficiary)); assertEquals("+2250708091011", r.says(ReceiptLine.Number)!!.replace(" ", "")); assertEquals("Wave", r.says(ReceiptLine.Service))
        assertEquals("the fee and its tax: what was taken on top", "0.550 OMR", r.says(ReceiptLine.Fee)); assertEquals("20.550 OMR", r.says(ReceiptLine.Total))
        assertTrue("nothing taken on top: neither fee nor total", receipt(row("FIAT_EXTERNAL", """{"beneficiary":{"name":"Moussa Traore"}}""")).lines().none { it == ReceiptLine.Fee || it == ReceiptLine.Total })
    }

    @Test fun a_withdrawal_to_a_bank_says_which_account_without_writing_it_whole() {
        val r = receipt(row("BANK_WITHDRAWAL", """{"bankName":"Bank Muscat","recipientName":"Amina Al Balushi","account":"OM810180000001299123456"}""", amount = "50", who = "Live X Digitale"))
        assertEquals(ReceiptKind.Bank, r.kind); assertEquals("Bank Muscat", r.says(ReceiptLine.Bank)); assertEquals("OM81 •••• •••• 3456", r.says(ReceiptLine.Account)); assertEquals("50.000 OMR", r.says(ReceiptLine.Total))
        assertEquals("only what is known", listOf(ReceiptLine.Type, ReceiptLine.Date, ReceiptLine.Fee, ReceiptLine.Total), receipt(row("BANK_WITHDRAWAL", amount = "50")).lines())
    }

    @Test fun the_usb_key_is_named_not_a_person() {
        val r = receipt(row("VAULT_IN", """{"flow":"USB_KEY","usbLabel":"Coffre de voyage"}""", asset = "USDT", amount = "5"))
        assertEquals(ReceiptKind.Send, r.kind); assertEquals("Coffre de voyage", r.says(ReceiptLine.Recipient)); assertTrue(r.rows.first { it.line == ReceiptLine.Recipient }.key)
        val back = receipt(row("VAULT_OUT", """{"flow":"USB_KEY","usbLabel":"Coffre de voyage"}""", dir = "IN", asset = "USDT", amount = "5")); assertEquals(ReceiptKind.In, back.kind); assertTrue(back.rows.last().key)
    }

    @Test fun a_refusal_says_why_only_when_the_server_said_why() {
        val t = row("CRYPTO_TRANSFER", asset = "USDT", status = "REJECTED", who = "Sara Khalfan")
        val r = receipt(t, reason = "Compte du destinataire bloqué"); assertEquals(ReceiptState.No, r.state); assertEquals("Compte du destinataire bloqué", r.says(ReceiptLine.Reason))
        assertFalse(ReceiptLine.Reason in receipt(t).lines()); assertFalse("a reason only explains a refusal", ReceiptLine.Reason in receipt(row("CRYPTO_TRANSFER", asset = "USDT"), reason = "x").lines())
        listOf("FAILED", "DECLINED", "CANCELED", "CANCELLED", "EXPIRED", "ERROR", "REFUNDED", "REVERSED").forEach { assertEquals(it, ReceiptState.No, receipt(row("CRYPTO_TRANSFER", asset = "USDT", status = it)).state) }
        listOf("PENDING", "PROCESSING", "APPROVED", "ANYTHING_NEW").forEach { assertEquals(it, ReceiptState.Wait, receipt(row("CRYPTO_TRANSFER", asset = "USDT", status = it)).state) }
        listOf("CONFIRMED", "SUCCESS", "COMPLETED", "PAID").forEach { assertEquals(it, ReceiptState.Done, receipt(row("CRYPTO_TRANSFER", asset = "USDT", status = it)).state) }
        assertTrue("taken back by the person themselves: that is not a refusal", receipt(row("CRYPTO_TRANSFER", asset = "USDT", status = "CANCELLED")).cancelled)
    }

    @Test fun a_figure_is_written_whole_never_rounded() {
        assertEquals("0.12345678", receipt(row("CRYPTO_TRANSFER", asset = "BTC", amount = "0.12345678")).amount); assertEquals("1,234,567.891234", receipt(row("CRYPTO_TRANSFER", asset = "USDT", amount = "1234567.891234")).amount)
        assertEquals("0.00000001", receipt(row("CRYPTO_TRANSFER", asset = "BTC", amount = "0.00000001")).amount); assertEquals("3.0000", receipt(row("CRYPTO_TRANSFER", asset = "ETH", amount = "3")).amount)
    }

    @Test fun a_phone_number_reads_like_a_phone_number() {
        assertEquals("+968 7266 8470", Names.phone("96872668470")); assertEquals("+968 7266 8470", Names.phone("+968 72668470")); assertEquals("a number of eight digits is a number of Oman", "+968 7266 8470", Names.phone("72668470"))
        assertEquals("not a number: as it is", "10012345-A", Names.phone("10012345-A"))
    }
}

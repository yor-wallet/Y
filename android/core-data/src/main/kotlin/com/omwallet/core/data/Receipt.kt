package com.omwallet.core.data

import java.math.BigDecimal

/* 16.0.0 — the receipt of an operation, with the same rules as the site (rcOperation in js/screens/receipt.js): what the server recorded, and nothing else.
   A line without data is not drawn, a figure is never rounded, no balance ever appears. Where only words are said (« Free », the type, the date), `value` is null: the words are the screen's. */
enum class ReceiptKind { Swap, Send, Bank, Out, Topup, Transfer, Bill, Gift, In }
enum class ReceiptState { Wait, Done, No }
enum class ReceiptLine { Type, Date, Price, Recipient, Bank, Operator, Beneficiary, Number, Account, Service, Card, Network, To, Fee, NetFee, Total, Hash, Tid, Source, Reason }
/** [sub]: the smaller text beside the value; [copy]: the whole text to copy; [key]: a USB key, not a person. */
data class ReceiptRow(val line: ReceiptLine, val value: String? = null, val sub: String? = null, val copy: String? = null, val key: Boolean = false)

data class Receipt(
    val id: String, val reference: String, val type: OpType, val kind: ReceiptKind, val state: ReceiptState, val cancelled: Boolean, val incoming: Boolean,
    val amount: String, val asset: String, val pay: String?, val payAsset: String?, val usd: String?, val at: Long, val network: String?, val hash: String?, val rows: List<ReceiptRow>,
) {
    /* what the code of the receipt opens: the same receipt, on the site, for the person whose operation it is */
    val link: String get() = SecurityRepository.SITE + "#/receipt/" + reference

    companion object {
        /* the price of today says nothing of an operation older than this */
        private const val FRESH = 48 * 3_600_000L

        fun of(t: Tx, now: Long = System.currentTimeMillis(), reason: String? = null, price: (String) -> Double?): Receipt {
            val x = t.extra; val sw = x.swap; val asset = t.asset?.uppercase().orEmpty(); val stage = Status.tx(t)
            val state = when (stage) { Stage.Done -> ReceiptState.Done; Stage.Failed, Stage.Cancelled -> ReceiptState.No; else -> ReceiptState.Wait }
            val kind = when {
                sw != null -> ReceiptKind.Swap
                t.type == OpType.CryptoWithdrawal || t.type == OpType.CryptoSend && t.address != null -> ReceiptKind.Out
                t.type == OpType.BankWithdrawal || t.type == OpType.CryptoToBank -> ReceiptKind.Bank
                t.type == OpType.Topup -> ReceiptKind.Topup
                t.direction == Direction.IN -> ReceiptKind.In
                t.type == OpType.Bill -> ReceiptKind.Bill
                t.type == OpType.GiftCard -> ReceiptKind.Gift
                t.type == OpType.CryptoTransfer || t.type == OpType.CryptoSend || t.type == OpType.UsbLoad || t.type == OpType.UsbSpend -> ReceiptKind.Send
                else -> ReceiptKind.Transfer
            }
            val id = Names.shownId(t.counterpartyId).takeIf { it.isNotEmpty() && t.counterpartyName != Names.HOUSE }
            val who = x.usbLabel?.takeIf { t.type == OpType.UsbLoad || t.type == OpType.UsbRestore }?.let { ReceiptRow(ReceiptLine.Recipient, it, key = true) }
                ?: (t.counterpartyName ?: id)?.let { ReceiptRow(ReceiptLine.Recipient, it, sub = id.takeIf { _ -> t.counterpartyName != null }) }
            val paid = x.feeAsset?.uppercase() ?: sw?.fromAsset ?: asset
            fun fee(line: ReceiptLine, v: BigDecimal = dec(t.fee)) = ReceiptRow(line, if (v.signum() > 0) Fmt.full(v, paid) + " " + paid else null)
            val rows = buildList {
                add(ReceiptRow(ReceiptLine.Type)); add(ReceiptRow(ReceiptLine.Date))
                fun line(l: ReceiptLine, v: String?, copy: String? = null) { if (!v.isNullOrBlank()) add(ReceiptRow(l, v, copy = copy)) }
                when (kind) {
                    ReceiptKind.Swap -> { line(ReceiptLine.Price, priceLine(sw!!)); add(fee(ReceiptLine.Fee)) }
                    ReceiptKind.Send -> { who?.let(::add); add(fee(ReceiptLine.Fee)) }
                    ReceiptKind.Out -> {
                        line(ReceiptLine.Network, networkName(t.network)); line(ReceiptLine.To, t.address?.let(::short), t.address); add(fee(ReceiptLine.NetFee))
                        line(ReceiptLine.Total, Fmt.full(dec(t.total), asset) + " " + asset); line(ReceiptLine.Hash, x.hash?.let(::short), x.hash)
                    }
                    ReceiptKind.Bank -> {
                        line(ReceiptLine.Bank, x.bank); line(ReceiptLine.Beneficiary, x.person); line(ReceiptLine.Account, x.account?.let(::account)); add(fee(ReceiptLine.Fee))
                        line(ReceiptLine.Total, Fmt.full(dec(t.total), asset) + " " + asset)
                    }
                    ReceiptKind.Topup -> { line(ReceiptLine.Operator, operator(x.operator)); line(ReceiptLine.Number, x.phone?.let(Names::phone)); line(ReceiptLine.Tid, x.tid) }
                    ReceiptKind.Bill -> { line(ReceiptLine.Operator, operator(x.operator ?: x.serviceName)); line(ReceiptLine.Number, x.phone?.let(Names::phone) ?: x.account) }
                    ReceiptKind.Gift -> { line(ReceiptLine.Service, x.serviceName); line(ReceiptLine.Card, x.detail) }
                    ReceiptKind.Transfer -> {
                        /* a transfer between two accounts names the other member; a transfer to a bank or a number names who the server wrote (its two sides are the same account) */
                        if (x.person != null) line(ReceiptLine.Beneficiary, x.person) else if (t.type == OpType.WalletTransfer) who?.let { add(it.copy(line = ReceiptLine.Beneficiary)) }
                        line(ReceiptLine.Number, x.phone?.let(Names::phone) ?: x.account); line(ReceiptLine.Service, x.bank ?: x.serviceName)
                        val over = dec(t.total) - dec(t.amount)                /* the fee and its tax */
                        if (over.signum() > 0) { add(fee(ReceiptLine.Fee, over)); line(ReceiptLine.Total, Fmt.full(dec(t.total), asset) + " " + asset) }
                    }
                    ReceiptKind.In -> who?.let { add(it.copy(line = ReceiptLine.Source)) }
                }
                if (state == ReceiptState.No) line(ReceiptLine.Reason, reason?.trim())
            }
            val at = t.createdAt
            fun usd(v: Double, sym: String): Double? = when { sym == "USDT" || sym == "USDC" -> v; Catalog.asset(sym) == null || at > 0 && now - at > FRESH -> null; else -> price(sym)?.takeIf { it > 0 }?.times(v) }
            val worth = if (sw != null) sw.usd.takeIf { it > 0 } ?: usd(sw.fromAmount, sw.fromAsset) else usd(t.amount, asset)
            return Receipt(t.id, Names.shownId(t.reference), t.type, kind, state, stage == Stage.Cancelled, kind == ReceiptKind.Swap || kind == ReceiptKind.In,
                Fmt.full(dec(sw?.toAmount ?: t.amount), sw?.toAsset ?: asset), sw?.toAsset ?: asset, sw?.let { Fmt.full(dec(it.fromAmount), it.fromAsset) + " " + it.fromAsset }, sw?.fromAsset,
                worth?.let { Fmt.money(it) }, at, t.network, x.hash, rows)
        }

        private fun dec(v: Double): BigDecimal = if (v.isFinite()) BigDecimal.valueOf(v) else BigDecimal.ZERO

        /* « 1 BTC = 94,908.29 USDT »: always the side that reads best, never « 1 USDT = 0.0000105 BTC » */
        internal fun priceLine(s: TxSwap): String? {
            val p = if (s.price > 0) s.price else if (s.fromAmount > 0 && s.toAmount > 0) s.toAmount / s.fromAmount else return null
            val one = if (p >= 1) s.fromAsset else s.toAsset; val other = if (p >= 1) s.toAsset else s.fromAsset
            return "1 $one = ${Fmt.rate(if (p >= 1) p else 1 / p, other)} $other"
        }
        private fun networkName(id: String?): String? = Catalog.network(id)?.let { it.name + " (" + it.std + ")" } ?: id
        /* an address, a proof: the first six and the last four, the whole is in `copy` */
        internal fun short(v: String): String = if (v.length <= 14) v else v.take(6) + "…" + v.takeLast(4)
        /* an account is never written whole; one already masked by the server stays as it is */
        internal fun account(v: String): String { val c = v.replace(" ", ""); return if (c.any { it in "*#•" } || c.length <= 4) v else if (c.length >= 12) c.take(4) + " •••• •••• " + c.takeLast(4) else "•••• " + c.takeLast(4) }
        private fun operator(v: String?): String? = v?.let { n -> listOf("Omantel", "Ooredoo", "Vodafone", "Awasr").firstOrNull { it.equals(n, true) } ?: n }
    }
}

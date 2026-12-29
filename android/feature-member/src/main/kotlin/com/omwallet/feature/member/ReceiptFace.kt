package com.omwallet.feature.member

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.stringResource
import com.omwallet.core.data.OpType
import com.omwallet.core.data.Receipt
import com.omwallet.core.data.ReceiptKind
import com.omwallet.core.data.ReceiptLine
import com.omwallet.core.data.ReceiptState
import com.omwallet.core.ui.R
import com.omwallet.core.ui.dateTime
import com.omwallet.core.ui.typeTitle
import java.math.BigDecimal
import java.math.RoundingMode

/** One line in the person's language. [sub]: the smaller text beside the value; [copy]: the whole text to copy; [proof]: an address or a proof, written in fixed-width letters. */
data class FaceLine(val line: ReceiptLine, val label: String, val value: String, val sub: String? = null, val copy: String? = null, val proof: Boolean = false)

/* 16.0.0 — everything a receipt says, already in the person's language. The page and the picture are both written from it, so they cannot say two different things. */
data class ReceiptFace(
    val state: ReceiptState, val title: String, val sign: String, val figure: String, val asset: String, val usd: String?, val pay: String?, val got: String?, val payLabel: String, val getLabel: String,
    val details: String, val lines: List<FaceLine>, val seal: String, val sealBody: String, val reference: String, val referenceLabel: String, val date: String, val link: String, val rtl: Boolean,
) {
    /* the words that go with the picture; each figure on its own line, so that no reading direction can mix them */
    val message: String get() = listOf("Amvora — $title", "$sign$figure $asset", "$referenceLabel : $reference", date).joinToString("\n")
    val file: String get() = "recu-" + reference.replace(Regex("[^A-Za-z0-9-]"), "") + ".png"
}

private val TITLES = mapOf(
    ReceiptKind.Swap to listOf(R.string.rc_swap_wait, R.string.rc_swap_done, R.string.rc_swap_no), ReceiptKind.Send to listOf(R.string.rc_send_wait, R.string.rc_send_done, R.string.rc_send_no),
    ReceiptKind.Bank to listOf(R.string.rc_bank_wait, R.string.rc_bank_done, R.string.rc_bank_no), ReceiptKind.Out to listOf(R.string.rc_out_wait, R.string.rc_out_done, R.string.rc_out_no),
    ReceiptKind.Topup to listOf(R.string.rc_topup_wait, R.string.rc_topup_done, R.string.rc_topup_no), ReceiptKind.Transfer to listOf(R.string.rc_transfer_wait, R.string.rc_transfer_done, R.string.rc_transfer_no),
    ReceiptKind.Bill to listOf(R.string.rc_bill_wait, R.string.rc_bill_done, R.string.rc_bill_no), ReceiptKind.Gift to listOf(R.string.rc_gift_wait, R.string.rc_gift_done, R.string.rc_gift_no),
    ReceiptKind.In to listOf(R.string.rc_in_wait, R.string.rc_in_done, R.string.rc_in_no),
)
private val LABELS = mapOf(
    ReceiptLine.Type to R.string.td_type, ReceiptLine.Date to R.string.detail_date, ReceiptLine.Price to R.string.rc_price, ReceiptLine.Recipient to R.string.rc_to, ReceiptLine.Bank to R.string.rc_bank,
    ReceiptLine.Operator to R.string.rc_operator, ReceiptLine.Beneficiary to R.string.rc_ben, ReceiptLine.Number to R.string.rc_number, ReceiptLine.Account to R.string.rc_iban, ReceiptLine.Service to R.string.rc_service,
    ReceiptLine.Card to R.string.rc_card, ReceiptLine.Network to R.string.detail_network, ReceiptLine.To to R.string.rc_dest, ReceiptLine.Fee to R.string.detail_fee, ReceiptLine.NetFee to R.string.rc_netfee,
    ReceiptLine.Total to R.string.rc_total, ReceiptLine.Hash to R.string.rc_hash, ReceiptLine.Tid to R.string.rc_tid, ReceiptLine.Source to R.string.rc_source, ReceiptLine.Reason to R.string.rc_reason,
)

@Composable
fun rememberFace(r: Receipt): ReceiptFace {
    val rtl = LocalConfiguration.current.layoutDirection == android.view.View.LAYOUT_DIRECTION_RTL
    val title = stringResource(if (r.cancelled) R.string.st_cancelled else TITLES.getValue(r.kind)[when (r.state) { ReceiptState.Wait -> 0; ReceiptState.Done -> 1; ReceiptState.No -> 2 }])
    val lines = r.rows.map { row ->
        val value = row.value ?: when (row.line) { ReceiptLine.Type -> typeTitle(r.type); ReceiptLine.Date -> dateTime(r.at); else -> stringResource(R.string.rc_free) }
        FaceLine(row.line, stringResource(LABELS.getValue(row.line)), value, row.sub, row.copy, proof = row.line == ReceiptLine.To || row.line == ReceiptLine.Hash)
    }
    val out = r.type != OpType.Bonus && !r.incoming
    val face = ReceiptFace(
        r.state, title, if (out) "−" else "+", r.amount, r.asset, r.usd, r.pay, r.pay?.let { r.amount + " " + r.asset }, stringResource(R.string.tr_pay), stringResource(R.string.tr_get),
        stringResource(R.string.rc_details), lines, stringResource(R.string.rc_seal), stringResource(R.string.rc_seal_b), r.reference, stringResource(R.string.detail_reference), dateTime(r.at), r.link, rtl,
    )
    return remember(face) { face }
}

/* the same figure on its way up: same number of decimals, same separators; at the end, exactly the figure the server gave */
fun rising(figure: String, part: Float): String {
    if (part >= 1f) return figure
    val end = figure.replace(",", "").toBigDecimalOrNull() ?: return figure
    return String.format(java.util.Locale.US, "%,.${maxOf(end.scale(), 0)}f", end.multiply(BigDecimal.valueOf(part.coerceAtLeast(0f).toDouble())).setScale(maxOf(end.scale(), 0), RoundingMode.DOWN))
}

/* the small marks of the lines, the site's own strokes on a 24 × 24 grid: one drawing for the page and for the picture */
internal object ReceiptIcons {
    private const val TAG = "M4 4h8l8 8-8 8-8-8zM8 8h.01"
    private const val CAL = "M4 6.5h16V20H4zM4 10.5h16M8 3.5V8M16 3.5V8"
    private const val PRICE = "M4 18l5-6 4 3 7-9M15 6h5v5"
    private const val PCT = "M6 18 18 6M7 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM17 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"
    private const val NET = "M12 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM5 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM19 16a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 8v4M12 12l-6 4.5M12 12l6 4.5"
    private const val USER = "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20.5c.7-4 3.5-6 7.5-6s6.800 2 7.5 6"
    private const val WALLET = "M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 7l11-3v3M16 13.5h.01"
    private const val BANK = "M3 9.5 12 4l9 5.5zM6 12.5V17M12 12.5V17M18 12.5V17M3.5 20.5h17"
    private const val HASH = "M9.5 4 7.5 20M16.5 4l-2 16M4.5 9h16M3.5 15h16"
    private const val PHONE = "M9 2.500h6a2.5 2.5 0 0 1 2.5 2.5v14a2.5 2.5 0 0 1-2.5 2.5H9a2.5 2.5 0 0 1-2.5-2.5V5a2.5 2.5 0 0 1 2.5-2.5zM11 18.5h2"
    private const val SIGNAL = "M5 20v-3M10 20v-7M15 20V9M20 20V4"
    private const val SUM = "M3 7h18v10H3zM12 9.500a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"
    private const val CARD = "M3 6h18v12H3zM3 10h18M7 14.5h3"
    private const val INFO = "M12 3.500a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 11v5M12 8h.01"
    fun of(line: ReceiptLine): String = when (line) {
        ReceiptLine.Type -> TAG; ReceiptLine.Date -> CAL; ReceiptLine.Price -> PRICE; ReceiptLine.Fee, ReceiptLine.NetFee -> PCT; ReceiptLine.Network -> NET; ReceiptLine.To, ReceiptLine.Source -> WALLET
        ReceiptLine.Recipient, ReceiptLine.Beneficiary -> USER; ReceiptLine.Bank, ReceiptLine.Service -> BANK; ReceiptLine.Account, ReceiptLine.Card -> CARD; ReceiptLine.Total -> SUM
        ReceiptLine.Hash, ReceiptLine.Tid -> HASH; ReceiptLine.Operator -> SIGNAL; ReceiptLine.Number -> PHONE; ReceiptLine.Reason -> INFO
    }
}

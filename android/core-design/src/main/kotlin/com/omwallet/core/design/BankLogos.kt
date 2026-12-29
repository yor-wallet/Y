package com.omwallet.core.design

/* Written by tools/android-bank-logos.mjs: the official logo of each bank of the withdrawal page (same files as the website). « dark » = drawn for a dark plate. */
internal data class BankMark(val res: Int, val dark: Boolean)
internal val BANK_MARKS: Map<String, BankMark> = mapOf(
    "BMUS" to BankMark(R.drawable.bank_bmus, false),
    "NBOB" to BankMark(R.drawable.bank_nbob, false),
    "BDOF" to BankMark(R.drawable.bank_bdof, false),
    "SIBC" to BankMark(R.drawable.bank_sibc, true),
    "OMAB" to BankMark(R.drawable.bank_omab, false),
    "HSBC" to BankMark(R.drawable.bank_hsbc, false),
    "NIZW" to BankMark(R.drawable.bank_nizw, false),
    "ALIZ" to BankMark(R.drawable.bank_aliz, false),
    "SCBO" to BankMark(R.drawable.bank_scbo, false),
    "BBRD" to BankMark(R.drawable.bank_bbrd, false),
    "SBIO" to BankMark(R.drawable.bank_sbio, false),
    "HBLO" to BankMark(R.drawable.bank_hblo, false),
    "NBKO" to BankMark(R.drawable.bank_nbko, false),
)

package com.omwallet.core.data

/* The name of another person is always hidden on screen (« ADAM TOURE » → « ADA###OURE »), exactly like the website (maskName in utils-lang.js).
   Display only: the recorded value is never changed. A name already masked, or without a letter (number, code), stays as it is. */
object Names {
    fun mask(name: String?): String {
        val v = name.orEmpty().replace(Regex("\\s+"), " ").trim()
        if (v.isEmpty() || v.contains('#') || v.none { it.isLetter() }) return v
        val c = v.codePoints().toArray(); val n = c.size
        fun part(from: Int, to: Int) = String(c, from, to - from)
        if (n <= 3) return part(0, 1) + "###"
        fun k(a: Int, b: Int) = part(0, a).trimEnd() + "###" + part(n - b, n).trimStart()
        return if (n <= 7) k(2, 2) else k(3, 4)
    }
    /* the other side of an operation: a person (hidden), or the house itself — the server still writes its former name on its own operations */
    const val HOUSE = "Amvora"
    /* the address given on the Help page of the site */
    const val CONTACT = "yordigitalefinance@gmail.com"
    fun party(name: String): String = if (name.trim().equals("Live X Digitale", true)) HOUSE else mask(name)

    /* « +968 7266 8470 », « +225 07 07 07 07 07 »; a mobile number of Oman without its code gets it; anything else stays as it is */
    fun phone(raw: String): String {
        val v = raw.trim(); val d = v.filter { it.isDigit() }.removePrefix("00")
        if (d.length < 8 || v.any { it.isLetter() }) return v
        fun cut(code: String, len: Int, by: Int) = d.takeIf { it.startsWith(code) && it.length == code.length + len }?.let { "+" + code + " " + it.drop(code.length).chunked(by).joinToString(" ") }
        return if (d.length == 8 && d[0] in "79" && !v.startsWith("+")) "+968 " + d.take(4) + " " + d.drop(4) else cut("968", 8, 4) ?: cut("223", 8, 2) ?: cut("225", 10, 2) ?: v
    }

    /* the server keeps YOR-XXXXXX, people see FRD-XXXXXX (as on the website) */
    fun shownId(id: String?): String = id.orEmpty().replace(Regex("^YOR-", RegexOption.IGNORE_CASE), "FRD-")
}

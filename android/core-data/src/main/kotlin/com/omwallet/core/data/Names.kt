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
    /* the server keeps YOR-XXXXXX, people see FRD-XXXXXX (as on the website) */
    fun shownId(id: String?): String = id.orEmpty().replace(Regex("^YOR-", RegexOption.IGNORE_CASE), "FRD-")
}

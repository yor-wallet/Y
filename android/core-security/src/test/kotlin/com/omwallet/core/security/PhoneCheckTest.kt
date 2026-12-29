package com.omwallet.core.security

import org.junit.Assert.assertEquals
import org.junit.Test
import java.time.LocalDate

class PhoneCheckTest {
    private val day = LocalDate.of(2026, 12, 29); private val ours = setOf("aa11")
    private val good = PhoneFacts(screenLock = true, key = KeyPlace.StrongBox, modified = false, patch = LocalDate.of(2026, 11, 1), usbDebug = false, debugger = false, signature = "aa11", readers = emptyList())
    private fun bad(f: PhoneFacts) = PhoneCheck.points(f, day, ours).filterNot { it.ok }.map { it.point }

    @Test fun a_healthy_phone_has_nothing_to_check() { assertEquals(Point.entries, PhoneCheck.points(good, day, ours).map { it.point }); assertEquals(emptyList<Point>(), bad(good)); assertEquals(emptyList<Point>(), bad(good.copy(key = KeyPlace.Chip))) }
    @Test fun each_weakness_is_told_alone() {
        assertEquals(listOf(Point.ScreenLock), bad(good.copy(screenLock = false))); assertEquals(listOf(Point.Key), bad(good.copy(key = KeyPlace.Software))); assertEquals(listOf(Point.System), bad(good.copy(modified = true)))
        assertEquals(listOf(Point.UsbDebug), bad(good.copy(usbDebug = true))); assertEquals(listOf(Point.UsbDebug), bad(good.copy(debugger = true)))
        assertEquals("an app signed by someone else", listOf(Point.Signature), bad(good.copy(signature = "bb22"))); assertEquals(listOf(Point.Signature), bad(good.copy(signature = null)))
        assertEquals(listOf(Point.Readers), bad(good.copy(readers = listOf("Lampe"))))
    }
    @Test fun an_android_without_update_for_more_than_a_year_is_told_with_its_date() {
        assertEquals(emptyList<Point>(), bad(good.copy(patch = day.minusDays(365)))); assertEquals(listOf(Point.Updates), bad(good.copy(patch = day.minusDays(366)))); assertEquals(listOf(Point.Updates), bad(good.copy(patch = null)))
        assertEquals("2026-11-01", PhoneCheck.points(good, day, ours).first { it.point == Point.Updates }.detail); assertEquals("Lampe, Radio", PhoneCheck.points(good.copy(readers = listOf("Lampe", "Radio")), day, ours).first { it.point == Point.Readers }.detail)
    }
}

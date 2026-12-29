package com.omwallet.feature.usbkey

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/* 16.0.0 — a phone can hold a memory card and a USB stick at the same time: the app must never take the card for the stick. */
class PickStickTest {
    private val card = Volume("CB4C-101E", "Carte SD", mounted = true); private val stick = Volume("77A8-1022", "Clé USB SanDisk", mounted = true)
    private val named = Volume("77A8-1022", "MA_CLE", mounted = true); private val namedCard = Volume("CB4C-101E", "PHOTOS", mounted = true)

    @Test fun a_memory_card_alone_is_not_a_stick() { assertNull(pickStick(listOf(card), usbHost = true, plugged = false, cards = emptySet())); assertNull(pickStick(listOf(namedCard), usbHost = true, plugged = false, cards = emptySet())) }
    @Test fun the_stick_alone() { assertEquals(named, pickStick(listOf(named), usbHost = true, plugged = true, cards = emptySet())) }
    @Test fun the_stick_is_found_next_to_a_card_whatever_the_order() {
        assertEquals(stick, pickStick(listOf(card, stick), true, true, emptySet())); assertEquals(stick, pickStick(listOf(stick, card), true, true, emptySet()))
        assertEquals("the card says it is one", named, pickStick(listOf(card, named), true, true, emptySet()))
        assertEquals("the stick says it is one", stick, pickStick(listOf(namedCard, stick), true, true, emptySet()))
        assertEquals("both have a name of their own: the card was already there without a stick", named, pickStick(listOf(namedCard, named), true, true, setOf("CB4C-101E")))
    }
    /* seen on a real Android: for a second after the stick is plugged in, only the memory card is there */
    @Test fun the_card_is_never_shown_as_the_stick_while_the_stick_is_being_read() {
        assertNull("a card already known", pickStick(listOf(namedCard, named.copy(mounted = false)), true, true, setOf("CB4C-101E")))
        assertNull("a card that says it is one", pickStick(listOf(Volume("CB4C-101E", "Virtual SD card", mounted = true)), true, true, emptySet()))
        val c = Cards(); c.seen(listOf(namedCard), plugged = false); c.seen(listOf(namedCard), plugged = true)
        assertNull("a card with a name of its own, there the instant before", pickStick(listOf(namedCard), true, true, c.all)); assertEquals(named, pickStick(listOf(namedCard, named), true, true, c.all))
    }
    @Test fun a_stick_pulled_out_and_plugged_in_again_at_once_is_found_again() {
        val c = Cards(); c.seen(listOf(card, named), plugged = true); c.seen(listOf(card, named), plugged = false)      /* the port is empty, Android has not yet closed the stick */
        c.seen(listOf(card), plugged = true); assertEquals(named, pickStick(listOf(card, named), true, true, c.all))
    }
    @Test fun a_stick_once_taken_for_a_card_is_forgotten_when_it_is_gone() {
        val c = Cards(setOf("77A8-1022", "CB4C-101E")); repeat(20) { c.seen(listOf(namedCard), plugged = false) }
        assertEquals(setOf("CB4C-101E"), c.known); assertEquals(named, pickStick(listOf(namedCard, named), true, true, c.all))
    }
    @Test fun a_device_that_does_not_report_its_usb_port_goes_by_the_name() { assertEquals(stick, pickStick(listOf(card, stick), false, false, emptySet())); assertNull(pickStick(listOf(card, namedCard), false, false, emptySet())) }
    @Test fun one_that_is_not_ready_yet_is_not_taken() { assertNull(pickStick(listOf(stick.copy(mounted = false)), true, true, emptySet())) }

    @Test fun a_volume_seen_a_long_time_without_any_stick_is_a_card_but_not_the_stick_being_pulled_out() {
        val c = Cards(); repeat(4) { c.seen(listOf(named), plugged = false) }; assertEquals("the phone needs a moment to forget a stick that was just pulled out", emptySet<String>(), c.known)
        repeat(20) { c.seen(listOf(namedCard), plugged = false) }; assertEquals(setOf("CB4C-101E"), c.known)
        repeat(20) { c.seen(listOf(namedCard, named), plugged = true) }; assertEquals(setOf("CB4C-101E"), c.known)
    }
}

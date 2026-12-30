package com.omwallet.app

import android.content.Context
import android.net.Uri
import androidx.activity.result.ActivityResultRegistry
import androidx.activity.result.ActivityResultRegistryOwner
import androidx.activity.result.contract.ActivityResultContract
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasAnyDescendant
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipe
import androidx.core.app.ActivityOptionsCompat
import androidx.test.core.app.ApplicationProvider
import com.omwallet.core.network.OmJson
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/* 16.0.0 — the Amvora network: the private ledger as the server gives it, block after block; never one it did not give. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class NetworkTest : ScreenTestBase() {
    private val net get() = backend.net
    private val copy = File(ApplicationProvider.getApplicationContext<Context>().cacheDir, "registre-${System.nanoTime()}.html"); private var named = ""
    override val phone = object : ActivityResultRegistryOwner {
        override val activityResultRegistry = object : ActivityResultRegistry() {
            override fun <I, O> onLaunch(requestCode: Int, contract: ActivityResultContract<I, O>, input: I, options: ActivityOptionsCompat?) {
                if (contract is ActivityResultContracts.CreateDocument) { named = input as String; dispatchResult(requestCode, Uri.fromFile(copy)) }
            }
        }
    }
    private fun open() { openFromMenu("more_network"); waitTag("network") }
    /* the blocks on screen, from the first to the last */
    private fun row(): List<Long> = compose.onAllNodes(SemanticsMatcher("a block") { it.config.getOrNull(SemanticsProperties.TestTag)?.startsWith("block_") == true }, useUnmergedTree = true).fetchSemanticsNodes()
        .sortedBy { it.boundsInRoot.left }.map { it.config[SemanticsProperties.TestTag].removePrefix("block_").toLong() }
    private fun back() { compose.onNodeWithTag("net_row").performTouchInput { swipe(Offset(width * .92f, height * .4f), Offset(width * .06f, height * .4f), 260) }; idle(500) }
    private fun asked(fn: String) = backend.snapshot().filter { it.first.endsWith("/$fn") }.map { it.second }

    @Test fun the_chain_is_the_one_of_the_server_newest_first() {
        net.skew = 3 * 3_600_000L                                             /* the phone's clock is three hours late: the age is the server's */
        val b = net.blocks.toList(); net.blocks.clear(); net.blocks += b.map { FakeNet.Block(it.height, it.prev, it.root, it.hash, it.micros + net.skew * 1000, it.ops) }
        open(); waitTag("net_height"); assertEquals("40", read("net_height")); waitText("Scellé il y a 7 min"); assertTrue(has("Registre privé")); assertEquals(listOf(40L, 39, 38, 37), row().take(4)); shot("50_network")
        assertFalse("a private ledger, and it says so", has("blockchain", substring = true) || has("Blockchain", substring = true))
        assertFalse("a member never sees how many operations there are", there("net_verify") || has("op.", substring = true))
    }

    @Test fun older_blocks_come_when_one_goes_back_to_the_very_first() {
        open(); waitTag("net_height"); back(); back(); until { asked("amvora_list").size == 2 }
        assertTrue(asked("amvora_list")[1], asked("amvora_list")[1].contains("\"p_before\":29")); repeat(12) { back() }
        assertEquals("down to the first block, nothing after it", 0L, row().last()); repeat(3) { back() }; assertEquals("nothing is asked twice", 3, asked("amvora_list").size)
        assertEquals("not one missing, not one twice", row(), row().sortedDescending().distinct())
    }

    @Test fun a_new_block_lands_first_and_the_list_is_read_again_only_then() {
        open(); waitTag("net_height"); until { asked("amvora_chain").isNotEmpty() }; val heads = asked("amvora_chain").size
        until { idle(4_000); asked("amvora_chain").size >= heads + 2 }; assertEquals("nothing new: only the head is asked", 1, asked("amvora_list").size); waitText("Scellé il y a 7 min")
        val calls = asked("amvora_chain").size; idle(15_000); assertEquals("every twenty seconds, not more often", calls, asked("amvora_chain").size)
        net.someone(); until { idle(4_000); read("net_height") == "41" }; waitText("Scellé à l’instant"); assertEquals(listOf(41L, 40, 39), row().take(3)); assertEquals(2, asked("amvora_list").size)
        compose.onNodeWithContentDescription("Retour").performClick(); until { !there("network") }; val last = asked("amvora_chain").size; idle(60_000); assertEquals("off the page, nothing is asked any more", last, asked("amvora_chain").size)
    }

    @Test fun a_block_opens_and_leads_to_the_one_before() {
        open(); waitTag("block_37"); compose.onNodeWithTag("block_37").performClick(); waitTag("block_hash"); assertEquals(net.blocks[37].hash, read("block_hash"))
        waitText("OMW-23F0"); assertTrue(has("Bloc 37")); assertTrue(has("0.002 BTC")); assertFalse("what others did is not there", has("OMW-X37")); assertTrue(there("intact_tx-in")); shot("51_block")
        compose.onNodeWithTag("block_prev").performClick(); until { has("Bloc 36") && there("block_hash") }; assertEquals(net.blocks[36].hash, read("block_hash")); assertEquals(net.blocks[37].prev, net.blocks[36].hash); assertFalse(has("OMW-23F0"))
    }

    @Test fun my_operations_carry_their_block_and_hide_with_the_balance() {
        open(); show("network", "net_op_tx-in"); assertTrue(has("Bloc 37")); waitText("+0.002 BTC"); shot("52_network_mine")
        kotlinx.coroutines.runBlocking { g.prefs.setHidden(true) }; until { !has("+0.002 BTC") }; assertTrue(has("••••"))
    }

    @Test fun the_owner_checks_the_whole_chain() {
        net.owner = true; open(); show("network", "net_verify"); assertEquals("41", read("net_blocks")); assertEquals("49", read("net_entries")); assertTrue("each block says how many", has("2 op."))
        tapOn("network", "net_verify"); waitText("Réseau intact"); assertTrue(has("41 blocs et 49 opérations vérifiés")); shot("53_network_owner")
        net.broken = 12; tapOn("network", "net_verify"); waitText("Le bloc 12 a été modifié"); assertFalse(has("Réseau intact"))
        net.broken = null; net.altered = "OMW-X20"; tapOn("network", "net_verify"); waitText("Opération modifiée", substring = true); assertTrue(has("OMW-X20", substring = true))
    }

    @Test fun the_copy_for_a_usb_key_proves_itself() {
        net.owner = true; open(); tapOn("network", "net_copy"); waitText("Registre copié"); assertTrue(named, Regex("amvora-registre-\\d{4}-\\d\\d-\\d\\d\\.html").matches(named))
        val page = copy.readText(); val d = OmJson.parseToJsonElement(page.substringAfter("<script type=\"application/json\" id=\"d\">").substringBefore("</script>")).jsonObject
        var prev = "0".repeat(64); val blocks = d["blocks"]!!.jsonArray; assertEquals(41, blocks.size)
        blocks.forEachIndexed { i, x ->
            val b = x.jsonObject; val s = { k: String -> b[k]!!.jsonPrimitive.content }
            val ops = b["ops"]!!.jsonArray.map { it.jsonArray }
            assertEquals("$i", s("h")); assertEquals(prev, s("prev")); ops.forEach { o -> assertEquals(o[0].jsonPrimitive.content, FakeNet.sha(o[1].jsonPrimitive.content)) }
            assertEquals(s("root"), FakeNet.sha(ops.joinToString("") { it[0].jsonPrimitive.content })); assertEquals(s("hash"), FakeNet.sha(listOf("AMVORA", s("h"), s("prev"), s("root"), s("n"), s("at")).joinToString("|"))); prev = s("hash")
        }
        assertTrue("the last fingerprint is written in clear", page.contains("<code>${net.blocks.last().hash}</code>")); assertFalse("the page needs no network", page.contains("http"))
        /* the file checks itself with the very program of the site's copy */
        val site = File("../../js/screens/amvora-net.js").readText(); val check = site.substringAfter("const check = ").substringBefore(";\n    return").lines().joinToString("") { it.trim().removeSuffix("+").trim().removeSurrounding("\"") }
        assertTrue("the program of the site", check.length > 400 && page.contains(check))
    }

    @Test fun the_home_page_carries_the_last_blocks() {
        compose.setContent { com.omwallet.core.design.OmTheme(reducedMotion = true) { OmRoot() } }
        until { asked("amvora_list").size == 1 }; compose.onNode(hasScrollToNodeAction() and hasAnyDescendant(hasTestTag("home_account"))).performScrollToNode(hasTestTag("home_net")); waitText("Réseau Amvora"); shot("55_home_network")
        listOf("40", "39", "38", "37", "36").forEach { assertTrue(it, has(it)) }; assertFalse("five blocks, no more", has("35")); compose.onNodeWithTag("home_net").performClick(); waitTag("network"); waitTag("net_height")
    }

    @Test fun a_transfer_ends_sealed_in_its_block() {
        inApp { com.omwallet.feature.send.SendScreen("USDT", {}, {}) }; writeIn("send", "send_to", "sara@example.com"); idle(600); waitText("Sa###K.", substring = true)
        writeIn("send", "send_amount", "5"); tapOn("send", "send_go"); waitText("Vérifiez votre envoi"); compose.onNodeWithTag("send_confirm").performClick(); code(); waitCall("transfer_crypto")
        waitText("Transfert confirmé"); waitCall("amvora_proof"); show("send", "sealed"); waitText("Scellé au bloc 41"); listOf("41", "40", "39", "38").forEach { assertTrue(it, has(it)) }; shot("56_sealed")
        assertEquals("one question is enough", 1, asked("amvora_proof").size)
    }

    @Test fun without_an_answer_it_says_so_and_tries_again() {
        net.down = true; open(); waitText("Réseau injoignable pour le moment"); assertFalse(there("net_height")); assertFalse("no empty card", has("Mes opérations")); shot("54_network_down")
        net.down = false; tapOn("network", "net_retry"); waitTag("net_height"); assertEquals("40", read("net_height")); assertFalse(has("Réseau injoignable pour le moment")); show("network", "net_op_tx-in")
    }
}

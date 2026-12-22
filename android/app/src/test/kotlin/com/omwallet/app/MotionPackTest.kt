package com.omwallet.app

import android.graphics.Bitmap
import androidx.activity.ComponentActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.down
import androidx.compose.ui.test.up
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.omwallet.core.design.ActionTile
import com.omwallet.core.design.LiveText
import com.omwallet.core.design.rememberLiveTick
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmTheme
import com.omwallet.core.design.Outcome
import com.omwallet.core.design.OutcomeMark
import com.omwallet.core.design.Sparkline
import com.omwallet.core.design.StatusSteps
import com.omwallet.core.design.StepState
import com.omwallet.core.design.TileMotion
import com.omwallet.core.design.cascade
import com.omwallet.core.design.heroRings
import com.omwallet.core.design.outcomeOf
import com.omwallet.core.design.touchRings
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/* 15.6.0 — the movement and graphics pack of the Android app, read from the PIXELS really drawn (Robolectric native graphics, Compose test clock paused, so each
   frame is read, not guessed). What each test pins down: WHEN a thing moves, that it holds still afterwards (a quiet app costs nothing), that it never claims a state the
   server has not confirmed, and that nothing moves under « remove animations ». NOT a device: how the springs and the haptics feel still has to be judged on a phone. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "en-rUS-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class MotionPackTest {
    @get:Rule val compose = createAndroidComposeRule<ComponentActivity>()

    private val BG = android.graphics.Color.BLACK
    private val density get() = compose.activity.resources.displayMetrics.density

    private class Pic(val w: Int, val h: Int, val px: IntArray, val bg: Int) {
        fun at(x: Int, y: Int) = px[y * w + x]
        fun ink() = px.count { it != bg }
        fun inkColumns() = (0 until w).count { x -> (0 until h).any { y -> at(x, y) != bg } }
        /* pixels that are clearly not the same colour (more than [tol] apart in a channel): rounding of a blended edge is 1, a moved icon is hundreds */
        fun far(o: Pic, tol: Int = 8): Int {
            if (w != o.w || h != o.h) return Int.MAX_VALUE
            var n = 0
            for (i in px.indices) {
                val a = px[i]; val b = o.px[i]
                if (kotlin.math.abs(android.graphics.Color.red(a) - android.graphics.Color.red(b)) > tol || kotlin.math.abs(android.graphics.Color.green(a) - android.graphics.Color.green(b)) > tol ||
                    kotlin.math.abs(android.graphics.Color.blue(a) - android.graphics.Color.blue(b)) > tol || kotlin.math.abs(android.graphics.Color.alpha(a) - android.graphics.Color.alpha(b)) > tol) n++
            }
            return n
        }
        fun same(o: Pic) = far(o) == 0
        fun moved(o: Pic) = far(o) > 100
    }

    /* the pixels of the node tagged [tag] exactly as the screen draws them now */
    private fun pic(tag: String): Pic {
        compose.waitForIdle()
        val screen = compose.activity.window.decorView
        val full = Bitmap.createBitmap(screen.width, screen.height, Bitmap.Config.ARGB_8888)
        val cv = android.graphics.Canvas(full); cv.drawColor(BG); screen.draw(cv)
        val r = compose.onNodeWithTag(tag).fetchSemanticsNode().boundsInWindow
        val x = r.left.toInt().coerceAtLeast(0); val y = r.top.toInt().coerceAtLeast(0)
        val w = minOf(r.width.toInt(), full.width - x); val h = minOf(r.height.toInt(), full.height - y)
        val px = IntArray(w * h); full.getPixels(px, 0, w, x, y, w, h)
        return Pic(w, h, px, BG)
    }

    private fun near(a: Int, b: Int, tol: Int = 6) =
        kotlin.math.abs(android.graphics.Color.red(a) - android.graphics.Color.red(b)) <= tol &&
        kotlin.math.abs(android.graphics.Color.green(a) - android.graphics.Color.green(b)) <= tol &&
        kotlin.math.abs(android.graphics.Color.blue(a) - android.graphics.Color.blue(b)) <= tol

    private fun content(reduced: Boolean, block: @androidx.compose.runtime.Composable () -> Unit) {
        compose.setContent { OmTheme(reducedMotion = reduced) { Box(Modifier.fillMaxSize().background(Color.Black)) { Box(Modifier.padding(16.dp)) { block() } } } }
    }

    private fun write(block: () -> Unit) { compose.runOnIdle { block(); androidx.compose.runtime.snapshots.Snapshot.sendApplyNotifications() } }

    private val climb = (0..24).map { 10.0 + it }          // a steady rise: the line crosses every column

    // ------------------------------------------------------------------------------------------------------------------ small curves

    @Test fun a_small_curve_is_written_left_to_right_the_first_time_and_is_whole_when_it_comes_back() {
        val key = "spark-" + System.nanoTime()
        var show by mutableStateOf(true)
        compose.mainClock.autoAdvance = false
        content(false) { if (show) Sparkline(climb, true, Modifier.size(120.dp, 40.dp).testTag("spark"), drawKey = key) }
        compose.mainClock.advanceTimeBy(60)
        val early = pic("spark").inkColumns()
        compose.mainClock.advanceTimeBy(1500)
        val whole = pic("spark")
        assertTrue("the whole curve crosses nearly every column: " + whole.inkColumns() + " of " + whole.w, whole.inkColumns() > whole.w * 0.85)
        assertTrue("at the start only the first columns are written: " + early + " of " + whole.inkColumns(), early < whole.inkColumns() * 0.35)
        // a list that scrolls the same curve away and back must not write it again
        write { show = false }; compose.mainClock.advanceTimeBy(100)
        write { show = true }; compose.mainClock.advanceTimeBy(40)
        assertEquals("the curve that returns is whole at once", whole.inkColumns(), pic("spark").inkColumns())
    }

    @Test fun under_remove_animations_a_curve_is_whole_at_once() {
        compose.mainClock.autoAdvance = false
        content(true) { Sparkline(climb, true, Modifier.size(120.dp, 40.dp).testTag("spark"), drawKey = "spark-r-" + System.nanoTime()) }
        compose.mainClock.advanceTimeBy(40)
        val p = pic("spark")
        assertTrue("whole at once: " + p.inkColumns() + " of " + p.w, p.inkColumns() > p.w * 0.85)
    }

    @Test fun a_curve_without_a_key_is_never_animated() {
        compose.mainClock.autoAdvance = false
        content(false) { Sparkline(climb, true, Modifier.size(120.dp, 40.dp).testTag("spark")) }
        compose.mainClock.advanceTimeBy(40)
        val p = pic("spark")
        assertTrue("the big charts and static curves keep their own behaviour: " + p.inkColumns() + " of " + p.w, p.inkColumns() > p.w * 0.85)
    }

    // ------------------------------------------------------------------------------------------------------------------ steps of a result

    private fun stepsContent(reduced: Boolean, animate: Boolean, steps: List<Pair<String, StepState>>) =
        content(reduced) { StatusSteps(steps, Modifier.width(300.dp).testTag("steps"), animate = animate) }

    /* the middle of the first connector: 300 dp wide, three steps, so the badges sit at 50 / 150 / 250 dp and the line at 11 dp */
    private fun Pic.firstConnector() = at((100 * density).toInt(), (11 * density).toInt())
    private fun Pic.secondConnector() = at((200 * density).toInt(), (11 * density).toInt())

    @Test fun the_line_between_the_steps_is_drawn_up_to_the_step_being_handled() {
        compose.mainClock.autoAdvance = false
        var ok = Color.Unspecified
        content(false) { ok = OmColors.Success; StatusSteps(listOf("A" to StepState.Done, "B" to StepState.Current, "C" to StepState.Todo), Modifier.width(300.dp).testTag("steps")) }
        compose.mainClock.advanceTimeBy(60)
        val before = pic("steps")
        assertFalse("the line starts as a bare track", near(before.firstConnector(), ok.toArgb()))
        compose.mainClock.advanceTimeBy(2500)
        val after = pic("steps")
        assertTrue("then it is drawn in the success colour up to the current step", near(after.firstConnector(), ok.toArgb(), 12))
        assertFalse("and not beyond it: the next stretch is still a track", near(after.secondConnector(), ok.toArgb()))
    }

    @Test fun a_refused_last_step_draws_its_line_in_the_error_colour() {
        compose.mainClock.autoAdvance = false
        var bad = Color.Unspecified
        content(false) { bad = OmColors.Error; StatusSteps(listOf("A" to StepState.Done, "B" to StepState.Failed), Modifier.width(300.dp).testTag("steps")) }
        compose.mainClock.advanceTimeBy(2500)
        val p = pic("steps")
        // two steps: the badges sit at 75 / 225 dp, so the middle of the single connector is at 150 dp
        assertTrue("the line towards a refused step is red", near(p.at((150 * density).toInt(), (11 * density).toInt()), bad.toArgb(), 12))
    }

    @Test fun rows_of_a_list_show_the_line_already_drawn_and_hold_still() {
        compose.mainClock.autoAdvance = false
        var ok = Color.Unspecified
        content(false) { ok = OmColors.Success; StatusSteps(listOf("A" to StepState.Done, "B" to StepState.Current, "C" to StepState.Todo), Modifier.width(300.dp).testTag("steps"), animate = false) }
        compose.mainClock.advanceTimeBy(40)
        assertTrue("drawn at once", near(pic("steps").firstConnector(), ok.toArgb(), 12))
        // the stretch after the current step has no travelling light in a list: two moments, one picture of that stretch
        val a = pic("steps"); compose.mainClock.advanceTimeBy(700); val b = pic("steps")
        val y = (11 * density).toInt()
        val same = (( 170 * density).toInt() until (230 * density).toInt()).all { x -> a.at(x, y) == b.at(x, y) }
        assertTrue("nothing travels on a row of a list", same)
    }

    @Test fun while_a_step_is_current_a_light_travels_on_the_stretch_after_it_and_stops_under_remove_animations() {
        val y = { (11 * density).toInt() }
        val xs = { (170 * density).toInt() until (230 * density).toInt() }
        compose.mainClock.autoAdvance = false
        stepsContent(false, true, listOf("A" to StepState.Done, "B" to StepState.Current, "C" to StepState.Todo))
        compose.mainClock.advanceTimeBy(300); val a = pic("steps")
        compose.mainClock.advanceTimeBy(500); val b = pic("steps")
        assertTrue("the light moved along the stretch", xs().any { x -> a.at(x, y()) != b.at(x, y()) })
    }

    @Test fun under_remove_animations_nothing_travels_on_the_steps() {
        compose.mainClock.autoAdvance = false
        stepsContent(true, true, listOf("A" to StepState.Done, "B" to StepState.Current, "C" to StepState.Todo))
        compose.mainClock.advanceTimeBy(300); val a = pic("steps")
        compose.mainClock.advanceTimeBy(800); val b = pic("steps")
        val y = (11 * density).toInt()
        assertTrue("still", ((170 * density).toInt() until (230 * density).toInt()).all { x -> a.at(x, y) == b.at(x, y) })
    }

    @Test fun the_whole_of_a_list_of_steps_is_judged_honestly() {
        assertEquals(Outcome.Pending, outcomeOf(listOf(StepState.Done, StepState.Current, StepState.Todo)))
        assertEquals(Outcome.Pending, outcomeOf(emptyList()))
        assertEquals(Outcome.Done, outcomeOf(listOf(StepState.Done, StepState.Done, StepState.Done)))
        assertEquals("one refused step is a refusal", Outcome.Failed, outcomeOf(listOf(StepState.Done, StepState.Failed)))
        assertEquals("a refusal wins over a finished step", Outcome.Failed, outcomeOf(listOf(StepState.Done, StepState.Failed, StepState.Done)))
    }

    // ------------------------------------------------------------------------------------------------------------------ the three marks

    private fun markContent(o: Outcome, reduced: Boolean) = content(reduced) { OutcomeMark(o, Modifier.testTag("mark")) }
    private fun Pic.checkCorner() = at((0.45f * w).toInt(), (0.66f * w).toInt())          // the bend of the check
    private fun Pic.crossCentre() = at(w / 2, h / 2)                                      // where the two strokes of the cross meet

    @Test fun a_confirmed_result_writes_its_check_and_an_unfinished_one_never_does() {
        var ok = Color.Unspecified
        compose.mainClock.autoAdvance = false
        content(false) { ok = OmColors.Success; OutcomeMark(Outcome.Done, Modifier.testTag("mark")) }
        compose.mainClock.advanceTimeBy(60)
        assertFalse("not yet written", near(pic("mark").checkCorner(), ok.toArgb()))
        compose.mainClock.advanceTimeBy(2000)
        assertTrue("written", near(pic("mark").checkCorner(), ok.toArgb(), 12))
    }

    @Test fun an_unfinished_result_turns_and_never_shows_a_check() {
        var ok = Color.Unspecified
        compose.mainClock.autoAdvance = false
        content(false) { ok = OmColors.Success; OutcomeMark(Outcome.Pending, Modifier.testTag("mark")) }
        compose.mainClock.advanceTimeBy(600); val a = pic("mark")
        compose.mainClock.advanceTimeBy(500); val b = pic("mark")
        assertTrue("it turns", a.moved(b))
        listOf(a, b).forEach { assertFalse("no check while it is only in progress", near(it.checkCorner(), ok.toArgb())) }
        compose.mainClock.advanceTimeBy(5000)
        assertFalse("not even later", near(pic("mark").checkCorner(), ok.toArgb()))
    }

    @Test fun under_remove_animations_an_unfinished_result_holds_still() {
        compose.mainClock.autoAdvance = false
        markContent(Outcome.Pending, true)
        compose.mainClock.advanceTimeBy(300); val a = pic("mark")
        compose.mainClock.advanceTimeBy(900); val b = pic("mark")
        assertTrue(a.same(b))
    }

    @Test fun a_refused_result_writes_a_cross_in_the_error_colour() {
        var bad = Color.Unspecified
        compose.mainClock.autoAdvance = false
        content(false) { bad = OmColors.Error; OutcomeMark(Outcome.Failed, Modifier.testTag("mark")) }
        compose.mainClock.advanceTimeBy(60)
        assertFalse(near(pic("mark").crossCentre(), bad.toArgb()))
        compose.mainClock.advanceTimeBy(2000)
        assertTrue("the strokes meet in the middle", near(pic("mark").crossCentre(), bad.toArgb(), 12))
    }

    @Test fun a_result_that_changes_from_in_progress_to_confirmed_swaps_its_mark() {
        var ok = Color.Unspecified
        var o by mutableStateOf(Outcome.Pending)
        compose.mainClock.autoAdvance = false
        content(false) { ok = OmColors.Success; OutcomeMark(o, Modifier.testTag("mark")) }
        compose.mainClock.advanceTimeBy(800)
        assertFalse(near(pic("mark").checkCorner(), ok.toArgb()))
        write { o = Outcome.Done }
        compose.mainClock.advanceTimeBy(2500)
        assertTrue("the check is written once the server says so", near(pic("mark").checkCorner(), ok.toArgb(), 12))
    }

    // ------------------------------------------------------------------------------------------------------------------ the lines of a result

    @Test fun the_lines_of_a_result_come_out_one_after_the_other_and_not_under_remove_animations() {
        compose.mainClock.autoAdvance = false
        content(false) { Box(Modifier.size(100.dp, 40.dp).testTag("line").cascade(2).background(Color.White)) }
        compose.mainClock.advanceTimeBy(100)
        assertEquals("not yet", 0, pic("line").ink())
        compose.mainClock.advanceTimeBy(2000)
        val p = pic("line")
        assertTrue("then fully there", p.at(p.w / 2, p.h / 2) == android.graphics.Color.WHITE)
    }

    @Test fun under_remove_animations_the_lines_of_a_result_are_there_at_once() {
        compose.mainClock.autoAdvance = false
        content(true) { Box(Modifier.size(100.dp, 40.dp).testTag("line").cascade(2).background(Color.White)) }
        compose.mainClock.advanceTimeBy(40)
        val p = pic("line")
        assertTrue(p.at(p.w / 2, p.h / 2) == android.graphics.Color.WHITE)
    }

    // ------------------------------------------------------------------------------------------------------------------ the four round actions

    @Test fun an_action_leans_into_its_own_direction_while_pressed_and_settles_back_when_let_go() {
        compose.mainClock.autoAdvance = false
        content(false) {
            Row {
                Box(Modifier.testTag("down")) { ActionTile(OmIcons.Deposit, "Tile", motion = TileMotion.Down) {} }
                Box(Modifier.testTag("none")) { ActionTile(OmIcons.Deposit, "Tile", motion = TileMotion.None) {} }
            }
        }
        compose.mainClock.advanceTimeBy(400)
        val restDown = pic("down"); val restNone = pic("none")
        assertTrue("at rest the two tiles are the same picture: " + restDown.far(restNone), restDown.same(restNone))
        compose.onNodeWithTag("none").performTouchInput { down(center) }
        compose.mainClock.advanceTimeBy(500)
        val pressedNone = pic("none")
        compose.onNodeWithTag("none").performTouchInput { up() }
        compose.mainClock.advanceTimeBy(1500)
        compose.onNodeWithTag("down").performTouchInput { down(center) }
        compose.mainClock.advanceTimeBy(500)
        val pressedDown = pic("down")
        assertTrue("pressed, the icon of Deposit has dropped, the plain tile's has not: " + pressedDown.far(pressedNone), pressedDown.moved(pressedNone))
        compose.onNodeWithTag("down").performTouchInput { up() }
        compose.mainClock.advanceTimeBy(3000)
        assertTrue("let go, it is back exactly where it was", pic("down").same(restDown))
    }

    @Test fun under_remove_animations_an_action_only_dims_it_does_not_travel() {
        compose.mainClock.autoAdvance = false
        content(true) {
            Row {
                Box(Modifier.testTag("down")) { ActionTile(OmIcons.Deposit, "Tile", motion = TileMotion.Down) {} }
                Box(Modifier.testTag("none")) { ActionTile(OmIcons.Deposit, "Tile", motion = TileMotion.None) {} }
            }
        }
        compose.mainClock.advanceTimeBy(300)
        compose.onNodeWithTag("none").performTouchInput { down(center) }
        compose.mainClock.advanceTimeBy(400); val a = pic("none")
        compose.onNodeWithTag("none").performTouchInput { up() }
        compose.mainClock.advanceTimeBy(800)
        compose.onNodeWithTag("down").performTouchInput { down(center) }
        compose.mainClock.advanceTimeBy(400); val b = pic("down")
        assertTrue("same picture pressed: the icon does not move: " + a.far(b), a.same(b))
    }

    // ------------------------------------------------------------------------------------------------------------------ the balance card

    @Test fun the_rings_grow_out_of_the_corner_once_then_hold_still_and_a_new_total_sends_one_more() {
        var key by mutableStateOf("a")
        compose.mainClock.autoAdvance = false
        content(false) { Box(Modifier.size(300.dp, 200.dp).testTag("card").background(Color.Black).heroRings(key)) }
        compose.mainClock.advanceTimeBy(50)
        val start = pic("card").ink()
        compose.mainClock.advanceTimeBy(3000)
        val rest = pic("card").ink()
        compose.mainClock.advanceTimeBy(4000)
        assertTrue("the rings have grown: " + start + " → " + rest, rest > start * 2 && rest > 500)
        assertEquals("a quiet card does not change", rest, pic("card").ink())
        write { key = "b" }
        compose.mainClock.advanceTimeBy(300)
        val ping = pic("card").ink()
        assertTrue("a new total sends one more ring out: " + rest + " → " + ping, ping > rest)
        compose.mainClock.advanceTimeBy(3000)
        assertEquals("and it is gone again", rest, pic("card").ink())
    }

    @Test fun under_remove_animations_the_rings_are_there_at_once_and_a_new_total_changes_nothing() {
        var key by mutableStateOf("a")
        compose.mainClock.autoAdvance = false
        content(true) { Box(Modifier.size(300.dp, 200.dp).testTag("card").background(Color.Black).heroRings(key)) }
        compose.mainClock.advanceTimeBy(40)
        val rest = pic("card").ink()
        assertTrue(rest > 500)
        write { key = "b" }
        compose.mainClock.advanceTimeBy(300)
        assertEquals(rest, pic("card").ink())
    }

    @Test fun a_finger_on_the_card_opens_rings_under_it_and_they_close_when_it_lifts_without_stealing_the_touch() {
        var clicks = 0
        compose.mainClock.autoAdvance = false
        content(false) {
            Box(Modifier.size(300.dp, 200.dp).testTag("card").background(Color.Black).touchRings()) {
                Box(Modifier.size(60.dp).testTag("btn").clickable { clicks++ })
            }
        }
        compose.mainClock.advanceTimeBy(100)
        assertEquals("nothing under no finger", 0, pic("card").ink())
        compose.onNodeWithTag("card").performTouchInput { down(Offset(600f, 400f)) }
        compose.mainClock.advanceTimeBy(700)
        assertTrue("rings under the finger: " + pic("card").ink(), pic("card").ink() > 3000)
        compose.onNodeWithTag("card").performTouchInput { up() }
        compose.mainClock.advanceTimeBy(2000)
        assertEquals("they close when it lifts", 0, pic("card").ink())
        compose.onNodeWithTag("btn").performClick()
        assertEquals("a control on the card still receives its tap", 1, clicks)
    }

    @Test fun under_remove_animations_the_card_does_not_answer_the_finger() {
        compose.mainClock.autoAdvance = false
        content(true) { Box(Modifier.size(300.dp, 200.dp).testTag("card").background(Color.Black).touchRings()) }
        compose.mainClock.advanceTimeBy(100)
        compose.onNodeWithTag("card").performTouchInput { down(Offset(600f, 400f)) }
        compose.mainClock.advanceTimeBy(700)
        assertEquals(0, pic("card").ink())
    }

    // ------------------------------------------------------------------------------------------------------------------ a live figure on a dark card

    /* WCAG relative luminance and contrast of two drawn colours */
    private fun lum(c: Int): Double {
        fun ch(v: Int): Double { val s = v / 255.0; return if (s <= 0.03928) s / 12.92 else Math.pow((s + 0.055) / 1.055, 2.4) }
        return 0.2126 * ch(android.graphics.Color.red(c)) + 0.7152 * ch(android.graphics.Color.green(c)) + 0.0722 * ch(android.graphics.Color.blue(c))
    }
    private fun contrast(a: Int, b: Int) = (maxOf(lum(a), lum(b)) + 0.05) / (minOf(lum(a), lum(b)) + 0.05)
    private fun apart(a: Int, b: Int) = kotlin.math.abs(android.graphics.Color.red(a) - android.graphics.Color.red(b)) + kotlin.math.abs(android.graphics.Color.green(a) - android.graphics.Color.green(b)) +
        kotlin.math.abs(android.graphics.Color.blue(a) - android.graphics.Color.blue(b))

    /* the balance card stays the same deep indigo in the light theme; the figure on it flashes for a live move, and that flash was the light theme's DARK green / red:
       about 1.7 : 1 on the indigo, a figure that almost disappears for a second at every price move. It must stay readable (3 : 1 is the floor for large text). */
    @Test fun the_flash_of_a_live_figure_on_the_dark_balance_card_stays_readable_in_the_light_theme() {
        val card = android.graphics.Color.rgb(0x30, 0x24, 0xD0)
        var total by mutableStateOf(2850.0)
        compose.mainClock.autoAdvance = false
        compose.setContent {
            OmTheme(reducedMotion = false, darkTheme = false) {
                Box(Modifier.fillMaxSize().background(Color(card))) {
                    val tick = rememberLiveTick(total, total.toString())
                    LiveText(total.toString(), tick, Modifier.testTag("flash").padding(16.dp), style = TextStyle(fontSize = 40.sp, fontWeight = FontWeight.Bold), base = Color.White)
                }
            }
        }
        compose.mainClock.advanceTimeBy(40)
        write { total = 2860.0 }                                                 // a live move up
        compose.mainClock.advanceTimeBy(60)
        val up = pic("flash").let { p -> p.px.maxByOrNull { apart(it, card) }!! }
        assertTrue("up: the figure flashes #%06X, contrast %.1f : 1".format(up and 0xFFFFFF, contrast(up, card)), contrast(up, card) >= 3.0)
        compose.mainClock.advanceTimeBy(2000)                                    // it settles back to white
        write { total = 2840.0 }                                                 // a live move down
        compose.mainClock.advanceTimeBy(60)
        val down = pic("flash").let { p -> p.px.maxByOrNull { apart(it, card) }!! }
        assertTrue("down: the figure flashes #%06X, contrast %.1f : 1".format(down and 0xFFFFFF, contrast(down, card)), contrast(down, card) >= 3.0)
        assertTrue("up and down are told apart by colour", apart(up, down) > 60)
    }

    // ------------------------------------------------------------------------------------------------------------------ navigation

    @Test fun the_main_menu_moves_the_way_the_bar_moved() {
        assertEquals(1, tabDirection("home", "markets"))
        assertEquals(1, tabDirection("home", "account"))
        assertEquals(-1, tabDirection("account", "home"))
        assertEquals(-1, tabDirection("assets", "swap"))
        assertEquals("the same tab", 0, tabDirection("home", "home"))
        assertEquals("activity is not a tab of the bar", 0, tabDirection("home", "activity"))
        assertEquals("spot is a page of Markets, not a tab", 0, tabDirection("spot", "markets"))
        assertEquals(0, tabDirection(null, "home"))
        assertEquals(0, tabDirection("home", null))
    }

    @Test fun pages_opened_on_top_are_recognised() {
        listOf("asset/BTC", "asset/{sym}", "deposit", "deposit?asset={asset}", "withdraw?asset=USDT", "send", "send?asset=ETH", "admin").forEach { assertTrue(it, isDetail(it)) }
        listOf("home", "markets", "swap", "assets", "spot", "activity", "account", null).forEach { assertFalse(it ?: "null", isDetail(it)) }
    }
}

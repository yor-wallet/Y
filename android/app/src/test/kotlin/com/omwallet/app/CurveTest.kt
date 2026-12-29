package com.omwallet.app

import com.omwallet.core.data.Period
import com.omwallet.core.network.Candle
import com.omwallet.feature.assets.Curve
import org.junit.Assert.assertEquals
import org.junit.Test

/* The curve of an asset ends at the live price, but only while its last candle is still the one being made. */
class CurveTest {
    private val step = Period.D1.step
    private fun curve(vararg close: Double) = Curve(Period.D1, close.mapIndexed { i, c -> Candle(i * step, c) })

    @Test fun the_live_price_moves_only_the_end_of_the_curve() = assertEquals(listOf(10.0, 11.0, 12.5), curve(10.0, 11.0, 12.0).live(12.5, 2 * step + 60_000))
    @Test fun an_old_curve_is_left_as_it_was_read() = assertEquals(listOf(10.0, 11.0, 12.0), curve(10.0, 11.0, 12.0).live(12.5, 9 * step))
    @Test fun without_a_price_nothing_is_invented() { assertEquals(listOf(10.0, 11.0), curve(10.0, 11.0).live(null, step)); assertEquals(listOf(10.0, 11.0), curve(10.0, 11.0).live(0.0, step)); assertEquals(emptyList<Double>(), Curve().live(12.0, 0)) }
}

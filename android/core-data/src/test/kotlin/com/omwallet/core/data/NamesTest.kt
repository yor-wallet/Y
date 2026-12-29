package com.omwallet.core.data

import org.junit.Assert.assertEquals
import org.junit.Test

class NamesTest {
    @Test fun same_result_as_the_website() {
        mapOf("ADAM TOURE" to "ADA###OURE", "Sara K." to "Sa###K.", "Ali" to "A###", "محمد العلوي" to "محم###علوي", "RMAD#######OUBI" to "RMAD#######OUBI", "72217157" to "72217157", "  Yusuf   Rahbi " to "Yus###ahbi", "" to "")
            .forEach { (a, b) -> assertEquals(b, Names.mask(a)) }
        assertEquals("FRD-ABC123", Names.shownId("YOR-ABC123")); assertEquals("OM2210", Names.shownId("OM2210"))
    }
}

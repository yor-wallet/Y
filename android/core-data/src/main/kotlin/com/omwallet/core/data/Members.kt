package com.omwallet.core.data

import com.omwallet.core.network.SupabaseApi
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/* A member found by the code of their wallet (the server keeps YOR-XXXXXX, people see FRD-XXXXXX, a bare code is accepted).
   The name of another person never leaves this file unhidden. */
internal suspend fun SupabaseApi.memberByCode(typed: String): Recipient? {
    val id = UsbKeysRepository.memberId(typed); if (id.length < 8) return null
    val a = rpc("find_user_by_yor_id", buildJsonObject { put("p_yor_id", id) })
    val o = a.arr().firstOrNull().obj() ?: a.obj() ?: return null
    val yor = o.str("yor_id") ?: return null
    return Recipient(yor, o.str("display_name")?.takeIf { it != yor }?.let(Names::mask) ?: Names.shownId(yor), o.bool("self"))
}

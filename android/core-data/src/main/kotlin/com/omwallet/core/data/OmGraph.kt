package com.omwallet.core.data

import android.content.Context
import com.omwallet.core.network.MarketApi
import com.omwallet.core.network.SupabaseApi
import com.omwallet.core.security.KeystoreSecretStore
import com.omwallet.core.security.SecretStore

/* Small manual dependency graph (no reflection, no annotation processing at start-up: faster cold start). */
class OmGraph(
    ctx: Context,
    val api: SupabaseApi = SupabaseApi(),
    val marketApi: MarketApi = MarketApi(api.http),
    val secrets: SecretStore = KeystoreSecretStore(ctx.applicationContext),
    val db: OmDatabase = OmDatabase.create(ctx.applicationContext),
    val prefs: PrefsStore = PrefsStore(ctx),
) {
    val cache = CacheEngine(ctx.applicationContext, db)
    val wallet = WalletRepository(api, db)
    val market = MarketRepository(marketApi, db)
    val money = MoneyRepository(api)
    val admin = AdminRepository(api)
    val console = ConsoleRepository(api)
    val desk = DeskRepository(api)
    val once = Once()
    val beneficiaries = BeneficiariesRepository(api)
    val usbKeys = UsbKeysRepository(api)
    val vault = VaultRepository(api)
    val extWallets = ExtWalletsRepository(api)
    val kyc = KycRepository(api)
    val standing = StandingRepository(api, kyc, prefs)
    val net = NetRepository(api)
    val security = SecurityRepository(api)
    val auth = AuthRepository(api, SessionStore(secrets)) { uid -> db.mirror().forgetUser(uid); wallet.clear(); net.clear(); standing.clear(); once.clear(); receipts(ctx).deleteRecursively() }

    companion object {
        /* the picture of a receipt being shared waits here for the application that receives it: one at a time, none after signing out */
        fun receipts(ctx: Context) = java.io.File(ctx.cacheDir, "receipts")
        @Volatile private var instance: OmGraph? = null
        fun get(ctx: Context): OmGraph = instance ?: synchronized(this) { instance ?: OmGraph(ctx.applicationContext).also { instance = it } }
        fun install(graph: OmGraph) { instance = graph }       /* tests */
    }
}

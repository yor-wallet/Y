package com.omwallet.app

import android.content.Context
import android.graphics.Bitmap
import android.os.Build
import android.os.Looper
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithContentDescription
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipe
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import androidx.test.core.app.ApplicationProvider
import com.omwallet.core.data.AuthState
import com.omwallet.core.data.OmDatabase
import com.omwallet.core.data.OmGraph
import com.omwallet.core.data.PrefsStore
import com.omwallet.core.design.OmTheme
import com.omwallet.core.network.MarketApi
import com.omwallet.core.network.OmJson
import com.omwallet.core.network.Session
import com.omwallet.core.network.SupabaseApi
import com.omwallet.core.security.MemorySecretStore
import com.omwallet.feature.admin.AdminScreen
import com.omwallet.feature.assets.AssetDetailScreen
import com.omwallet.feature.deposit.DepositScreen
import com.omwallet.feature.history.ActivityScreen
import com.omwallet.feature.send.SendScreen
import com.omwallet.feature.withdraw.WithdrawScreen
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.time.Duration
import java.util.Locale
import java.util.UUID

/* Screen tests on the Android 12 (API 31) and Android 13 (API 33) frameworks, run on the JVM by Robolectric with native graphics.
   This is NOT an emulator or a physical device: it checks behaviour, wording and layout, and saves real renders for review. */
abstract class ScreenTestBase {
    @get:Rule val compose = createAndroidComposeRule<androidx.activity.ComponentActivity>()
    protected val backend = FakeBackend()
    protected lateinit var server: MockWebServer
    protected lateinit var g: OmGraph
    private val marketScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    protected open val signedIn = true

    @Before fun setUp() {
        server = MockWebServer().apply { dispatcher = backend; start() }
        val ctx = ApplicationProvider.getApplicationContext<Context>()
        val base = server.url("/").toString().trimEnd('/')
        val api = SupabaseApi(base, "anon-test")
        val secrets = MemorySecretStore()
        if (signedIn) secrets.put("session", OmJson.encodeToString(Session.serializer(), Session("t-access", "t-refresh", "u-1", "amina@example.com", System.currentTimeMillis() / 1000 + 3600)))
        val prefs = PrefsStore(PreferenceDataStoreFactory.create { File(ctx.filesDir, "prefs-${UUID.randomUUID()}.preferences_pb") })
        g = OmGraph(ctx, api, MarketApi(api.http, "$base/api/v3", "ws://127.0.0.1:9/none?streams="), secrets, OmDatabase.inMemory(ctx), prefs)
        OmGraph.install(g)
        AppPrefs.markNotifyAsked(ctx)                       /* the one-time notification prompt has its own test (PhoneFlowTest) */
        runBlocking { g.auth.restore(); if (signedIn) g.wallet.refresh("u-1") }
    }
    @After fun tearDown() { g.market.stop(); marketScope.cancel(); server.shutdown() }

    /* a screen alone, on the same sky background as in the app (OmRoot draws every route on SkyBackground) */
    protected fun inApp(content: @androidx.compose.runtime.Composable () -> Unit) =
        compose.setContent { OmTheme(reducedMotion = true) { com.omwallet.core.design.SkyBackground(androidx.compose.ui.Modifier.fillMaxSize()) { content() } } }
    protected fun startMarket() { g.market.start(marketScope); compose.waitUntil(10_000) { g.market.state.value.quotes.isNotEmpty() } }
    /* waits like a person: what the server answered is really handed to the screen before each look */
    protected fun until(ms: Long = 10_000, ok: () -> Boolean) = compose.waitUntil(ms) { compose.waitForIdle(); ok() }
    protected fun waitText(t: String, substring: Boolean = false) =
        try { compose.waitUntil(10_000) { compose.onAllNodesWithText(t, substring = substring, useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty() } }
        catch (e: androidx.compose.ui.test.ComposeTimeoutException) { throw AssertionError("« $t » never came. On screen: " + texts(), e) }
    /* every text on screen: what a failed wait says instead of only « timeout » */
    protected fun texts(): String = compose.onAllNodes(androidx.compose.ui.test.SemanticsMatcher("any") { true }, useUnmergedTree = true).fetchSemanticsNodes()
        .flatMap { n -> if (androidx.compose.ui.semantics.SemanticsProperties.Text in n.config) n.config[androidx.compose.ui.semantics.SemanticsProperties.Text].map { it.text } else emptyList() }.joinToString(" | ")
    protected fun waitCall(fn: String, times: Int = 1) =
        try { until(15_000) { backend.called(fn) == times } }
        catch (e: androidx.compose.ui.test.ComposeTimeoutException) { throw AssertionError("$fn was called ${backend.called(fn)} time(s) instead of $times. On screen: " + texts() + " · calls: " + backend.snapshot().takeLast(6).map { it.first }, e) }
    protected fun there(tag: String) = compose.onAllNodes(hasTestTag(tag), useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
    protected fun waitTag(tag: String) = try { until(20_000) { there(tag) } } catch (e: Throwable) { throw AssertionError("[$tag] never came. On screen: " + texts(), e) }
    /* on the page [page]: the thing is brought into view, then touched or written in */
    protected fun show(page: String, tag: String) {
        waitTag(page); runCatching { compose.onNodeWithTag(page).performScrollToNode(hasTestTag(tag)) }; waitTag(tag)
        /* the floating bar covers the bottom of a page: a little more scrolling, like a person */
        repeat(4) {
            val y = compose.onNodeWithTag(tag, useUnmergedTree = true).fetchSemanticsNode().boundsInRoot.center.y; val h = compose.onNodeWithTag(page).fetchSemanticsNode().boundsInRoot.bottom
            if (!there("tab_home") || y < h - 330f) return
            compose.onNodeWithTag(page).performTouchInput { swipe(center, androidx.compose.ui.geometry.Offset(centerX, centerY - 330f), 400) }; idle(400)
        }
    }
    protected fun tapOn(page: String, tag: String) { show(page, tag); compose.onNodeWithTag(tag).performClick(); pause() }
    protected fun writeIn(page: String, tag: String, text: String) { show(page, tag); val n = compose.onNode(hasTestTag(tag) and hasSetTextAction()); n.performTextReplacement(text); pause() }
    /* what a person does after a touch: a moment passes */
    protected fun pause() { compose.waitForIdle(); idle(400) }
    protected fun typed(tag: String) = compose.onNode(hasTestTag(tag) and hasSetTextAction()).fetchSemanticsNode().config[androidx.compose.ui.semantics.SemanticsProperties.EditableText].text
    /* the real app, « Plus », then that row */
    protected open val phone: androidx.activity.result.ActivityResultRegistryOwner? = null       /* its camera and its photos, when a test plays them */
    protected open val camera: com.omwallet.feature.member.CameraSource? = null
    protected fun startApp() = compose.setContent {
        val with = listOfNotNull(phone?.let { androidx.activity.compose.LocalActivityResultRegistryOwner provides it }, camera?.let { com.omwallet.feature.member.LocalCamera provides it })
        OmTheme(reducedMotion = true) { androidx.compose.runtime.CompositionLocalProvider(*with.toTypedArray()) { OmRoot() } }
    }
    protected fun openFromMenu(row: String) {
        startApp(); waitTag("tab_account"); compose.onNodeWithTag("tab_account").performClick(); tapOn("more_list", row) }
    /* the 6-digit code, key by key */
    protected fun code(c: String = "123456") { waitText("Saisissez votre code"); c.forEach { d -> compose.onAllNodesWithContentDescription(d.toString()).onLast().performClick() } }
    /* what a tagged text says (a value that shrinks to fit has its text one level lower) */
    protected fun read(tag: String): String { val n = compose.onNodeWithTag(tag, useUnmergedTree = true).fetchSemanticsNode(); val k = androidx.compose.ui.semantics.SemanticsProperties.Text; return (listOf(n) + n.children).first { k in it.config }.config[k].joinToString("") { it.text } }
    /* on how many lines a tagged text is written */
    protected fun lines(tag: String): Int = mutableListOf<androidx.compose.ui.text.TextLayoutResult>().also { compose.onNodeWithTag(tag, useUnmergedTree = true).fetchSemanticsNode().config[androidx.compose.ui.semantics.SemanticsActions.GetTextLayoutResult].action!!.invoke(it) }.first().lineCount
    protected fun has(t: String, substring: Boolean = false) = compose.onAllNodesWithText(t, substring = substring, useUnmergedTree = true).fetchSemanticsNodes().isNotEmpty()
    /* like a person: the thing is brought into view, then touched */
    protected fun click(t: String, substring: Boolean = false) { val n = compose.onAllNodesWithText(t, substring = substring).onLast(); runCatching { n.performScrollTo() }; n.performClick() }
    protected fun type(label: String, text: String) = compose.onAllNodes(hasSetTextAction() and hasText(label)).onFirst().performTextInput(text)
    protected fun idle(ms: Long) { shadowOf(Looper.getMainLooper()).idleFor(Duration.ofMillis(ms)); compose.waitForIdle() }

    /* Saves what the screen shows — the activity window plus any open sheet / dialog window, with its dim — to
       app/build/screenshots/api<sdk>-<lang>/<name>.png. Rendered with View.draw on a real Skia canvas (Robolectric native graphics). */
    protected fun shot(name: String) {
        val bmp = capture()
        val night = (compose.activity.resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES
        val dir = File("build/screenshots/api${Build.VERSION.SDK_INT}-${Locale.getDefault().language}${if (night) "-night" else ""}").apply { mkdirs() }
        File(dir, "$name.png").outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }
    /* reads the QR code really drawn on screen (pixels of the node tagged [tag]), as a phone camera would */
    protected fun readQr(tag: String): String {
        val bmp = capture()
        val r = compose.onNodeWithTag(tag, useUnmergedTree = true).fetchSemanticsNode().boundsInWindow
        val x = r.left.toInt().coerceAtLeast(0); val y = r.top.toInt().coerceAtLeast(0)
        val w = minOf(r.width.toInt(), bmp.width - x); val h = minOf(r.height.toInt(), bmp.height - y)
        val px = IntArray(w * h); bmp.getPixels(px, 0, w, x, y, w, h)
        val src = com.google.zxing.RGBLuminanceSource(w, h, px)
        return com.google.zxing.qrcode.QRCodeReader().decode(com.google.zxing.BinaryBitmap(com.google.zxing.common.HybridBinarizer(src))).text
    }
    protected fun bitmap(): Bitmap = capture()
    protected fun runBlockingRefresh() = runBlocking { g.wallet.refresh("u-1") }
    private fun capture(): Bitmap {
        compose.waitForIdle(); idle(400)
        val wmg = Class.forName("android.view.WindowManagerGlobal").getMethod("getInstance").invoke(null)
        @Suppress("UNCHECKED_CAST") val names = wmg.javaClass.getMethod("getViewRootNames").invoke(wmg) as Array<String>
        val roots = names.mapNotNull { wmg.javaClass.getMethod("getRootView", String::class.java).invoke(wmg, it) as? android.view.View }.filter { it.isShown && it.width > 0 }
        val screen = compose.activity.window.decorView
        val bmp = Bitmap.createBitmap(screen.width, screen.height, Bitmap.Config.ARGB_8888)
        val canvas = android.graphics.Canvas(bmp)
        canvas.drawColor(android.graphics.Color.rgb(247, 251, 255))
        roots.forEach { v ->
            val lp = v.layoutParams as? android.view.WindowManager.LayoutParams
            if (v !== screen && lp != null && (lp.flags and android.view.WindowManager.LayoutParams.FLAG_DIM_BEHIND) != 0)
                canvas.drawColor(android.graphics.Color.argb((lp.dimAmount * 255).toInt(), 0, 0, 0))
            val loc = IntArray(2); v.getLocationOnScreen(loc)
            canvas.save(); canvas.translate(loc[0].toFloat(), loc[1].toFloat()); v.draw(canvas); canvas.restore()
        }
        return bmp
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
open class ScreensFrTest : ScreenTestBase() {

    @Test fun home_counts_only_real_values_and_has_no_transfer_or_cfa() {
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        startMarket()
        waitText("Solde total")
        waitText("$", substring = true)
        /* 0.0123 BTC × 91 234.50 + 150.25 USDT ÷ 0.9998 + 0.5 ETH × 3 050.10 + 20.500 OMR × 2.6008 */
        val expected = 0.0123 * 91234.5 + 150.25 / 0.9998 + 0.5 * 3050.1 + 20.5 * 2.6008
        waitText(com.omwallet.core.data.Fmt.money(expected))
        /* no transfer feature on the home (the status « Transfert confirmé » of a confirmed send may appear in the recent activity) */
        assertTrue(!has("Transfert") && !has("Transférer") && !has("Envoyer de l’argent"))
        assertTrue(!has("XOF", substring = true) && !has("CFA", substring = true))
        /* 14.7.0 (owner's reference image): three round actions on the home, Markets in the menu */
        listOf("Déposer", "Retirer", "Envoyer", "Échanger", "Marchés").forEach { assertTrue(it, has(it)) }
        shot("01_home")
        click("Marchés")
        waitText("+1.37%"); waitText("−2.24%")
        shot("02_markets")
        compose.onNodeWithTag("tab_assets").performClick()
        waitText("Votre portefeuille"); waitText("Mes actifs"); waitText("Bitcoin")
        shot("02b_assets")
        /* 14.5: Account is on the home header (the main menu is Home · Markets · Spot · Swap · Assets) */
        compose.onNodeWithTag("tab_home").performClick(); idle(600)
        compose.onNodeWithTag("home_account").performClick()
        waitText("Admin Control")
        shot("03_account")
    }

    @Test fun spot_live_market_and_swap_stays_in_progress_until_the_admin() {
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        startMarket()
        waitText("Solde total")
        listOf("tab_home", "tab_markets", "tab_swap", "tab_assets", "tab_account").forEach { compose.onNodeWithTag(it).assertExists() }
        compose.onNodeWithTag("tab_account").performClick()       /* 15.7.0: Spot is opened from « Plus » */
        compose.onNodeWithTag("more_list").performScrollToNode(hasTestTag("more_spot")); compose.onNodeWithTag("more_spot").performClick()
        waitText("BTC/USDT"); waitText("Carnet d’ordres")
        compose.waitUntil(10_000) { has("Ordre au marché") }
        assertTrue(!has("limité", substring = true))                      /* no button that would not really execute, and no lesson about it */
        compose.waitUntil(15_000) { has("91,243.50") }                    /* first ask of the order book (server snapshot) */
        idle(600); shot("15_spot")
        compose.onNodeWithTag("tab_swap").performClick()
        waitText("Vous payez", substring = true)
        compose.onNodeWithTag("swap_amount").performTextInput("50")
        idle(400); shot("16_swap")
        compose.onNodeWithTag("swap").performScrollToNode(hasTestTag("swap_go")); compose.onNodeWithTag("swap_go").performClick()
        waitText("Vérifiez votre échange"); waitText("Prix valable", substring = true)
        assertTrue(has("0.000548", substring = true))
        assertTrue("the review names no provider of prices: " + texts(), has("Prix") && has("Frais") && !has("Binance", substring = true))
        shot("17_swap_review")
        compose.onNodeWithTag("review_confirm").performClick()
        compose.waitUntil(15_000) { has("Terminé") }                       /* 50 dollars: no code; the result screen, not the « submitting » step */
        assertTrue(has("En cours"))
        assertEquals(1, backend.called("swap_execute"))
        val body = backend.bodyOf("swap_execute")!!
        assertTrue(body, body.contains("\"p_quote\":\"q-1\"") && body.contains("\"p_idempotency_key\":\"and-") && body.contains("\"p_pin_grant\":null"))
        assertTrue(!has("Échange confirmé"))                              /* nothing is credited before the administrator */
        shot("18_swap_pending")
    }

    /* owner's rule: the code only above 500 dollars; the value is the one the server fixed with the price */
    @Test fun a_swap_worth_more_than_500_dollars_asks_for_the_code() {
        backend.quoteUsd = 912.4
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        waitText("Solde total"); compose.onNodeWithTag("tab_swap").performClick(); waitText("Vous payez")
        compose.onNodeWithTag("swap_amount").performTextInput("50"); compose.onNodeWithTag("swap_go").performClick()
        waitText("Vérifiez votre échange"); compose.onNodeWithTag("review_confirm").performClick()
        waitText("Saisissez votre code"); assertEquals("nothing leaves before the code", 0, backend.called("swap_execute"))
        code(); waitCall("swap_execute")
        assertTrue(backend.bodyOf("swap_execute")!!.contains("\"p_pin_grant\":\"7d0e0c1e"))
    }

    @Test fun swap_not_activated_on_the_server_says_so_and_records_nothing() {
        backend.swapOff = true
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        waitText("Solde total")
        compose.onNodeWithTag("tab_swap").performClick()
        waitText("Vous payez", substring = true)
        compose.onNodeWithTag("swap_amount").performTextInput("10")
        compose.onNodeWithTag("swap").performScrollToNode(hasTestTag("swap_go")); compose.onNodeWithTag("swap_go").performClick()
        waitText("L’échange n’est pas encore activé sur le serveur.")
        assertEquals(0, backend.called("swap_execute"))
    }

    @Test fun opening_presentation_three_screens_then_sign_in() {
        runBlocking { g.auth.signOut() }
        val ctx = ApplicationProvider.getApplicationContext<Context>()
        ctx.getSharedPreferences("om_onboarding", Context.MODE_PRIVATE).edit().clear().commit()
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        waitText("Votre portefeuille numérique, toujours avec vous")
        assertTrue(has("Passer")); assertTrue(has("Découvrir le portefeuille"))
        shot("00a_promo_1")
        compose.onNodeWithTag("onb_cta_0").performClick(); idle(700)
        waitText("Une expérience plus simple"); shot("00b_promo_2")
        compose.onNodeWithTag("onb_cta_1").performClick(); idle(700)
        waitText("Protégé par votre code"); assertTrue(!has("Passer")); shot("00c_promo_3")
        compose.onNodeWithTag("onb_cta_2").performClick()
        waitText("Bon retour")
        assertTrue(OnboardingPrefs.seen(ctx))
    }
    @Test fun opening_presentation_skip_goes_to_sign_in() {
        runBlocking { g.auth.signOut() }
        val ctx = ApplicationProvider.getApplicationContext<Context>()
        ctx.getSharedPreferences("om_onboarding", Context.MODE_PRIVATE).edit().clear().commit()
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        waitText("Passer")
        compose.onNodeWithTag("onb_skip").performClick()
        waitText("Bon retour")
        assertTrue(OnboardingPrefs.seen(ctx))
    }
    @Test fun login_errors_under_the_fields_then_home() {
        runBlocking { g.auth.signOut() }
        OnboardingPrefs.markSeen(ApplicationProvider.getApplicationContext())
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        waitText("Bon retour")
        click("Se connecter")
        waitText("Saisissez une adresse e-mail valide.")
        type("E-mail", "amina@example.com"); type("Mot de passe", "wrong-pass")
        click("Se connecter")
        waitText("E-mail ou mot de passe incorrect.")
        shot("00_login_error")
    }
    @Test fun sign_up_in_the_app_with_mandatory_phone_then_check_your_inbox() {
        runBlocking { g.auth.signOut() }
        OnboardingPrefs.markSeen(ApplicationProvider.getApplicationContext())
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        waitText("Bon retour")
        click("Pas encore de compte ? Créer un compte")
        waitText("Créer un compte")
        click("Créer mon compte")                                      /* nothing is sent while a field is wrong */
        waitText("Saisissez une adresse e-mail valide.")
        assertTrue(has("Saisissez un numéro de téléphone valide pour ce pays.") && has("Le mot de passe doit contenir au moins 8 caractères."))
        assertEquals(0, backend.snapshot().count { it.first.startsWith("/auth/v1/signup") })
        type("Prénom", "Nadia"); type("Nom", "Al Said"); type("E-mail", "nadia@example.com")
        type("Numéro de téléphone", "9123 4567"); type("Mot de passe", "secret-pass-1")
        shot("00d_signup")
        click("Créer mon compte")
        waitText("Vérifiez votre boîte e-mail")                          /* e-mail confirmation required: the screen says so, nothing pretends the account is ready */
        assertTrue(has("nadia@example.com", substring = true))
        val body = backend.snapshot().last { it.first.startsWith("/auth/v1/signup") }.second
        assertTrue(body, body.contains("\"phone\":\"+96891234567\"") && body.contains("\"country\":\"OM\"") && body.contains("\"first_name\":\"Nadia\"") &&
            body.contains("\"last_name\":\"Al Said\"") && body.contains("\"language\":\"fr\"") && body.contains("\"email\":\"nadia@example.com\""))
        assertEquals(1, backend.snapshot().count { it.first.startsWith("/auth/v1/signup") })
        shot("00e_signup_check_inbox")
        click("Se connecter")
        waitText("Bon retour")
    }
    @Test fun sign_up_another_country_server_error_then_signed_in_at_once() {
        runBlocking { g.auth.signOut() }
        OnboardingPrefs.markSeen(ApplicationProvider.getApplicationContext())
        backend.signup = "exists"
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        waitText("Bon retour")
        click("Pas encore de compte ? Créer un compte")
        waitText("Créer un compte")
        compose.onNodeWithTag("signup_country").performClick()
        compose.onNodeWithTag("country_CI").performClick()                  /* Côte d'Ivoire, +225 */
        type("E-mail", "amina@example.com"); type("Numéro de téléphone", "07 08 09 10 11"); type("Mot de passe", "secret-pass-1")
        click("Créer mon compte")
        waitText("Un compte existe déjà avec cet e-mail. Connectez-vous.")
        val body = backend.snapshot().last { it.first.startsWith("/auth/v1/signup") }.second
        assertTrue(body, body.contains("\"phone\":\"+225708091011\"") && body.contains("\"country\":\"CI\""))
        backend.signup = "session"                                          /* a project that signs the person in at once */
        click("Créer mon compte")
        waitText("Solde total")
    }

    @Test fun asset_detail_with_real_chart_tabs_and_networks() {
        startMarket()
        inApp { AssetDetailScreen("BTC", {}, {}, {}, {}) }
        waitText("Plus haut 24 h")
        until { backend.snapshot().any { it.first.startsWith("/api/v3/klines") } }
        idle(300)
        shot("04_asset_btc")
        /* the present: the change over 24 h; under the finger: the date of the point, and the change since the start of the curve */
        assertTrue(read("asset_change"), read("asset_change").endsWith("24 h"))
        bitmap(); compose.onNodeWithTag("asset_chart").performTouchInput { down(androidx.compose.ui.geometry.Offset(width * .5f, height * .5f)); moveBy(androidx.compose.ui.geometry.Offset(60f, 0f)); moveBy(androidx.compose.ui.geometry.Offset(40f, 0f)) }; idle(100)
        assertTrue("a date and a time: " + read("asset_change"), Regex("""\d{1,2} \S+ \d{2}:\d{2}$""").containsMatchIn(read("asset_change")))
        shot("04b_asset_btc_read")
        compose.onNodeWithTag("asset_chart").performTouchInput { up() }; idle(100)
        assertTrue("the finger lifted, the present again: " + read("asset_change"), read("asset_change").endsWith("24 h"))
        click("Réseaux")
        waitText("Norme BTC")
        waitText("Frais", substring = true)
    }

    @Test fun activity_shows_honest_statuses_and_keeps_cfa_archived() {
        val opened = mutableListOf<String>(); inApp { ActivityScreen(androidx.compose.foundation.layout.PaddingValues()) { opened += it } }
        waitText("En cours")                                           /* the pending send AND the withdrawal being handled: only « En cours » */
        assertTrue(has("Transfert confirmé"))                          /* the incoming, confirmed one */
        assertTrue(!has("Autorisé admin") && !has("À confirmer") && !has("administrateur", substring = true))
        waitText("Historique CFA (archivé)")
        assertTrue(!has("50,000", substring = true) && !has("50000", substring = true))     /* archived rows hidden until asked */
        shot("05_activity")
        assertTrue("the name of another person is hidden: " + texts(), !has("Sara", substring = true) && !has("Yusuf", substring = true))
        click("Sa###K.", substring = true)
        assertEquals("a row opens its own page", listOf("tx-send"), opened)
    }

    @Test fun deposit_never_shows_an_address_the_server_did_not_give() {
        inApp { DepositScreen("USDT") {} }
        waitText("Choisissez le réseau")
        click("TRON")
        waitText("Adresse de dépôt indisponible")
        assertTrue(!has("Copier l’adresse"))
        assertEquals(1, backend.called("get_receive_address"))
        shot("07_deposit_unavailable")
    }

    @Test fun first_deposit_request_creates_the_accounts_own_address_then_shows_it_with_its_qr() {
        backend.addr = "pending"
        inApp { DepositScreen("USDT") {} }
        waitText("Choisissez le réseau")
        click("TRON")
        waitText("Copier l’adresse"); assertTrue(has("Partager")); compose.onNodeWithTag("deposit_qr", useUnmergedTree = true).assertIsDisplayed()      /* the page went there by itself */
        val shown = compose.onNodeWithTag("deposit_address", useUnmergedTree = true).fetchSemanticsNode().config[androidx.compose.ui.semantics.SemanticsProperties.Text].joinToString("") { it.text }
        assertEquals("the whole address, on two lines", "TZ2nw5y4azp1wkY89kPTBqUPtRhCguWhjY", shown.filter { it.isLetterOrDigit() })
        assertTrue(backend.snapshot().count { it.first.startsWith("/functions/v1/wallet-addresses") } == 1)   /* created once, on the first request */
        assertEquals(2, backend.called("get_receive_address"))
        /* 14.5.2: the QR code on screen is readable and gives exactly this address (it was drawn white on white in 14.5.0) */
        assertEquals("TZ2nw5y4azp1wkY89kPTBqUPtRhCguWhjY", readQr("deposit_qr"))
        shot("07b_deposit_address_qr")
    }

    @Test fun crypto_withdrawal_errors_appear_under_the_fields() {
        inApp { WithdrawScreen("USDT") {} }
        waitText("Adresse de destination")
        click("TRC20")
        type("Adresse de destination", "0x52908400098527886E0F7030069857D2E4169EE7")
        type("Montant", "200")
        waitText("Cette adresse n’est pas valide pour TRON.")
        waitText("Solde disponible insuffisant.")
        compose.onNodeWithTag("withdraw").performScrollToNode(hasText("Vos demandes")); idle(200)
        waitText("Soumis")                                          /* the existing ETH request: submitted → in progress → completed */
        assertTrue(has("En cours") && !has("Autorisé admin"))
        shot("08_withdraw_errors")
    }

    /* 20.1.1.68: a normal person is told the bank withdrawal is validated within 24 to 48 hours; the administrator is not */
    @Test fun bank_withdrawal_delay_is_announced_to_a_normal_person() {
        backend.admin = false; runBlocking { g.auth.restore() }
        inApp { WithdrawScreen(null) {} }
        waitText("Validation sous 24 à 48 heures")
        shot("08c_withdraw_bank_delay")
    }

    @Test fun bank_withdrawal_delay_is_not_shown_to_the_administrator() {
        inApp { WithdrawScreen(null) {} }
        waitText("Bank Muscat", substring = true)
        assertTrue(!has("24 à 48", substring = true))
    }

    /* the same rule for a withdrawal to a bank: 100 rials (260 dollars) go without the code, 200 rials (520 dollars) ask for it */
    @Test fun a_bank_withdrawal_worth_more_than_500_dollars_asks_for_the_code() {
        backend.omr = 1000.0
        inApp { WithdrawScreen(null) {} }
        waitText("Titulaire du compte")
        fun fill(amount: String) {
            compose.onNodeWithTag("wd_amount").performTextReplacement(amount); compose.onNodeWithTag("wd_holder").performTextReplacement("Adam Toure"); compose.onNodeWithTag("wd_account").performTextReplacement("0123456789")
            compose.onNodeWithTag("wd_bank").performClick(); waitText("National Bank of Oman"); click("National Bank of Oman"); idle(300)
            compose.onNodeWithTag("wd_next").performClick(); waitText("Vérifiez votre retrait"); compose.onNodeWithTag("wd_confirm").performClick()
        }
        fill("200"); waitText("Saisissez votre code"); assertEquals("nothing leaves before the code", 0, backend.called("withdraw_request"))
        code(); waitCall("withdraw_request")
        waitText("Fermer"); click("Fermer"); idle(300)
        fill("100"); waitCall("withdraw_request", 2)
        assertEquals(1, backend.called("verify_pin"))
    }

    @Test fun withdrawal_to_binance_is_a_plain_button_and_names_the_destination_in_the_review() {
        backend.vault.save("tron", "TZ2nw5y4azp1wkY89kPTBqUPtRhCguWhjY", "Binance", -1)      /* the owner's rule: crypto leaves only to a saved wallet */
        inApp { WithdrawScreen("USDT") {} }
        waitText("Adresse de destination")
        click("Binance")
        assertTrue(!has("Retirer vers votre compte Binance") && !has("MÊME réseau", substring = true))   /* no guide, no explanation */
        click("TRC20")
        type("Adresse de destination", "TZ2nw5y4azp1wkY89kPTBqUPtRhCguWhjY")
        type("Montant", "1")
        click("Continuer")
        waitText("Confirmer le retrait")
        assertTrue(has("Destination") && has("Binance"))
        shot("08b_withdraw_binance_review")
    }

    @Test fun internal_send_by_email_is_confirmed_at_once() {
        inApp { SendScreen(null, {}, {}) }
        waitText("Crypto à envoyer")
        type("Wallet ID ou e-mail du destinataire", "sara@example.com")
        idle(600)
        waitText("Sa###K.", substring = true); assertTrue("the name of another person is hidden", !has("Sara K.", substring = true))
        assertEquals("the round mark carries the first letter", "S", read("person_mark"))
        compose.onNodeWithTag("tile_USDT").performClick()
        type("Montant", "5")
        click("Continuer")
        waitText("Vérifiez votre envoi")
        shot("09_send_review")
        click("Envoyer")
        waitText("Saisissez votre code")
        repeat(6) { compose.onAllNodesWithContentDescription("0").onLast().performClick() }
        waitText("Code incorrect. 4 essais restants.")                  /* the server allows five */
        "123456".forEach { d -> compose.onAllNodesWithContentDescription(d.toString()).onLast().performClick() }
        waitText("Transfert confirmé")                                  /* 20.1.1.68: the server confirms at once */
        assertTrue(has("Confirmé") && !has("Votre envoi est en cours.") && !has("Envoi enregistré"))
        assertEquals(1, compose.onAllNodesWithText("En cours", useUnmergedTree = true).fetchSemanticsNodes().size)   /* the passed step only, no « in progress » chip */
        /* 15.6.0: the lines of the result breathe (the two buttons were 2 px apart and the text touched the first one) */
        val d = compose.activity.resources.displayMetrics.density
        fun box(t: String) = compose.onAllNodesWithText(t).onFirst().fetchSemanticsNode().boundsInWindow
        assertTrue("the two buttons touch", box("Nouvel envoi").top - box("Voir le reçu").bottom >= 8 * d)
        assertTrue("the text touches the button", box("Voir le reçu").top - box("Confirmé").bottom >= 8 * d)
        assertTrue(!has("À confirmer") && !has("administrateur", substring = true) && !has("OM Wallet confirme", substring = true) && !has("Confirmé par admin"))
        val body = backend.bodyOf("transfer_crypto")!!
        assertTrue(body, body.contains("\"p_to_yor_id\":\"OM2210\"") && body.contains("\"p_idempotency_key\":\"and-") && body.contains("\"p_pin_grant\":\"7d0e0c1e"))
        assertEquals(1, backend.called("transfer_crypto"))
        shot("10_send_done")
    }

    /* 20.1.1.68: the instant send is listed in Activity as a confirmed transfer (the web app had hidden it) */
    @Test fun an_instant_send_is_listed_as_a_confirmed_transfer() {
        backend.sentNow = true
        runBlocking { g.wallet.refresh("u-1") }
        inApp { ActivityScreen(androidx.compose.foundation.layout.PaddingValues()) }
        waitText("Sa###K.", substring = true)
        assertTrue(compose.onAllNodesWithText("Transfert confirmé", useUnmergedTree = true).fetchSemanticsNodes().size >= 2)   /* the incoming one and the new one */
    }

    @Test fun admin_one_confirm_one_credit_and_the_row_stays_in_place() {
        assertTrue((g.auth.state.value as AuthState.SignedIn).isAdmin)
        inApp { AdminScreen {} }
        waitText("Amina Al Balushi"); waitText("Sara Khalid")
        shot("11_admin_internal")
        click("Mettre en pause")                                       /* not final: stays pending, still confirmable and refusable */
        waitText("En pause")
        assertEquals(1, backend.called("admin_tx_pause"))
        assertTrue(!has("Mettre en pause") && has("Refuser"))
        shot("11b_admin_paused")
        click("Confirmer")
        waitText("12.5 USDT", substring = true)
        shot("12_admin_confirm_dialog")
        click("Confirmer")
        waitText("Confirmé")
        assertEquals(1, backend.called("admin_tx_confirm"))
        assertTrue(has("Amina Al Balushi") && has("Sara Khalid"))                 /* still in place, no button under the finger */
        assertTrue(!has("Refuser"))
        shot("13_admin_confirmed")
        click("Trust Wallet")
        waitText("Trust Wallet (WalletConnect v2)")
        assertTrue(!has("Connecter"))
        shot("14_admin_trust")
    }

    @Test fun admin_credit_transfer_checks_then_sends_once_and_shows_only_what_the_server_answers() {
        inApp { AdminScreen {} }
        waitText("Amina Al Balushi"); waitText("Sara Khalid")
        compose.onAllNodesWithText("Crédit").onLast().performScrollTo().performClick()           /* the fifth tab is reached by sliding the tab row */
        waitText("Transfert de crédit Oman")
        click("Vérifier")                                                  /* empty form: nothing is sent, the fields say what is wrong */
        waitText("Entrez un numéro omanais valide.")
        assertEquals(0, backend.called("admin_topup_send"))
        type("Numéro de téléphone (8 chiffres)", "99887766")
        type("Montant (OMR)", "5")
        click("Vérifier")
        waitText("5.000 OMR", substring = true)
        shot("15_admin_topup_review")
        assertEquals(0, backend.called("admin_topup_send"))                /* the review is not a sending */
        click("Envoyer maintenant")
        waitText("Crédit envoyé")
        assertEquals(1, backend.called("admin_topup_send"))
        assertTrue(has("TID TID778899") && has("Référence OMT0001"))        /* only what the server answered */
        shot("16_admin_topup_done")
    }
}

/* the same screens on a phone set to its dark theme (the app follows the phone): screenshots in build/screenshots/api33-fr-night */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-night-xxhdpi", application = android.app.Application::class)
class ScreensFrNightTest : ScreensFrTest()

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [33], qualifiers = "fr-rFR-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class NonAdminTest : ScreenTestBase() {
    @Before fun notAdmin() { backend.admin = false; runBlocking { g.auth.restore() } }
    @Test fun the_admin_entry_only_exists_for_a_server_confirmed_admin() {
        assertTrue(!(g.auth.state.value as AuthState.SignedIn).isAdmin)
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        waitText("Solde total")
        compose.onNodeWithTag("home_account").performClick()
        idle(900); shot("99_nonadmin_account")
        /* the taller glass layout puts « Se déconnecter » below the fold of the lazy list: scroll to it */
        compose.onAllNodes(androidx.compose.ui.test.SemanticsMatcher.keyIsDefined(androidx.compose.ui.semantics.SemanticsProperties.VerticalScrollAxisRange)).onLast().performScrollToNode(hasText("Se déconnecter"))
        waitText("Se déconnecter")
        assertTrue(!has("Admin Control"))
    }
}

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [31, 33], qualifiers = "ar-w411dp-h891dp-xxhdpi", application = android.app.Application::class)
class ScreensArTest : ScreenTestBase() {
    @Test fun arabic_opening_presentation_and_sign_in() {
        runBlocking { g.auth.signOut() }
        val ctx = ApplicationProvider.getApplicationContext<Context>()
        ctx.getSharedPreferences("om_onboarding", Context.MODE_PRIVATE).edit().clear().commit()
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        waitText("محفظتك الرقمية معك"); assertTrue(has("تخطي")); assertTrue(has("اكتشف المحفظة"))
        shot("00a_promo_1")
        compose.onNodeWithTag("onb_skip").performClick()
        waitText("أهلاً بك من جديد")
        shot("00_login")
    }
    @Test fun arabic_right_to_left_home_markets_and_send() {
        compose.setContent { OmTheme(reducedMotion = true) { OmRoot() } }
        startMarket()
        waitText("الرصيد الإجمالي")
        shot("01_home")
        click("الأسواق")
        waitText("+1.37%")
        shot("02_markets")
    }
    @Test fun arabic_send_and_withdraw() {
        inApp { SendScreen(null, {}, {}) }
        waitText("العملة المراد إرسالها")
        type("معرّف المحفظة أو بريد المستلم", "sara@example.com")
        idle(600)
        waitText("Sa###K.", substring = true)
        shot("03_send")
    }
}

package com.omwallet.app

import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.statusBars
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.compose.ui.platform.testTag
import androidx.compose.foundation.layout.size
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.foundation.shape.CircleShape

import androidx.compose.runtime.setValue

import androidx.compose.animation.togetherWith

import androidx.compose.ui.graphics.graphicsLayer

import androidx.compose.ui.draw.shadow

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.fadeIn
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NamedNavArgument
import androidx.navigation.NavGraphBuilder
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.omwallet.core.data.AuthState
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmSprings
import com.omwallet.core.design.SkyBackground
import com.omwallet.core.design.backdrop
import com.omwallet.core.design.glass
import com.omwallet.core.design.pressable
import com.omwallet.core.design.rememberOmHaptics
import com.omwallet.core.ui.LocalMoneyGate
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.MoneyGate
import com.omwallet.core.ui.NoticeHost
import com.omwallet.core.ui.Notices
import com.omwallet.core.ui.R
import com.omwallet.core.ui.RestrictedBand
import com.omwallet.core.ui.omGraph
import com.omwallet.feature.admin.AdminScreen
import com.omwallet.feature.admin.ConvertDesk
import com.omwallet.feature.admin.AdminSection
import com.omwallet.feature.admin.PersonScreen
import com.omwallet.feature.assets.AssetDetailScreen
import com.omwallet.feature.assets.AssetsScreen
import com.omwallet.feature.dashboard.HomeActions
import com.omwallet.feature.dashboard.HomeScreen
import com.omwallet.feature.deposit.DepositScreen
import com.omwallet.feature.history.ActivityScreen
import com.omwallet.feature.markets.MarketsScreen
import com.omwallet.feature.member.IdentityScreen
import com.omwallet.feature.member.NetworkScreen
import com.omwallet.feature.member.OperationScreen
import com.omwallet.feature.member.ReceiptScreen
import com.omwallet.feature.member.VaultScreen
import com.omwallet.feature.member.WalletNewScreen
import com.omwallet.feature.member.WalletProofScreen
import com.omwallet.feature.member.WalletsScreen
import com.omwallet.feature.send.SendScreen
import com.omwallet.feature.security.LockChoice
import com.omwallet.feature.security.PasswordScreen
import com.omwallet.feature.security.SecurityScreen
import com.omwallet.feature.security.TwoStepsGate
import com.omwallet.feature.security.TwoStepsScreen
import com.omwallet.feature.usbkey.UsbKeysScreen
import com.omwallet.feature.usbkey.UsbLoadScreen
import com.omwallet.feature.usbkey.UsbNewScreen
import com.omwallet.feature.usbkey.UsbUseScreen
import com.omwallet.feature.withdraw.Destination
import kotlinx.coroutines.launch
import com.omwallet.feature.withdraw.WithdrawScreen

enum class Tab(val route: String, val label: Int, val icon: Int) {
    /* 15.7.0: Home · Markets · Swap · Wallet · More — the bar always shows where one is. Spot is a page of Markets, opened from « More »
       (as on the site); Activity and everything about the account live in « More ». */
    Home("home", R.string.nav_home, OmIcons.Home), Markets("markets", R.string.nav_markets, OmIcons.Chart),
    Swap("swap", R.string.nav_swap, OmIcons.Swap), Assets("assets", R.string.nav_wallet, OmIcons.Wallet), More("account", R.string.nav_more, OmIcons.More),
}
private const val SPOT = "spot"

/* the tab lit for a route: a page without a tab of its own lights the one it belongs to */
internal fun tabOf(route: String?): Tab? = when (route) {
    "activity" -> Tab.More
    "spot" -> Tab.Markets
    else -> Tab.entries.firstOrNull { it.route == route }
}
private const val ACTIVITY = "activity"

/* 15.6.0 — which way the main menu moves: +1 when the new tab sits after the old one in the bar, -1 before it, 0 when either is not a tab
   (Activity, Spot, a detail page) or when nothing changes. The tab screens slide a little that way, so the bar and the page tell the same story. */
internal fun tabDirection(from: String?, to: String?): Int {
    val a = Tab.entries.indexOfFirst { it.route == from }
    val b = Tab.entries.indexOfFirst { it.route == to }
    return if (a < 0 || b < 0 || a == b) 0 else if (b > a) 1 else -1
}

/* a page that is opened ON TOP of the tab it came from (asset, deposit, withdrawal, send, vault, external wallets, USB key, security, admin): it slides in from the end and the page below recedes */
internal fun isDetail(route: String?): Boolean =
    route != null && (route.startsWith("asset/") || route.substringBefore('?').substringBefore('/') in DETAILS)
private val DETAILS = setOf("deposit", "withdraw", "send", "op", "receipt", "vault", "wallets", "usb", "network", "identity", "security", "admin")

@Composable
fun OmRoot() {
    val g = omGraph()
    val auth by g.auth.state.collectAsStateWithLifecycle()
    /* the short message after an action belongs to the whole app: it stays while the page that said it closes */
    val notices = androidx.compose.runtime.remember { Notices() }
    val ctx = androidx.compose.ui.platform.LocalContext.current; val machine = androidx.compose.runtime.remember { Machine.here(ctx) }
    androidx.compose.runtime.CompositionLocalProvider(LocalNotices provides notices) { Box(Modifier.fillMaxSize()) { if (machine.phone) Pages(g, auth) else OtherMachine(g, auth); NoticeHost() } }
}

@Composable
private fun Pages(g: com.omwallet.core.data.OmGraph, auth: AuthState) {
    SkyBackground(Modifier.fillMaxSize()) {
        when (val a = auth) {
            AuthState.Loading -> Box(Modifier.fillMaxSize())
            AuthState.SignedOut -> {
                /* the opening presentation is shown once, before the first sign-in */
                val ctx = androidx.compose.ui.platform.LocalContext.current
                LaunchedEffect(Unit) { TxWatchWorker.cancel(ctx) }          /* nobody is signed in: nothing to watch */
                var showIntro by androidx.compose.runtime.saveable.rememberSaveable { androidx.compose.runtime.mutableStateOf(!OnboardingPrefs.seen(ctx)) }
                androidx.compose.animation.AnimatedContent(showIntro, transitionSpec = {
                    (fadeIn(OmSprings.fade(320)) + androidx.compose.animation.scaleIn(initialScale = 0.94f)) togetherWith (fadeOut(OmSprings.fade(220)) + androidx.compose.animation.scaleOut(targetScale = 1.04f))
                }, label = "intro") { intro ->
                    var signUp by androidx.compose.runtime.saveable.rememberSaveable { androidx.compose.runtime.mutableStateOf(false) }
                    if (intro) OnboardingScreen { OnboardingPrefs.markSeen(ctx); showIntro = false }
                    else if (signUp) SignUpScreen(onBack = { signUp = false }) else LoginScreen(onSignUp = { signUp = true })
                }
            }
            /* the password was right, the account also asks the code of the authenticator app: nothing else is read before it */
            is AuthState.NeedsCode -> { val scope = androidx.compose.runtime.rememberCoroutineScope(); TwoStepsGate(onLeave = { scope.launch { g.auth.signOut() } }) }
            is AuthState.SignedIn -> {
                LaunchedEffect(a.profile.uid) { g.wallet.loadMirror(a.profile.uid); g.wallet.refresh(a.profile.uid) }
                val scope = androidx.compose.runtime.rememberCoroutineScope()
                LockGate(who = a.profile.displayName, onOther = { scope.launch { g.auth.signOut() } }) { NotifyGate { MainNav(a.isAdmin) } }
            }
        }
    }
}

private fun NavHostController.tab(route: String) = navigate(route) {
    popUpTo(graph.findStartDestination().id) { saveState = true }
    launchSingleTop = true; restoreState = route != Tab.More.route
}

/* a tap on the bar: back to the tab's own page when it is under the current one (Activity over « More »), otherwise to the tab. « More » always opens on its list,
   never on the page that was left open above it. */
private fun NavHostController.openTab(t: Tab) { if (!popBackStack(t.route, inclusive = false)) tab(t.route) }

private fun optional(vararg names: String) = names.map { navArgument(it) { type = NavType.StringType; nullable = true; defaultValue = null } }

/* every destination paints its own opaque background (15.6.0): a page that slides over another one hides it instead of showing it through */
private fun NavGraphBuilder.page(route: String, arguments: List<NamedNavArgument> = emptyList(), content: @Composable (NavBackStackEntry) -> Unit) =
    composable(route, arguments) { e -> SkyBackground(Modifier.fillMaxSize()) {
        /* under the band of a restricted account, when there is one: the background stays whole behind it */
        val top = LocalTopBand.current; Box(Modifier.fillMaxSize().then(if (top > 0) Modifier.padding(top = with(androidx.compose.ui.platform.LocalDensity.current) { top.toDp() }).consumeWindowInsets(WindowInsets.statusBars) else Modifier)) { content(e) }
    } }
/* the height of the band pinned at the top of every page, status bar included, in pixels */
private val LocalTopBand = androidx.compose.runtime.compositionLocalOf { 0 }

@Composable
fun MainNav(isAdmin: Boolean) {
    val nav = rememberNavController()
    val entry by nav.currentBackStackEntryAsState()
    val route = entry?.destination?.route
    val current = tabOf(route)
    val pad = PaddingValues(bottom = 112.dp)
    /* how the account stands: read when a page opens (every thirty seconds at most) and when the application comes back. A closed account is signed out and told why;
       while the identity is still to be proved, every way to move money leads to the identity page */
    val g = omGraph(); val notices = LocalNotices.current; val standing by g.standing.state.collectAsStateWithLifecycle()
    val first = stringResource(R.string.id_first); val scope = androidx.compose.runtime.rememberCoroutineScope()
    fun look(force: Boolean) = scope.launch { if (g.standing.look(force)) g.auth.signOut("user_banned") }
    LaunchedEffect(route) { look(false) }
    var away by androidx.compose.runtime.remember { androidx.compose.runtime.mutableStateOf(false) }
    LifecycleStartEffect(Unit) { if (away) { away = false; look(true) }; onStopOrDispose { away = true } }
    val shut = standing.identity != null; val gate = androidx.compose.runtime.remember(shut, first) { MoneyGate(shut) { notices.say(first, bad = true); nav.navigate("identity") { launchSingleTop = true } } }
    fun money(to: String) = gate.pass { nav.navigate(to) }()
    /* the side a page enters from: the end of the reading direction */
    val end = if (androidx.compose.ui.platform.LocalLayoutDirection.current == androidx.compose.ui.unit.LayoutDirection.Rtl) -1 else 1
    val behind = com.omwallet.core.design.rememberBackdrop()
    var band by androidx.compose.runtime.remember { androidx.compose.runtime.mutableIntStateOf(0) }
    androidx.compose.runtime.CompositionLocalProvider(LocalMoneyGate provides gate, LocalTopBand provides (if (standing.restricted) band else 0)) { Box(Modifier.fillMaxSize()) {
        NavHost(
            nav, startDestination = Tab.Home.route, modifier = Modifier.fillMaxSize().backdrop(behind),
            /* 14.4.0 « glass depth »: a new screen comes forward (from slightly behind and low), the old one recedes; back reverses it.
               15.6.0: the transition follows what the person did —
               · a tab → tab move slides a tenth of the width the way the bar moved (the page that leaves fades first, the new one follows: nothing is seen twice),
               · a page opened on top (asset, deposit, withdrawal, send) slides in from the end while the page below recedes by a quarter (parallax); back, or the back
                 gesture, scrubs it the other way,
               · everything else keeps the glass depth.
               Under « remove animations » Android scales every duration to zero, so nothing moves. */
            enterTransition = {
                val from = initialState.destination.route; val to = targetState.destination.route
                val dir = tabDirection(from, to)
                when {
                    isDetail(to) && !isDetail(from) -> slideInHorizontally(OmSprings.spatial()) { it * end } + fadeIn(OmSprings.fade(140))
                    dir != 0 -> slideInHorizontally(OmSprings.spatial()) { (it * 0.10f * dir * end).toInt() } + fadeIn(tween(210, delayMillis = 70))
                    else -> fadeIn(OmSprings.fade(260)) + androidx.compose.animation.scaleIn(OmSprings.spatial(), initialScale = 0.92f) + androidx.compose.animation.slideInVertically(OmSprings.spatial()) { it / 28 }
                }
            },
            exitTransition = {
                val from = initialState.destination.route; val to = targetState.destination.route
                val dir = tabDirection(from, to)
                when {
                    isDetail(to) && !isDetail(from) -> slideOutHorizontally(OmSprings.spatial()) { -(it * 0.26f).toInt() * end }
                    dir != 0 -> slideOutHorizontally(OmSprings.spatial()) { (-it * 0.10f * dir * end).toInt() } + fadeOut(tween(110))
                    else -> fadeOut(OmSprings.fade(180)) + androidx.compose.animation.scaleOut(OmSprings.standard(), targetScale = 1.04f)
                }
            },
            popEnterTransition = {
                val from = initialState.destination.route
                if (isDetail(from)) slideInHorizontally(OmSprings.spatial()) { -(it * 0.26f).toInt() * end }
                else fadeIn(OmSprings.fade(260)) + androidx.compose.animation.scaleIn(OmSprings.spatial(), initialScale = 1.04f)
            },
            popExitTransition = {
                val from = initialState.destination.route
                if (isDetail(from)) slideOutHorizontally(OmSprings.spatial()) { it * end } + fadeOut(OmSprings.fade(200))
                else fadeOut(OmSprings.fade(180)) + androidx.compose.animation.scaleOut(OmSprings.standard(), targetScale = 0.9f) + androidx.compose.animation.slideOutVertically(OmSprings.standard()) { it / 28 }
            },
        ) {
            page(Tab.Home.route) {
                HomeScreen(HomeActions(
                    deposit = { nav.navigate("deposit") }, withdraw = { money("withdraw") }, crypto = { nav.tab(Tab.Assets.route) },
                    markets = { nav.tab(Tab.Markets.route) }, send = { money("send") }, asset = { nav.navigate("asset/$it") }, activity = { nav.tab(ACTIVITY) },
                    account = { nav.tab(Tab.More.route) }, swap = gate.pass { nav.tab(Tab.Swap.route) }, usb = if (isAdmin) ({ nav.navigate("usb") }) else null, network = { nav.navigate("network") }, operation = { nav.navigate("op/$it") }, identity = { nav.navigate("identity") },
                ), pad) { if (isAdmin) ConvertDesk(back = false, Modifier.padding(top = 14.dp)) }
            }
            page(Tab.Assets.route) { AssetsScreen(onAsset = { nav.navigate("asset/$it") }, onDeposit = { nav.navigate("deposit") }, onSend = { money("send") }, onVault = { nav.navigate("vault") }, onWallets = { nav.navigate("wallets") }, contentPadding = pad) }
            page(Tab.Markets.route) { MarketsScreen(onAsset = { nav.navigate("asset/$it") }, contentPadding = pad, onSpot = { nav.navigate(SPOT) }, onReceive = { nav.navigate("deposit") }, onSwap = { nav.tab(Tab.Swap.route) }) }
            page(SPOT) { com.omwallet.feature.markets.SpotScreen(pad) }
            page(Tab.Swap.route) { com.omwallet.feature.markets.SwapScreen(pad) { if (isAdmin) ConvertDesk(back = true, Modifier.padding(top = 4.dp)) } }
            page(ACTIVITY) { ActivityScreen(pad) { nav.navigate("op/$it") } }
            /* 16.0.0 — one operation, then its receipt */
            page("op/{id}", listOf(navArgument("id") { type = NavType.StringType })) { e -> OperationScreen(e.arguments?.getString("id").orEmpty(), onBack = { nav.popBackStack() }, onReceipt = { nav.navigate("receipt/$it") }) }
            page("receipt/{id}", listOf(navArgument("id") { type = NavType.StringType })) { e -> ReceiptScreen(e.arguments?.getString("id").orEmpty(), onBack = { nav.popBackStack() }) }
            page(Tab.More.route) {
                AccountScreen(isAdmin, MoreActions(deposit = { nav.navigate("deposit") }, withdraw = { money("withdraw") }, send = { money("send") },
                    activity = { nav.navigate(ACTIVITY) }, spot = { nav.navigate(SPOT) }, vault = { nav.navigate("vault") }, wallets = { nav.navigate("wallets") }, usb = { nav.navigate("usb") }, network = { nav.navigate("network") }, identity = { nav.navigate("identity") }, security = { nav.navigate("security") }, admin = { nav.navigate("admin") }), contentPadding = pad)
            }
            page("asset/{sym}", listOf(navArgument("sym") { type = NavType.StringType })) { e ->
                val sym = e.arguments?.getString("sym").orEmpty()
                AssetDetailScreen(sym, onBack = { nav.popBackStack() }, onDeposit = { nav.navigate("deposit?asset=$it") }, onWithdraw = { money("withdraw?asset=$it") }, onSend = { money("send?asset=$it") }, onOperation = { nav.navigate("op/$it") })
            }
            page("deposit?asset={asset}", listOf(navArgument("asset") { type = NavType.StringType; nullable = true; defaultValue = null })) { e ->
                DepositScreen(e.arguments?.getString("asset"), onBack = { nav.popBackStack() })
            }
            page("withdraw?asset={asset}&network={network}&address={address}&memo={memo}", optional("asset", "network", "address", "memo")) { e ->
                val a = e.arguments; val network = a?.getString("network"); val address = a?.getString("address")
                WithdrawScreen(a?.getString("asset"), if (network != null && address != null) Destination(network, address, a.getString("memo")) else null,
                    onRegister = { n, to -> nav.navigate("wallets/new?network=$n&address=$to") }, onIdentity = { nav.navigate("identity") }, onBack = { nav.popBackStack() })
            }
            page("identity") { IdentityScreen(onBack = { nav.popBackStack() }) }
            page("network") { NetworkScreen(onBack = { nav.popBackStack() }, onUsb = { nav.navigate("usb") }, onOperation = { nav.navigate("op/$it") }) }
            page("vault") { VaultScreen(onBack = { nav.popBackStack() }) }
            page("wallets") {
                WalletsScreen(onBack = { nav.popBackStack() }, onAdd = { nav.navigate("wallets/new") }, onProve = { nav.navigate("wallets/prove/$it") },
                    onSend = { asset, w -> money("withdraw?asset=$asset&network=${w.network}&address=${w.address}" + (w.memo?.let { "&memo=$it" } ?: "")) })
            }
            page("wallets/new?network={network}&address={address}", optional("network", "address")) { e -> WalletNewScreen(e.arguments?.getString("network"), e.arguments?.getString("address"), onBack = { nav.popBackStack() }) }
            page("wallets/prove/{id}", listOf(navArgument("id") { type = NavType.StringType })) { e -> WalletProofScreen(e.arguments?.getString("id").orEmpty(), onBack = { nav.popBackStack() }) }
            page("send?asset={asset}", listOf(navArgument("asset") { type = NavType.StringType; nullable = true; defaultValue = null })) { e ->
                SendScreen(e.arguments?.getString("asset"), onBack = { nav.popBackStack() }, onActivity = { nav.popBackStack(); nav.tab(ACTIVITY) }, onReceipt = { nav.navigate("receipt/$it") })
            }
            page("security") {
                val ctx = androidx.compose.ui.platform.LocalContext.current
                SecurityScreen(LockChoice({ AppPrefs.lockOn(ctx) }, { AppPrefs.setLock(ctx, it) }, { AppLock.available(ctx) }, { AppPrefs.lockAfter(ctx) }, { AppPrefs.setLockAfter(ctx, it) }),
                    onBack = { nav.popBackStack() }, onTwoSteps = { nav.navigate("security/two") }, onPassword = { nav.navigate("security/password") })
            }
            page("security/two") { TwoStepsScreen(onBack = { nav.popBackStack() }) }
            page("security/password") { PasswordScreen(onBack = { nav.popBackStack() }) }
            /* 16.0.0 — the USB key: one page per job, each with its own memory. Leaving a page forgets its passwords, its 24 words and the open key. */
            page("usb") { UsbKeysScreen(onBack = { nav.popBackStack() }, onNew = { nav.navigate("usb/new") }, onLoad = { nav.navigate("usb/load/$it") }, onUse = { nav.navigate("usb/use") }) }
            page("usb/new") { UsbNewScreen(onBack = { nav.popBackStack() }, onLoad = { nav.popBackStack(); nav.navigate("usb/load/$it") }) }
            page("usb/load/{id}", listOf(navArgument("id") { type = NavType.StringType })) { e -> UsbLoadScreen(e.arguments?.getString("id").orEmpty(), onBack = { nav.popBackStack() }) }
            page("usb/use") { UsbUseScreen(onBack = { nav.popBackStack() }, onWithdraw = { nav.popBackStack(); money("withdraw?asset=$it") }) }
            /* the admin destination exists only for a server-confirmed administrator */
            if (isAdmin) {
                page("admin") { AdminScreen(onBack = { nav.popBackStack() }) { nav.navigate("admin/$it") } }
                page("admin/{section}", listOf(navArgument("section") { type = NavType.StringType })) { e -> AdminSection(e.arguments?.getString("section").orEmpty(), onBack = { nav.popBackStack() }, onReceipt = { nav.navigate("receipt/$it") }, onActivity = { nav.tab(ACTIVITY) }) { nav.navigate("admin/$it") } }
                page("admin/user/{id}", listOf(navArgument("id") { type = NavType.StringType })) { e -> PersonScreen(e.arguments?.getString("id").orEmpty(), onBack = { nav.popBackStack() }) }
            }
        }
        if (current != null) BottomBar(current, behind) { nav.openTab(it) }
        if (standing.restricted) RestrictedBand(Modifier.align(Alignment.TopCenter).onSizeChanged { band = it.height })
    } }
}

/* Bottom bar — 16.0.0, the site's of today: a glass capsule floating over the page (what passes behind it is seen blurred), a soft shadow, the five destinations
   Home · Markets · Swap · Wallet · More; a tinted pill glides (spring) under the active item, whose icon lifts and whose label turns bold.
   Same destinations, same test tags and the same navigation as before: appearance only. */
@Composable
fun androidx.compose.foundation.layout.BoxScope.BottomBar(current: Tab?, behind: com.omwallet.core.design.Backdrop? = null, onTab: (Tab) -> Unit) {
    val haptics = rememberOmHaptics()
    val reduced = com.omwallet.core.design.LocalOmMotion.current.reduced
    val dock = RoundedCornerShape(50); val dark = OmColors.IsDark
    val slot = Tab.entries.indexOf(current).coerceAtLeast(0)
    val glide by androidx.compose.animation.core.animateFloatAsState(slot.toFloat(), if (reduced) androidx.compose.animation.core.snap() else OmSprings.standard(), label = "indicator")
    val shown by androidx.compose.animation.core.animateFloatAsState(if (current != null) 1f else 0f, androidx.compose.animation.core.tween(if (reduced) 0 else 180), label = "indicator-a")
    val lens = OmColors.AccentSoft2; val shade = if (dark) Color(0x66000000) else Color(0x52101C44)
    /* the page fades out under the dock instead of being cut by the edge of the phone (drawn only: it takes no touch) */
    val page = OmColors.Surface; Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().navigationBarsPadding().height(92.dp).drawBehind { drawRect(androidx.compose.ui.graphics.Brush.verticalGradient(listOf(page.copy(alpha = 0f), page.copy(alpha = .9f)), endY = size.height * .8f), size = androidx.compose.ui.geometry.Size(size.width, size.height * 3)) })
    Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().navigationBarsPadding().padding(start = 16.dp, end = 16.dp, bottom = 10.dp)) {
        Row(
            Modifier.fillMaxWidth().height(66.dp).shadow(16.dp, dock, clip = false, ambientColor = shade, spotColor = shade)
                .glass(behind, dock, tint = OmColors.Nav.copy(alpha = if (dark) .62f else .66f), dense = OmColors.Nav.copy(alpha = .97f)).border(1.dp, OmColors.Edge, dock)
                .padding(horizontal = 6.dp).drawLens(glide, shown, Tab.entries.size, lens),
            horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically,
        ) {
            Tab.entries.forEach { t ->
                val on = t == current
                val lift by androidx.compose.animation.core.animateFloatAsState(if (on && !reduced) 1f else 0f, OmSprings.expressive(), label = "lift")
                val color = if (on) OmColors.Blue600 else OmColors.InkSecondary
                Column(
                    Modifier.weight(1f).fillMaxHeight().clip(dock).testTag("tab_" + t.route).semantics { selected = on }
                        .pressable(role = Role.Tab) { if (!on) haptics.tap(); onTab(t) },
                    horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
                ) {
                    Box(Modifier.graphicsLayer { val k = 1f + 0.08f * lift; scaleX = k; scaleY = k; translationY = -1.dp.toPx() * lift }) { OmIcon(t.icon, null, tint = color, size = 24.dp) }
                    Text(stringResource(t.label), style = MaterialTheme.typography.labelSmall, color = color, maxLines = 1, fontWeight = if (on) androidx.compose.ui.text.font.FontWeight.Bold else androidx.compose.ui.text.font.FontWeight.Medium)
                }
            }
        }
    }
}

/** Horizontal centre of the indicator for a (possibly fractional) tab [slot] among [count] tabs in a bar [width] px wide; in a right-to-left layout the tabs are mirrored, so is the indicator. */
internal fun indicatorX(slot: Float, count: Int, width: Float, rtl: Boolean): Float = (slot + 0.5f) / count * width.let { w -> if (rtl) -w else w } + (if (rtl) width else 0f)

/** The gliding pill: a rounded capsule under the active item, drawn only (no layout), so it never moves the items. */
private fun Modifier.drawLens(slot: Float, alpha: Float, count: Int, fill: Color) = this.then(Modifier.drawBehind {
    if (alpha <= 0.01f) return@drawBehind
    val rtl = layoutDirection == androidx.compose.ui.unit.LayoutDirection.Rtl
    val cx = indicatorX(slot, count, size.width, rtl)
    val w = size.width / count - 4.dp.toPx()
    val h = size.height - 12.dp.toPx()
    val topLeft = androidx.compose.ui.geometry.Offset(cx - w / 2f, (size.height - h) / 2f)
    val box = androidx.compose.ui.geometry.Size(w, h)
    val corner = androidx.compose.ui.geometry.CornerRadius(h / 2f)
    drawRoundRect(fill.copy(alpha = fill.alpha * alpha), topLeft, box, corner)
})

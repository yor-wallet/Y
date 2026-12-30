package com.omwallet.app

import androidx.activity.compose.LocalActivity
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelStore
import androidx.lifecycle.ViewModelStoreOwner
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import androidx.lifecycle.viewmodel.compose.LocalViewModelStoreOwner
import androidx.lifecycle.viewmodel.compose.viewModel
import com.omwallet.core.data.OmGraph
import com.omwallet.core.design.OmSpinner
import com.omwallet.core.ui.LocalNotices
import com.omwallet.core.ui.R
import com.omwallet.core.ui.omGraph
import com.omwallet.feature.member.IdentityScreen
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch

/* how the account stands, asked again; a closed account is signed out and told why */
suspend fun OmGraph.lookOrLeave(force: Boolean) { if (standing.look(force)) auth.signOut("user_banned") }

/* what the pages hold in memory (a search, an amount, the photos of a document) lasts as long as [content] is there: kept when the phone is turned, gone when the person leaves */
class Memory : ViewModel(), ViewModelStoreOwner {
    override val viewModelStore = ViewModelStore()
    override fun onCleared() = viewModelStore.clear()
}
@Composable
fun MemoryOf(what: String, content: @Composable () -> Unit) {
    val activity = LocalActivity.current; val memory = viewModel(key = "memory-$what") { Memory() }
    DisposableEffect(memory) { onDispose { if (activity?.isChangingConfigurations != true) memory.viewModelStore.clear() } }
    CompositionLocalProvider(LocalViewModelStoreOwner provides memory, content = content)
}

/* 16.0.0 — A NEW ACCOUNT PROVES ITS IDENTITY BEFORE ANYTHING ELSE OPENS, as on the site since 20.1.1.98. While the server asks for it, the whole application is that page: the documents,
   then the wait, and signing out. It opens by itself when the answer comes. The server refuses the rest anyway; without the network, what this phone last knew holds. */
@Composable
fun IdentityGate(content: @Composable () -> Unit) {
    val g = omGraph(); val owner = LocalLifecycleOwner.current; val notices = LocalNotices.current; val scope = rememberCoroutineScope(); val verified = stringResource(R.string.id_ok_t)
    var locked by remember { mutableStateOf(g.standing.state.value.locked) }; var waited by rememberSaveable { mutableIntStateOf(0) }
    LaunchedEffect(Unit) {
        g.standing.recall()
        owner.lifecycle.repeatOnLifecycle(Lifecycle.State.STARTED) {
            g.lookOrLeave(true)
            g.standing.state.map { it.locked == true }.distinctUntilChanged().collectLatest { shut -> while (shut) { delay(20_000); g.lookOrLeave(true) } }
        }
    }
    /* what was known does not change while the person is leaving */
    LaunchedEffect(Unit) { g.standing.state.collect { s -> if (s.locked != null) { if (locked == true && s.locked == false) notices.say(verified); locked = s.locked } } }
    /* a person never seen on this phone: the answer first, two and a half seconds at most */
    LaunchedEffect(Unit) { delay(500); waited = 1; delay(2_000); waited = 2 }
    when {
        locked == true -> MemoryOf("identity") { IdentityScreen(onBack = null) { scope.launch { g.auth.signOut() } } }
        locked == false || waited > 1 -> content()
        else -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { if (waited > 0) OmSpinner(28.dp) }
    }
}

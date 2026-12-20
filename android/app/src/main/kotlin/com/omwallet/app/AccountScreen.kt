package com.omwallet.app

import com.omwallet.core.design.ReferenceTitle

import com.omwallet.core.design.ReferenceRow

import com.omwallet.core.design.GlassTile

import com.omwallet.core.design.BrandLockup

import androidx.compose.ui.draw.clip

import androidx.compose.foundation.shape.CircleShape

import androidx.compose.foundation.layout.size

import androidx.compose.foundation.layout.height

import androidx.compose.foundation.layout.Spacer

import androidx.compose.foundation.layout.Box

import androidx.compose.foundation.background

import android.text.format.Formatter
import androidx.appcompat.app.AppCompatDelegate
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import androidx.core.os.LocaleListCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.omwallet.core.data.AuthState
import com.omwallet.core.data.DisplayCurrency
import com.omwallet.core.data.UserPrefs
import com.omwallet.core.design.GlassCard
import androidx.compose.foundation.layout.heightIn
import com.omwallet.core.design.IosGap
import com.omwallet.core.design.IosLargeTitle
import com.omwallet.core.design.IosColors
import com.omwallet.core.design.IosRow
import com.omwallet.core.design.IosGroup
import com.omwallet.core.design.OmBrush
import com.omwallet.core.design.IosSectionHeader
import androidx.compose.foundation.border
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import com.omwallet.core.design.OmColors
import com.omwallet.core.design.OmIcon
import com.omwallet.core.design.OmIcons
import com.omwallet.core.design.OmSecondaryButton
import com.omwallet.core.design.OmSheet
import com.omwallet.core.design.pressable
import com.omwallet.core.ui.R
import com.omwallet.core.ui.omGraph
import kotlinx.coroutines.launch

@Composable
fun AccountScreen(isAdmin: Boolean, onAdmin: () -> Unit, contentPadding: PaddingValues) {
    val g = omGraph()
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val auth by g.auth.state.collectAsStateWithLifecycle()
    val prefs by g.prefs.prefs.collectAsStateWithLifecycle(UserPrefs())
    val profile = (auth as? AuthState.SignedIn)?.profile
    var languages by remember { mutableStateOf(false) }
    var cache by remember { mutableLongStateOf(-1L) }
    var cleared by remember { mutableStateOf(false) }
    LaunchedEffect(cleared) { cache = g.cache.sizeBytes() }
    val lang = AppCompatDelegate.getApplicationLocales().toLanguageTags().substringBefore('-')

    /* 15.5.0 — the site's profile page: a large title, the profile card (avatar, name, e-mail, the Amvora ID with its copy button), then grouped
       lists under small-caps headings (a soft-violet tile per row, a thin chevron, a hairline between rows, an iOS switch) and « Log out » as a red row.
       Every row keeps its existing action. */
    val clipboard = androidx.compose.ui.platform.LocalClipboardManager.current
    LazyColumn(Modifier.fillMaxSize(), contentPadding = contentPadding) {
        item { IosLargeTitle(stringResource(R.string.account_title), Modifier.statusBarsPadding().padding(top = 10.dp, bottom = 14.dp)) }
        item {
            IosGroup {
                Row(Modifier.fillMaxWidth().heightIn(min = 96.dp).padding(horizontal = 16.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    val initials = (profile?.displayName ?: "").split(' ').filter { it.isNotBlank() }.take(2).joinToString("") { it.take(1).uppercase() }
                    Box(Modifier.size(64.dp).clip(CircleShape).background(OmBrush.Primary), contentAlignment = Alignment.Center) {
                        Text(initials.ifBlank { "A" }, style = MaterialTheme.typography.titleLarge, color = OmColors.OnAccent)
                    }
                    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Text(profile?.displayName ?: "—", style = MaterialTheme.typography.titleLarge, color = OmColors.Ink, maxLines = 1)
                        profile?.email?.let { Text(it, style = MaterialTheme.typography.bodyMedium, color = OmColors.InkSecondary, maxLines = 1) }
                        profile?.yorId?.let { id ->
                            val label = stringResource(R.string.acc_id) + " · " + id
                            val copyDesc = stringResource(R.string.acc_copy_id)
                            Row(
                                Modifier.padding(top = 4.dp).clip(RoundedCornerShape(50)).background(OmColors.Track).border(1.dp, OmColors.Edge, RoundedCornerShape(50))
                                    .pressable(role = Role.Button) { clipboard.setText(androidx.compose.ui.text.AnnotatedString(id)) }
                                    .semantics { contentDescription = copyDesc + " " + label }.padding(horizontal = 12.dp, vertical = 7.dp),
                                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Text(label, style = MaterialTheme.typography.labelMedium, color = OmColors.Ink, maxLines = 1)
                                OmIcon(OmIcons.Copy, null, tint = OmColors.InkSecondary, size = 14.dp)
                            }
                        }
                    }
                }
            }
        }
        if (isAdmin) {
            item { IosGap() }
            item { IosGroup { IosRow(stringResource(R.string.acc_admin), icon = OmIcons.Shield, tile = IosColors.Green, chevron = true, onClick = onAdmin) } }
        }
        item { IosSectionHeader(stringResource(R.string.acc_sec_prefs)) }
        item {
            IosGroup {
                IosRow(stringResource(R.string.acc_language), icon = OmIcons.Globe, tile = IosColors.Gray, chevron = true,
                    value = when (lang) { "ar" -> "العربية"; "fr" -> "Français"; "en" -> "English"; else -> stringResource(R.string.lang_system) }) { languages = true }
                IosRow(stringResource(R.string.acc_currency), icon = OmIcons.Coin, tile = IosColors.Yellow, value = prefs.currency.name, chevron = true, divider = true) {
                    scope.launch { g.prefs.setCurrency(if (prefs.currency == DisplayCurrency.USD) DisplayCurrency.OMR else DisplayCurrency.USD) }
                }
                IosRow(stringResource(R.string.acc_hide), icon = OmIcons.Eye, tile = IosColors.Red, divider = true,
                    checked = prefs.hideBalance, onCheckedChange = { v -> scope.launch { g.prefs.setHidden(v) } })
            }
        }
        item { IosSectionHeader(stringResource(R.string.acc_sec_security)) }
        item {
            IosGroup {
                var lockOn by remember { mutableStateOf(AppPrefs.lockOn(ctx)) }
                IosRow(stringResource(R.string.lock_row), icon = OmIcons.Lock, tile = IosColors.Green, checked = lockOn, onCheckedChange = { v ->
                    if (v && !AppLock.available(ctx)) android.widget.Toast.makeText(ctx, ctx.getString(R.string.lock_none), android.widget.Toast.LENGTH_LONG).show()
                    else { AppPrefs.setLock(ctx, v); lockOn = v }
                })
            }
        }
        item { IosSectionHeader(stringResource(R.string.acc_sec_about)) }
        item {
            IosGroup {
                IosRow(stringResource(R.string.acc_cache), icon = OmIcons.Refresh, tile = IosColors.Orange, value = if (cache < 0) "—" else Formatter.formatShortFileSize(ctx, cache))
                IosRow(stringResource(R.string.acc_cache_clear), titleColor = IosColors.Yellow, divider = true) { scope.launch { g.cache.purge(maxBytes = 0); cleared = true } }
                IosRow(stringResource(R.string.acc_licenses), subtitle = stringResource(R.string.acc_licenses_b), divider = true)
                IosRow(stringResource(R.string.acc_version, BuildConfig.VERSION_NAME), titleColor = OmColors.InkSecondary, divider = true)
            }
        }
        item { IosGap() }
        item {
            IosGroup { IosRow(stringResource(R.string.acc_logout), titleColor = IosColors.Red, centered = true) { scope.launch { g.auth.signOut() } } }
        }
        item { Spacer(Modifier.height(24.dp)) }
    }

    if (languages) OmSheet(stringResource(R.string.acc_language), { languages = false }) {
        val selectedLabel = stringResource(R.string.acc_selected)
        val options = listOf("" to stringResource(R.string.lang_system), "en" to "English", "fr" to "Français", "ar" to "العربية")
        Column(Modifier.clip(androidx.compose.foundation.shape.RoundedCornerShape(22.dp)).background(IosColors.Group)) {
            options.forEachIndexed { i, (tag, label) ->
                val on = tag == lang || (tag.isEmpty() && lang.isEmpty())
                IosRow(label, divider = i > 0, trailing = { if (on) OmIcon(OmIcons.Check, selectedLabel, tint = OmColors.Blue600, size = 20.dp) }) {
                    languages = false
                    AppCompatDelegate.setApplicationLocales(if (tag.isEmpty()) LocaleListCompat.getEmptyLocaleList() else LocaleListCompat.forLanguageTags(tag))
                }
            }
        }
    }
}

package com.omwallet.app

import android.content.Context
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import java.security.MessageDigest
import java.util.UUID

/* Sign in with Google (Credential Manager). The phone gives an ID token; the SERVER (Supabase) checks it and opens the account — the app never decides who someone is.
   Needs the « Web application » OAuth client ID (BuildConfig.GOOGLE_WEB_CLIENT_ID) and the Google provider enabled in Supabase; without the ID the button is not shown. */
object GoogleSignIn {
    val available: Boolean get() = BuildConfig.GOOGLE_WEB_CLIENT_ID.isNotBlank()

    class Token(val idToken: String, val rawNonce: String)

    /* the hash Google must put in the token, for a raw value the server then receives */
    fun hashNonce(raw: String): String = MessageDigest.getInstance("SHA-256").digest(raw.toByteArray()).joinToString("") { "%02x".format(it) }

    /* null when the person closed the sheet or no Google account is available */
    suspend fun token(ctx: Context): Token? {
        if (!available) return null
        val raw = UUID.randomUUID().toString()
        val option = GetGoogleIdOption.Builder().setServerClientId(BuildConfig.GOOGLE_WEB_CLIENT_ID).setFilterByAuthorizedAccounts(false).setAutoSelectEnabled(false).setNonce(hashNonce(raw)).build()
        val result = CredentialManager.create(ctx).getCredential(ctx, GetCredentialRequest.Builder().addCredentialOption(option).build())
        val c = result.credential
        return if (c is CustomCredential && c.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) Token(GoogleIdTokenCredential.createFrom(c.data).idToken, raw) else null
    }
}

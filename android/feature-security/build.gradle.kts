plugins {
    alias(libs.plugins.android.library)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}
/* 16.0.0 — « Sécurité »: the 6-digit code, two-step verification, password, other devices, and the state of the phone itself. */
android { namespace = "com.omwallet.feature.security" }
dependencies {
    implementation(project(":core-ui"))
    implementation(project(":core-security"))
}

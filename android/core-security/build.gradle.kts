plugins {
    alias(libs.plugins.android.library)
    alias(libs.plugins.kotlin.android)
}
android { namespace = "com.omwallet.core.security" }
dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.bouncycastle)          /* 16.0.0 — Ed25519 on every Android from 8.0 (the platform has it only on recent versions); only the lightweight classes are used, no provider is installed */
    testImplementation(libs.junit)
}

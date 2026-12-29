plugins {
    alias(libs.plugins.android.library)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}
android { namespace = "com.omwallet.feature.member" }
dependencies {
    implementation(project(":core-ui"))
}
